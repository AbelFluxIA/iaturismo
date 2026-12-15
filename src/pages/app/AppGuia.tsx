import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CalendarClock, Camera, Check, CloudRain, Compass, MapPin, MessageCircle, Plus, Search, UtensilsCrossed } from "lucide-react";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { semCompraNoApp } from "@/lib/loja";
import { useViagens } from "@/contexts/ViagensContext";
import { Aviso, Carregando, LinhaMenu, TituloSecao, btnPrimario, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import { ResumoViagens } from "@/components/app/ResumoViagens";
import PertoDeVoce from "@/components/app/PertoDeVoce";
import { ATALHOS_GUIA, situacaoDaGuia, type AtalhoGuia } from "@/lib/guia";
import { RespostaDaSol } from "@/pages/app/AppChat";
import { cidadeDoPonto, posicaoSePermitida } from "@/lib/geo";
import { hojeISO, nomeCurto } from "@/lib/roteiro";

// Aba Guia: com a Guia ativa, a tela da Guia (atalhos, números da pessoa e funcionalidades da viagem); sem ela, a oferta.
// A conversa é uma só e fica na aba Sol: os atalhos daqui abrem essa conversa.
const BENEFICIOS = [
  { Icon: MapPin, texto: "Mande sua localização e a Sol diz o que vale a pena por perto" },
  { Icon: Search, texto: "Confere na hora se um lugar ainda está aberto" },
  { Icon: CloudRain, texto: "Reorganiza o dia se o tempo mudar" },
  { Icon: CalendarClock, texto: "Avisa de eventos na cidade que combinam com você" },
  { Icon: UtensilsCrossed, texto: "\"Onde almoçar perto daqui?\" com a resposta na hora" },
  { Icon: Camera, texto: "Suas fotos viram um mural de memórias com comentários da Sol" },
];

const pilula = "flex-none flex items-center min-h-[44px] px-3.5 rounded-full border-[1.5px] text-[13px] font-bold no-underline";
const pilulaSolta = `${pilula} border-white/45 bg-white/10 text-white`;
const pilulaAtiva = `${pilula} border-sol-sun bg-sol-sun text-sol-fundo`;
const campoGuia = "w-full min-h-[48px] px-4 rounded-2xl border-[1.5px] border-sol-borda bg-sol-areia text-[15px] text-sol-fundo placeholder-sol-texto2 focus:outline-none focus:border-sol-mar";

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
        <div role="status" className="flex flex-col gap-1 p-3 rounded-2xl bg-sol-areia">
          <span className="text-[15px] font-bold break-words">{info!.nome}</span>
          <span className={`text-[15px] font-extrabold ${situacao.tom}`}>{situacao.texto}</span>
          {!d.fechadoDeVez && d.horarioHoje && <span className="text-[13px] text-sol-texto2">Hoje: {d.horarioHoje}</span>}
          {d.nota !== null && <span className="text-[13px] text-sol-texto2">Nota {d.nota.toFixed(1).replace(".", ",")}{d.avaliacoes ? ` (${d.avaliacoes} avaliações)` : ""}</span>}
          {d.mapsUrl && /^https:\/\//.test(d.mapsUrl) && <a href={d.mapsUrl} target="_blank" rel="noopener noreferrer" className="self-start min-h-[36px] flex items-center text-[13px] font-bold text-sol-mar">Abrir no Google Maps</a>}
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
  // Atalho de cima aberto: o painel dele aparece aqui mesmo, logo abaixo, sem sair da aba Guia
  const [aberto, setAberto] = useState<AtalhoGuia | null>(null);
  function abrir(chave: AtalhoGuia) {
    setAberto((atualAberto) => (atualAberto === chave ? null : chave));
    window.setTimeout(() => document.getElementById("guia-painel")?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 80);
  }
  return (
    <div data-tela="guia" className="flex flex-col pb-6">
      <header className="flex flex-col gap-3 px-5 pt-6 pb-4 bg-sol-fundo text-white min-[720px]:rounded-b-[22px]">
        <div className="flex items-center gap-3">
          <span className="flex-none w-11 h-11 rounded-2xl bg-sol-sun text-sol-fundo flex items-center justify-center"><Compass size={24} strokeWidth={2.2} /></span>
          <div className="flex-1 min-w-0 flex flex-col">
            <h1 className="m-0 font-display font-extrabold text-[24px] leading-tight">Guia</h1>
            <span className="text-[13px] font-semibold text-sol-azul-suave">Acompanha a sua viagem em tempo real</span>
            <span data-situacao-guia className="flex items-center gap-1.5 text-[13px] font-bold text-[#9BE8C0]">
              <span className="w-2 h-2 rounded-full bg-[#9BE8C0]" />{situacaoDaGuia(guia, (d) => formatarData(d))}
            </span>
          </div>
        </div>
        <nav aria-label="Atalhos da Guia" className="flex gap-2 overflow-x-auto no-scrollbar -mx-5 px-5">
          {ATALHOS_GUIA.map((a) => (
            <button key={a.chave} type="button" aria-expanded={aberto === a.chave} aria-controls="guia-painel" onClick={() => abrir(a.chave)} className={aberto === a.chave ? pilulaAtiva : pilulaSolta}>{a.rotulo}</button>
          ))}
          <Link to="/app/tradutor" className={pilulaSolta}>Tradutor</Link>
        </nav>
      </header>

      <div className="flex flex-col gap-3 px-5 pt-4">
        <div className="sol-duas">
          <div className="sol-col">
            <div id="guia-painel" className="scroll-mt-4 empty:hidden">
              {aberto === "perto" && <PertoDeVoce pedirAoAbrir />}
              {aberto === "aberto" && <EstaAberto />}
              {(aberto === "reorganizar" || aberto === "visitei") && <PerguntaNaGuia key={aberto} tipo={aberto} />}
            </div>
            <ResumoViagens />
          </div>
          <div className="sol-col">
            <TituloSecao>Na sua viagem</TituloSecao>
            <nav aria-label="Funcionalidades da Guia" className={`${cartao} flex flex-col overflow-hidden`}>
              <LinhaMenu to="/app/tradutor" titulo="Tradutor" detalhe="Fale ou escreva" />
              {atual && <LinhaMenu to="/app/hoje" titulo="Roteiro de hoje" detalhe={nomeCurto(atual.destination) || undefined} />}
              <LinhaMenu to="/app/tempo" titulo="Previsão do tempo" />
              <LinhaMenu to="/app/mural" titulo="Álbum de fotos" />
              <LinhaMenu to="/app/seguranca" titulo="Segurança e SOS" />
              <LinhaMenu to="/app/chat" titulo="Conversar com a Sol" />
            </nav>
            <Link to="/app/guia/comparar" className={`${btnSecundario} no-underline`}>Com e sem a Guia</Link>
            {!liberada && !semCompraNoApp(profile) && <Link to="/app/guia?renovar=1" className={`${btnSecundario} no-underline`}>Estender a Guia</Link>}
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
    if (isDemo) { setEstado({ carregando: false, erro: "No modo demonstração a Guia Sol não é ativada." }); return; }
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
    if (isDemo) { setEstado({ carregando: false, erro: "No modo demonstração a Guia Sol não é ativada." }); return; }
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

  return (
    <div className="flex flex-col gap-3 px-5 pt-7">
      <header className="flex items-center gap-2">
        <h1 className="flex-1 m-0 font-display font-extrabold text-[28px] tracking-tight">Guia</h1>
      </header>

      <section className="flex flex-col gap-2 p-5 rounded-[22px] bg-sol-fundo text-white">
        <span className="flex-none w-12 h-12 rounded-2xl bg-sol-sun text-sol-fundo flex items-center justify-center"><MessageCircle size={26} /></span>
        <h2 className="m-0 font-display font-extrabold text-2xl leading-tight">Uma guia do seu lado na viagem, em tempo real</h2>
        <p className="m-0 text-sm text-sol-azul-suave leading-snug">Especializada no seu roteiro e na sua cidade, do primeiro ao último dia. Também no WhatsApp.</p>
        <span className="mt-1 self-start px-3 py-1.5 rounded-full bg-sol-sun text-sol-fundo text-sm font-extrabold">{liberadaAte ? `Liberada até ${formatarData(liberadaAte)}` : semCompra ? "Acompanhamento na viagem" : `A partir de ${preco(regras?.guiaPrecoDia ?? 9.9)} por dia`}</span>
      </section>

      <ul className={`${cartao} m-0 p-0 list-none flex flex-col overflow-hidden`}>
        {BENEFICIOS.map(({ Icon, texto }) => (
          <li key={texto} className="flex items-center gap-3 min-h-[52px] px-4 py-2 border-b border-[#F0E9DD] last:border-b-0 text-[15px] leading-snug">
            <Icon size={20} className="flex-none text-sol-mar" />{texto}
          </li>
        ))}
      </ul>

      {liberadaAte && (
        <Aviso tom="ok">A Guia está liberada até <strong>{formatarData(liberadaAte)}</strong>. Você não paga nada e não precisa fazer nada para ativar.</Aviso>
      )}
      {ativa && guia?.ate && !liberadaAte && (
        <Aviso tom="ok">Sua Guia Sol está ativa até <strong>{formatarData(guia.ate)}</strong>. O que você comprar agora começa a valer depois desse dia.</Aviso>
      )}
      {!ativa && guia?.terminouEm && (
        <Aviso>Sua Guia Sol terminou em <strong>{formatarData(guia.terminouEm)}</strong>.{semCompra ? "" : " Você pode assinar de novo quando quiser."}</Aviso>
      )}

      {liberadaAte ? null : semViagem ? (
        <>
          <Aviso>A Guia Sol acompanha um roteiro seu. Para ativar, crie um roteiro primeiro.</Aviso>
          <Link to="/app/criar" className={`${btnPrimario} no-underline`}><Plus size={18} strokeWidth={2.4} /> Criar roteiro</Link>
        </>
      ) : semCompra ? (
        profile?.ofertas?.gratisDuranteTeste && !ativa ? (
          <button type="button" disabled={estado.carregando} onClick={ativar} className={btnPrimario}>
            <Check size={18} strokeWidth={2.6} /> Ativar no período grátis
          </button>
        ) : (
          <Aviso>No momento, a Guia Sol não pode ser ativada por este app.</Aviso>
        )
      ) : (
        <>
          <button type="button" disabled={estado.carregando} onClick={() => comprar("guia_dia")} className={`${btnPrimario} justify-between`}>
            <span>{ativa ? "Mais 1 dia de Guia Sol" : "Guia Sol por 1 dia"}</span><span className="font-extrabold">{preco(regras?.guiaPrecoDia ?? 9.9)}</span>
          </button>
          <button type="button" disabled={estado.carregando} onClick={() => comprar("guia_mes")} className={`${btnPrimario} !bg-sol-sun !text-sol-fundo justify-between`}>
            <span>{ativa ? "Mais 30 dias de Guia Sol" : "Guia Sol por 30 dias"}</span><span className="font-extrabold">{preco(regras?.guiaPrecoMes ?? 29.9)}</span>
          </button>
          <p className="m-0 text-xs text-sol-texto2 text-center">Pix na hora, direto aqui no app.</p>
          {profile?.ofertas?.gratisDuranteTeste && !ativa && (
            <button type="button" disabled={estado.carregando} onClick={ativar} className={btnSecundario}>
              <Check size={18} strokeWidth={2.6} /> Ativar no período grátis
            </button>
          )}
        </>
      )}
      {estado.erro && <p role="status" className="m-0 text-sm text-sol-sos">{estado.erro}</p>}

      {ativa && <Link to="/app/guia" className={`${btnSecundario} no-underline`}>Voltar para a Guia</Link>}
      <Link to="/app/guia/comparar" className={`${btnSecundario} no-underline`}>Com e sem a Guia Sol</Link>
      <Link to="/app/chat" className={`${btnSecundario} no-underline`}>
        <MessageCircle size={18} /> Conversar com a Sol
      </Link>
      <p className="m-0 text-xs text-sol-texto2 text-center">A conversa com a Sol para criar roteiros e tirar dúvidas continua livre.</p>
    </div>
  );
}
