import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AudioLines, Mic, MicOff, X } from "lucide-react";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { Carregando, H1, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { RespostaDaSol, botoesValidos } from "@/pages/app/AppChat";
import { posicaoSePermitida } from "@/lib/geo";
import { semCompraNoApp } from "@/lib/loja";
import {
  ConversaPorVoz, lerSituacaoDaVoz, marcarVozExplicada, vozJaExplicada, vozPossivel,
  type BotaoDaVoz, type EstadoDaVoz, type SituacaoDaVoz,
} from "@/lib/voz";

// V2 · VOZ: conversa por voz em tempo real com a Sol (telas V2_VozMicrofone, V2_VozOuvindo, V2_VozRespondendo,
// V2_VozSensivel, V2_VozLimite e V2_VozIndisponivel do protótipo). A pessoa fala, a Sol responde falando e dá para
// interromper. O que é dito aparece escrito e fica no histórico da conversa. Sem a Guia: 2 minutos por mês (D-555);
// com a Guia: uso justo por dia. Sair da tela ou bloquear o celular encerra a escuta (RA-VOZ-06).
type Tela = "carregando" | "explicar" | "negado" | "conversa" | "tocar" | "limite" | "indisponivel" | "encerrada" | "desligada";
type Limite = "mes" | "dia" | "sessoes";
interface Vez { quem: "voce" | "sol" | "resposta"; texto: string; botoes?: BotaoDaVoz[] }

const ESTADOS: Record<EstadoDaVoz, string> = { conectando: "Conectando...", ouvindo: "Ouvindo", falando: "A Sol está falando", pensando: "A Sol está vendo", mudo: "Microfone desligado" };
const BARRAS = [10, 18, 30, 44, 26, 38, 52, 34, 22, 40, 28, 16, 30, 46, 24, 12];
const minutos = (seg: number) => { const m = Math.floor(seg / 60), s = seg % 60; return m ? `${m} min${s ? ` ${s} s` : ""}` : `${s} s`; };
const ENCERRADA: Record<string, string> = {
  silencio: "A conversa por voz foi encerrada porque ficou em silêncio.",
  sessao: "Cada conversa por voz vai até 10 minutos. Toque em “Falar de novo” para continuar.",
  tempo: "Cada conversa por voz vai até 10 minutos. Toque em “Falar de novo” para continuar.",
  outra: "A conversa por voz foi aberta em outra janela ou outro aparelho.",
  login: "Entre de novo na sua conta para usar a conversa por voz.",
  ia_terceiros: "Para usar a conversa por voz, aceite a IA de terceiros em Perfil.",
};

export default function AppVoz() {
  const { token, profile, isDemo } = useClientAuth();
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const voltar = params.get("de") === "guia" ? "/app/guia" : "/app/chat";
  const [tela, setTela] = useState<Tela>("carregando");
  const [situacao, setSituacao] = useState<SituacaoDaVoz | null>(null);
  const [limite, setLimite] = useState<Limite>("mes");
  const [motivoFim, setMotivoFim] = useState("");
  const [estado, setEstado] = useState<EstadoDaVoz>("conectando");
  const [vezes, setVezes] = useState<Vez[]>([]);
  const [nivel, setNivel] = useState(0);
  const [mudo, setMudo] = useState(false);
  const [silencio, setSilencio] = useState(false);
  const [restante, setRestante] = useState<number | null>(null);
  const [comGuia, setComGuia] = useState(false);
  const conversa = useRef<ConversaPorVoz | null>(null);
  const aberta = useRef<"voce" | "sol" | null>(null); // a última fala ainda está chegando
  const fimDaLista = useRef<HTMLDivElement>(null);

  // Junta o pedaço de fala à última linha de quem está falando, ou abre uma linha nova
  const juntar = useCallback((quem: "voce" | "sol", pedaco: string) => {
    if (!pedaco) return;
    setVezes((v) => {
      // A resposta completa pode chegar no meio da fala: a frase continua na mesma linha, acima do cartão
      let i = v.length - 1;
      while (i >= 0 && v[i].quem === "resposta") i--;
      if (i >= 0 && v[i].quem === quem && aberta.current === quem) return v.map((x, j) => (j === i ? { ...x, texto: x.texto + pedaco } : x));
      aberta.current = quem;
      return [...v, { quem, texto: pedaco.trimStart() }];
    });
    if (quem === "voce") setSilencio(false);
  }, []);

  const terminou = useCallback((motivo: string) => {
    conversa.current = null;
    if (motivo === "fim" || motivo === "saiu") { navegar(voltar, { replace: true }); return; }
    if (motivo === "mes" || motivo === "dia" || motivo === "sessoes") {
      setLimite(motivo);
      if (token) void lerSituacaoDaVoz(API_URL, token).then((s) => s && setSituacao(s));
      setTela("limite"); return;
    }
    if (motivo === "indisponivel" || motivo === "falha") { setTela("indisponivel"); return; }
    setMotivoFim(motivo); setTela("encerrada");
  }, [navegar, voltar, token]);

  const comecar = useCallback(async (noToque: boolean) => {
    if (!token) return;
    const c = new ConversaPorVoz({
      estado: setEstado,
      pronto: (d) => { setRestante(d.restanteSeg); setComGuia(d.comGuia); },
      voce: (p) => juntar("voce", p),
      sol: (p) => juntar("sol", p),
      resposta: (texto, botoes) => setVezes((v) => [...v, { quem: "resposta", texto, botoes }]),
      fimDaVez: () => { aberta.current = null; },
      silencio: () => setSilencio(true),
      restante: (seg) => setRestante(seg),
      nivel: setNivel,
      fim: (motivo) => terminou(motivo),
    });
    const r = await c.abrirMicrofone();
    if (r === "negado") { setTela("negado"); return; }
    if (r === "sem_suporte") { setTela("indisponivel"); return; }
    marcarVozExplicada();
    conversa.current = c;
    setVezes([]); setSilencio(false); setMudo(false); aberta.current = null;
    // Fora de um toque o iPhone pode segurar o som: aí a tela pede um toque para começar
    if (!c.rodando && !noToque) { setTela("tocar"); return; }
    setTela("conversa");
    const posicao = await posicaoSePermitida().catch(() => null);
    await c.conectar(token, "pt", posicao).catch(() => terminou("indisponivel"));
  }, [token, juntar, terminou]);

  // Ao abrir: confere se a voz está liberada e quanto tempo sobra
  useEffect(() => {
    if (!profile || !token) return;
    if (isDemo || !profile.voz) { setTela("desligada"); return; }
    let vivo = true;
    void lerSituacaoDaVoz(API_URL, token).then((s) => {
      if (!vivo) return;
      setSituacao(s); setComGuia(!!s?.comGuia);
      if (!s) { setTela("indisponivel"); return; }
      if (!s.disponivel) { setLimite(s.periodo === "dia" ? "dia" : "mes"); setTela(s.motivo === "desligada" ? "desligada" : "limite"); return; }
      if (!vozPossivel()) { setTela("indisponivel"); return; }
      if (!vozJaExplicada()) { setTela("explicar"); return; }
      void comecar(false);
    });
    return () => { vivo = false; };
  }, [profile?.voz, token]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sair da tela, trocar de app ou bloquear o celular encerra a escuta (RA-VOZ-06, VOZ-01 critério 9)
  useEffect(() => {
    const sair = () => { if (document.visibilityState === "hidden") conversa.current?.encerrar("saiu"); };
    const fechar = () => conversa.current?.encerrar("saiu");
    document.addEventListener("visibilitychange", sair);
    window.addEventListener("pagehide", fechar);
    return () => { document.removeEventListener("visibilitychange", sair); window.removeEventListener("pagehide", fechar); conversa.current?.encerrar("saiu"); };
  }, []);

  // O tempo que sobra anda sozinho entre um aviso e outro do servidor
  useEffect(() => {
    if (tela !== "conversa" || restante === null) return;
    const id = window.setInterval(() => setRestante((r) => (r === null ? r : Math.max(0, r - 1))), 1000);
    return () => window.clearInterval(id);
  }, [tela, restante === null]); // eslint-disable-line react-hooks/exhaustive-deps

  const ultimaFala = vezes[vezes.length - 1]?.texto;
  useEffect(() => { fimDaLista.current?.scrollIntoView({ block: "end", behavior: "smooth" }); }, [vezes.length, ultimaFala]);

  function tocarBotao(b: BotaoDaVoz) {
    if (b.tela) { conversa.current?.encerrar("saiu"); navegar(b.tela); return; }
    conversa.current?.dizer(b.texto);
  }

  const minutosGratis = Math.round((situacao && !situacao.comGuia ? situacao.limiteSeg : 120) / 60);
  const mensagensDia = profile?.regras?.chatMensagensDia ?? 30;

  if (tela === "carregando") return <Carregando />;

  // ── Conversa (ouvindo / falando) ──
  if (tela === "conversa" || tela === "tocar") {
    const falando = estado === "falando";
    return (
      <div className="min-h-[100dvh] flex flex-col bg-sol-fundo text-white font-corpo" data-voz-tela={estado}>
        <h1 className="sr-only">Conversa por voz com a Sol</h1>
        <div className="flex items-center justify-between px-4 pt-[max(16px,env(safe-area-inset-top))] pb-2">
          <button type="button" aria-label="Encerrar e voltar à conversa escrita" onClick={() => conversa.current ? conversa.current.encerrar("fim") : navegar(voltar)} className="flex items-center justify-center w-11 h-11 text-white"><X size={24} aria-hidden /></button>
          <span role="status" className="text-[13px] font-extrabold px-3 py-1.5 rounded-full bg-white/10">{tela === "tocar" ? "Pronta" : ESTADOS[estado]}</span>
          <Link to="/app/seguranca" aria-label="SOS: abrir opções de ajuda" className="flex items-center justify-center min-w-[56px] h-11 px-3 rounded-full bg-sol-sos text-white text-[15px] font-extrabold no-underline">SOS</Link>
        </div>
        <div className="flex-1 min-h-0 flex flex-col gap-3.5 px-5 pb-[max(16px,env(safe-area-inset-bottom))]">
          <div className="flex flex-col items-center gap-3 pt-3">
            <div className="w-[150px] h-[150px] rounded-full bg-sol-sun/20 flex items-center justify-center">
              <div className={`w-[104px] h-[104px] rounded-full bg-sol-sun text-sol-fundo flex items-center justify-center ${falando ? "animate-pulse" : ""}`}>
                {estado === "mudo" ? <MicOff size={40} aria-hidden /> : falando ? <AudioLines size={42} aria-hidden /> : <Mic size={40} aria-hidden />}
              </div>
            </div>
            <span aria-hidden className="flex items-center justify-center gap-[5px] h-[52px]">
              {BARRAS.map((h, i) => (
                <span key={i} className={`w-[5px] rounded-[3px] bg-sol-sun transition-[height] duration-100 ${falando ? "animate-pulse" : ""}`}
                  style={{ height: `${Math.max(6, Math.round(h * (falando ? 0.8 : estado === "ouvindo" ? 0.2 + nivel * 0.8 : 0.15)))}px` }} />
              ))}
            </span>
          </div>

          {tela === "tocar" ? (
            <div className="flex flex-col gap-3 mt-2">
              <p className="m-0 text-[15px] leading-snug text-sol-claro">Toque para começar a conversar com a Sol.</p>
              <button type="button" className={btnPrimario} onClick={async () => { const c = conversa.current; if (!c) return; if (await c.retomar()) { setTela("conversa"); const p = await posicaoSePermitida().catch(() => null); await c.conectar(token!, "pt", p).catch(() => terminou("indisponivel")); } else terminou("indisponivel"); }}>Começar a falar</button>
            </div>
          ) : (
            <>
              <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3" aria-live="polite">
                {vezes.length === 0 && (
                  <p className="m-0 text-[15px] leading-snug text-sol-claro">{estado === "conectando" ? "Ligando a conversa por voz..." : "Pode falar. A Sol responde quando você parar de falar. Sem falar por 30 segundos, ela pergunta se você continua."}</p>
                )}
                {vezes.map((v, i) => v.quem === "resposta" ? (
                  <div key={i} data-voz-resposta className="flex flex-col gap-2 text-sol-fundo">
                    <RespostaDaSol texto={v.texto} />
                    {botoesValidos(v.botoes ?? [], 4).length > 0 && (
                      <div role="group" aria-label="Botões prontos" className="flex flex-wrap gap-1.5">
                        {botoesValidos(v.botoes ?? [], 4).map((b) => (
                          <button key={b.texto} type="button" onClick={() => tocarBotao(b)} className="min-h-[44px] px-3 rounded-full border-[1.5px] border-white/40 bg-white/10 text-white text-[13px] font-bold">{b.texto}</button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div key={i} className="flex flex-col gap-0.5">
                    <span className="text-xs font-extrabold text-sol-sun">{v.quem === "voce" ? "Você" : "Sol"}</span>
                    <span className="text-base leading-[1.45] text-white">{v.texto}</span>
                  </div>
                ))}
                <div ref={fimDaLista} />
              </div>
              {silencio && (
                <button type="button" className={btnPrimario} onClick={() => { conversa.current?.continuar(); setSilencio(false); }}>Continuar a conversa</button>
              )}
              {falando && <p className="m-0 text-[13px] text-sol-claro">Fale por cima para interromper: a Sol para e ouve.</p>}
              <div className="grid grid-cols-2 gap-2.5 mt-1">
                <button type="button" aria-pressed={mudo} onClick={() => { const n = !mudo; setMudo(n); conversa.current?.silenciar(n); }} className="flex items-center justify-center gap-2 min-h-[52px] rounded-full bg-white/10 text-white text-[15px] font-bold">
                  {mudo ? <Mic size={18} aria-hidden /> : <MicOff size={18} aria-hidden />} {mudo ? "Ligar microfone" : "Silenciar microfone"}
                </button>
                <button type="button" onClick={() => conversa.current ? conversa.current.encerrar("fim") : navegar(voltar)} className="flex items-center justify-center min-h-[52px] rounded-full bg-white text-sol-fundo text-[15px] font-extrabold">Encerrar</button>
              </div>
              <p className="m-0 text-center text-xs text-sol-claro" data-voz-tempo>
                {comGuia ? `Conversa por voz da Guia · uso justo${restante !== null && restante < 300 ? ` · restam ${minutos(restante)}` : ""}` : restante !== null ? `Restam ${minutos(restante)} de voz neste mês` : ""}
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  // ── Telas claras: explicar o microfone, limite, indisponível, encerrada ──
  return (
    <div className="min-h-[100dvh] flex flex-col bg-white font-corpo text-sol-fundo" data-voz-tela={tela}>
      <TopBar title="Conversa por voz" back={voltar} />
      <div className="flex flex-col gap-3 px-5 pb-[max(20px,env(safe-area-inset-bottom))]">
        {tela === "explicar" && (
          <>
            <H1>Conversar por voz com a Sol</H1>
            <p className="m-0 text-[15px] leading-snug text-sol-texto2">Você fala, a Sol responde falando, e dá para interromper a qualquer momento. Tudo aparece também escrito e fica no histórico da conversa.</p>
            <div className={`${cartao} flex flex-col gap-1.5 px-4 py-3.5`}>
              <strong className="text-[15px]">Por que o microfone?</strong>
              <span className="text-sm leading-snug">Só para ouvir você enquanto a tela de voz está aberta. Sair da tela ou bloquear o celular encerra a escuta.</span>
            </div>
            <p className="m-0 text-[13px] leading-snug text-sol-texto2">O áudio vai ao serviço de voz do Google só para transcrever e responder, sem seu nome, telefone, e-mail ou CPF. A Sol não guarda o áudio: fica só o texto, no histórico da conversa.</p>
            {situacao && !situacao.comGuia && <p className="m-0 text-[13px] leading-snug text-sol-texto2">Sem a Guia, você tem {minutosGratis} minutos de conversa por voz por mês.</p>}
            <div className="grid grid-cols-2 gap-2 mt-1">
              <button type="button" className={btnSecundario} onClick={() => navegar(voltar)}>Agora não</button>
              <button type="button" className={btnPrimario} onClick={() => void comecar(true)}>Permitir</button>
            </div>
            <p className="m-0 text-xs leading-snug text-sol-texto2">Se você negar: “Sem o microfone, a conversa por voz não funciona.” A conversa escrita continua igual.</p>
          </>
        )}
        {tela === "negado" && (
          <>
            <H1>Sem o microfone, a conversa por voz não funciona</H1>
            <p className="m-0 text-[15px] leading-snug text-sol-texto2">A conversa escrita continua igual. Para usar a voz depois, libere o microfone para o app nas configurações do celular.</p>
            <Link to={voltar} className={`${btnPrimario} no-underline`}>Voltar para a conversa</Link>
          </>
        )}
        {tela === "limite" && (
          <>
            <H1>{limite === "dia" ? "O tempo de voz de hoje acabou" : limite === "sessoes" ? "Muitas conversas por voz hoje" : `Os ${minutosGratis} minutos de voz deste mês acabaram`}</H1>
            <p className="m-0 text-[15px] leading-snug text-sol-texto2">
              {limite === "dia" ? `Com a Guia, a conversa por voz tem uso justo: até ${Math.round((situacao?.limiteSeg ?? 1800) / 60)} minutos por dia. Amanhã ela volta. A conversa escrita continua normal.`
                : limite === "sessoes" ? "Por hoje, continue pela conversa escrita. Amanhã a voz volta."
                : `Sem a Guia, você tem ${minutosGratis} minutos de conversa por voz por mês. Eles voltam no dia 1º. A conversa escrita continua, com áudio e foto, dentro das ${mensagensDia} mensagens do dia.`}
            </p>
            {limite === "mes" && (
              <div className={`${cartao} flex flex-col`}>
                <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-sol-linha"><span className="text-[15px] font-bold">Conversa escrita</span><span className="text-sm text-sol-texto2">{mensagensDia} mensagens por dia</span></div>
                <div className="flex items-center justify-between gap-3 px-4 py-3"><span className="text-[15px] font-bold">Conversa por voz</span><span className="text-sm text-sol-texto2">Com a Guia · uso justo</span></div>
              </div>
            )}
            {limite === "mes" && !semCompraNoApp(profile) && <Link to="/app/guia" className={`${btnPrimario} no-underline`}>Conhecer a Guia</Link>}
            <Link to="/app/chat" className={`${limite === "mes" && !semCompraNoApp(profile) ? btnSecundario : btnPrimario} no-underline`}>Continuar escrevendo</Link>
          </>
        )}
        {tela === "indisponivel" && (
          <>
            <H1>A conversa por voz está indisponível agora.</H1>
            <p className="m-0 text-[15px] leading-snug text-sol-texto2">{vozPossivel() ? "Pode ser a internet ou o serviço de voz. Você continua na conversa escrita." : "Este celular não deixa usar a voz pelo app. Você continua na conversa escrita."}</p>
            {vozPossivel() && <button type="button" className={btnPrimario} onClick={() => void comecar(true)}>Tentar de novo</button>}
            <Link to={voltar} className={`${vozPossivel() ? btnSecundario : btnPrimario} no-underline`}>Escrever</Link>
          </>
        )}
        {tela === "encerrada" && (
          <>
            <H1>Conversa por voz encerrada</H1>
            <p className="m-0 text-[15px] leading-snug text-sol-texto2">{ENCERRADA[motivoFim] ?? "A conversa por voz terminou."} O que foi dito está no histórico da conversa.</p>
            {motivoFim === "ia_terceiros" ? <Link to="/app/perfil" className={`${btnPrimario} no-underline`}>Abrir o Perfil</Link>
              : motivoFim !== "login" && <button type="button" className={btnPrimario} onClick={() => void comecar(true)}>Falar de novo</button>}
            <Link to={voltar} className={`${btnSecundario} no-underline`}>Voltar para a conversa</Link>
          </>
        )}
        {tela === "desligada" && (
          <>
            <H1>A conversa por voz ainda não está liberada</H1>
            <p className="m-0 text-[15px] leading-snug text-sol-texto2">Por enquanto, converse com a Sol por escrito ou mande um áudio na conversa.</p>
            <Link to={voltar} className={`${btnPrimario} no-underline`}>Voltar para a conversa</Link>
          </>
        )}
      </div>
    </div>
  );
}
