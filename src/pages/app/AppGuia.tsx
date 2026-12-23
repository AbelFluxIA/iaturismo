import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CalendarClock, CalendarDays, Check, Clock, Compass, Languages, MapPin, MessageCircle, Plus, Search, type LucideIcon } from "lucide-react";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { semCompraNoApp } from "@/lib/loja";
import { useViagens } from "@/contexts/ViagensContext";
import { Aviso, Carregando, LinhaMenu, btnPrimario, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import { ResumoViagens } from "@/components/app/ResumoViagens";
import PertoDeVoce from "@/components/app/PertoDeVoce";
import { ATALHOS_GUIA, situacaoDaGuia, type AtalhoGuia } from "@/lib/guia";
import { RespostaDaSol } from "@/pages/app/AppChat";
import { cidadeDoPonto, posicaoSePermitida } from "@/lib/geo";
import { hojeISO, nomeCurto } from "@/lib/roteiro";
import { vozPossivel } from "@/lib/voz";

// Aba Guia: com a Guia ativa, a tela "Guia ao vivo" (atalhos, números da pessoa e funcionalidades da viagem); sem ela, a oferta.
// A conversa é uma só e fica na aba Sol: os atalhos daqui abrem essa conversa.
const BENEFICIOS = [
  "Conversa aprofundada com a Sol",
  "Conferir se está aberto, alerta de chuva forte e eventos na cidade",
  "O que tem por perto e reorganizar o dia",
  "Também no WhatsApp",
];

// "O que fazer agora": grade de 3 colunas, botões de 56 px com o ícone em cima do nome
const atalho = "flex flex-col items-center justify-center gap-1 min-h-[56px] px-1 py-1.5 rounded-[14px] border-[1.5px] text-xs font-bold leading-[1.15] text-center no-underline";
const atalhoSolto = `${atalho} border-sol-borda bg-white text-sol-fundo`;
const atalhoAberto = `${atalho} border-sol-mar bg-sol-claro text-sol-claro-texto`;
const ICONE_DO_ATALHO: Record<AtalhoGuia, LucideIcon> = { perto: MapPin, aberto: Clock, reorganizar: CalendarClock, visitei: Check };
const linkDoTopo = "flex items-center min-h-[44px] text-[13px] font-bold text-sol-mar no-underline";
const tituloBloco = "m-0 font-display font-bold text-[18px] leading-tight";
const campoGuia = "w-full min-h-[48px] px-4 rounded-2xl border-[1.5px] border-sol-borda bg-white text-[15px] text-sol-fundo placeholder-sol-texto2 focus:outline-none focus:border-sol-mar";

// "Está aberto?": confere o lugar no Google Maps na hora (nada fica guardado) e responde na própria tela da Guia
interface InfoDoLugar { fechadoDeVez: boolean; abertoAgora: boolean | null; horarioHoje: string | null; nota: number | null; avaliacoes: number | null; mapsUrl: string | null }
function EstaAberto() {
  const { token, isDemo } = useClientAuth();
  const { atual } = useViagens();
  const [lugar, setLugar] = useState("");
  const [estado, setEstado] = useState<"parado" | "buscando" | "pronto" | "nada">("parado");
  const [info, setInfo] = useState<{ nome: string; dados: InfoDoLugar } | null>(null);

  async function conferir() {
    const nome = lugar.trim();
    if (nome.length < 3 || estado === "buscando") return;
    if (isDemo) { setEstado("nada"); return; }
    setEstado("buscando"); setInfo(null);
    try {
      // A cidade ajuda o Google a achar o lugar certo: onde a pessoa está agora ou, sem a localização, a da viagem
      const pos = await Promise.race([posicaoSePermitida().catch(() => null), new Promise<null>((ok) => setTimeout(() => ok(null), 2500))]);
      const cidade = (pos ? await Promise.race([cidadeDoPonto(pos).catch(() => null), new Promise<null>((ok) => setTimeout(() => ok(null), 4000))]) : null) ?? atual?.destination ?? "";
      const r = await fetch(`${API_URL}/api/app/local-info?local=${encodeURIComponent(nome)}&cidade=${encodeURIComponent(cidade)}`, { headers: { Authorization: `Bearer ${token}` } });
      const d = r.status === 200 ? ((await r.json().catch(() => null)) as InfoDoLugar | null) : null;
      if (!d) { setEstado("nada"); return; }
      setInfo({ nome, dados: d }); setEstado("pronto");
    } catch { setEstado("nada"); }
  }

  const d = info?.dados;
  const situacao = !d ? null : d.fechadoDeVez ? { texto: "Fechou (não funciona mais)", tom: "text-sol-sos" } : d.abertoAgora === true ? { texto: "Aberto agora", tom: "text-sol-ok" } : d.abertoAgora === false ? { texto: "Fechado agora", tom: "text-sol-sos" } : { texto: "O Google Maps não informa o horário deste lugar", tom: "text-sol-texto2" };
  return (
    <section aria-label="Está aberto?" className={`${cartao} flex flex-col gap-2.5 p-4`}>
      <h2 className="m-0 text-[15px] font-extrabold">Está aberto?</h2>
      <form onSubmit={(e) => { e.preventDefault(); void conferir(); }} className="flex flex-col gap-2">
        <label htmlFor="guia-aberto" className="sr-only">Nome do lugar</label>
        <input id="guia-aberto" autoFocus value={lugar} onChange={(e) => { setLugar(e.target.value); if (estado !== "buscando") setEstado("parado"); }} placeholder="Nome do lugar (ex.: Mangai)" className={campoGuia} autoComplete="off" />
        <button type="submit" disabled={lugar.trim().length < 3 || estado === "buscando"} className={`${btnPrimario} disabled:opacity-50`}><Search size={18} /> {estado === "buscando" ? "Conferindo…" : "Conferir agora"}</button>
      </form>
      {estado === "pronto" && d && situacao && (
        <div role="status" className="flex flex-col gap-1 p-3 rounded-2xl bg-sol-painel">
          <span className="text-[15px] font-bold break-words">{info!.nome}</span>
          <span className={`text-[15px] font-extrabold ${situacao.tom}`}>{situacao.texto}</span>
          {!d.fechadoDeVez && d.horarioHoje && <span className="text-[13px] text-sol-texto2">Hoje: {d.horarioHoje}</span>}
          {d.nota !== null && <span className="text-[13px] text-sol-texto2">Nota {d.nota.toFixed(1).replace(".", ",")}{d.avaliacoes ? ` (${d.avaliacoes} avaliações)` : ""}</span>}
          {d.mapsUrl && /^https:\/\//.test(d.mapsUrl) && <a href={d.mapsUrl} target="_blank" rel="noopener noreferrer" className="self-start min-h-[44px] flex items-center text-[13px] font-bold text-sol-mar">Abrir no Google Maps</a>}
          <span className="text-xs text-sol-texto2">Horário do <strong>Google Maps</strong>, agora.</span>
        </div>
      )}
      {estado === "nada" && <p role="status" className="m-0 text-[13px] text-sol-texto2">Não consegui conferir esse lugar agora. Confira o nome (com a cidade, se for outra) e tente de novo.</p>}
    </section>
  );
}

// "Reorganizar o dia" e "Já visitei": a pessoa escreve aqui, a Sol responde aqui. A pergunta e a resposta também
// ficam na conversa com a Sol (aba Sol), que é uma só.
const PERGUNTAS = {
  reorganizar: { titulo: "Reorganizar o dia", campo: "O que mudou? (opcional): choveu, me atrasei…", botao: "Pedir à Sol", obrigatorio: false, montar: (v: string) => `Pode reorganizar o meu dia de hoje?${v ? ` ${v}` : ""}` },
  visitei: { titulo: "Já visitei", campo: "Nome do lugar que você visitou", botao: "Avisar a Sol", obrigatorio: true, montar: (v: string) => `Já visitei: ${v}` },
} as const;

function PerguntaNaGuia({ tipo }: { tipo: keyof typeof PERGUNTAS }) {
  const p = PERGUNTAS[tipo];
  const { token, isDemo, profile } = useClientAuth();
  const [valor, setValor] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [resposta, setResposta] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const semAceite = !!profile && !isDemo && !profile.consentimentos?.ia_terceiros?.aceito;
  // Reorganizar o dia só faz sentido com um roteiro valendo hoje
  const { atual } = useViagens();
  const hoje = hojeISO();
  const roteiroDeHoje = !!atual?.arrivalDate && !!atual.departureDate && atual.arrivalDate <= hoje && hoje <= atual.departureDate;
  if (tipo === "reorganizar" && !roteiroDeHoje) {
    return (
      <section aria-label={p.titulo} className={`${cartao} flex flex-col gap-2.5 p-4`}>
        <h2 className="m-0 text-[15px] font-extrabold">{p.titulo}</h2>
        <p role="status" className="m-0 text-[13px] leading-snug text-sol-texto2">
          {atual?.arrivalDate && atual.arrivalDate > hoje
            ? `Seu roteiro de ${nomeCurto(atual.destination) || "viagem"} começa em ${formatarData(atual.arrivalDate)}. No dia, a Sol reorganiza as paradas se o tempo mudar ou você se atrasar.`
            : "Você não tem roteiro para hoje. Com um roteiro em andamento, a Sol reorganiza as paradas do dia se o tempo mudar ou você se atrasar."}
        </p>
        <Link to={atual ? "/app/roteiro" : "/app/criar"} className={`${btnSecundario} no-underline`}>{atual ? "Ver meus roteiros" : "Criar roteiro"}</Link>
      </section>
    );
  }

  async function enviar() {
    const v = valor.trim().slice(0, 200);
    if (enviando || (p.obrigatorio && v.length < 2)) return;
    if (isDemo) { setErro("No modo demonstração a Sol não responde."); return; }
    setEnviando(true); setErro(null); setResposta(null);
    try {
      const posicao = await Promise.race([posicaoSePermitida().catch(() => null), new Promise<null>((ok) => setTimeout(() => ok(null), 2500))]);
      const r = await fetch(`${API_URL}/api/app/chat`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "X-Sol-IA": "1" }, body: JSON.stringify({ message: p.montar(v), ...(posicao ? { posicao } : {}) }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || typeof d.reply !== "string" || !d.reply.trim()) { setErro(typeof d.error === "string" ? d.error : "A Sol não conseguiu responder agora. Tente de novo."); return; }
      setResposta(d.reply); setValor("");
    } catch { setErro("Sem conexão agora. Confira sua internet e tente de novo."); }
    finally { setEnviando(false); }
  }

  return (
    <section aria-label={p.titulo} className={`${cartao} flex flex-col gap-2.5 p-4`}>
      <h2 className="m-0 text-[15px] font-extrabold">{p.titulo}</h2>
      {semAceite ? (
        <>
          <p className="m-0 text-[13px] text-sol-texto2">Para a Sol responder, falta você aceitar o uso de inteligência artificial na conversa.</p>
          <Link to="/app/chat" className={`${btnPrimario} no-underline`}>Ver e aceitar</Link>
        </>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); void enviar(); }} className="flex flex-col gap-2">
          <label htmlFor={`guia-${tipo}`} className="sr-only">{p.campo}</label>
          <input id={`guia-${tipo}`} autoFocus value={valor} onChange={(e) => setValor(e.target.value)} placeholder={p.campo} className={campoGuia} autoComplete="off" disabled={enviando} />
          <button type="submit" disabled={enviando || (p.obrigatorio && valor.trim().length < 2)} className={`${btnPrimario} disabled:opacity-50`}>{enviando ? "A Sol está respondendo…" : p.botao}</button>
        </form>
      )}
      {erro && <p role="status" className="m-0 text-[13px] text-sol-sos">{erro}</p>}
      {resposta && (
        <div role="status" className="flex flex-col gap-2">
          <RespostaDaSol texto={resposta} />
          <span className="text-xs text-sol-texto2">Também ficou na sua conversa com a Sol. <Link to="/app/chat" className="font-bold text-sol-mar">Abrir a conversa</Link></span>
        </div>
      )}
    </section>
  );
}

function TelaDaGuia() {
  const { profile } = useClientAuth();
  const { atual } = useViagens();
  const guia = profile?.guia;
  const liberada = !!guia?.liberadaAte && !(guia.ate && guia.ate > guia.liberadaAte);
  // Atalho aberto: o painel dele aparece aqui mesmo, logo abaixo da grade, sem sair da aba Guia
  const [aberto, setAberto] = useState<AtalhoGuia | null>(null);
  function abrir(chave: AtalhoGuia) {
    setAberto((atualAberto) => (atualAberto === chave ? null : chave));
    window.setTimeout(() => document.getElementById("guia-painel")?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 80);
  }
  return (
    // Fundo cinza até a barra de abas (no celular); no computador a tela fica no fundo branco das outras
    <div data-tela="guia" className="flex flex-col min-h-screen -mb-[calc(var(--sol-nav)+16px)] pb-[calc(var(--sol-nav)+40px)] bg-sol-painel min-[1024px]:bg-transparent">
      <header className="px-5 pt-6 pb-3.5 bg-white border-b border-sol-linha">
        <div className="flex items-center justify-between gap-2">
          <div className="flex-1 min-w-0 flex items-center gap-2.5">
            <span aria-hidden className="flex-none w-10 h-10 rounded-full bg-sol-fundo text-sol-sun flex items-center justify-center"><Compass size={22} strokeWidth={2.2} /></span>
            <div className="min-w-0 flex flex-col">
              <h1 className="m-0 font-display font-extrabold text-[22px] leading-tight">Guia ao vivo</h1>
              <span data-situacao-guia className="flex items-center gap-1.5 text-[13px] font-bold text-sol-ok">
                <span className="flex-none w-2 h-2 rounded-full bg-sol-ok" />{situacaoDaGuia(guia, (d) => formatarData(d))}
              </span>
              {!liberada && !semCompraNoApp(profile) && <Link to="/app/guia?renovar=1" className={`${linkDoTopo} self-start -mb-2`}>Estender a Guia</Link>}
            </div>
          </div>
          <Link to="/app/guia/comparar" className={`${linkDoTopo} flex-none`}>O que está incluído</Link>
        </div>
      </header>

      <div className="flex flex-col gap-3.5 px-4 pt-3.5">
        <div className="sol-duas">
          <div className="sol-col">
            <section aria-label="Ferramentas da Guia" className="flex flex-col gap-2">
              <h2 className={tituloBloco}>O que fazer agora</h2>
              <nav aria-label="Atalhos da Guia" className="grid grid-cols-3 gap-2">
                {ATALHOS_GUIA.map((a) => {
                  const Icone = ICONE_DO_ATALHO[a.chave];
                  return (
                    <button key={a.chave} type="button" aria-expanded={aberto === a.chave} aria-controls="guia-painel" onClick={() => abrir(a.chave)} className={aberto === a.chave ? atalhoAberto : atalhoSolto}>
                      <Icone size={18} strokeWidth={2.2} aria-hidden />{a.rotulo}
                    </button>
                  );
                })}
                <Link to="/app/tradutor" className={atalhoSolto}><Languages size={18} strokeWidth={2.2} aria-hidden />Tradutor</Link>
                {atual
                  ? <Link to="/app/hoje" className={atalhoSolto}><CalendarDays size={18} strokeWidth={2.2} aria-hidden />Roteiro de hoje</Link>
                  : <Link to="/app/chat" className={atalhoSolto}><MessageCircle size={18} strokeWidth={2.2} aria-hidden />Conversar com a Sol</Link>}
              </nav>
            </section>
            <div id="guia-painel" className="scroll-mt-4 empty:hidden">
              {aberto === "perto" && <PertoDeVoce pedirAoAbrir />}
              {aberto === "aberto" && <EstaAberto />}
              {(aberto === "reorganizar" || aberto === "visitei") && <PerguntaNaGuia key={aberto} tipo={aberto} />}
            </div>
            <ResumoViagens />
          </div>
          <div className="sol-col">
            <h2 className={tituloBloco}>Na sua viagem</h2>
            <nav aria-label="Funcionalidades da Guia" className={`${cartao} flex flex-col overflow-hidden`}>
              <LinhaMenu to="/app/tempo" titulo="Previsão do tempo" />
              <LinhaMenu to="/app/mural" titulo="Álbum de fotos" />
              <LinhaMenu to="/app/seguranca" titulo="Segurança e SOS" />
              {atual && <LinhaMenu to="/app/chat" titulo="Conversar com a Sol" />}
              {profile?.voz && vozPossivel() && <LinhaMenu to="/app/voz?de=guia" titulo="Conversar por voz" />}
            </nav>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AppGuia() {
  const { profile, profileLoading, token, isDemo, refreshProfile } = useClientAuth();
  const { viagens, atual } = useViagens();
  const navigate = useNavigate();
  const [estado, setEstado] = useState<{ carregando: boolean; pagar?: string; erro?: string }>({ carregando: false });
  // Plano marcado em "Escolha o plano"; começa no de 1 dia (o de menor valor)
  const [plano, setPlano] = useState<"guia_dia" | "guia_mes">("guia_dia");
  const [params] = useSearchParams();

  // "?renovar=1": quem está com a Guia ativa vê a oferta para comprar mais dias (soma no fim do prazo)
  const renovar = params.get("renovar") === "1";
  // Guia liberada para todo mundo: quem chegou aqui sem ela ligada só precisa atualizar o perfil (o servidor liga na hora)
  const liberadaAte = profile?.guia?.liberadaAte ?? null;
  const falta = !!liberadaAte && !!profile && !profile.hasCompanion && !isDemo;
  useEffect(() => { if (falta) void refreshProfile(); }, [falta]); // eslint-disable-line react-hooks/exhaustive-deps
  // No app baixado da loja não há compra: quem tem a Guia vai direto para a conversa
  const semCompra = semCompraNoApp(profile);
  if (profile?.hasCompanion && (!renovar || semCompra)) return <TelaDaGuia />;
  if ((profileLoading && !profile) || viagens === null) return <Carregando />;

  async function ativar() {
    if (isDemo) { setEstado({ carregando: false, erro: "No modo demonstração a Guia não é ativada." }); return; }
    setEstado({ carregando: true });
    try {
      const r = await fetch(`${API_URL}/api/app/guia`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ aceitar: true }),
      });
      if (r.status === 404) { navigate(`/app/chat?texto=${encodeURIComponent("Quero ativar a Sol Guia")}`); return; }
      const d = await r.json();
      if (d.resultado === "pagamento") {
        setEstado({ carregando: false, pagar: String(d.reply ?? "").match(/https?:\/\/\S+/)?.[0] });
        return;
      }
      await refreshProfile();
      navigate("/app/chat");
    } catch {
      setEstado({ carregando: false, erro: "Não consegui ativar agora. Confira a internet e tente de novo." });
    }
  }

  // Compra pela AbacatePay: cria a cobrança e abre a tela do Pix
  async function comprar(tipo: "guia_dia" | "guia_mes") {
    if (isDemo) { setEstado({ carregando: false, erro: "No modo demonstração a Guia não é ativada." }); return; }
    setEstado({ carregando: true });
    try {
      const r = await fetch(`${API_URL}/api/app/pagamento`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ tipo, dias: 1 }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ref) { setEstado({ carregando: false, erro: d.error ?? "Não consegui gerar o pagamento agora." }); return; }
      navigate(`/app/pagar/${d.ref}`);
    } catch {
      setEstado({ carregando: false, erro: "Sem conexão. Tente de novo." });
    }
  }
  const regras = profile?.regras;
  const preco = (v: number) => `R$ ${v.toFixed(2).replace(".", ",")}`;

  // RA-GUI-03: a Guia pede um roteiro gerado. Quem já tem roteiro (mesmo de viagem passada) pode renovar.
  const semViagem = !atual && !(viagens ?? []).length;
  const guia = profile?.guia;
  const ativa = !!profile?.hasCompanion;

  const planos = [
    { tipo: "guia_dia" as const, nome: ativa ? "Mais 1 dia de Guia" : "Guia por 1 dia", valor: regras?.guiaPrecoDia ?? 9.9 },
    { tipo: "guia_mes" as const, nome: ativa ? "Mais 30 dias de Guia" : "Guia por 30 dias", valor: regras?.guiaPrecoMes ?? 29.9 },
  ];
  const escolhido = planos.find((x) => x.tipo === plano) ?? planos[0];
  const selo = "relative self-start px-3 py-1.5 rounded-full bg-sol-sun text-sol-fundo text-sm font-extrabold";
  const linkDeBaixo = "flex items-center gap-1.5 min-h-[44px] text-sm font-bold text-sol-mar no-underline";

  return (
    <div className="flex flex-col gap-2.5 px-5 pt-7 pb-3">
      <header className="flex items-center justify-between gap-2">
        <h1 className="m-0 font-display font-extrabold text-[24px] tracking-[-0.02em]">Guia</h1>
        {!ativa && !liberadaAte && !guia?.terminouEm && <span className="flex-none px-2.5 py-1 rounded-full border-[1.5px] border-dashed border-sol-texto2 text-[13px] font-bold text-sol-texto2">Oferecida</span>}
      </header>

      <section className="relative overflow-hidden flex flex-col gap-3.5 p-5 rounded-2xl bg-sol-fundo text-white">
        <img src="/sol-mark.png" alt="" className="absolute right-4 top-4 w-16 h-16 object-contain" />
        <p className="relative m-0 pr-[72px] text-base leading-[1.45]">Uma guia na sua viagem, em tempo real.</p>
        {liberadaAte ? (
          <span className={selo}>{`Liberada até ${formatarData(liberadaAte)}`}</span>
        ) : semCompra ? (
          <span className={selo}>Acompanhamento na viagem</span>
        ) : (
          <div className="relative flex flex-wrap items-baseline gap-x-1.5">
            <span className="text-base text-sol-azul-suave">a partir de</span>
            <span className="font-display font-extrabold text-[40px] max-[374px]:text-[34px] leading-none tracking-[-0.02em]">{preco(regras?.guiaPrecoDia ?? 9.9)}</span>
            <span className="text-base text-sol-azul-suave">por dia</span>
          </div>
        )}
        <ul className="relative m-0 p-0 list-none flex flex-col gap-2 text-[15px] leading-snug">
          {BENEFICIOS.map((texto) => (
            <li key={texto} className="flex items-start gap-2.5"><Check size={18} strokeWidth={2.6} aria-hidden className="flex-none mt-0.5 text-sol-sun" />{texto}</li>
          ))}
        </ul>
        <Link to="/app/guia/comparar" className="relative self-start flex items-center min-h-[44px] -my-1.5 text-sm font-extrabold text-sol-sun">Ver o que muda com a Guia</Link>
      </section>

      {liberadaAte && (
        <Aviso tom="ok">A Guia está liberada até <strong>{formatarData(liberadaAte)}</strong>. Você não paga nada e não precisa fazer nada para ativar.</Aviso>
      )}
      {ativa && guia?.ate && !liberadaAte && (
        <Aviso tom="ok">Sua Guia está ativa até <strong>{formatarData(guia.ate)}</strong>. O que você comprar agora começa a valer depois desse dia.</Aviso>
      )}
      {!ativa && guia?.terminouEm && (
        <Aviso>Sua Guia terminou em <strong>{formatarData(guia.terminouEm)}</strong>.{semCompra ? "" : " Você pode assinar de novo quando quiser."}</Aviso>
      )}

      {liberadaAte ? null : semViagem ? (
        <>
          <Aviso>A Guia acompanha um roteiro seu. Para ativar, crie um roteiro primeiro.</Aviso>
          <Link to="/app/criar" className={`${btnPrimario} no-underline`}><Plus size={18} strokeWidth={2.4} /> Criar roteiro</Link>
        </>
      ) : semCompra ? (
        profile?.ofertas?.gratisDuranteTeste && !ativa ? (
          <button type="button" disabled={estado.carregando} onClick={ativar} className={btnPrimario}>
            <Check size={18} strokeWidth={2.6} /> Ativar sem cobrança
          </button>
        ) : (
          <Aviso>No momento, a Guia não pode ser ativada por este app.</Aviso>
        )
      ) : (
        <>
          <section aria-label="Plano" className="flex flex-col gap-2">
            <h2 className="m-0 mt-1 font-display font-bold text-[20px] leading-tight">Escolha o plano</h2>
            <div role="radiogroup" aria-label="Plano da Guia" className="grid grid-cols-2 gap-2">
              {planos.map((x) => (
                <button key={x.tipo} type="button" role="radio" aria-checked={plano === x.tipo} data-plano={x.tipo} disabled={estado.carregando} onClick={() => setPlano(x.tipo)}
                  className={`flex flex-col items-start justify-center gap-0.5 min-h-[72px] px-3 py-2.5 rounded-[14px] border-2 text-left text-sol-fundo ${plano === x.tipo ? "border-sol-mar bg-sol-claro" : "border-sol-borda bg-white"}`}>
                  <span className="text-[13px] font-bold leading-tight">{x.nome}</span>
                  <span className="font-display font-extrabold text-[22px] leading-tight">{preco(x.valor)}</span>
                </button>
              ))}
            </div>
          </section>
          <section aria-label="Total" className={`${cartao} flex items-baseline justify-between gap-3 px-4 py-3`}>
            <span className="text-base font-bold">Total</span>
            <span data-total-guia className="font-display font-extrabold text-[24px] leading-tight">{preco(escolhido.valor)}</span>
          </section>
          <button type="button" disabled={estado.carregando} onClick={() => comprar(plano)} className={`${btnPrimario} mt-1`}>{ativa ? "Estender a Guia" : "Ativar a Guia"}</button>
          <p className="m-0 text-[13px] leading-snug text-sol-texto2 text-center">Pix na hora, direto aqui no app.</p>
          {profile?.ofertas?.gratisDuranteTeste && !ativa && (
            <button type="button" disabled={estado.carregando} onClick={ativar} className={btnSecundario}>
              <Check size={18} strokeWidth={2.6} /> Ativar com desconto: R$ 0,00
            </button>
          )}
        </>
      )}
      {estado.erro && <p role="status" className="m-0 text-sm text-sol-sos">{estado.erro}</p>}

      <div className="flex flex-wrap items-center justify-center gap-x-6">
        {ativa && <Link to="/app/guia" className={linkDeBaixo}>Voltar para a Guia</Link>}
        <Link to="/app/chat" className={linkDeBaixo}><MessageCircle size={16} aria-hidden /> Conversar com a Sol</Link>
      </div>
      <p className="m-0 text-xs text-sol-texto2 text-center">A conversa com a Sol para criar roteiros e tirar dúvidas continua livre.</p>
    </div>
  );
}
