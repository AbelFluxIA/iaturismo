import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CloudRain, MapPin, Pencil, Phone, Trash2 } from "lucide-react";
import { paginaSol } from "@/lib/paginas";
import { FONTE_INMET, FONTE_TELEFONES } from "@/lib/fontesOficiais";
import AvisoAppPrivado from "@/components/app/AvisoAppPrivado";
import { ApoioBrasileiros, EscolherPais, NumerosDoPais } from "@/components/app/EmergenciaPais";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { useViagens } from "@/contexts/ViagensContext";
import { Aviso, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { geocode, posicaoAtual, previsao, type PrevisaoDia } from "@/lib/geo";
import { hojeISO } from "@/lib/roteiro";
import { TELEFONES_BRASIL, nomeDoPais } from "@/lib/emergencia";
import { paisesDaViagem, usePaisAtual, type PaisAtual } from "@/lib/paisAtual";

// Segurança: SOS (avisa contatos pelo WhatsApp ou SMS com a localização),
// contatos de emergência, mensagem de socorro, alerta de chuva e telefones.
// Contatos e mensagem ficam guardados neste aparelho.
// Os telefones de emergência são os do país ONDE A PESSOA ESTÁ (RA-SEG-05): os do Brasil só aparecem no Brasil.

interface Contato { nome: string; telefone: string; parentesco: string }

const CHAVE_CONTATOS = "sol_contatos_emergencia";
const CHAVE_MENSAGEM = "sol_mensagem_socorro";

function ler<T>(chave: string, padrao: T): T {
  try { const v = localStorage.getItem(chave); return v ? (JSON.parse(v) as T) : padrao; } catch { return padrao; }
}
function gravar(chave: string, valor: unknown) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* sem armazenamento */ }
}
// Peças visuais do protótipo: título de seção (20 px), campo de 48 px, número do contato e fundo rosado das telas do SOS
const h2Tela = "m-0 font-display font-bold text-[20px] leading-tight";
const campo = "h-12 px-3.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-base focus:outline-none focus:border-sol-mar";
const numero = "flex-none w-7 h-7 rounded-full bg-sol-fundo text-white flex items-center justify-center text-sm font-extrabold";
const fundoSos = "flex flex-col min-h-screen -mb-[var(--sol-rodape)] pb-[calc(var(--sol-rodape)+16px)] bg-sol-sos-claro min-[1024px]:bg-transparent";
const ligarEmergencia = "flex items-center justify-center gap-2 min-h-[56px] px-2 rounded-[14px] bg-sol-fundo text-white font-extrabold no-underline";
const soDigitos = (t: string) => t.replace(/\D/g, "");
// Número no formato internacional para WhatsApp/SMS (assume Brasil sem DDI)
const internacional = (t: string) => { const d = soDigitos(t); return d.length <= 11 ? `55${d}` : d; };
const mascarar = (t: string) => { const d = soDigitos(t); return d.length >= 10 ? `+55 ${d.slice(-11, -9)} *****-${d.slice(-4)}` : t; };

export default function AppSeguranca() {
  const { profile, name, token, isDemo, refreshProfile } = useClientAuth();
  const { atual } = useViagens();
  const pais = usePaisAtual(); // país onde a pessoa está: pela posição, pela escolha dela ou pela viagem de hoje
  // País do destino da viagem, para os textos sobre o tempo: número e fonte do Brasil só valem para destino no Brasil
  const paisesDoDestinoAtual = useMemo(() => paisesDaViagem(atual?.destination), [atual?.destination]);
  const destinoNoBrasil = paisesDoDestinoAtual.length === 1 && paisesDoDestinoAtual[0] === "BR";
  const destinoFora = paisesDoDestinoAtual.length > 0 && !paisesDoDestinoAtual.includes("BR");
  const nome = (name || profile?.name || "").trim().split(" ")[0] || "Uma pessoa"; // sem nome: "Uma pessoa precisa de ajuda" (antes saía "Uma precisa de ajuda")
  const padraoMsg = `${nome} precisa de ajuda. Localização: [link]. Ligue ou chame ajuda. Enviado pela Sol.`;
  const [contatos, setContatos] = useState<Contato[]>(() => ler(CHAVE_CONTATOS, []));
  const [mensagem, setMensagem] = useState<string>(() => ler(CHAVE_MENSAGEM, padraoMsg));
  const [editandoMsg, setEditandoMsg] = useState(false);
  const [novo, setNovo] = useState<Contato | null>(null);
  const [erroNovo, setErroNovo] = useState<string | null>(null);
  const [sos, setSos] = useState(false);
  const [pedindoAceite, setPedindoAceite] = useState(false);
  const sosAceito = isDemo || !!profile?.consentimentos?.sos?.aceito || !profile?.consentimentos;

  async function aceitarSos() {
    try {
      await fetch(`${API_URL}/api/app/consentimento`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ tipo: "sos", versao: VERSAO_SOS, aceito: true }),
      });
      await refreshProfile();
    } catch { /* sem conexão: o SOS abre mesmo assim; o aceite é pedido de novo depois */ }
    setPedindoAceite(false);
    setSos(true);
  }
  const [chuva, setChuva] = useState<PrevisaoDia | null>(null);

  useEffect(() => { gravar(CHAVE_CONTATOS, contatos); }, [contatos]);
  useEffect(() => {
    if (!atual?.destination) return;
    geocode(atual.destination).then(async (c) => {
      if (!c) return;
      const p = await previsao(c, 3);
      setChuva(p?.find((d) => d.data >= hojeISO() && d.chuva >= 60) ?? null);
    });
  }, [atual?.destination]);

  function salvarNovo() {
    if (!novo) return;
    const d = soDigitos(novo.telefone);
    if (novo.nome.trim().length < 2) { setErroNovo("Escreva o nome do contato."); return; }
    if (d.length < 10 || d.length > 13) { setErroNovo("Telefone com DDD, ex.: 83 99999-0000."); return; }
    if (profile?.phone && internacional(d).slice(-8) === soDigitos(profile.phone).slice(-8)) { setErroNovo("Use o telefone de outra pessoa. Este é o seu número."); return; }
    setContatos([...contatos, { nome: novo.nome.trim(), telefone: d, parentesco: novo.parentesco.trim() }]);
    setNovo(null);
    setErroNovo(null);
  }

  if (pedindoAceite) return <AceiteSOS pais={pais} aceitar={aceitarSos} cancelar={() => setPedindoAceite(false)} />;
  if (sos) return <TelaSOS pais={pais} contatos={contatos} mensagem={mensagem} fechar={() => setSos(false)} />;

  return (
    <div className="flex flex-col">
      <TopBar title="Segurança" back="/app" sos={false} />
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-3">
<div className="sol-duas">
<div className="sol-col">
        <button type="button" onClick={() => (sosAceito ? setSos(true) : setPedindoAceite(true))} className="flex items-center gap-4 p-[18px] rounded-[20px] bg-sol-sos text-white text-left">
          <span className="flex-none w-16 h-16 rounded-full border-[3px] border-white flex items-center justify-center font-display font-extrabold text-lg">SOS</span>
          <span className="flex flex-col gap-1">
            <span className="text-base font-extrabold">Pedir ajuda</span>
            <span className="text-sm leading-[1.35]">Abre uma mensagem pronta com sua localização para você enviar aos seus contatos (até 3). {pais.iso === "BR" ? "Mostra polícia (190) e bombeiros (193)." : "Mostra os números de emergência do país onde você está."} Não substitui os serviços de emergência.</span>
          </span>
        </button>

        <div className="flex items-baseline justify-between gap-3 mt-1.5">
          <h2 className={h2Tela}>Contatos de emergência</h2>
          <span className="flex-none text-sm font-semibold text-sol-texto2">{contatos.length} de 3</span>
        </div>
        {contatos.length > 0 && (
          <ol className="m-0 p-0 list-none flex flex-col gap-2">
            {contatos.map((c, i) => (
              <li key={`${c.telefone}-${i}`} className={`${cartao} flex flex-col gap-1 py-2.5 pl-3.5 pr-1.5`}>
                <div className="flex items-center gap-3">
                  <span className={numero}>{i + 1}</span>
                  <span className="flex-1 min-w-0 flex flex-col">
                    <span className="text-base font-bold truncate">{c.nome}</span>
                    <span className="text-sm text-sol-texto2 break-words">{[c.parentesco, mascarar(c.telefone)].filter(Boolean).join(" · ")}</span>
                  </span>
                  <button type="button" aria-label={`Remover ${c.nome}`} onClick={() => setContatos(contatos.filter((_, j) => j !== i))} className="flex-none w-11 h-11 flex items-center justify-center text-sol-texto2">
                    <Trash2 size={18} />
                  </button>
                </div>
                <span className="pl-10 text-[13px] text-sol-texto2">Guardado só neste aparelho</span>
              </li>
            ))}
          </ol>
        )}
        {novo ? (
          <div className={`${cartao} flex flex-col gap-2.5 p-4`}>
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-sol-texto2">{contatos.length + 1}º contato</span>
              <span className="text-base font-extrabold leading-tight">Adicionar contato de emergência</span>
            </div>
            {([["nome", "Nome", "text"], ["telefone", "Telefone com DDD", "tel"], ["parentesco", "Parentesco (opcional)", "text"]] as const).map(([k, rot, tipo]) => (
              <label key={k} className="flex flex-col gap-1">
                <span className="text-[13px] font-bold">{rot}</span>
                <input type={tipo} value={novo[k]} onChange={(e) => setNovo({ ...novo, [k]: e.target.value })} className={campo} />
              </label>
            ))}
            {erroNovo && <span role="status" className="text-sm text-sol-sos">{erroNovo}</span>}
            <p className="m-0 px-3 py-2 rounded-xl bg-sol-claro text-sol-claro-texto text-[13px] leading-[1.4]">
              <strong className="block">Fica só no seu aparelho</strong>
              O contato não recebe aviso do cadastro e não precisa aceitar. Ele só recebe a mensagem se você enviar no SOS.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { setNovo(null); setErroNovo(null); }} className={btnSecundario}>Cancelar</button>
              <button type="button" onClick={salvarNovo} className={btnPrimario}>Salvar</button>
            </div>
          </div>
        ) : contatos.length < 3 ? (
          <button type="button" onClick={() => setNovo({ nome: "", telefone: "", parentesco: "" })} className={btnPrimario}>Adicionar contato</button>
        ) : null}
        <p className="m-0 text-xs leading-[1.4] text-sol-texto2">Até 3 pessoas de confiança. Os contatos ficam guardados neste celular.</p>

        <h2 className={`${h2Tela} mt-1.5`}>Mensagem de socorro</h2>
        {editandoMsg ? (
          <div className={`${cartao} flex flex-col gap-2 p-3`}>
            <textarea value={mensagem} onChange={(e) => setMensagem(e.target.value)} maxLength={300} aria-label="Mensagem de socorro" className="min-h-[96px] resize-none p-2 text-base leading-snug focus:outline-none" />
            <span className="text-xs leading-[1.4] text-sol-texto2">"[link]" vira o link da sua localização na hora do envio.</span>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setMensagem(padraoMsg)} className={btnSecundario}>Texto padrão</button>
              <button type="button" onClick={() => { gravar(CHAVE_MENSAGEM, mensagem); setEditandoMsg(false); }} className={btnPrimario}>Salvar</button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setEditandoMsg(true)} className={`${cartao} flex flex-col gap-1 px-3.5 pt-3.5 pb-1 text-left`}>
            <span className="text-sm leading-snug break-words">{mensagem}</span>
            <span className="flex items-center gap-1.5 min-h-[44px] text-[15px] font-bold text-sol-mar"><Pencil size={16} aria-hidden /> Editar mensagem de socorro</span>
          </button>
        )}

</div>
<div className="sol-col">
        <AvisoAppPrivado />
        <h2 className={`${h2Tela} mt-1.5`}>Tempo e alertas</h2>
        {chuva ? (
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-sol-atencao border-[1.5px] border-sol-atencao-borda text-sol-atencao-texto text-sm leading-snug">
            <CloudRain size={20} className="flex-none" />
            <span><strong>Chuva</strong> · {chuva.chuva}% de chance {chuva.data === hojeISO() ? "hoje" : "nos próximos dias"} em {atual?.destination}.{destinoNoBrasil ? " Em emergência, ligue 193 ou 199." : ""}<span className="block text-xs">Previsão do tempo, não é alerta oficial. Fonte: <a href="https://open-meteo.com" target="_blank" rel="noopener noreferrer" className="font-bold underline text-inherit">Open-Meteo (open-meteo.com)</a></span></span>
          </div>
        ) : (
          <p className={`${cartao} m-0 p-3.5 text-sm leading-snug text-sol-texto2`}>{atual ? `Sem previsão de chuva forte em ${atual.destination} nos próximos dias.` : "Os alertas aparecem quando você tem uma viagem marcada."}</p>
        )}
        {destinoFora ? (
          <p className="m-0 text-sm leading-snug text-sol-fundo">Os alertas oficiais de tempo severo que a Sol mostra são do INMET e valem só para o Brasil. Ainda não há alertas oficiais para este país.</p>
        ) : (
          <p className="m-0 text-sm leading-snug text-sol-fundo">
            Os alertas oficiais de tempo severo vêm do INMET e aparecem no Início, cada um com o link da fonte. Fonte:{" "}
            <a href={FONTE_INMET.url} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline">INMET ({FONTE_INMET.endereco})</a>
          </p>
        )}

        <h2 className={`${h2Tela} mt-1.5`}>Telefones úteis</h2>
        <EmergenciaOndeEstou pais={pais} tom="cartao" brasil={
          <>
            <div className="grid grid-cols-2 gap-2">
              {TELEFONES_BRASIL.map(([n, nomeTel]) => (
                <a key={n} href={`tel:${n}`} className={`${cartao} flex flex-col gap-0.5 px-3.5 py-3 text-sol-fundo no-underline`}>
                  <span className="font-display font-extrabold text-[22px] leading-none">{n}</span>
                  <span className="text-sm text-sol-texto2">{nomeTel}</span>
                </a>
              ))}
            </div>
            <p className="m-0 text-sm leading-snug text-sol-fundo">
              Números nacionais de emergência. Fonte:{" "}
              <a href={FONTE_TELEFONES.url} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline">Anatel ({FONTE_TELEFONES.endereco})</a>
            </p>
          </>
        } />
        <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2">
          A Sol e a Guia são um apoio informativo. Não prestam atendimento de emergência, não enviam socorro e não substituem a orientação de autoridades.
        </p>
</div>
</div>
      </div>
    </div>
  );
}

// Números de emergência do país onde a pessoa está (RA-SEG-05). No Brasil, o bloco de sempre (`brasil`); fora, os
// números do país, com o nome dele, e o "Apoio a brasileiros". Sem saber o país, a pessoa escolhe: os números do
// Brasil nunca aparecem por falta de opção. A troca de país acontece aqui mesmo, sem sair da tela (o SOS não se perde).
function EmergenciaOndeEstou({ pais, tom, brasil }: { pais: PaisAtual; tom: "sos" | "cartao"; brasil: ReactNode }) {
  const { atual } = useViagens();
  const [escolhendo, setEscolhendo] = useState(false);
  const [buscando, setBuscando] = useState(false);
  const [semPosicao, setSemPosicao] = useState(false);
  const usarPosicao = async () => {
    setBuscando(true); setSemPosicao(false);
    const ok = await pais.usarPosicao();
    setBuscando(false);
    if (!ok) setSemPosicao(true);
  };

  if (escolhendo) {
    const atalhos = ["BR", ...paisesDaViagem(atual?.destination)].filter((c, i, l) => l.indexOf(c) === i);
    return <EscolherPais rotulo="País onde você está" atalhos={atalhos} aoEscolher={(iso) => { pais.escolher(iso); setEscolhendo(false); }} aoFechar={() => setEscolhendo(false)} />;
  }
  if (!pais.iso) {
    return (
      <div className="flex flex-col gap-2.5 p-3.5 rounded-2xl bg-white border border-sol-linha">
        <strong className="text-base leading-tight">Em que país você está?</strong>
        <p className="m-0 text-sm leading-snug text-sol-texto2">
          {pais.conferindo ? "Conferindo onde você está... Se preferir, escolha agora." : "A Sol não sabe onde você está agora. Escolha o país para ver os números de emergência de lá."}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => pais.escolher("BR")} className={btnSecundario}>Estou no Brasil</button>
          <button type="button" onClick={() => setEscolhendo(true)} className={btnPrimario}>Escolher o país</button>
        </div>
        <button type="button" onClick={usarPosicao} disabled={buscando} className="flex items-center justify-center gap-1.5 min-h-[44px] text-sm font-bold text-sol-mar">
          <MapPin size={16} aria-hidden /> {buscando ? "Localizando..." : "Usar minha localização"}
        </button>
        {semPosicao && <span role="status" className="text-sm leading-snug text-sol-sos">Não deu para saber o país pela localização agora. Escolha o país.</span>}
      </div>
    );
  }
  const como = pais.origem === "posicao" ? "pela sua localização" : pais.origem === "viagem" ? "pelo destino da sua viagem de hoje" : "você escolheu";
  return (
    <>
      {pais.iso === "BR" ? brasil : (
        <>
          <strong className="text-base leading-tight">Emergência · {nomeDoPais(pais.iso)}</strong>
          <NumerosDoPais iso={pais.iso} tom={tom} />
          <ApoioBrasileiros />
        </>
      )}
      <p className="m-0 flex flex-wrap items-center gap-x-2 text-[13px] leading-snug text-sol-texto2">
        <span>País: <strong className="text-sol-fundo">{nomeDoPais(pais.iso)}</strong> ({como}).</span>
        <button type="button" onClick={() => setEscolhendo(true)} className="flex items-center min-h-[44px] font-bold text-sol-mar underline">Mudar país</button>
      </p>
    </>
  );
}

// No Brasil o SOS continua igual: polícia e bombeiros, com a Anatel como fonte
function BrasilNoSos() {
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <a href="tel:190" className={ligarEmergencia}><Phone size={18} aria-hidden /> Polícia 190</a>
        <a href="tel:193" className={ligarEmergencia}><Phone size={18} aria-hidden /> Bombeiros 193</a>
      </div>
      <p className="m-0 text-[13px] leading-snug text-sol-texto2">
        Números nacionais de emergência. Fonte:{" "}
        <a href={FONTE_TELEFONES.url} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline">Anatel ({FONTE_TELEFONES.endereco})</a>. A Sol é um aplicativo privado, não é órgão do governo.
      </p>
    </>
  );
}

// Aceite antes do primeiro uso do SOS (RA-SEG-02). Texto provisório do protótipo.
// Os números de emergência do país aparecem aqui mesmo, antes do aceite, e dá para ligar (critério 1).
// O texto não cita 190, 192 nem 193: fora do Brasil esses números não valem (critério 3).
const VERSAO_SOS = "sos-rascunho-1";

function AceiteSOS({ pais, aceitar, cancelar }: { pais: PaisAtual; aceitar: () => void; cancelar: () => void }) {
  return (
    <div className={fundoSos}>
      <div className="flex flex-col gap-4 px-6 pt-8">
        <span aria-hidden className="self-start w-16 h-16 rounded-full bg-sol-sos text-white flex items-center justify-center text-base font-extrabold">SOS</span>
        <h1 className="m-0 font-display font-extrabold text-2xl leading-[1.08]">Antes de usar o SOS</h1>
        <p className="m-0 text-[15px] leading-normal">O SOS abre uma mensagem pronta, com a sua localização, para você enviar aos seus contatos de emergência, e mostra os números de emergência do país onde você está. A Sol não presta atendimento de emergência nem envia socorro.</p>
        <p className="m-0 p-3.5 rounded-[14px] bg-white border border-[#F1CFCA] text-sm leading-[1.45]">
          Ao usar o SOS, você autoriza a Sol a preparar uma mensagem de socorro, com a sua localização atual, para os seus contatos de emergência. A Sol não é um serviço de emergência e não garante atendimento. Em risco, ligue primeiro para o número de emergência do país onde você está.
        </p>
        <div className="flex flex-col gap-2.5">
          <EmergenciaOndeEstou pais={pais} tom="sos" brasil={<BrasilNoSos />} />
        </div>
        <p className="m-0 text-xs text-sol-texto2">Regras completas nos <a href={paginaSol("termos")} target="_blank" rel="noopener noreferrer" className="inline-block py-3.5 font-bold text-sol-mar underline">Termos de Uso</a> (Segurança e SOS).</p>
        <div className="flex flex-col gap-2">
          <button type="button" onClick={aceitar} className="flex items-center justify-center min-h-[48px] px-4 rounded-[14px] bg-sol-sos text-white text-[15px] font-bold active:scale-[.98] transition-transform">Aceitar e ativar o SOS</button>
          <button type="button" onClick={cancelar} className="flex items-center justify-center min-h-[48px] px-4 text-[15px] font-bold text-sol-mar">Agora não</button>
          <p className="m-0 text-[13px] text-sol-texto2 text-center">Sem o aceite, os números de emergência continuam disponíveis.</p>
        </div>
      </div>
    </div>
  );
}

// SOS: segura 2 segundos, pega a localização e abre a mensagem pronta para cada contato
function TelaSOS({ pais, contatos, mensagem, fechar }: { pais: PaisAtual; contatos: Contato[]; mensagem: string; fechar: () => void }) {
  const [progresso, setProgresso] = useState(0);
  const [pronto, setPronto] = useState<string | null>(null); // mensagem final com o link
  const [buscando, setBuscando] = useState(false);
  const timer = useRef<number | null>(null);

  const soltar = () => { if (timer.current) { window.clearInterval(timer.current); timer.current = null; } if (!pronto && !buscando) setProgresso(0); };
  const segurar = () => {
    if (pronto || buscando) return;
    const inicio = Date.now();
    timer.current = window.setInterval(async () => {
      const p = Math.min(1, (Date.now() - inicio) / 2000);
      setProgresso(p);
      if (p >= 1) {
        soltar();
        setBuscando(true);
        const c = await posicaoAtual(8000, { ligar: true });
        const link = c ? `https://maps.google.com/?q=${c.lat.toFixed(6)},${c.lng.toFixed(6)}` : "(localização indisponível)";
        setPronto(mensagem.includes("[link]") ? mensagem.replace("[link]", link) : `${mensagem} ${link}`);
        setBuscando(false);
      }
    }, 50);
  };
  useEffect(() => () => soltar(), []); // eslint-disable-line react-hooks/exhaustive-deps

  const semContatos = <p className="m-0 text-sm leading-snug text-sol-texto2">Você ainda não tem contatos de emergência. Cadastre na tela de Segurança.</p>;

  return (
    <div className={fundoSos}>
      <div className="flex items-center justify-between gap-2 px-5 pt-6 pb-1">
        <h1 className="m-0 font-display font-extrabold text-2xl text-[#7A1A12]">SOS</h1>
        <button type="button" onClick={fechar} className="flex items-center min-h-[48px] px-1 text-base font-bold text-sol-fundo">Cancelar</button>
      </div>
      <div className="flex flex-col gap-3 px-5">
<div className="sol-duas">
<div className="sol-col">
        <p className="m-0 px-3.5 py-3 rounded-[14px] bg-white border border-[#F1CFCA] text-sm leading-[1.45]">O SOS abre uma mensagem pronta no WhatsApp ou no SMS do seu celular, com sua localização, para você enviar a até 3 contatos. O app não envia sozinho. A Sol não presta atendimento de emergência nem envia socorro.</p>

        {!pronto ? (
          <>
            <div className="relative self-center flex-none w-[212px] h-[212px]">
              <svg className="absolute inset-0 -rotate-90 pointer-events-none" viewBox="0 0 100 100" aria-hidden>
                <circle cx="50" cy="50" r="47" fill="none" stroke="#F1CFCA" strokeWidth="4" />
                <circle cx="50" cy="50" r="47" fill="none" stroke="#B42318" strokeWidth="4" strokeDasharray={`${progresso * 295} 295`} />
              </svg>
              <button
                type="button"
                onPointerDown={segurar}
                onPointerUp={soltar}
                onPointerLeave={soltar}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); segurar(); } }}
                onKeyUp={soltar}
                aria-label="Abrir mensagem de socorro. Segure por 2 segundos."
                className="absolute left-[18px] top-[18px] w-[176px] h-[176px] rounded-full bg-sol-sos text-white flex flex-col items-center justify-center gap-1.5 p-[18px] select-none touch-none"
              >
                <span className="text-base font-extrabold leading-[1.2] text-center">{buscando ? "Localizando..." : "Abrir mensagem de socorro"}</span>
                <span className="text-[13px] font-semibold">Segure por 2 segundos</span>
              </button>
            </div>
            <p className="m-0 text-center text-[13px] leading-[1.45] text-sol-texto2">Soltou antes? Nada é enviado e o anel volta a zero.</p>
          </>
        ) : (
          <>
            <Aviso tom="ok">Mensagem pronta. Toque em WhatsApp ou SMS: a mensagem abre pronta e você só confirma o envio. O app não envia sozinho.</Aviso>
            <div className="p-3.5 rounded-2xl bg-white border border-sol-linha text-sm leading-snug break-words"><MapPin size={16} className="inline mr-1 text-sol-sos" />{pronto}</div>
            {contatos.length === 0 ? semContatos : (
              contatos.map((c, i) => (
                <div key={i} className={`${cartao} flex flex-col gap-2 px-4 py-3.5`}>
                  <div className="flex items-center gap-3">
                    <span className={numero}>{i + 1}</span>
                    <span className="flex-1 min-w-0 text-[15px] font-bold truncate">{c.nome}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <a href={`https://wa.me/${internacional(c.telefone)}?text=${encodeURIComponent(pronto)}`} target="_blank" rel="noopener noreferrer" className={`${btnPrimario} !text-sm !px-2 no-underline`}>WhatsApp</a>
                    <a href={`sms:+${internacional(c.telefone)}?&body=${encodeURIComponent(pronto)}`} className={`${btnSecundario} !text-sm !px-2 no-underline`}>SMS</a>
                    <a href={`tel:+${internacional(c.telefone)}`} className={`${btnSecundario} !text-sm !px-2 no-underline`}>Ligar</a>
                  </div>
                </div>
              ))
            )}
          </>
        )}

</div>
<div className="sol-col">
        {/* Os números de emergência do país onde a pessoa está ficam logo abaixo do botão, antes da lista de contatos: aparecem sem rolar a tela */}
        <EmergenciaOndeEstou pais={pais} tom="sos" brasil={<BrasilNoSos />} />
        {!pronto && (
          <>
            <h2 className={`${h2Tela} mt-1 text-sol-texto2`}>Seus contatos, nesta ordem</h2>
            {contatos.length === 0 ? semContatos : (
              <ol className="m-0 p-0 list-none flex flex-col gap-2">
                {contatos.map((c, i) => (
                  <li key={i} className="flex items-center gap-3 px-3.5 py-3 rounded-[14px] bg-white border border-[#F1CFCA]">
                    <span className={numero}>{i + 1}</span>
                    <span className="flex-1 min-w-0 flex flex-col">
                      <span className="text-base font-bold truncate">{c.nome}</span>
                      {c.parentesco && <span className="text-[13px] text-sol-texto2 break-words">{c.parentesco}</span>}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </>
        )}
</div>
</div>
      </div>
    </div>
  );
}
