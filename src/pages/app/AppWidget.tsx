import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CalendarDays, Check, Droplet, MapPin, Signpost, Sun } from "lucide-react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { useFeitas, useRoteiro, useViagens } from "@/contexts/ViagensContext";
import { useAlbum } from "@/components/app/Album";
import { Aviso, TituloSecao, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { Interruptor, nota } from "@/pages/app/AppCriadorPecas";
import { geocode, tempoAgora } from "@/lib/geo";
import { plataforma } from "@/lib/nativo";
import { parseItinerary, situacao } from "@/lib/roteiro";
import {
  WIDGET_MUDOU, alertaSeveroDosAvisos, aoTocarNoWidget, apagarFotosDoWidget, atualizarWidget, avisosEmMaosDoWidget, buscarEventosProximos, cidadeCurta,
  cidadeParaOWidget, contaDeMenor, coordAproximada, eventosGuardados, eventosParaOWidget, gravarConfigDoWidget, lerConfigDoWidget, montarDadosDoWidget,
  sincronizarFotosDoWidget, temWidget, tempoParaOWidget, ultimoDoWidget, widgetDisponivel, type ConfigDoWidget, type FotoDoWidget, type TempoDoWidget,
} from "@/lib/widget";

// V2 · WID: Widget da Sol na tela inicial do celular (telas V2_Widgets e V2_WidgetConfig do protótipo).
// Uma página com duas telas, escolhidas pelo endereço (?tela=), como nas outras páginas da v2:
//   /app/v2/widget                  "Widget da Sol": o que ele mostra, como colocar na tela inicial e os estados
//   /app/v2/widget?tela=configurar  "Configurar widget": ligar e desligar os blocos e escolher as viagens das fotos
// O widget existe nos apps de Android e de iPhone. No navegador a página diz isso com clareza.
// A tela "Adicionar widget" (RA-WID-22) fica em AppWidgetAdicionar.tsx e reaproveita os desenhos daqui.
// No iPhone (iOS 16 em diante) o widget "Tempo" também vai na tela de bloqueio (RA-WID-21 e 23).
//
// Este arquivo também traz o WidgetDaSol: peça sem tela, montada no layout do app, que mantém o widget
// do celular em dia com o que o app já tem (tempo, próxima viagem, paradas de hoje, eventos próximos, alerta
// severo, fotos).

const TELA_SOBRE = "/app/v2/widget";
const TELA_CONFIGURAR = "/app/v2/widget?tela=configurar";
const TELA_ADICIONAR = "/app/v2/widget/adicionar?de=widget";
const NO_IPHONE = plataforma === "ios";
// A tela de bloqueio só tem widget no iPhone (o Android não tem equivalente, RA-WID-21): no app para Android
// essa parte nem aparece. No navegador ela aparece como as outras, só para a pessoa conhecer.
const COM_BLOQUEIO = plataforma !== "android";
// iPhone montado sem a extensão do widget: a tela diz que ele ainda vai chegar
// Setas das fotos: no Android sempre; no iPhone, do iOS 17 em diante (antes disso o sistema não deixa botão no widget)
const SETAS = NO_IPHONE
  ? "No iPhone com iOS 17 ou mais novo, as setas trocam a foto sem abrir o app. Nos anteriores, a foto troca sozinha, de meia em meia hora."
  : "As setas trocam a foto sem abrir o app.";
const SO_ANDROID = NO_IPHONE && !widgetDisponivel
  ? "No iPhone, o widget chega numa próxima versão do app. No app para Android ele já existe."
  : "O widget existe nos apps da Sol para Android e para iPhone. No navegador ele não está disponível.";

// ─── Peça sem tela: mantém o widget do celular em dia ────────────────────────────────────────

// O álbum só é pedido ao servidor quando o bloco Fotos está ligado (por isso é uma peça separada)
function FotosDoWidget({ config, aoMudar }: { config: ConfigDoWidget; aoMudar: (f: FotoDoWidget[]) => void }) {
  const { album } = useAlbum();
  useEffect(() => {
    let vivo = true;
    void sincronizarFotosDoWidget(album, config).then((f) => { if (vivo) aoMudar(f); }).catch(() => { /* tenta de novo na próxima abertura */ });
    return () => { vivo = false; };
  }, [album, config, aoMudar]);
  return null;
}

/** Fica montada no layout do app (ao lado dos lembretes). Não desenha nada. No site e no iPhone não faz nada. */
export function WidgetDaSol() {
  const { token, profile, isDemo } = useClientAuth();
  const { viagens, atual, viagensReais, falhou } = useViagens();
  const navegar = useNavigate();
  const [config, setConfig] = useState(lerConfigDoWidget);
  const [fotos, setFotos] = useState<FotoDoWidget[] | null>(null); // null = ainda não conferidas nesta abertura
  const [vez, setVez] = useState(0);
  const menor = contaDeMenor(profile);
  // Viagem em andamento com roteiro e datas: é dela que saem as paradas de hoje
  const emViagem = widgetDisponivel && !!atual?.arrivalDate && situacao(atual) === "agora";
  const { dados: roteiro } = useRoteiro(emViagem ? atual!.id : null);
  const { feitas } = useFeitas(emViagem ? atual!.id : null);

  // Toque num widget: abre a tela pedida (o celular só manda caminhos que começam com "/app/")
  useEffect(() => aoTocarNoWidget((caminho) => navegar(caminho.replace(/^\/app\/(\?|$)/, "/app$1"))), [navegar]);

  // Refaz quando as escolhas ou os avisos mudam, quando o app volta para a frente e de 30 em 30 minutos.
  // (A cidade pela posição chega alguns segundos depois da abertura: por isso a rodada extra aos 20 s.)
  useEffect(() => {
    if (!widgetDisponivel) return;
    const mudou = () => { setConfig(lerConfigDoWidget()); setVez((n) => n + 1); };
    const voltou = () => { if (document.visibilityState === "visible") setVez((n) => n + 1); };
    window.addEventListener(WIDGET_MUDOU, mudou);
    document.addEventListener("visibilitychange", voltou);
    const cedo = window.setTimeout(voltou, 20_000);
    const sempre = window.setInterval(voltou, 30 * 60_000);
    return () => {
      window.removeEventListener(WIDGET_MUDOU, mudou);
      document.removeEventListener("visibilitychange", voltou);
      window.clearTimeout(cedo);
      window.clearInterval(sempre);
    };
  }, []);

  // Eventos próximos (RA-WID-09): a lista da cidade do widget fica guardada no aparelho por 3 horas. Só é
  // pedida ao servidor quando há widget colocado; quando chega lista nova, o retrato é refeito.
  const comEventos = widgetDisponivel && config.eventos && !menor;
  const cidadeDosEventos = comEventos ? cidadeParaOWidget(atual?.destination, profile)?.nome ?? "" : "";
  useEffect(() => {
    if (!token || isDemo || !cidadeDosEventos) return;
    let vivo = true;
    void (async () => {
      if (eventosGuardados(cidadeDosEventos) || !(await temWidget()).tem) return;
      const nova = await buscarEventosProximos(API_URL, token, cidadeDosEventos);
      if (vivo && nova) setVez((n) => n + 1);
    })();
    return () => { vivo = false; };
  }, [token, isDemo, cidadeDosEventos, vez]);

  // Bloco Fotos desligado (ou conta de menor): as miniaturas saem do celular
  const comFotos = config.fotos && !menor;
  useEffect(() => {
    if (!widgetDisponivel || comFotos) return;
    setFotos([]);
    void sincronizarFotosDoWidget(null, { ...config, fotos: false });
  }, [comFotos]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!widgetDisponivel || !token || isDemo || !profile || viagens === null) return;
    let vivo = true;
    const espera = window.setTimeout(async () => {
      const anterior = ultimoDoWidget();
      let tempo: TempoDoWidget | null | undefined;
      const cidade = cidadeParaOWidget(atual?.destination, profile);
      if (config.tempo) {
        tempo = null;
        if (cidade) {
          const guardado = anterior?.tempo && anterior.tempo.cidade === cidadeCurta(cidade.nome) ? anterior.tempo : null;
          const coord = cidade.coord ?? (await geocode(cidade.nome));
          const novo = tempoParaOWidget(cidade.nome, cidade.ondeEstou, coord ? await tempoAgora(coord) : null, Date.now(), coord);
          // O app guarda a previsão por 20 minutos: se veio a mesma, a hora da última atualização não muda
          const mesma = !!novo && !!guardado && novo.temp === guardado.temp && novo.codigo === guardado.codigo && novo.chuva === guardado.chuva && Date.now() - guardado.em < 20 * 60_000;
          // Sem resposta agora (sem internet): ficam os últimos dados, e o widget diz há quanto tempo são
          tempo = mesma ? { ...guardado, ondeEstou: cidade.ondeEstou, ...coordAproximada(coord, cidade.ondeEstou) } : novo ?? guardado;
        }
      }
      if (!vivo) return;
      // Avisos: só os que o Início já carregou. Se ele ainda não carregou, vale o alerta do último retrato (que tem validade).
      const avisos = avisosEmMaosDoWidget();
      const alerta = avisos ? alertaSeveroDosAvisos(avisos) : anterior?.alerta ?? null;
      await atualizarWidget(montarDadosDoWidget({
        config, menor, tempo, alerta, anterior,
        viagens: { atual, reais: viagensReais, carregou: !falhou || viagens.length > 0, roteiros: viagens },
        roteiro: emViagem && roteiro && atual ? { id: atual.id, dias: parseItinerary(roteiro.texto), feitas } : null,
        fotos: fotos ?? anterior?.fotos ?? [],
        // Os da cidade de agora (mesmo que a lista guardada já tenha passado de 3 horas: o widget tira os vencidos)
        eventos: comEventos && cidade ? eventosParaOWidget(eventosGuardados(cidade.nome, true)?.eventos ?? []) : [],
      }));
    }, 1500);
    return () => { vivo = false; window.clearTimeout(espera); };
  }, [token, isDemo, profile, viagens, atual, viagensReais, falhou, roteiro, feitas, config, fotos, vez, menor, emViagem, comEventos]);

  if (!widgetDisponivel || !token || isDemo || !comFotos) return null;
  return <FotosDoWidget config={config} aoMudar={setFotos} />;
}

// ─── Desenhos de exemplo (iguais aos widgets do celular) ───────────────────────────────────────

const TITULO = "font-display font-extrabold";
const FUNDO_CELULAR = { background: "linear-gradient(170deg, #5E9BBE 0%, #2C5D7E 55%, #173A52 100%)" };
const pequeno = "flex flex-col aspect-square min-w-0 px-3.5 py-3 rounded-[22px] shadow-[0_8px_20px_rgba(0,0,0,0.22)] text-left";
const medio = "flex w-full h-[154px] rounded-[22px] overflow-hidden shadow-[0_8px_20px_rgba(0,0,0,0.22)] text-left";

// A figura da Sol num dia de sol (o mesmo desenho do widget)
export function FiguraSol({ tamanho = 36 }: { tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 48 48" aria-hidden className="flex-none">
      <path d="M24,4L24,9M24,39L24,44M4,24L9,24M39,24L44,24M9.9,9.9L13.4,13.4M34.6,34.6L38.1,38.1M9.9,38.1L13.4,34.6M34.6,13.4L38.1,9.9" stroke="#F5B40F" strokeWidth="3" strokeLinecap="round" fill="none" />
      <circle cx="24" cy="24" r="11" fill="#F5B40F" />
      <circle cx="20" cy="22" r="1.4" fill="#0E2F45" />
      <circle cx="28" cy="22" r="1.4" fill="#0E2F45" />
      <path d="M19.5,26.5Q24,31 28.5,26.5" stroke="#0E2F45" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Exemplo({ legenda, children }: { legenda: ReactNode; children: ReactNode }) {
  return (
    <figure className="m-0 flex flex-col gap-2">
      <div aria-hidden className="p-3 rounded-[24px]" style={FUNDO_CELULAR}>{children}</div>
      <figcaption className="text-[13px] leading-[1.45] text-sol-texto2">{legenda}</figcaption>
    </figure>
  );
}

export function ExemploTempo({ rodape = "Cabedelo · 17:40" }: { rodape?: string }) {
  return (
    <div className={`${pequeno} text-sol-fundo`} style={{ background: "linear-gradient(160deg, #E8F6FB, #FFFFFF)" }}>
      <span className="flex items-center justify-between gap-1"><span className={`${TITULO} text-[32px] leading-[1.05]`}>27°</span><FiguraSol /></span>
      <span className="text-[13px] font-bold">Sol</span>
      <span className="text-xs font-bold text-sol-texto2">chuva 10%</span>
      <span className="mt-auto text-xs text-sol-texto2">{rodape}</span>
    </div>
  );
}

export function ExemploViagem({ rotulo, numero, linha, rodape, grande = true }: { rotulo: string; numero: string; linha: string; rodape: string; grande?: boolean }) {
  return (
    <div className={`${pequeno} text-white`} style={{ background: "linear-gradient(160deg, #0B5F8A, #0E2F45)" }}>
      <span className="text-xs font-extrabold opacity-90">{rotulo}</span>
      <span className={`${TITULO} ${grande ? "text-[40px]" : "text-[30px]"} leading-[1.05] mt-1`}>{numero}</span>
      <span className="text-[13px] font-bold leading-tight">{linha}</span>
      <span className="mt-auto text-xs opacity-90">{rodape}</span>
    </div>
  );
}

function ExemploMensagem({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className={`${pequeno} items-center justify-center !text-center bg-white text-sol-fundo`}>
      <FiguraSol tamanho={40} />
      <span className={`${TITULO} mt-1.5 text-base`}>{titulo}</span>
      <span className="text-xs text-sol-texto2">{texto}</span>
    </div>
  );
}

export function ExemploMedio() {
  return (
    <div className={`${medio} bg-white text-sol-fundo`}>
      <div className="flex-1 min-w-0 flex flex-col pl-3 pr-2 pt-[9px] pb-2">
        <span className="text-xs font-extrabold truncate">Cabedelo <span className="font-bold text-sol-texto2">· 17:40</span></span>
        <span className="flex items-center gap-1.5 mt-1">
          <span className={`${TITULO} text-[32px] leading-none`}>27°</span>
          <FiguraSol tamanho={30} />
          <span className="text-xs font-bold leading-tight">Sol<br /><span className="text-sol-texto2">chuva 10%</span></span>
        </span>
        <span className="flex items-center gap-1 h-7 mt-1.5 px-2 rounded-lg bg-sol-painel border border-sol-linha text-xs font-bold">
          <span className="flex-1 min-w-0 truncate"><span className="font-extrabold text-sol-mar">Próx.</span> Bananeiras · 18/10</span>
          <span className="font-extrabold text-sol-mar">›</span>
        </span>
        {[["HOJE 19h", "Show na praça"], ["SÁB 10/10", "Feira de artesanato"]].map(([quando, nome], i) => (
          <span key={quando} className={`text-xs font-bold truncate ${i ? "mt-0.5" : "mt-1.5"}`}><span className="font-extrabold text-sol-mar">{quando}</span> {nome}</span>
        ))}
      </div>
      <div className="relative flex-none w-[116px] my-2 mr-2 rounded-[14px] overflow-hidden" style={{ background: "linear-gradient(160deg, #B5E2EC, #0B5F8A)" }}>
        <span className="absolute inset-x-0 bottom-0 h-[46px]" style={{ background: "linear-gradient(transparent, rgba(0,0,0,0.5))" }} />
        <span className="absolute left-[9px] right-1.5 bottom-2 text-xs font-extrabold leading-tight text-white">João Pessoa<br />set/26</span>
        {["left-[5px]", "right-[5px]"].map((lado, i) => (
          <span key={lado} className={`absolute top-1/2 -translate-y-1/2 ${lado} w-6 h-6 rounded-full bg-white/90 flex items-center justify-center text-[15px] font-extrabold leading-none text-sol-fundo shadow-[0_1px_3px_rgba(0,0,0,0.2)]`}>{i ? "›" : "‹"}</span>
        ))}
      </div>
    </div>
  );
}

function ExemploAlerta() {
  return (
    <div className={`${medio} flex-col gap-1 px-4 py-3.5 text-white`} style={{ background: "linear-gradient(150deg, #C4321F, #8A1C1C)" }}>
      <span className="flex items-center gap-2">
        <span className="w-[26px] h-[26px] rounded-lg bg-white/20 flex items-center justify-center text-sm font-extrabold">!</span>
        <span className="text-xs font-extrabold tracking-[0.05em]">ALERTA SEVERO · INMET</span>
      </span>
      <span className={`${TITULO} text-[18px] leading-[1.15]`}>Alerta do INMET para Cabedelo: chuvas intensas</span>
      <span className="text-xs font-semibold opacity-90">Fonte oficial: INMET · registrado às 14:10</span>
      <span className="mt-auto text-xs font-bold opacity-90">Toque para ver o aviso</span>
    </div>
  );
}

// A tela de bloqueio do iPhone com os três formatos da Sol: a linha de texto ao lado da data, o círculo e o
// retângulo. Tudo de uma cor só, como o iPhone desenha ali. "comParada": com a próxima parada e a contagem
// (durante a viagem); sem ela, o próximo evento.
export function ExemploBloqueio({ comParada = true }: { comParada?: boolean }) {
  const linhas = comParada
    ? [{ Icone: MapPin, forte: "19:00", texto: "Jantar no centro" }, { Icone: Signpost, forte: "3 dias", texto: "até Bananeiras" }]
    : [{ Icone: CalendarDays, forte: "HOJE 19h", texto: "Show na praça" }];
  return (
    <div className="flex flex-col items-center px-4 pt-4 pb-5 rounded-[22px] text-white text-left" style={{ background: "linear-gradient(170deg, #2B4D66 0%, #13283A 100%)" }}>
      <span className="flex items-center gap-1 max-w-full text-xs font-semibold opacity-90">
        <Sun size={12} strokeWidth={2.6} className="flex-none" />
        <span className="truncate">27° · {comParada ? "19:00 Jantar no centro" : "HOJE 19h Show na praça"}</span>
      </span>
      <span className={`${TITULO} text-[54px] leading-[1.05]`}>9:41</span>
      <div className="flex items-center gap-3 w-full max-w-[270px] mt-2">
        <span className="flex-none w-[60px] h-[60px] rounded-full bg-white/20 flex flex-col items-center justify-center gap-0.5">
          <Sun size={17} strokeWidth={2.6} />
          <span className="text-[15px] font-extrabold leading-none">27°</span>
        </span>
        <span className="flex-1 min-w-0 flex flex-col gap-px text-[13px] leading-[1.3]">
          <span className="flex items-center gap-1">
            <Sun size={13} strokeWidth={2.6} className="flex-none" />
            <span className="flex-1 min-w-0 truncate text-[15px] font-semibold"><strong className="font-extrabold">27°</strong> Sol</span>
            <span className="flex-none flex items-center gap-px text-xs font-semibold"><Droplet size={10} strokeWidth={2.6} />10%</span>
          </span>
          {linhas.map(({ Icone, forte, texto }) => (
            <span key={forte} className="flex items-center gap-1">
              <Icone size={12} strokeWidth={2.4} className="flex-none" />
              <span className="flex-1 min-w-0 truncate"><strong>{forte}</strong> {texto}</span>
            </span>
          ))}
        </span>
      </div>
    </div>
  );
}

export function Passo({ n, children }: { n: number; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 text-sm leading-[1.45]">
      <span aria-hidden className="flex-none w-6 h-6 rounded-full bg-sol-fundo text-white text-xs font-extrabold flex items-center justify-center">{n}</span>
      <span className="flex-1 min-w-0">{children}</span>
    </li>
  );
}

function Situacao({ quando, children }: { quando: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 py-2.5 border-t border-[#EEF1F4] first:border-t-0">
      <span className="text-sm font-bold">{quando}</span>
      <span className="text-[13px] leading-[1.45] text-sol-texto2">{children}</span>
    </div>
  );
}

// ─── Tela "Widget da Sol" ────────────────────────────────────────────────────────────────

function Sobre() {
  const [colocados, setColocados] = useState<number | null>(null);
  useEffect(() => {
    if (!widgetDisponivel) return;
    let vivo = true;
    void temWidget().then((r) => { if (vivo) setColocados(r.quantos); });
    return () => { vivo = false; };
  }, []);

  return (
    <div className="flex flex-col">
      <TopBar title="Widget da Sol" back="/app/perfil" />
      <div className="flex flex-col gap-3 px-5 pb-4">
        <p className="m-0 text-[15px] leading-[1.45]">O widget fica na tela inicial do celular, junto dos ícones dos apps. Ele mostra o tempo, a sua próxima viagem e os eventos próximos sem você abrir a Sol. Cada toque abre a tela certa do app.</p>

        {!widgetDisponivel ? (
          <Aviso tom="info">{SO_ANDROID}</Aviso>
        ) : colocados !== null && (
          <Aviso tom={colocados > 0 ? "ok" : "neutro"}>
            {colocados > 0
              ? `Você tem ${colocados} ${colocados === 1 ? "widget da Sol" : "widgets da Sol"} na tela inicial.`
              : "Você ainda não colocou nenhum widget da Sol. Veja abaixo como colocar."}
          </Aviso>
        )}

        <TituloSecao>Os dois pequenos</TituloSecao>
        <Exemplo legenda={<><strong className="text-sol-fundo">Tempo:</strong> temperatura, condição, chance de chuva, cidade e a hora da última atualização. <strong className="text-sol-fundo">Próxima viagem:</strong> quantos dias faltam, o destino e as datas.</>}>
          <div className="grid grid-cols-2 gap-3">
            <ExemploTempo />
            <ExemploViagem rotulo="PRÓXIMA VIAGEM" numero="14" linha="dias para Bananeiras" rodape="dom 18/10 a ter 20/10" />
          </div>
        </Exemplo>

        <TituloSecao>O médio</TituloSecao>
        <Exemplo legenda={`À esquerda, o tempo da cidade onde você está, a próxima cidade e até 2 eventos dos próximos 7 dias. Sem evento próximo, o tempo fica em destaque. À direita, a contagem da viagem ou, se você ligar, as suas fotos de viagem. ${SETAS}`}>
          <ExemploMedio />
        </Exemplo>

        <TituloSecao>Durante a viagem</TituloSecao>
        <Exemplo legenda="Nos dias da viagem, o widget mostra a próxima parada de hoje, com o horário, e o atalho para abrir o roteiro. Ele não mostra mapa nem o caminho até a parada.">
          <div className="grid grid-cols-2 gap-3">
            <ExemploViagem rotulo="PRÓXIMA PARADA" numero="19:00" linha="Jantar no centro" rodape="Abrir o roteiro" grande={false} />
            <ExemploTempo />
          </div>
        </Exemplo>

        <TituloSecao>Alerta severo</TituloSecao>
        <Exemplo legenda="Com alerta severo oficial para o local, o alerta ocupa o widget inteiro, com o nome da fonte. O toque abre o aviso. Quando o alerta termina, o widget volta ao normal.">
          <ExemploAlerta />
        </Exemplo>

        {COM_BLOQUEIO && (
          <>
            <TituloSecao>Na tela de bloqueio do iPhone</TituloSecao>
            <figure className="m-0 flex flex-col gap-2" data-widget-bloqueio>
              <div aria-hidden><ExemploBloqueio /></div>
              <figcaption className="text-[13px] leading-[1.45] text-sol-texto2">No iPhone com iOS 16 ou mais novo, o widget <strong className="text-sol-fundo">Tempo</strong> também vai na tela de bloqueio: em círculo (tempo), em retângulo (tempo e mais duas linhas) ou numa linha ao lado da data. Durante a viagem, ele mostra a próxima parada de hoje e quantos dias faltam para o próximo destino; fora dela, o próximo evento. Alerta severo oficial vem sempre na frente. Ali não aparecem fotos, e você pode desligar a próxima parada em Configurar o widget.</figcaption>
            </figure>
          </>
        )}

        {!(NO_IPHONE && !widgetDisponivel) && <TituloSecao>{NO_IPHONE ? "Como colocar no iPhone" : "Como colocar no Android"}</TituloSecao>}
        {NO_IPHONE && !widgetDisponivel ? null : NO_IPHONE ? (
          <ol data-passos-widget="ios" className={`${cartao} m-0 list-none flex flex-col gap-2.5 p-4`}>
            <Passo n={1}>Na tela de Início do iPhone, toque e segure num espaço vazio até os apps tremerem.</Passo>
            <Passo n={2}>Toque em <strong>Editar</strong> e depois em <strong>Adicionar widget</strong> (ou no <strong>+</strong>, no canto de cima).</Passo>
            <Passo n={3}>Procure <strong>Sol</strong> na lista.</Passo>
            <Passo n={4}>Escolha <strong>Tempo</strong>, <strong>Próxima viagem</strong> ou <strong>Tempo e viagem</strong> e toque em <strong>Adicionar widget</strong>.</Passo>
            <Passo n={5}>Abra a Sol uma vez, com a sua conta, para o widget receber os dados.</Passo>
          </ol>
        ) : (
          <ol data-passos-widget="android" className={`${cartao} m-0 list-none flex flex-col gap-2.5 p-4`}>
            <Passo n={1}>Na tela inicial do celular, toque e segure num espaço vazio.</Passo>
            <Passo n={2}>Toque em <strong>Widgets</strong>.</Passo>
            <Passo n={3}>Procure <strong>Sol</strong> na lista.</Passo>
            <Passo n={4}>Escolha <strong>Tempo</strong>, <strong>Próxima viagem</strong> ou <strong>Tempo e viagem</strong>. Toque e segure o widget e arraste para a tela.</Passo>
            <Passo n={5}>Abra a Sol uma vez, com a sua conta, para o widget receber os dados.</Passo>
          </ol>
        )}
        {!(NO_IPHONE && !widgetDisponivel) && <p className="m-0 text-xs leading-[1.45] text-sol-texto2">O caminho muda um pouco de um celular para outro. A Sol nunca coloca o widget sozinha: é você quem decide.</p>}
        <Link to={TELA_ADICIONAR} data-widget-adicionar className={`${btnSecundario} no-underline`}>{NO_IPHONE ? "Ver o passo a passo com desenhos" : "Adicionar widget"}</Link>

        <TituloSecao>O que cada toque abre</TituloSecao>
        <div className={`${cartao} flex flex-col px-4 py-1.5`}>
          <Situacao quando="No tempo">Abre a Previsão do tempo.</Situacao>
          <Situacao quando="Na próxima viagem ou na próxima parada">Abre o roteiro.</Situacao>
          <Situacao quando="Na foto">Abre o seu álbum. {SETAS}</Situacao>
          <Situacao quando="Num evento">Abre os eventos próximos, com o link da página de cada um.</Situacao>
          <Situacao quando="No alerta">Abre o aviso, com o link da fonte oficial.</Situacao>
        </div>

        <TituloSecao>O que aparece em cada situação</TituloSecao>
        <Exemplo legenda="À esquerda, o widget de quem ainda não entrou na conta. À direita, o tempo com dados antigos: o widget diz há quanto tempo foram atualizados.">
          <div className="grid grid-cols-2 gap-3">
            <ExemploMensagem titulo="Entre na Sol" texto="Toque para abrir" />
            <ExemploTempo rodape="Cabedelo · atualizado há 2 h" />
          </div>
        </Exemplo>
        <div className={`${cartao} flex flex-col px-4 py-1.5`}>
          <Situacao quando="Sem entrar na conta">“Entre na Sol”. O toque abre o app.</Situacao>
          <Situacao quando="App fechado há um tempo ou sem internet">Os últimos dados, com “atualizado há” e o tempo que passou.</Situacao>
          <Situacao quando="Sem dado de uma fonte">“Não há dados disponíveis”, sem número inventado.</Situacao>
          <Situacao quando="Sem permissão de localização">Usa a cidade da sua viagem ou do seu cadastro. O widget nunca pede a localização.</Situacao>
          <Situacao quando="Sem evento nos próximos 7 dias">O widget fica sem a parte dos eventos, com o tempo em destaque.</Situacao>
          <Situacao quando="Conta de menor de 18 anos">Só o tempo e os alertas severos.</Situacao>
        </div>

        <div role="note" className={nota}>
          O tempo se atualiza sozinho, mais ou menos de meia em meia hora, mesmo com o app fechado (o celular decide o momento). A viagem, os eventos, as fotos e os alertas chegam quando você abre a Sol. Sem internet, o widget mostra os últimos dados e diz há quanto tempo foram atualizados.
        </div>
        <Aviso tom="neutro">Maré e o mapa do trajeto ainda não aparecem no widget.</Aviso>
        <p className="m-0 text-xs leading-[1.45] text-sol-texto2">O widget guarda no celular só o necessário: o tempo, a próxima viagem, os eventos dos próximos dias e as miniaturas das fotos que você escolher. Para atualizar o tempo, ele usa a posição aproximada da cidade, nunca o seu endereço. Ao sair da conta, tudo é apagado.</p>

        <Link to={TELA_CONFIGURAR} className={`${btnPrimario} no-underline`}>Configurar o widget</Link>
      </div>
    </div>
  );
}

// ─── Tela "Configurar widget" ────────────────────────────────────────────────────────────

// Viagens do álbum que entram no carrossel (só fotos da própria pessoa, das viagens dela)
function ViagensDoCarrossel({ config, aoMudar, desabilitado }: { config: ConfigDoWidget; aoMudar: (viagens: string[]) => void; desabilitado: boolean }) {
  const { album, loading } = useAlbum();
  const grupos = (album?.grupos ?? []).filter((g) => g.fotos.length);
  const mes = (inicio: string) => {
    const d = new Date(inicio);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("pt-BR", { month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
  };

  if (loading) return <p role="status" className="m-0 text-sm text-sol-texto2">Carregando o seu álbum…</p>;
  if (!grupos.length) {
    return (
      <div className={`${cartao} flex flex-col gap-2 p-4`}>
        <p className="m-0 text-sm leading-[1.45]">Seu álbum ainda não tem fotos. Suas fotos de viagem aparecem aqui quando você mandar a primeira.</p>
        <Link to="/app/mural" className={`${btnSecundario} no-underline`}>Abrir o álbum</Link>
      </div>
    );
  }
  return (
    <>
      <div className={`${cartao} flex flex-col gap-0.5 px-4 py-2`}>
        {grupos.map((g) => {
          const marcado = config.viagensDasFotos.includes(g.inicio);
          return (
            <button
              key={g.inicio} type="button" role="checkbox" aria-checked={marcado} disabled={desabilitado} data-widget-viagem
              onClick={() => aoMudar(marcado ? config.viagensDasFotos.filter((x) => x !== g.inicio) : [...config.viagensDasFotos, g.inicio])}
              className="flex items-center gap-2.5 min-h-[44px] w-full text-left bg-transparent text-sol-fundo text-sm leading-[1.45] disabled:opacity-60"
            >
              <span aria-hidden className={`flex-none w-[22px] h-[22px] rounded-md flex items-center justify-center ${marcado ? "bg-sol-mar text-white" : "bg-white border-[1.5px] border-sol-borda"}`}>{marcado && <Check size={15} strokeWidth={3} />}</span>
              <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">{cidadeCurta(g.titulo) || "Viagem"}{mes(g.inicio) ? ` · ${mes(g.inicio)}` : ""}</span>
              <span className="flex-none text-xs text-sol-texto2">{g.fotos.length} {g.fotos.length === 1 ? "foto" : "fotos"}</span>
            </button>
          );
        })}
      </div>
      {!config.viagensDasFotos.some((v) => grupos.some((g) => g.inicio === v)) && <p role="status" className="m-0 text-xs leading-[1.45] text-sol-texto2">Marque pelo menos uma viagem para as fotos aparecerem no widget.</p>}
    </>
  );
}

function Configurar() {
  const { profile } = useClientAuth();
  const { atual } = useViagens();
  const [config, setConfig] = useState(lerConfigDoWidget);
  const [confirmarFotos, setConfirmarFotos] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const menor = contaDeMenor(profile);
  const parado = !widgetDisponivel;
  const cidade = cidadeParaOWidget(atual?.destination, profile);

  function mudar(parte: Partial<ConfigDoWidget>) {
    const nova = { ...config, ...parte };
    setConfig(nova);
    gravarConfigDoWidget(nova);
    setSalvo(true);
  }
  function mudarFotos(ligar: boolean) {
    // Ligar pede a confirmação logo abaixo (fotos de crianças e de outras pessoas, RA-WID-07); desligar é na hora
    if (ligar) { setConfirmarFotos(true); return; }
    setConfirmarFotos(false);
    mudar({ fotos: false });
    void apagarFotosDoWidget();
  }

  return (
    <div className="flex flex-col">
      <TopBar title="Configurar widget" back={TELA_SOBRE} />
      <div className="flex flex-col gap-2.5 px-5 pb-4">
        {parado && <Aviso tom="info">{SO_ANDROID}</Aviso>}
        {menor && <Aviso tom="info">Nesta conta, de menor de 18 anos, o widget mostra só o tempo e os alertas severos.</Aviso>}

        <Interruptor ligado={config.tempo} aoMudar={(v) => mudar({ tempo: v })} titulo="Tempo" detalhe="Temperatura, condição e chance de chuva" desabilitado={parado} data-widget-bloco="tempo" />
        {!menor && (
          <>
            <Interruptor ligado={config.viagem} aoMudar={(v) => mudar({ viagem: v })} titulo="Próxima viagem" detalhe="Quantos dias faltam e, durante a viagem, a próxima parada de hoje" desabilitado={parado} data-widget-bloco="viagem" />
            <Interruptor ligado={config.fotos} aoMudar={mudarFotos} titulo="Fotos das últimas viagens" detalhe="Carrossel dentro do widget médio. Nasce desligado" desabilitado={parado} data-widget-bloco="fotos" />
            <Interruptor ligado={config.eventos} aoMudar={(v) => mudar({ eventos: v })} titulo="Eventos próximos" detalhe="Até 2 eventos dos próximos 7 dias na cidade do widget, no widget médio" desabilitado={parado} data-widget-bloco="eventos" />
            {COM_BLOQUEIO && (
              <Interruptor
                ligado={config.paradaNoBloqueio} aoMudar={(v) => mudar({ paradaNoBloqueio: v })} titulo="Mostrar próxima parada na tela de bloqueio"
                detalhe={`${NO_IPHONE ? "" : "Só no iPhone. "}${config.viagem
                  ? "A próxima parada de hoje e quantos dias faltam para o próximo destino. A tela de bloqueio fica à vista de quem pegar o celular: desligado, ela mostra só o tempo, o próximo evento e o alerta severo"
                  : "Para usar, ligue “Próxima viagem” acima. Sem ela, a tela de bloqueio mostra só o tempo, o próximo evento e o alerta severo"}`}
                desabilitado={parado || !config.viagem} data-widget-bloco="parada-bloqueio"
              />
            )}
          </>
        )}

        {confirmarFotos && !config.fotos && (
          <div role="group" aria-label="Ligar as fotos no widget" data-widget-confirmar-fotos className="flex flex-col gap-3 p-4 rounded-2xl bg-sol-atencao border-[1.5px] border-sol-atencao-borda text-sol-atencao-texto">
            <p className="m-0 text-sm leading-[1.45]">
              <strong>Antes de ligar:</strong> as fotos ficam à vista na tela inicial do celular, para quem estiver por perto. Evite fotos de crianças e de rostos de outras pessoas. Só entram fotos do seu próprio álbum, das viagens que você marcar.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setConfirmarFotos(false)} className={btnSecundario}>Agora não</button>
              <button type="button" onClick={() => { setConfirmarFotos(false); mudar({ fotos: true }); }} className={btnPrimario}>Ligar as fotos</button>
            </div>
          </div>
        )}

        {salvo && !parado && <p role="status" className="m-0 text-xs text-sol-texto2">Salvo. O widget atualiza em instantes.</p>}

        <TituloSecao>Cidade do tempo e dos eventos</TituloSecao>
        <div className={`${cartao} flex flex-col gap-1 px-4 py-3.5 text-sm leading-[1.45]`}>
          <strong>{cidade ? `${cidadeCurta(cidade.nome)} · ${cidade.ondeEstou ? "onde você está" : "cidade da sua viagem ou do seu cadastro"}` : "Ainda sem cidade"}</strong>
          <span className="text-[13px] text-sol-texto2">O widget usa a mesma cidade do Início: onde você está, quando a Sol já tem a sua localização; senão, a cidade da sua viagem. O widget nunca pede a localização.</span>
        </div>
        {!menor && cidade && <Link to="/app/eventos" data-widget-eventos className={`${btnSecundario} no-underline`}>Ver os eventos próximos em {cidadeCurta(cidade.nome)}</Link>}

        {config.fotos && !menor && (
          <>
            <TituloSecao>Viagens no carrossel</TituloSecao>
            <ViagensDoCarrossel config={config} aoMudar={(viagens) => mudar({ viagensDasFotos: viagens })} desabilitado={parado} />
            <Interruptor
              ligado={config.ocultarFotosNoBloqueio} aoMudar={(v) => mudar({ ocultarFotosNoBloqueio: v })} titulo="Ocultar fotos com o celular bloqueado"
              detalhe={NO_IPHONE ? "Com o iPhone bloqueado, o widget mostra a viagem no lugar das fotos" : "No Android o widget fica na tela inicial, que só aparece com o celular desbloqueado. Se o seu celular mostrar widgets na tela de bloqueio, as fotos não aparecem lá"}
              desabilitado={parado} data-widget-bloco="ocultar"
            />
            <div role="note" className={nota}>
              Só entram fotos do seu próprio álbum, e elas ficam guardadas no celular em tamanho pequeno. Evite fotos de crianças e de rostos de outras pessoas. Ao desligar as fotos ou sair da conta, elas são apagadas do widget.
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function AppWidget() {
  const [params] = useSearchParams();
  return params.get("tela") === "configurar" ? <Configurar /> : <Sobre />;
}
