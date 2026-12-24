// Pedido de exclusão de conta (página /sol/excluir-conta). Fica em arquivo próprio para a página valer
// com a política de segurança do site (CSP), que não aceita código escrito dentro do HTML.
/*sol-exclusao*/
(function () {
  // No endereço do app a chamada é relativa; em outro endereço (tripsol.com.br) vai para o do app
  var mesmoSite = /(^|\.)painel\.tripsol\.com\.br$|^localhost$|^127\.0\.0\.1$/.test(location.hostname);
  var API = (mesmoSite ? '' : 'https://painel.tripsol.com.br') + '/api/app/publico/exclusao/';
  var $ = function (id) { return document.getElementById(id); };
  var pedido = null, token = null;
  function mostrar(id, sim) { $(id).hidden = !sim; }
  function erro(texto) { $('msg-erro').textContent = texto || ''; mostrar('msg-erro', !!texto); }
  function data(iso) { return new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }); }
  function chamar(caminho, corpo) {
    return fetch(API + caminho, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo || {}) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, d: d }; }); });
  }
  var SEM_REDE = 'Sem conexão: o pedido NÃO foi registrado. Confira a internet e tente de novo.';

  $('b-codigo').addEventListener('click', function () {
    var b = this; b.disabled = true; erro('');
    chamar('pedido').then(function (r) {
      b.disabled = false;
      if (!r.ok || !r.d.pedido) { erro(r.d.error || 'Não consegui começar agora. Tente de novo em instantes.'); return; }
      pedido = r.d.pedido;
      $('l-whats').href = 'https://wa.me/' + r.d.whatsapp + '?text=' + encodeURIComponent(r.d.texto);
      $('texto-msg').textContent = r.d.texto;
      mostrar('passo-1', false); mostrar('passo-2', true);
    }).catch(function () { b.disabled = false; erro('Sem conexão. Confira a internet e tente de novo.'); });
  });

  $('f-codigo').addEventListener('submit', function (ev) {
    ev.preventDefault(); erro('');
    var cod = $('cod').value.replace(/\D/g, '');
    if (cod.length !== 6) { erro('O código tem 6 dígitos. Confira a mensagem que a Sol mandou no WhatsApp.'); return; }
    var b = $('b-validar'); b.disabled = true;
    chamar('validar', { pedido: pedido, codigo: cod }).then(function (r) {
      b.disabled = false;
      if (!r.ok) {
        erro(r.d.error || 'Não consegui conferir o código. Tente de novo.');
        if (r.d.motivo === 'expirou') { pedido = null; mostrar('passo-2', false); mostrar('passo-1', true); }
        return;
      }
      mostrar('passo-2', false);
      if (!r.d.temConta) { mostrar('sem-conta', true); return; }
      token = r.d.token;
      if (r.d.acessoPago) { $('pago-ate').textContent = r.d.acessoPagoAte ? ' (Guia Sol até ' + data(r.d.acessoPagoAte + 'T12:00:00-03:00') + ')' : ''; mostrar('aviso-pago', true); }
      mostrar('resumo', true);
    }).catch(function () { b.disabled = false; erro('Sem conexão. Confira a internet e tente de novo.'); });
  });

  $('b-confirmar').addEventListener('click', function () {
    var b = this; b.disabled = true; erro('');
    chamar('confirmar', { token: token }).then(function (r) {
      b.disabled = false;
      if (!r.ok || !r.d.ok) { erro(r.d.error || 'O pedido NÃO foi registrado. Tente de novo.'); return; }
      mostrar('resumo', false);
      if (!r.d.temConta) { mostrar('sem-conta', true); return; }
      $('data-espera').textContent = data(r.d.pedido.espera);
      $('data-prevista').textContent = data(r.d.pedido.conclusao);
      mostrar('conclusao', true);
    }).catch(function () { b.disabled = false; erro(SEM_REDE); });
  });
})();
