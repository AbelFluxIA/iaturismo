import { registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { ehNativo, plataforma } from "@/lib/nativo";
import { ehLinkOficial } from "@/lib/fontesOficiais";
import { chaveAtividade, horaInicio, hojeISO, nomeCurto, type Day, type Viagem, type ViagemReal } from "@/lib/roteiro";
import type { Coord, TempoAgora } from "@/lib/geo";
import type { Album } from "@/components/app/Album";
import type { ClientProfile } from "@/contexts/ClientAuthContext";

// Widget da Sol na tela inicial do celular (V2 · WID, RA-WID-01 a 20). Existe nos apps de Android e de iPhone.
// No iPhone (iOS 16 em diante) o widget "Tempo" também vai na tela de bloqueio (RA-WID-21 e 23): círculo,
// retângulo e linha de texto, sem fotos. O retrato é o mesmo; o que muda é só o desenho, feito pelo iPhone.
//
// Como funciona: o app monta um "retrato" pequeno com o que ele já tem em mãos (tempo da cidade atual,
// próxima viagem, paradas de hoje, eventos dos próximos 7 dias, alerta severo oficial, escolhas da pessoa)
// e entrega ao celular pelo plugin SolWidget. O widget desenha esse retrato e redesenha de 30 em 30 minutos
// (RA-WID-10 e RA-WID-14). A única coisa que o widget busca sozinho, com o app fechado, é o tempo: o retrato
// leva a coordenada aproximada da cidade e o widget consulta a mesma fonte de previsão que o app usa, sem
// mandar nada da conta. Eventos, viagem, fotos e alerta só mudam quando o app é aberto.
// No site todas as funções daqui não fazem nada.
//
// O que fica guardado no celular (RA-WID-13): o retrato (texto curto) e as miniaturas das fotos que a
// pessoa escolheu. Sai tudo ao sair da conta (limparWidget, chamado no "sair" do app).
//
// Ainda não existe (e por isso não aparece): a faixa de promoções de parceiros (RA-WID-19: não há fonte de
// ofertas), maré (RA-WID-04) e mapa do trajeto (RA-WID-20: widget comum não acompanha o caminho).

interface SolWidgetPlugin {
  atualizar(o: { dados: string }): Promise<{ widgets: number }>;
  limpar(): Promise<void>;
  salvarFoto(o: { nome: string; base64: string }): Promise<{ ok: boolean }>;
  apagarFotos(): Promise<void>;
  temWidget(): Promise<{ tem: boolean; quantos: number }>;
  /** Só no Android: a tela inicial deste celular aceita o pedido "adicionar widget" feito pelo app? */
  podeAdicionar(): Promise<{ pode: boolean }>;
  /** Só no Android: abre a janela do próprio celular que pergunta se a pessoa quer adicionar o widget */
  adicionar(o: { tipo: TipoDeWidget }): Promise<{ pediu: boolean }>;
  addListener(evento: "toque", ouvir: (e: { caminho?: string; origem?: string }) => void): Promise<PluginListenerHandle>;
}
const nativo = () => registerPlugin<SolWidgetPlugin>("SolWidget");

/** O widget existe nos apps das lojas (Android e iPhone); no navegador, não. */
// VITE_SEM_WIDGET_IOS=1: versão do iPhone montada sem a extensão do widget
export const widgetDisponivel = ehNativo && (plataforma === "android" || (plataforma === "ios" && import.meta.env.VITE_SEM_WIDGET_IOS !== "1"));

/** Aviso entre as telas do app: as escolhas do widget ou os avisos em mãos mudaram. */
export const WIDGET_MUDOU = "sol-widget";
const avisarQueMudou = () => { try { window.dispatchEvent(new Event(WIDGET_MUDOU)); } catch { /* fora do navegador */ } };

// ─── Escolhas da pessoa (guardadas neste aparelho; somem ao sair da conta, como toda chave "sol_") ─────

export interface ConfigDoWidget {
  /** Bloco Tempo */
  tempo: boolean;
  /** Bloco Próxima viagem: contagem de dias e, durante a viagem, a próxima parada de hoje */
  viagem: boolean;
  /** Bloco Fotos: nasce DESLIGADO (RA-WID-07) */
  fotos: boolean;
  /** Viagens do álbum que entram no carrossel (a chave é o "inicio" do grupo do álbum) */
  viagensDasFotos: string[];
  ocultarFotosNoBloqueio: boolean;
  /** Bloco Eventos próximos: até 2 eventos dos próximos 7 dias na cidade do widget (RA-WID-09) */
  eventos: boolean;
  /**
   * Tela de bloqueio do iPhone: mostrar a próxima parada do roteiro e a contagem para o próximo destino
   * (RA-WID-23). Nasce LIGADO; a pessoa pode desligar, porque a tela de bloqueio fica à vista de quem pegar o celular.
   */
  paradaNoBloqueio: boolean;
}
export const CONFIG_PADRAO: ConfigDoWidget = { tempo: true, viagem: true, fotos: false, viagensDasFotos: [], ocultarFotosNoBloqueio: true, eventos: true, paradaNoBloqueio: true };
const CHAVE_CONFIG = "sol_widget_config";
const CHAVE_ULTIMO = "sol_widget_ultimo";
const CHAVE_FOTOS = "sol_widget_fotos";

export function lerConfigDoWidget(): ConfigDoWidget {
  try {
    const g = JSON.parse(localStorage.getItem(CHAVE_CONFIG) || "null");
    if (!g || typeof g !== "object") return { ...CONFIG_PADRAO };
    return {
      tempo: g.tempo !== false,
      viagem: g.viagem !== false,
      fotos: g.fotos === true,
      viagensDasFotos: Array.isArray(g.viagensDasFotos) ? g.viagensDasFotos.filter((x: unknown): x is string => typeof x === "string").slice(0, 40) : [],
      ocultarFotosNoBloqueio: g.ocultarFotosNoBloqueio !== false,
      eventos: g.eventos !== false,
      paradaNoBloqueio: g.paradaNoBloqueio !== false,
    };
  } catch { return { ...CONFIG_PADRAO }; }
}

export function gravarConfigDoWidget(c: ConfigDoWidget): void {
  try { localStorage.setItem(CHAVE_CONFIG, JSON.stringify(c)); } catch { /* sem armazenamento */ }
  avisarQueMudou();
}

// ─── Conta de menor (RA-WID-15): só tempo e alerta severo ──────────────────────────────────────────────
// O perfil não traz uma marca "menor"; traz a data de nascimento informada no cadastro, e é por ela que o
// próprio app decide (mesma conta do cadastro). Sem data de nascimento no perfil, a conta é tratada como de adulto.
export function contaDeMenor(perfil?: Pick<ClientProfile, "cadastro"> | null, hoje: Date = new Date()): boolean {
  const n = perfil?.cadastro?.nascimento;
  if (!n || !/^\d{4}-\d{2}-\d{2}/.test(n)) return false;
  const [a, m, d] = n.slice(0, 10).split("-").map(Number);
  let idade = hoje.getFullYear() - a;
  if (hoje.getMonth() + 1 < m || (hoje.getMonth() + 1 === m && hoje.getDate() < d)) idade--;
  return idade < 18;
}

// ─── O retrato que o widget desenha ────────────────────────────────────────────────────────────────────

export interface TempoDoWidget {
  cidade: string;
  /** A cidade veio da posição do celular ("onde você está") e não do roteiro ou do cadastro */
  ondeEstou: boolean;
  temp: number;
  /** Código do tempo (WMO, o mesmo do Open-Meteo): o widget escolhe o texto e o humor da Sol por ele */
  codigo: number;
  /** Chance de chuva na próxima hora (%); null quando a fonte não informou */
  chuva: number | null;
  /** Quando esse tempo foi consultado (ms) */
  em: number;
  /**
   * Coordenada APROXIMADA da cidade (RA-WID-13), para o widget atualizar o tempo sozinho com o app fechado.
   * Ausente = o widget só mostra o que o app entregou.
   */
  lat?: number;
  lng?: number;
}
export interface ViagemDoWidget {
  destino: string;
  /** AAAA-MM-DD; null em roteiro sem datas */
  chegada: string | null;
  saida: string | null;
  /** "dom 18/10 a ter 20/10" */
  datas: string;
  temRoteiro: boolean;
  /** Tela que o toque abre (sempre dentro de /app/) */
  caminho: string;
}
export interface ParadaDoWidget { dia: string; hora: string; nome: string }
/** O próximo destino (cidade) depois da viagem em andamento: só o nome da cidade e o dia da chegada (AAAA-MM-DD) */
export interface DestinoDoWidget { destino: string; chegada: string }
export interface AlertaDoWidget {
  id: string;
  titulo: string;
  /** Nome curto da fonte oficial, ex.: "INMET" */
  fonte: string;
  /** Quando a Sol registrou o alerta (ms) */
  em: number;
  /** Depois desse momento o alerta sai do widget (ms) */
  ate: number;
  caminho: string;
}
export interface FotoDoWidget { arquivo: string; legenda: string }
export interface EventoDoWidget {
  /** AAAA-MM-DD */
  dia: string;
  /** "19:00"; vazio quando a fonte não informa a hora */
  hora: string;
  titulo: string;
  /** Tela que o toque abre (sempre dentro de /app/) */
  caminho: string;
}

export interface DadosDoWidget {
  v: 1;
  /** Quando o app montou o retrato (ms) */
  em: number;
  menor: boolean;
  blocos: { tempo: boolean; viagem: boolean; fotos: boolean; eventos: boolean };
  ocultarFotosNoBloqueio: boolean;
  /** Ausente = bloco desligado; null = a fonte não deu dado ("Não há dados disponíveis") */
  tempo?: TempoDoWidget | null;
  /** Ausente = o app não sabe (lista de viagens não carregou); null = sabe que não há viagem marcada */
  viagem?: ViagemDoWidget | null;
  /** Paradas ainda não feitas de hoje e as dos 2 dias seguintes (o widget escolhe a próxima pela hora) */
  paradas?: ParadaDoWidget[];
  alerta?: AlertaDoWidget | null;
  fotos?: FotoDoWidget[];
  /**
   * Eventos dos próximos 7 dias na cidade do widget, em ordem (RA-WID-09). O widget mostra até 2 e tira
   * sozinho os que já passaram. Ausente ou vazio = o widget fica no modelo sem eventos, sem aviso.
   */
  eventos?: EventoDoWidget[];
  /**
   * Tela de bloqueio do iPhone (RA-WID-23): false = a pessoa desligou a próxima parada e a contagem ali.
   * Ausente (retrato de versão antiga do app) = ligado.
   */
  paradaNoBloqueio?: boolean;
  /**
   * Só durante a viagem e só com a escolha acima ligada: a próxima cidade depois desta, para a contagem
   * "faltam N dias" da tela de bloqueio. null = não há outra viagem marcada. Ausente = fora de viagem
   * (aí a contagem é a da própria "viagem") ou o app não soube dizer.
   */
  proximoDestino?: DestinoDoWidget | null;
}

export interface EntradaDoWidget {
  agora?: Date;
  config: ConfigDoWidget;
  menor: boolean;
  /** undefined = não consultado; null = consultado e sem dado */
  tempo?: TempoDoWidget | null;
  /** carregou = a lista de viagens veio do servidor (sem isso o widget não afirma "sem viagem") */
  /** roteiros = todos os roteiros da pessoa (é deles e das viagens marcadas que sai o próximo destino) */
  viagens: { atual: Viagem | null; reais: ViagemReal[]; carregou: boolean; roteiros?: Viagem[] };
  /** Roteiro da viagem em andamento, já lido, e as atividades marcadas como feitas */
  roteiro?: { id: string; dias: Day[]; feitas: Record<string, boolean> } | null;
  alerta?: AlertaDoWidget | null;
  fotos?: FotoDoWidget[];
  /** undefined = lista não consultada agora (fica a do último retrato) */
  eventos?: EventoDoWidget[];
  /** O último retrato entregue: quando a lista de viagens não carregou agora, vale a viagem que ele tinha */
  anterior?: DadosDoWidget | null;
}

const cortar = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const ehISO = (s: string | null | undefined): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s);
const ehPontoDePartida = (s: string) => /^[^\p{L}\d]*ponto de partida/iu.test(s);
/** "Cabedelo - PB" ou "Cabedelo, PB" → "Cabedelo" */
export const cidadeCurta = (nome: string | null | undefined) => nomeCurto((nome ?? "").replace(/\s*,\s*[A-Z]{2}$/, "")).trim();
/** Só telas do app podem ser abertas pelo toque no widget */
export const caminhoDoApp = (c: unknown): c is string => typeof c === "string" && c.length <= 200 && c.startsWith("/app/") && !c.includes("//") && !c.includes("\\") && !/[\u0000-\u001f]/.test(c);

function somarDias(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
// "dom 18/10": o dia do calendário, como está na data (sem mexer com fuso)
function diaCurto(iso: string): string {
  const semana = new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "short", timeZone: "UTC" }).replace(".", "");
  return `${semana} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}
const textoDasDatas = (chegada: string | null, saida: string | null) =>
  !ehISO(chegada) ? "" : !ehISO(saida) || saida === chegada ? diaCurto(chegada) : `${diaCurto(chegada)} a ${diaCurto(saida)}`;

/** A viagem que o widget mostra: a em andamento; senão a próxima (com ou sem roteiro). Função pura. */
export function viagemParaOWidget(atual: Viagem | null, reais: ViagemReal[], hoje: string = hojeISO()): ViagemDoWidget | null {
  const candidatas: (ViagemDoWidget & { ordem: string })[] = [];
  if (atual && nomeCurto(atual.destination)) {
    const chegada = ehISO(atual.arrivalDate) ? atual.arrivalDate : null;
    const saida = ehISO(atual.departureDate) ? atual.departureDate : chegada;
    // Roteiro sem datas entra (o app o trata como "o de agora"), mas sem contagem de dias
    if (!chegada || (saida ?? chegada) >= hoje) {
      candidatas.push({
        destino: cortar(nomeCurto(atual.destination), 40), chegada, saida, datas: textoDasDatas(chegada, saida), temRoteiro: true,
        caminho: `/app/roteiro?id=${encodeURIComponent(atual.id)}`, ordem: chegada ?? "9999-12-31",
      });
    }
  }
  for (const v of reais) {
    if (v.roteiros.length || v.jaAconteceu || !ehISO(v.chegada) || !ehISO(v.saida) || v.saida < hoje || !nomeCurto(v.destino)) continue;
    candidatas.push({ destino: cortar(nomeCurto(v.destino), 40), chegada: v.chegada, saida: v.saida, datas: textoDasDatas(v.chegada, v.saida), temRoteiro: false, caminho: "/app/roteiro", ordem: v.chegada });
  }
  if (!candidatas.length) return null;
  // Em andamento vem antes (a data de chegada já passou); depois, a que chega primeiro. Empate: a que tem roteiro.
  candidatas.sort((a, b) => a.ordem.localeCompare(b.ordem) || Number(b.temRoteiro) - Number(a.temRoteiro));
  const { ordem: _ordem, ...escolhida } = candidatas[0];
  return escolhida;
}

/**
 * O próximo destino (cidade) depois da viagem em andamento: a viagem ou o roteiro que começa primeiro, de
 * amanhã em diante. Outro roteiro da mesma viagem (mesma cidade, com datas que encostam nas de agora) não
 * conta como "próximo destino". Função pura. null = não há.
 */
export function proximoDestinoParaOWidget(emAndamento: Pick<ViagemDoWidget, "destino" | "chegada" | "saida">, roteiros: Viagem[], reais: ViagemReal[], hoje: string = hojeISO()): DestinoDoWidget | null {
  const aqui = chaveDaCidade(emAndamento.destino);
  const fim = emAndamento.saida ?? emAndamento.chegada ?? hoje;
  const candidatos: DestinoDoWidget[] = [];
  const entra = (cidade: string | null | undefined, chegada: string | null | undefined) => {
    const destino = cortar(nomeCurto(cidade), 40);
    if (!destino || !ehISO(chegada) || chegada <= hoje) return;
    if (chaveDaCidade(destino) === aqui && chegada <= fim) return;
    candidatos.push({ destino, chegada });
  };
  for (const r of roteiros) entra(r.destination, r.arrivalDate);
  for (const v of reais) if (!v.jaAconteceu) entra(v.destino, v.chegada);
  candidatos.sort((a, b) => a.chegada.localeCompare(b.chegada));
  return candidatos[0] ?? null;
}

/** Paradas que o widget pode mostrar: as de hoje ainda não feitas e as dos 2 dias seguintes. Função pura. */
export function paradasParaOWidget(chegada: string | null, dias: Day[], feitas: Record<string, boolean>, hoje: string = hojeISO()): ParadaDoWidget[] {
  if (!ehISO(chegada)) return [];
  const limite = somarDias(hoje, 2);
  const lista: ParadaDoWidget[] = [];
  dias.forEach((d, i) => {
    const dia = somarDias(chegada, i);
    if (dia < hoje || dia > limite) return;
    d.activities.forEach((a, j) => {
      if (!a.name || ehPontoDePartida(a.name)) return;
      if (dia === hoje && feitas[chaveAtividade(i, j)]) return;
      lista.push({ dia, hora: horaInicio(a).slice(0, 12), nome: cortar(a.name.trim(), 60) });
    });
  });
  return lista.slice(0, 24);
}

/** Tempo de agora no formato do widget. Sem temperatura válida devolve null (o widget diz que não há dados). */
export function tempoParaOWidget(cidade: string, ondeEstou: boolean, agora: TempoAgora | null, em: number = Date.now(), coord?: Coord | null): TempoDoWidget | null {
  if (!agora || !Number.isFinite(agora.temp) || !cidadeCurta(cidade)) return null;
  const chuva = agora.horas?.[0]?.chuva;
  return { cidade: cortar(cidadeCurta(cidade), 40), ondeEstou, temp: Math.round(agora.temp), codigo: Number(agora.codigo) || 0, chuva: Number.isFinite(chuva) ? Math.round(chuva) : null, em, ...coordAproximada(coord, ondeEstou) };
}

/**
 * A coordenada que vai para o widget é a da cidade, nunca a posição exata da pessoa (RA-WID-13): quando veio
 * da posição do celular fica com 1 casa decimal (cerca de 11 km); quando é o centro da cidade, com 2.
 */
export function coordAproximada(coord: Coord | null | undefined, daPosicao: boolean): { lat?: number; lng?: number } {
  if (!coord || !Number.isFinite(coord.lat) || !Number.isFinite(coord.lng) || Math.abs(coord.lat) > 90 || Math.abs(coord.lng) > 180) return {};
  const casas = daPosicao ? 10 : 100;
  return { lat: Math.round(coord.lat * casas) / casas, lng: Math.round(coord.lng * casas) / casas };
}

/**
 * Monta o retrato do widget com o que o app já tem. Função pura: não lê nem grava nada.
 * Conta de menor leva só tempo e alerta severo (RA-WID-15). Fotos só entram com o bloco ligado.
 */
export function montarDadosDoWidget(e: EntradaDoWidget): DadosDoWidget {
  const agora = e.agora ?? new Date();
  const hoje = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
  // Conta de menor não leva eventos: a Sol ainda não sabe a classificação etária de cada evento
  const blocos = { tempo: e.config.tempo, viagem: e.config.viagem && !e.menor, fotos: e.config.fotos && !e.menor, eventos: e.config.eventos && !e.menor };
  const dados: DadosDoWidget = { v: 1, em: agora.getTime(), menor: e.menor, blocos, ocultarFotosNoBloqueio: e.config.ocultarFotosNoBloqueio, paradaNoBloqueio: e.config.paradaNoBloqueio };

  if (blocos.tempo) dados.tempo = e.tempo ?? null;

  if (blocos.viagem && e.viagens.carregou) {
    const viagem = viagemParaOWidget(e.viagens.atual, e.viagens.reais, hoje);
    dados.viagem = viagem;
    const emAndamento = !!viagem?.temRoteiro && ehISO(viagem.chegada) && viagem.chegada <= hoje;
    if (viagem && emAndamento && e.roteiro && e.viagens.atual?.id === e.roteiro.id) {
      dados.paradas = paradasParaOWidget(viagem.chegada, e.roteiro.dias, e.roteiro.feitas, hoje);
    }
    // Tela de bloqueio (RA-WID-23): durante a viagem, a cidade seguinte. Com a escolha desligada, nem sai do app.
    if (viagem && e.config.paradaNoBloqueio && ehISO(viagem.chegada) && viagem.chegada <= hoje) {
      dados.proximoDestino = proximoDestinoParaOWidget(viagem, e.viagens.roteiros ?? [], e.viagens.reais, hoje);
    }
  }

  // Sem resposta do servidor agora (sem internet): fica a viagem do último retrato, em vez de "sem dados"
  if (blocos.viagem && !e.viagens.carregou && e.anterior && "viagem" in e.anterior) {
    dados.viagem = e.anterior.viagem;
    if (e.anterior.paradas) dados.paradas = e.anterior.paradas;
    if (e.config.paradaNoBloqueio && e.anterior.proximoDestino) dados.proximoDestino = e.anterior.proximoDestino;
  }

  // Alerta severo oficial vale para todo mundo, inclusive conta de menor (RA-WID-05 e 15); vencido não entra
  if (e.alerta && e.alerta.ate > agora.getTime() && caminhoDoApp(e.alerta.caminho)) dados.alerta = e.alerta;

  if (blocos.fotos) dados.fotos = (e.fotos ?? []).slice(0, FOTOS_MAX);

  // Eventos: os de hoje em diante, com tela válida para o toque. Sem consulta agora, ficam os do último retrato.
  if (blocos.eventos) {
    const lista = e.eventos ?? e.anterior?.eventos ?? [];
    dados.eventos = lista.filter((x) => x && ehISO(x.dia) && x.dia >= hoje && !!x.titulo && caminhoDoApp(x.caminho)).slice(0, EVENTOS_MAX);
  }
  return dados;
}

// ─── Eventos próximos (RA-WID-09) ─────────────────────────────────────────────────────────────────────
// O servidor da Sol devolve os eventos dos próximos 15 dias de uma cidade (D-553), cada um com a página de origem.
// A tela de eventos mostra os 15 dias; o widget, só os próximos 7 (RA-WID-09).
// A lista fica guardada neste aparelho por 3 horas (chave "sol_", some ao sair da conta), para o app não
// repetir o pedido a cada abertura.

export const EVENTOS_MAX = 8;
const CHAVE_EVENTOS = "sol_eventos_proximos";
const VALIDADE_EVENTOS_MS = 3 * 3600_000;

export interface EventoProximo {
  id: string;
  titulo: string;
  /** AAAA-MM-DD */
  data: string;
  hora?: string;
  local?: string;
  cidade?: string;
  tipo?: string;
  resumo?: string;
  preco?: string;
  /** Página onde o evento foi encontrado */
  fonte: string;
}
export interface EventosDaCidade { cidade: string; em: number; eventos: EventoProximo[] }

const chaveDaCidade = (c: string) => c.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

function eventoValido(x: unknown): x is EventoProximo {
  const e = x as EventoProximo | null;
  return !!e && typeof e.id === "string" && /^[a-f0-9]{6,40}$/.test(e.id) && typeof e.titulo === "string" && !!e.titulo.trim() && ehISO(e.data) && typeof e.fonte === "string" && /^https?:\/\//i.test(e.fonte);
}

/** A lista guardada neste aparelho para a cidade (mesmo vencida, se "mesmoVencida"). */
export function eventosGuardados(cidade: string, mesmoVencida = false): EventosDaCidade | null {
  try {
    const g = JSON.parse(localStorage.getItem(CHAVE_EVENTOS) || "null");
    if (!g || typeof g.cidade !== "string" || !Array.isArray(g.eventos) || chaveDaCidade(g.cidade) !== chaveDaCidade(cidade)) return null;
    const em = Number(g.em) || 0;
    if (!mesmoVencida && Date.now() - em > VALIDADE_EVENTOS_MS) return null;
    return { cidade: g.cidade, em, eventos: g.eventos.filter(eventoValido) };
  } catch { return null; }
}

const pedidosDeEventos = new Map<string, Promise<EventosDaCidade | null>>();
/**
 * Eventos dos próximos 15 dias na cidade. Devolve a lista guardada enquanto ela vale; senão pede ao servidor.
 * null = não foi possível saber agora (sem internet, servidor fora do ar).
 */
export function buscarEventosProximos(apiUrl: string, token: string, cidade: string): Promise<EventosDaCidade | null> {
  const nome = cidade.trim();
  if (!nome || !token) return Promise.resolve(null);
  const guardada = eventosGuardados(nome);
  if (guardada) return Promise.resolve(guardada);
  const chave = chaveDaCidade(nome);
  const andando = pedidosDeEventos.get(chave);
  if (andando) return andando;
  const antes = saidas;
  const pedido = (async (): Promise<EventosDaCidade | null> => {
    try {
      const r = await fetch(`${apiUrl}/api/app/eventos-proximos?cidade=${encodeURIComponent(nome)}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) return null;
      const d = await r.json();
      if (!Array.isArray(d?.eventos)) return null;
      const lista: EventosDaCidade = { cidade: nome, em: Date.now(), eventos: (d.eventos as unknown[]).filter(eventoValido).slice(0, 20) };
      // A pessoa saiu da conta enquanto o pedido estava a caminho: nada dela fica guardado
      if (antes === saidas) { try { localStorage.setItem(CHAVE_EVENTOS, JSON.stringify(lista)); } catch { /* sem armazenamento */ } }
      return lista;
    } catch { return null; }
  })().finally(() => { pedidosDeEventos.delete(chave); });
  pedidosDeEventos.set(chave, pedido);
  return pedido;
}

/** Os eventos no formato do widget: de hoje em diante, em ordem, com a tela que o toque abre. Função pura. */
export function eventosParaOWidget(lista: EventoProximo[], hoje: string = hojeISO()): EventoDoWidget[] {
  const emOrdem = lista
    .filter((e) => ehISO(e.data) && e.data >= hoje && e.data <= somarDias(hoje, 6)) // o widget fica nos 7 dias
    .sort((a, b) => a.data.localeCompare(b.data) || (a.hora || "99:99").localeCompare(b.hora || "99:99"));
  // O widget mostra os 2 primeiros: evento que se repete em vários dias (o mesmo nome) entra uma vez na frente;
  // as outras datas dele vão para o fim da lista, para não tomarem o lugar de um evento diferente.
  const vistos = new Set<string>();
  const primeiros: EventoProximo[] = [];
  const repetidos: EventoProximo[] = [];
  for (const e of emOrdem) {
    const nome = chaveDaCidade(e.titulo);
    if (vistos.has(nome)) repetidos.push(e); else { vistos.add(nome); primeiros.push(e); }
  }
  return [...primeiros, ...repetidos]
    .slice(0, EVENTOS_MAX)
    .map((e) => ({ dia: e.data, hora: /^\d{2}:\d{2}$/.test(e.hora ?? "") ? e.hora! : "", titulo: cortar(e.titulo.trim(), 60), caminho: `/app/eventos?id=${e.id}` }));
}

// ─── Alerta severo oficial que o app já tem em mãos ───────────────────────────────────────────────────
// Os avisos chegam pela lista do Início (AvisosDaSol). O widget não pede a lista por conta própria: pedir
// marca os avisos como "vistos no app" no servidor, e aí a pessoa deixaria de receber a notificação.

export interface AvisoParaOWidget { id: string; origem?: string; tipo: string; nivel: string; titulo: string; link: string | null; em: string }

let avisosEmMaos: AvisoParaOWidget[] | null = null;
/** O Início chama isto cada vez que a lista de avisos chega ou muda (inclusive vazia). */
export function informarAvisosAoWidget(lista: AvisoParaOWidget[]): void {
  avisosEmMaos = lista;
  avisarQueMudou();
}
/** null = o Início ainda não carregou os avisos nesta abertura do app */
export const avisosEmMaosDoWidget = () => avisosEmMaos;

/**
 * Escolhe o alerta severo oficial em vigor: aviso de tempo, nível urgente, vindo de órgão público (.gov.br).
 * É a mesma regra que o Início usa para escrever "Alerta oficial". Previsão do tempo da própria Sol não entra.
 * Validade: o servidor mantém o alerta do INMET até o fim do dia em que foi registrado e não manda a hora
 * exata do fim; por isso o widget também o tira no fim daquele dia (horário de Brasília).
 */
export function alertaSeveroDosAvisos(avisos: AvisoParaOWidget[], agora: number = Date.now()): AlertaDoWidget | null {
  for (const a of avisos) {
    if (!a || a.tipo !== "clima" || a.nivel !== "urgente" || !ehLinkOficial(a.link) || !/^[ac]\d+$/.test(a.id) || !a.titulo) continue;
    const em = Date.parse(a.em);
    if (!Number.isFinite(em)) continue;
    const dia = new Date(em).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
    const ate = Date.parse(`${dia}T23:59:59-03:00`);
    if (!Number.isFinite(ate) || ate <= agora) continue;
    let fonte = "fonte oficial";
    try { const h = new URL(a.link!).hostname.replace(/^www\./, ""); fonte = /(^|\.)inmet\.gov\.br$/.test(h) ? "INMET" : h; } catch { /* fica o nome genérico */ }
    return { id: a.id, titulo: cortar(a.titulo.trim(), 120), fonte, em, ate, caminho: `/app/?aviso=${a.id}` };
  }
  return null;
}

// ─── Entregar ao celular ─────────────────────────────────────────────────────────────────────────────

/** O último retrato entregue (serve para manter o tempo e o alerta quando o app abre sem internet). */
export function ultimoDoWidget(): DadosDoWidget | null {
  try {
    const g = JSON.parse(localStorage.getItem(CHAVE_ULTIMO) || "null");
    return g && typeof g === "object" && g.v === 1 ? (g as DadosDoWidget) : null;
  } catch { return null; }
}

// Conta as saídas da conta nesta abertura do app. Uma entrega que estava a caminho quando a pessoa saiu
// não pode deixar dados dela no celular: quem entrega confere este número antes e depois.
let saidas = 0;

/** Entrega o retrato ao celular e pede para os widgets redesenharem. No site e no iPhone não faz nada. */
export async function atualizarWidget(dados: DadosDoWidget): Promise<boolean> {
  if (!widgetDisponivel) return false;
  const texto = JSON.stringify(dados);
  const antes = saidas;
  try {
    await nativo().atualizar({ dados: texto });
    // A pessoa saiu da conta enquanto a entrega acontecia: apaga de novo
    if (antes !== saidas) { await nativo().limpar(); return false; }
    try { localStorage.setItem(CHAVE_ULTIMO, texto); } catch { /* sem armazenamento */ }
    return true;
  } catch { return false; }
}

/** Sair da conta ou excluí-la: apaga do celular o retrato e as miniaturas; o widget volta a "Entre na Sol". */
export async function limparWidget(): Promise<void> {
  saidas++;
  avisosEmMaos = null;
  try { for (const k of [CHAVE_ULTIMO, CHAVE_FOTOS, CHAVE_CONFIG, CHAVE_EVENTOS]) localStorage.removeItem(k); } catch { /* sem armazenamento */ }
  if (!widgetDisponivel) return;
  try { await nativo().limpar(); } catch { /* app antigo, sem o plugin */ }
}

/** Há algum widget da Sol na tela inicial? (também é o número da medição RA-WID-18) */
export async function temWidget(): Promise<{ tem: boolean; quantos: number }> {
  if (!widgetDisponivel) return { tem: false, quantos: 0 };
  try { const r = await nativo().temWidget(); return { tem: !!r.tem, quantos: Number(r.quantos) || 0 }; } catch { return { tem: false, quantos: 0 }; }
}

// ─── Adicionar o widget pelo app (RA-WID-22) ─────────────────────────────────────────────────────────
// No Android o app pode pedir ao celular que mostre a janela "adicionar à tela inicial" de um widget; quem
// confirma é sempre a pessoa, na janela do próprio celular. O iPhone não deixa um app abrir essa tela: lá a
// Sol mostra o passo a passo (src/pages/app/AppWidgetAdicionar.tsx).

/** Os três widgets da tela inicial */
export type TipoDeWidget = "tempo" | "viagem" | "medio";

/** A tela inicial deste Android aceita o pedido feito pelo app? No iPhone e no site, não. */
export async function podePedirWidget(): Promise<boolean> {
  if (!widgetDisponivel || plataforma !== "android") return false;
  try { return (await nativo().podeAdicionar()).pode === true; } catch { return false; /* app antigo, sem este pedido */ }
}

/** Pede ao Android a janela "adicionar à tela inicial". true = o celular recebeu o pedido (a pessoa ainda confirma). */
export async function pedirWidget(tipo: TipoDeWidget): Promise<boolean> {
  if (!widgetDisponivel || plataforma !== "android") return false;
  try { return (await nativo().adicionar({ tipo })).pediu === true; } catch { return false; }
}

/** Toque num widget: o celular diz qual tela abrir (sempre dentro de /app/). Devolve a função que desliga. */
export function aoTocarNoWidget(abrir: (caminho: string, origem: string) => void): () => void {
  if (!widgetDisponivel) return () => { /* nada a desligar */ };
  const ouvinte = nativo().addListener("toque", (e) => { if (caminhoDoApp(e?.caminho)) abrir(e.caminho, String(e.origem ?? "")); }).catch(() => null);
  return () => { void ouvinte.then((o) => o?.remove()).catch(() => { /* ok */ }); };
}

// ─── Cidade do tempo (RA-WID-04) ─────────────────────────────────────────────────────────────────────
// A mesma do cabeçalho do Início: onde a pessoa está, quando o app já tem a posição nesta sessão; senão o
// destino do roteiro de agora; senão o do cadastro. Aqui nada pede a localização: só lê o que o app já tem.
export function cidadeParaOWidget(destinoAtual: string | null | undefined, perfil?: Pick<ClientProfile, "destination" | "originCity"> | null): { nome: string; coord: Coord | null; ondeEstou: boolean } | null {
  try {
    const g = JSON.parse(sessionStorage.getItem("sol_cidade_posicao") || "null");
    if (g && typeof g.nome === "string" && g.nome && Number.isFinite(g.lat) && Number.isFinite(g.lng)) return { nome: g.nome, coord: { lat: g.lat, lng: g.lng }, ondeEstou: true };
  } catch { /* sem posição guardada */ }
  const nome = destinoAtual || perfil?.destination || perfil?.originCity || null;
  return nome ? { nome, coord: null, ondeEstou: false } : null;
}

// ─── Fotos do carrossel (RA-WID-06 e 07) ─────────────────────────────────────────────────────────────
// Só fotos do álbum da própria pessoa, das viagens que ela marcou. O celular guarda miniaturas pequenas
// (não a foto inteira), numa pasta que só o app lê. Desligar o bloco apaga as miniaturas na hora.

export const FOTOS_MAX = 8;
const LADO_MAX_PX = 480;

/** "João Pessoa\nset/26" */
function legendaDaFoto(titulo: string, inicio: string): string {
  const d = new Date(inicio);
  if (Number.isNaN(d.getTime())) return cortar(cidadeCurta(titulo), 28);
  const mes = d.toLocaleDateString("pt-BR", { month: "short", timeZone: "America/Sao_Paulo" }).replace(".", "");
  const ano = d.toLocaleDateString("pt-BR", { year: "2-digit", timeZone: "America/Sao_Paulo" });
  return `${cortar(cidadeCurta(titulo), 28)}\n${mes}/${ano}`;
}

/** As fotos que entram no carrossel: das viagens marcadas, as mais recentes primeiro, revezando entre as viagens. */
export function fotosEscolhidas(album: Album | null | undefined, config: ConfigDoWidget): { url: string; legenda: string }[] {
  if (!album || !config.fotos) return [];
  const grupos = album.grupos.filter((g) => config.viagensDasFotos.includes(g.inicio) && g.fotos.length);
  const filas = grupos.map((g) => [...g.fotos].reverse().map((f) => ({ url: f.url, legenda: legendaDaFoto(g.titulo, g.inicio) })));
  const lista: { url: string; legenda: string }[] = [];
  for (let i = 0; lista.length < FOTOS_MAX && filas.some((f) => f[i]); i++) {
    for (const f of filas) if (f[i] && lista.length < FOTOS_MAX && /^https:\/\//i.test(f[i].url)) lista.push(f[i]);
  }
  return lista;
}

async function miniatura(url: string): Promise<string | null> {
  try {
    const r = await fetch(url);
    if (!r.ok) return null;
    const bmp = await createImageBitmap(await r.blob());
    const escala = Math.min(1, LADO_MAX_PX / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bmp.width * escala));
    canvas.height = Math.max(1, Math.round(bmp.height * escala));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close?.();
    const base64 = canvas.toDataURL("image/jpeg", 0.72).split(",")[1] ?? "";
    return base64 && base64.length < 380_000 ? base64 : null;
  } catch { return null; }
}

interface FotosGuardadas { assinatura: string; fotos: FotoDoWidget[]; completo: boolean; em: number }
function fotosGuardadas(): FotosGuardadas {
  try {
    const g = JSON.parse(localStorage.getItem(CHAVE_FOTOS) || "null");
    if (g && typeof g.assinatura === "string" && Array.isArray(g.fotos)) return { assinatura: g.assinatura, fotos: g.fotos, completo: g.completo === true, em: Number(g.em) || 0 };
  } catch { /* nada guardado */ }
  return { assinatura: "", fotos: [], completo: true, em: 0 };
}
// Foto que não baixou (sem internet, endereço fora do ar) é tentada de novo só depois deste tempo
const NOVA_TENTATIVA_MS = 6 * 3600_000;

/** Apaga as miniaturas do celular (bloco desligado, viagens desmarcadas, saída da conta). */
export async function apagarFotosDoWidget(): Promise<void> {
  try { localStorage.removeItem(CHAVE_FOTOS); } catch { /* sem armazenamento */ }
  if (!widgetDisponivel) return;
  try { await nativo().apagarFotos(); } catch { /* app antigo, sem o plugin */ }
}

let sincronizando: Promise<FotoDoWidget[]> | null = null;
/**
 * Deixa no celular as miniaturas das fotos escolhidas e devolve a lista para o retrato.
 * Só baixa quando a escolha mudou e quando há widget colocado (sem widget, não gasta a internet da pessoa).
 */
export function sincronizarFotosDoWidget(album: Album | null | undefined, config: ConfigDoWidget): Promise<FotoDoWidget[]> {
  if (!widgetDisponivel) return Promise.resolve([]);
  // Já há uma rodada em andamento (com a escolha anterior): espera terminar e refaz com a escolha de agora
  if (sincronizando) return sincronizando.then(() => sincronizarFotosDoWidget(album, config), () => sincronizarFotosDoWidget(album, config));
  sincronizando = (async () => {
    const guardadas = fotosGuardadas();
    if (!config.fotos) {
      if (guardadas.assinatura) await apagarFotosDoWidget();
      return [];
    }
    // Álbum ainda não carregado: fica com o que já estava no celular
    if (!album) return guardadas.fotos;
    const escolhidas = fotosEscolhidas(album, config);
    const assinatura = escolhidas.map((f) => f.url).join("|");
    if (assinatura === guardadas.assinatura && (guardadas.completo || Date.now() - guardadas.em < NOVA_TENTATIVA_MS)) return guardadas.fotos;
    if (!escolhidas.length) { await apagarFotosDoWidget(); return []; }
    // A escolha mudou: as miniaturas antigas saem do celular antes de qualquer outra coisa
    await apagarFotosDoWidget();
    if (!(await temWidget()).tem) return [];
    const antes = saidas;
    const fotos: FotoDoWidget[] = [];
    for (let i = 0; i < escolhidas.length; i++) {
      const base64 = await miniatura(escolhidas[i].url);
      // A pessoa saiu da conta no meio do caminho: nada dela fica no celular
      if (antes !== saidas) { await apagarFotosDoWidget(); return []; }
      if (!base64) continue;
      const arquivo = `f${i}.jpg`;
      try { if ((await nativo().salvarFoto({ nome: arquivo, base64 })).ok) fotos.push({ arquivo, legenda: escolhidas[i].legenda }); } catch { /* essa foto fica de fora */ }
    }
    if (antes !== saidas) { await apagarFotosDoWidget(); return []; }
    const guardar: FotosGuardadas = { assinatura, fotos, completo: fotos.length === escolhidas.length, em: Date.now() };
    try { localStorage.setItem(CHAVE_FOTOS, JSON.stringify(guardar)); } catch { /* sem armazenamento */ }
    return fotos;
  })().finally(() => { sincronizando = null; });
  return sincronizando;
}
