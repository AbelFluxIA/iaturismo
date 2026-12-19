import { API_URL } from "@/contexts/ClientAuthContext";

// V2 · VOO: passagens e voos da pessoa. A Sol só mostra opções e guarda o voo que a pessoa informou
// (companhia, número, data e trajeto). Não vende, não cobra e não emite passagem.

export interface Lugar { codigo: string; cidade: string }
export interface Aeroporto { codigo: string; nome: string; cidade: string; pais: string }
export interface Segmento { companhia: string | null; numero: string | null; operadora: string | null; origem: string; destino: string; partida: string; chegada: string; duracaoMin: number; aeronave: string | null }
// partida e chegada são a hora LOCAL do aeroporto ("AAAA-MM-DDTHH:MM:SS", sem fuso): mostradas como vêm,
// nunca convertidas para o fuso do aparelho.
export interface Trecho { companhia: string | null; duracaoMin: number; escalas: number; origem: string; destino: string; partida: string; chegada: string; segmentos: Segmento[] }
export interface Opcao { id: string; preco: number; moeda: string; mista: boolean; ida: Trecho; volta: Trecho | null }
export interface Busca { consultadoEm: string; fonte: string; opcoes: Opcao[] }
export interface LinkDeCompra { parceiro: string; tipo: "companhia" | "agencia" | null; tarifa: string | null; preco: number | null; moeda: string | null; trechos: ("ida" | "volta")[]; url: string }
export interface Voo { id: number; viagemId: number | null; companhia: string; companhiaNome: string | null; numero: string; data: string; origem: string; destino: string; partida: string | null; chegada: string | null; fonte: "ignav" | "pessoa" }
export interface MeusVoos { ligado: boolean; podeBuscar: boolean; origemPadrao: Lugar | null; voos: Voo[] }
export type ParaViagem =
  | { estado: "tem-voo" | "passou" | "sem-aeroporto" | "mesma-cidade" }
  | { estado: "sem-origem"; destino: Lugar | null }
  | ({ estado: "ok"; origem: Lugar; destino: Lugar; ida: string; volta: string | null } & Busca);
export interface VooConferido { companhiaNome: string | null; partida: string; chegada: string; duracaoMin: number }
export type Conferencia = { achou: true; voo: VooConferido } | { achou: false };

// ---------- texto ----------

/** "2027-01-18T23:15:00" (ou só "23:15") → "23:15" */
export function hora(local: string | null | undefined): string {
  const m = /(?:^|[T ])(\d{2}):(\d{2})/.exec(local ?? "");
  return m ? `${m[1]}:${m[2]}` : "";
}

/** "2027-01-18T23:15:00" → "18/01" */
export function diaCurto(local: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(local ?? "");
  return m ? `${m[3]}/${m[2]}` : "";
}

/** 195 → "3h15"; 180 → "3h"; 45 → "45min" */
export function duracao(min: number | null | undefined): string {
  if (typeof min !== "number" || !Number.isFinite(min) || min <= 0) return "";
  const total = Math.round(min), h = Math.floor(total / 60), m = total % 60;
  if (h === 0) return `${m}min`;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, "0")}`;
}

/** Preço em português do Brasil; sem centavos quando o valor é inteiro. */
export function preco(valor: number, moeda: string | null | undefined): string {
  const casas = Number.isInteger(valor) ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {};
  try {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: moeda || "BRL", ...casas }).format(valor);
  } catch {
    // moeda que o aparelho não conhece
    return `${moeda ?? ""} ${valor.toLocaleString("pt-BR")}`.trim();
  }
}

/** Quantos dias depois da partida o trecho chega (0 = no mesmo dia). */
export function chegaOutroDia(trecho: { partida: string | null; chegada: string | null }): number {
  const dia = (s: string | null) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s ?? "");
    return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  };
  const sai = dia(trecho.partida), chega = dia(trecho.chegada);
  if (sai == null || chega == null) return 0;
  return Math.max(0, Math.round((chega - sai) / 86_400_000));
}

export function escalasTexto(n: number): string {
  return n <= 0 ? "direto" : n === 1 ? "1 parada" : `${n} paradas`;
}

const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
/** "2026-10-05" (ou com hora) → "seg 05/10"; com `ano`, "seg 05/10/2026". É o dia do calendário, sem fuso. */
export function diaDaSemana(local: string | null | undefined, ano = false): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(local ?? "");
  if (!m) return "";
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(d.getTime())) return "";
  return `${SEMANA[d.getUTCDay()]} ${m[3]}/${m[2]}${ano ? `/${m[1]}` : ""}`;
}

/** Datas de uma viagem em poucas letras: "04/10", "04 e 05/10", "04 a 08/10" ou "28/09 a 02/10". */
export function datasDaViagem(chegada: string | null | undefined, saida: string | null | undefined): string {
  const c = /^(\d{4})-(\d{2})-(\d{2})/.exec(chegada ?? ""), s = /^(\d{4})-(\d{2})-(\d{2})/.exec(saida ?? "");
  if (!c) return "";
  if (!s || s[0] <= c[0]) return `${c[3]}/${c[2]}`;
  if (c[1] !== s[1] || c[2] !== s[2]) return `${c[3]}/${c[2]} a ${s[3]}/${s[2]}`;
  return `${c[3]} ${Number(s[3]) - Number(c[3]) === 1 ? "e" : "a"} ${s[3]}/${s[2]}`;
}

/** Nome de quem dá os horários e os preços de voo, como aparece para a pessoa. */
export const FONTE_DE_VOOS = "Ignav";

/** Hora do aparelho agora: "17:40" */
export function horaAgora(): string {
  return new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

/** Momento da consulta, na hora do aparelho: "hoje, 17:40" ou "05/10, 17:40". Sem data válida, "". */
export function consultadoQuando(iso: string | null | undefined): string {
  const d = new Date(iso ?? "");
  if (!iso || Number.isNaN(d.getTime())) return "";
  const h = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const hoje = new Date();
  const mesmoDia = d.getFullYear() === hoje.getFullYear() && d.getMonth() === hoje.getMonth() && d.getDate() === hoje.getDate();
  return mesmoDia ? `hoje, ${h}` : `${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}, ${h}`;
}

/** "Consultado às 14:32" (hora do aparelho) */
export function consultadoTexto(iso: string | null | undefined): string {
  const d = new Date(iso ?? "");
  if (Number.isNaN(d.getTime())) return "Consultado agora";
  return `Consultado às ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}

/** Aeroportos onde o trecho faz escala (o destino de cada voo, menos o último). */
export function conexoes(trecho: Trecho): string[] {
  return (trecho.segmentos ?? []).slice(0, -1).map((s) => s.destino).filter(Boolean);
}

/** Número do voo como a pessoa vê no bilhete: "LA 4726". */
export function numeroDoVoo(s: { companhia: string | null; numero: string | null }): string | null {
  const numero = (s.numero ?? "").trim();
  if (!numero) return null;
  const junto = /^([A-Za-z0-9]{2})\s*(\d{1,4}[A-Za-z]?)$/.exec(numero);
  if (junto && /[A-Za-z]/.test(junto[1])) return `${junto[1].toUpperCase()} ${junto[2]}`;
  const codigo = (s.companhia ?? "").trim();
  return /^[A-Za-z0-9]{2,3}$/.test(codigo) ? `${codigo.toUpperCase()} ${numero}` : numero;
}

/** "São Paulo (GRU)"; sem o nome da cidade, só o código. */
export function rotuloLugar(l: Lugar): string {
  return l.cidade ? `${l.cidade} (${l.codigo})` : l.codigo;
}

// ---------- telas do voo ----------

/** Tela "Voo da viagem" de um voo guardado. */
export const rotaDoVoo = (id: number) => `/app/v2/voo/${id}`;

/** O que a tela "Adicionar voo" aceita no endereço. Só preenche os campos: nada é procurado nem salvo sozinho. */
export interface VooParaPreencher { viagemId?: number | null; companhia?: string | null; numero?: string | null; data?: string | null; de?: string | null; para?: string | null }

export function rotaAdicionarVoo(p: VooParaPreencher = {}): string {
  const q = new URLSearchParams();
  if (p.viagemId) q.set("viagem", String(p.viagemId));
  if (p.companhia) q.set("companhia", p.companhia);
  if (p.numero) q.set("numero", p.numero);
  if (p.data) q.set("data", p.data);
  if (p.de) q.set("de", p.de);
  if (p.para) q.set("para", p.para);
  const texto = q.toString();
  return `/app/v2/voo/novo${texto ? `?${texto}` : ""}`;
}

/** Primeiro voo de uma opção de passagem, para preencher a tela "Adicionar voo" (a pessoa confere antes de salvar). */
export function vooDaOpcao(opcao: Opcao, trechos?: ("ida" | "volta")[] | null): VooParaPreencher {
  const soVolta = Array.isArray(trechos) && trechos.length === 1 && trechos[0] === "volta";
  const t = soVolta && opcao.volta ? opcao.volta : opcao.ida;
  const s = (t.segmentos ?? [])[0];
  if (!s) return { data: (t.partida ?? "").slice(0, 10), de: t.origem, para: t.destino };
  const m = /^([A-Z0-9]{2}) (\d{1,4})$/.exec(numeroDoVoo(s) ?? "");
  return { ...(m ? { companhia: m[1], numero: m[2].replace(/^0+(?=\d)/, "") } : {}), data: (s.partida ?? "").slice(0, 10), de: s.origem, para: s.destino };
}

const maisDias = (iso: string, n: number) => new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)) + n)).toISOString().slice(0, 10);

/**
 * "ida" ou "volta" só quando dá para afirmar; senão null (a tela escreve só "Voo").
 * Datas: ida = sai até 2 dias antes da chegada da viagem; volta = sai no dia da saída ou no seguinte.
 * Aeroportos desmentem a data quando: o voo "de ida" chega na cidade de saída da pessoa (`casa`), o "de volta"
 * sai dela, ou a viagem tem o mesmo trajeto, no mesmo sentido, do outro lado.
 */
export function sentidoDoVoo(voo: Voo, viagem: { chegada: string; saida: string } | null | undefined, daViagem: Voo[], casa?: string | null): "ida" | "volta" | null {
  const chegada = (viagem?.chegada ?? "").slice(0, 10), saida = (viagem?.saida ?? "").slice(0, 10);
  const ehDia = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d);
  if (!ehDia(chegada) || !ehDia(saida) || saida <= chegada) return null;
  const pelaData = (v: Voo): "ida" | "volta" | null => (!ehDia(v.data) ? null
    : v.data >= maisDias(chegada, -2) && v.data <= chegada ? "ida"
    : v.data >= saida && v.data <= maisDias(saida, 1) ? "volta"
    : null);
  const sentido = pelaData(voo);
  if (!sentido) return null;
  if (casa && (sentido === "ida" ? voo.destino === casa : voo.origem === casa)) return null;
  const outroLado = sentido === "ida" ? "volta" : "ida";
  if (daViagem.some((o) => o.id !== voo.id && pelaData(o) === outroLado && o.origem === voo.origem && o.destino === voo.destino)) return null;
  return sentido;
}

/** "Voo de ida", "Voo de volta" ou só "Voo". */
export const rotuloDoSentido = (sentido: "ida" | "volta" | null) => (sentido === "ida" ? "Voo de ida" : sentido === "volta" ? "Voo de volta" : "Voo");

// ---------- cidade de saída guardada no aparelho ----------

const CHAVE_ORIGEM = "sol_voo_origem";

export function lerOrigem(): Lugar | null {
  try {
    const j = JSON.parse(localStorage.getItem(CHAVE_ORIGEM) ?? "null") as Partial<Lugar> | null;
    if (j && typeof j.codigo === "string" && /^[A-Z]{3}$/.test(j.codigo)) return { codigo: j.codigo, cidade: typeof j.cidade === "string" ? j.cidade : "" };
  } catch { /* aparelho sem armazenamento ou valor estragado */ }
  return null;
}

export function guardarOrigem(l: Lugar): void {
  try { localStorage.setItem(CHAVE_ORIGEM, JSON.stringify({ codigo: l.codigo, cidade: l.cidade })); } catch { /* sem armazenamento: vale só nesta tela */ }
}

// ---------- servidor ----------

export interface Resposta<T> {
  ok: boolean;
  /** 0 = sem conexão */
  status: number;
  dados: T | null;
  /** Mensagem do servidor para mostrar à pessoa, quando houver */
  erro: string | null;
  /** 503 com { ligado: false }: a busca de voos está desligada */
  desligado: boolean;
}

/** GET (sem corpo) ou POST (com corpo) em /api/app/v2/voos. Nunca lança erro. */
export async function pedirVoos<T>(token: string | null, caminho: string, corpo?: unknown): Promise<Resposta<T>> {
  try {
    const r = await fetch(`${API_URL}/api/app/v2/voos${caminho}`, corpo === undefined
      ? { headers: { Authorization: `Bearer ${token}` } }
      : { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) });
    const j = await r.json().catch(() => null);
    return {
      ok: r.ok,
      status: r.status,
      dados: r.ok ? (j as T) : null,
      erro: !r.ok && j && typeof j.error === "string" ? j.error : null,
      desligado: r.status === 503 && !!j && j.ligado === false,
    };
  } catch {
    return { ok: false, status: 0, dados: null, erro: null, desligado: false };
  }
}

// O mesmo pedido feito duas vezes ao mesmo tempo (duas telas, ou o React repetindo o efeito) vira um só.
const emAndamento = new Map<string, Promise<unknown>>();
function umaVez<T>(chave: string, pedir: () => Promise<Resposta<T>>): Promise<Resposta<T>> {
  const ja = emAndamento.get(chave) as Promise<Resposta<T>> | undefined;
  if (ja) return ja;
  const p = pedir().then((r) => { emAndamento.delete(chave); return r; });
  emAndamento.set(chave, p);
  return p;
}

// Voos guardados: a resposta boa vale por 1 minuto, para o Início, a tela da viagem e a tela do voo não
// pedirem a mesma lista a cada abertura. Adicionar ou apagar um voo joga a resposta fora (esquecerParaViagem).
const MEUS_VALE_MS = 60 * 1000;
let meusGuardados: { chave: string; em: number; resposta: Resposta<MeusVoos> } | null = null;
let meusVersao = 0;

/** Voos guardados da pessoa. `deNovo` = depois de adicionar ou apagar (não reaproveita resposta nem pedido em andamento). */
export function carregarMeusVoos(token: string | null, deNovo = false): Promise<Resposta<MeusVoos>> {
  const chave = `meus|${token ?? ""}`;
  if (!deNovo && meusGuardados && meusGuardados.chave === chave && Date.now() - meusGuardados.em < MEUS_VALE_MS) return Promise.resolve(meusGuardados.resposta);
  const pedir = async () => {
    const versao = meusVersao;
    const r = await pedirVoos<MeusVoos>(token, "");
    // Só guarda se nenhum voo foi adicionado ou apagado enquanto o pedido estava a caminho
    if (versao === meusVersao && r.ok && r.dados && Array.isArray(r.dados.voos)) meusGuardados = { chave, em: Date.now(), resposta: r };
    return r;
  };
  return deNovo ? pedir() : umaVez(chave, pedir);
}

// Cada busca de aeroporto custa: o mesmo texto não é pedido duas vezes enquanto o app está aberto.
const aeroportosVistos = new Map<string, Aeroporto[]>();
export async function buscarAeroportos(token: string | null, texto: string): Promise<Resposta<Aeroporto[]>> {
  const q = texto.trim().toLowerCase();
  const visto = aeroportosVistos.get(q);
  if (visto) return { ok: true, status: 200, dados: visto, erro: null, desligado: false };
  return umaVez(`aero|${q}`, async () => {
    const r = await pedirVoos<{ aeroportos: Aeroporto[] }>(token, `/aeroportos?q=${encodeURIComponent(q)}`);
    const lista = r.ok && r.dados && Array.isArray(r.dados.aeroportos) ? r.dados.aeroportos : null;
    if (lista) {
      if (aeroportosVistos.size >= 80) aeroportosVistos.clear();
      aeroportosVistos.set(q, lista);
    }
    return { ...r, ok: !!lista, dados: lista };
  });
}

// Passagens sugeridas para uma viagem: a resposta vale por alguns minutos, para a tela da viagem e a
// tela "Voos" não pagarem duas buscas iguais. O horário da consulta aparece para a pessoa.
const VALE_MS = 10 * 60 * 1000;
const paraViagemGuardadas = new Map<string, { em: number; dados: ParaViagem }>();
const chaveParaViagem = (token: string | null, viagemId: number, origem: string | null) => `${token ?? ""}|${viagemId}|${origem ?? ""}`;

export function paraViagemGuardada(token: string | null, viagemId: number, origem: string | null): ParaViagem | null {
  const g = paraViagemGuardadas.get(chaveParaViagem(token, viagemId, origem));
  return g && Date.now() - g.em < VALE_MS ? g.dados : null;
}

export async function buscarParaViagem(token: string | null, viagemId: number, origem: string | null): Promise<Resposta<ParaViagem>> {
  const guardada = paraViagemGuardada(token, viagemId, origem);
  if (guardada) return { ok: true, status: 200, dados: guardada, erro: null, desligado: false };
  const chave = chaveParaViagem(token, viagemId, origem);
  return umaVez(`viagem|${chave}`, async () => {
    const r = await pedirVoos<ParaViagem>(token, `/para-viagem?viagem=${encodeURIComponent(String(viagemId))}${origem ? `&origem=${encodeURIComponent(origem)}` : ""}`);
    const valida = r.ok && !!r.dados && typeof r.dados.estado === "string" && (r.dados.estado !== "ok" || Array.isArray(r.dados.opcoes));
    if (valida && r.dados) paraViagemGuardadas.set(chave, { em: Date.now(), dados: r.dados });
    return valida ? r : { ...r, ok: false, dados: null };
  });
}

/** Depois de adicionar ou apagar um voo, a resposta guardada deixa de valer. */
export function esquecerParaViagem(): void {
  paraViagemGuardadas.clear();
  meusGuardados = null;
  meusVersao += 1;
}
