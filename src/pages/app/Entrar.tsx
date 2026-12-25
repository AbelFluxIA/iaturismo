import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, ClipboardPaste, Download, MessageCircle } from "lucide-react";
import { ComoInstalar, Instalar } from "@/components/Instalar";
import { aparelho, useInstalacao } from "@/lib/instalar";
import { conviteGuardado } from "@/lib/convite";
import { paginaSol } from "@/lib/paginas";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { Aviso, btnPrimario, btnSecundario } from "@/components/app/ui";
import { guardarDestinoDoSite, lerDestinoDoSite } from "@/lib/destinoDoSite";
import { FONTE_INMET, FONTE_TELEFONES } from "@/lib/fontesOficiais";
import { ehNativo } from "@/lib/nativo";

// O app nas lojas (os mesmos endereços do site oficial)
const APP_STORE_URL = "https://apps.apple.com/br/app/sol-sua-viagem-inteligente/id6842696589";
const GOOGLE_PLAY_URL = "https://play.google.com/store/apps/details?id=br.com.tripsol.sol";

type Step = "inicio" | "whatsapp" | "phone" | "otp";

interface Pedido { pedido: string; whatsapp: string; texto: string; criado: number }
const CHAVE_PEDIDO = "sol_pedido_login";
const VALIDADE_PEDIDO = 14 * 60 * 1000;

// Guardado no localStorage: ao ir para o WhatsApp e voltar, o celular pode recarregar o app,
// e o pedido precisa continuar o mesmo (senão o código recebido não bate)
function pedidoGuardado(): Pedido | null {
  try {
    const p = JSON.parse(localStorage.getItem(CHAVE_PEDIDO) || "null") as Pedido | null;
    return p && Date.now() - p.criado < VALIDADE_PEDIDO ? p : null;
  } catch { return null; }
}

export default function Entrar() {
  // Voltando do WhatsApp com um pedido aberto: já mostra o campo do código
  const [step, setStep] = useState<Step>(() => (pedidoGuardado() ? "whatsapp" : "inicio"));
  const [pedido, setPedido] = useState<Pedido | null>(pedidoGuardado);
  const [abriuWhatsapp, setAbriuWhatsapp] = useState(() => !!pedidoGuardado());
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const { login, token } = useClientAuth();
  const navigate = useNavigate();
  // Veio de um link protegido (ex.: /r/código)? Volta para lá depois de entrar
  const estadoRota = useLocation().state as { de?: string; aviso?: string } | null;
  const de = estadoRota?.de;
  // Sessão que venceu sozinha: explica, em vez de só jogar a pessoa na tela de entrada
  const [sessaoExpirou] = useState(() => { try { const v = sessionStorage.getItem("sol_sessao_expirou") === "1"; if (v) sessionStorage.removeItem("sol_sessao_expirou"); return v; } catch { return false; } });
  const avisoEntrada = estadoRota?.aviso ?? (sessaoExpirou ? "Sua sessão expirou. Entre de novo com o seu WhatsApp: seus roteiros e seus contatos de emergência continuam guardados." : undefined);
  // Veio de um artigo do site com um destino (?destino=Cidade): depois de entrar, a criação do roteiro abre já com ele
  const [buscaInicial] = useSearchParams();
  useState(() => { guardarDestinoDoSite(buscaInicial.get("destino")); return null; });
  const destino = de && de.startsWith("/app") ? de : "/app";
  const paraOnde = () => {
    if (destino !== "/app") return destino;
    const doSite = lerDestinoDoSite();
    return doSite ? `/app/criar?destino=${encodeURIComponent(doSite)}` : "/app";
  };
  // Quem já está com a conta aberta neste aparelho não precisa ver a tela de entrada de novo
  useEffect(() => { if (token) navigate(paraOnde(), { replace: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const digitos = phone.replace(/\D/g, "");

  // Quem chega pelo site (tripsol.com.br) vem com ?de=site-<botão>; o botão "Instalar o app" do site manda
  // também ?instalar=1, e aí o passo a passo da instalação já abre sozinho (dá para fechar e usar no navegador).
  const [busca] = useSearchParams();
  const veioDoSite = (busca.get("de") ?? "").startsWith("site-");
  const { instalado } = useInstalacao();
  const podeInstalarAqui = !instalado && !(conviteGuardado() && aparelho() === "iphone");
  const [instalacaoAberta, setInstalacaoAberta] = useState(() => busca.get("instalar") === "1" && podeInstalarAqui && !pedidoGuardado());
  useEffect(() => {
    const de = busca.get("de") ?? "";
    if (!de.startsWith("site-") || busca.get("equipe") === "1") return; // aparelho da equipe não entra na contagem
    try {
      if (sessionStorage.getItem("sol_chegada_site") === "1") return;
      sessionStorage.setItem("sol_chegada_site", "1");
      const corpo = JSON.stringify({ tipo: "chegada_app", pagina: "/app/entrar", alvo: de.slice(0, 60), largura: window.innerWidth });
      navigator.sendBeacon?.(`${API_URL}/api/app/publico/site/evento`, new Blob([corpo], { type: "text/plain" }));
    } catch { /* medir nunca atrapalha a entrada */ }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Primeiro login: pede um "pedido" ao bot e abre o WhatsApp com a mensagem pronta.
  // A Sol responde só com o código; a pessoa cola aqui.
  async function novoPedido() {
    setError("");
    try {
      const res = await fetch(`${API_URL}/api/app/auth/pedido`, { method: "POST" });
      if (!res.ok) { setStep("phone"); return; } // servidor antigo: entra pelo número
      const d = await res.json();
      const p: Pedido = { pedido: d.pedido, whatsapp: d.whatsapp, texto: d.texto, criado: Date.now() };
      try { localStorage.setItem(CHAVE_PEDIDO, JSON.stringify(p)); } catch { /* ok */ }
      setPedido(p);
      setAbriuWhatsapp(false);
      setOtp("");
    } catch {
      setError("Sem conexão. Conecte-se para entrar.");
    }
  }
  useEffect(() => { if (step === "whatsapp" && !pedido) novoPedido(); }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  async function colar() {
    try {
      const t = await navigator.clipboard.readText();
      const c = t.match(/\d{6}/)?.[0];
      if (c) setOtp(c); else setError("Não achei um código de 6 números no que você copiou.");
    } catch {
      setError("Toque no campo do código e cole (segure o dedo e escolha Colar).");
    }
  }

  async function entrarComPedido(e: React.FormEvent) {
    e.preventDefault();
    if (!pedido) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/app/auth/verificar-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pedido: pedido.pedido, code: otp }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Código incorreto."); return; }
      try { localStorage.removeItem(CHAVE_PEDIDO); } catch { /* ok */ }
      login(data.token, data.phone, data.name);
      // Entrar durante os 7 dias de espera cancela o pedido de exclusão da conta: o Início avisa
      if (data.exclusaoCancelada) { try { sessionStorage.setItem("sol_exclusao_cancelada", "1"); } catch { /* sem armazenamento */ } }
      navigate(paraOnde(), { replace: true });
    } catch {
      setError("Sem conexão. Tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  const linkWhatsapp = pedido ? `https://wa.me/${pedido.whatsapp}?text=${encodeURIComponent(pedido.texto)}` : undefined;

  async function handleSolicitarOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/app/auth/solicitar-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Não foi possível enviar o código."); return; }
      setStep("otp");
    } catch {
      setError("Sem conexão. Conecte-se para receber o código.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerificarOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/app/auth/verificar-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code: otp }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || "Código incorreto."); return; }
      login(data.token, data.phone, data.name);
      // Entrar durante os 7 dias de espera cancela o pedido de exclusão da conta: o Início avisa
      if (data.exclusaoCancelada) { try { sessionStorage.setItem("sol_exclusao_cancelada", "1"); } catch { /* sem armazenamento */ } }
      navigate(paraOnde(), { replace: true });
    } catch {
      setError("Sem conexão. Tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  const voltar = (
    <button
      type="button"
      aria-label="Voltar"
      onClick={() => { setError(""); setStep(step === "otp" ? "phone" : step === "phone" ? "whatsapp" : "inicio"); }}
      className="flex items-center justify-center w-12 h-12 -ml-3 text-sol-fundo"
    >
      <ChevronLeft size={24} />
    </button>
  );

  return (
    <div className="min-h-screen flex flex-col min-[720px]:justify-center bg-sol-areia font-corpo text-sol-fundo">
      {/* No computador e no tablet, a tela fica num cartão central de até 480 px, com o fundo areia em volta (RA-NAV-08f) */}
      <div className="flex-1 flex flex-col w-full max-w-[430px] mx-auto px-6 pt-10 pb-10 min-[720px]:flex-none min-[720px]:max-w-[480px] min-[720px]:min-h-[620px] min-[720px]:my-10 min-[720px]:px-10 min-[720px]:rounded-[28px] min-[720px]:bg-white min-[720px]:border min-[720px]:border-sol-linha min-[720px]:shadow-[0_10px_40px_rgba(14,47,69,0.10)]">
        {step === "inicio" && (
          <>
            <div className="flex justify-center items-center h-[300px] mt-2">
              <img src="/sol-logo.png" alt="Sol" className="w-[210px] h-auto object-contain" />
            </div>
            <div className="flex flex-col gap-3.5">
              {avisoEntrada && <div className="mb-3"><Aviso tom="ok">{avisoEntrada}</Aviso></div>}
              <h1 className="m-0 font-display font-extrabold text-[30px] leading-[1.02] tracking-[-0.03em]">
                Sua viagem inteligente
              </h1>
              <p className="m-0 text-[15px] leading-snug text-sol-texto2">
                Roteiro, mapa, álbum e segurança no mesmo lugar, para qualquer destino. A Sol também atende você no WhatsApp.
              </p>
            </div>
            <div className="mt-auto pt-8 flex flex-col gap-3">
              <button type="button" onClick={() => setStep("whatsapp")} className={btnPrimario}>
                Entrar com meu WhatsApp
              </button>
              <p className="m-0 text-center text-xs leading-snug text-sol-texto2">
                Ao entrar, você concorda com os{" "}
                <a href={paginaSol("termos")} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline">Termos de Uso</a> e a{" "}
                <a href={paginaSol("privacidade")} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline">Política de Privacidade</a>.{" "}
                <a href={paginaSol("suporte")} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline">Suporte</a>
              </p>
              {/* App privado e fontes oficiais já na primeira tela (RA-PRI-13a; recusa do Google de 17/12) */}
              <p data-entrada-app-privado className="m-0 p-3 rounded-xl bg-white border border-sol-linha text-[13px] leading-snug text-sol-fundo">
                <strong>A Sol é um aplicativo privado. Não é órgão do governo e não representa nenhum órgão público.</strong>{" "}
                Os alertas de tempo vêm do{" "}
                <a href={FONTE_INMET.url} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline">INMET ({FONTE_INMET.endereco})</a>{" "}
                e os telefones de emergência, da{" "}
                <a href={FONTE_TELEFONES.url} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline">Anatel ({FONTE_TELEFONES.endereco})</a>.{" "}
                <Link to="/fontes-oficiais" className="font-bold text-sol-mar underline">Ver todas as fontes oficiais</Link>
              </p>
              {/* No iPhone o app instalado não enxerga o que ficou guardado no Safari: quem chegou
                  por convite entra primeiro (para o convite valer) e instala depois, pelo Perfil. */}
              {!(conviteGuardado() && aparelho() === "iphone") && (
                <Instalar>
                  {(instalar, rotulo) => (
                    <button type="button" onClick={instalar} className={btnSecundario}><Download size={18} /> {rotulo}</button>
                  )}
                </Instalar>
              )}
              {/* Só no navegador: dentro do app de loja não entra link para a outra loja. */}
              {veioDoSite && !instalado && !ehNativo && (
                <p className="m-0 text-center text-xs leading-snug text-sol-texto2" data-lojas-da-entrada>
                  A Sol também está na{" "}
                  <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline">App Store</a>, para iPhone, e no{" "}
                  <a href={GOOGLE_PLAY_URL} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline">Google Play</a>, para Android.
                </p>
              )}
              {instalacaoAberta && <ComoInstalar fechar={() => setInstalacaoAberta(false)} rotuloFechar="Usar no navegador agora" />}
            </div>
          </>
        )}

        {step === "whatsapp" && (
          <form onSubmit={entrarComPedido} className="flex-1 flex flex-col">
            {voltar}
            <h1 className="m-0 font-display font-extrabold text-[23px] leading-tight">Entrar com o WhatsApp</h1>
            <ol className="mt-3 mb-0 pl-0 list-none flex flex-col gap-2.5 text-[15px] leading-snug">
              {[
                "Toque no botão verde. O WhatsApp abre com uma mensagem pronta para a Sol.",
                "Envie a mensagem do jeito que está.",
                "A Sol responde com o seu código. Copie e cole aqui embaixo.",
              ].map((t, i) => (
                <li key={i} className="flex gap-2.5">
                  <span className="flex-none w-7 h-7 rounded-full bg-sol-fundo text-white flex items-center justify-center text-sm font-extrabold">{i + 1}</span>
                  <span className="pt-0.5">{t}</span>
                </li>
              ))}
            </ol>

            <a
              href={linkWhatsapp}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!linkWhatsapp}
              onClick={(e) => { if (!linkWhatsapp) { e.preventDefault(); return; } setAbriuWhatsapp(true); }}
              className={`mt-5 flex items-center justify-center gap-2 min-h-[54px] rounded-[14px] text-white text-base font-extrabold no-underline ${linkWhatsapp ? "bg-[#1E8E4F]" : "bg-[#9BBFA9]"}`}
            >
              <MessageCircle size={20} /> {linkWhatsapp ? "Receber código no WhatsApp" : "Preparando..."}
            </a>

            <label htmlFor="otp-pedido" className="mt-6 text-[15px] font-bold">Código que a Sol mandou</label>
            <div className="flex gap-2 mt-2.5">
              <input
                id="otp-pedido"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) => setOtp((e.target.value.match(/\d/g) ?? []).join("").slice(0, 6))}
                placeholder="000000"
                className="flex-1 min-w-0 h-14 px-4 rounded-xl border-[1.5px] border-sol-borda bg-white text-center text-2xl font-bold tracking-[0.35em] focus:outline-none focus:border-sol-mar"
              />
              <button type="button" onClick={colar} className="flex-none flex items-center gap-1.5 h-14 px-3.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-sm font-bold">
                <ClipboardPaste size={18} /> Colar
              </button>
            </div>
            {error && <div className="mt-3"><Aviso tom="erro">{error}</Aviso></div>}
            {abriuWhatsapp && !error && (
              <p className="mt-2 mb-0 text-[13px] text-sol-texto2">O código chega em poucos segundos. Se a Sol respondeu outra coisa ou nada chegou, use "Receber o código pelo meu número" aqui embaixo.</p>
            )}

            <div className="mt-auto pt-8 flex flex-col gap-2">
              <button type="submit" disabled={loading || otp.length < 6 || !pedido} className={`${btnPrimario} w-full`}>
                {loading ? "Entrando..." : "Entrar"}
              </button>
              <button type="button" onClick={novoPedido} className="min-h-[44px] text-[14px] font-bold text-sol-mar">Gerar uma nova mensagem</button>
              <button type="button" onClick={() => { setError(""); setStep("phone"); }} className={`${btnSecundario} w-full`}>Receber o código pelo meu número</button>
            </div>
          </form>
        )}

        {step === "phone" && (
          <form onSubmit={handleSolicitarOtp} className="flex-1 flex flex-col">
            {voltar}
            <h1 className="m-0 font-display font-extrabold text-[21px] leading-tight">Qual é o seu WhatsApp?</h1>
            <p className="mt-2.5 mb-0 text-[15px] leading-snug text-sol-texto2">
              Vamos enviar um código pelo WhatsApp para confirmar que o número é seu.
            </p>
            <label htmlFor="phone" className="mt-6 text-[15px] font-bold">Número com DDD</label>
            <div className="flex gap-2 mt-2.5">
              <span className="flex-none min-w-[76px] h-14 rounded-xl border-[1.5px] border-sol-borda bg-white flex items-center justify-center text-[17px] font-bold">+55</span>
              <input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="83 99999 0000"
                required
                className="flex-1 min-w-0 h-14 px-4 rounded-xl border-[1.5px] border-sol-borda bg-white text-[19px] font-semibold tracking-wide focus:outline-none focus:border-sol-mar"
              />
            </div>
            {error && <div className="mt-3"><Aviso tom="erro">{error}</Aviso></div>}
            <div className="mt-auto pt-8">
              <button type="submit" disabled={loading || digitos.length < 10} className={`${btnPrimario} w-full`}>
                {loading ? "Enviando..." : "Enviar código"}
              </button>
            </div>
          </form>
        )}

        {step === "otp" && (
          <form onSubmit={handleVerificarOtp} className="flex-1 flex flex-col">
            {voltar}
            <h1 className="m-0 font-display font-extrabold text-[21px] leading-tight">Confirme seu número</h1>
            <p className="mt-2.5 mb-0 text-[15px] leading-snug text-sol-texto2">
              Enviamos um código pelo WhatsApp para <strong className="text-sol-fundo whitespace-nowrap">{phone}</strong>.
            </p>
            <label htmlFor="otp" className="mt-6 text-[15px] font-bold">Código do WhatsApp</label>
            <input
              id="otp"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="000000"
              required
              autoFocus
              className="mt-2.5 h-14 px-4 rounded-xl border-[1.5px] border-sol-borda bg-white text-center text-2xl font-bold tracking-[0.4em] focus:outline-none focus:border-sol-mar"
            />
            {error && <div className="mt-3"><Aviso tom="erro">{error}</Aviso></div>}
            <button
              type="button"
              onClick={() => { setStep("phone"); setOtp(""); setError(""); }}
              className="self-start mt-2 min-h-[44px] text-[15px] font-bold text-sol-mar underline"
            >
              Trocar número
            </button>
            <div className="mt-auto pt-8">
              <button type="submit" disabled={loading || otp.length < 6} className={`${btnPrimario} w-full`}>
                {loading ? "Confirmando..." : "Confirmar"}
              </button>
              <div className="flex justify-center mt-2"></div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
