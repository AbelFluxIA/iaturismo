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
  return n <= 0 ? "direto" : n === 1 ? "1 escala" : `${n} escalas`;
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

/** Voos guardados da pessoa. `deNovo` = depois de adicionar ou apagar (não reaproveita pedido em andamento). */
export function carregarMeusVoos(token: string | null, deNovo = false): Promise<Resposta<MeusVoos>> {
  if (deNovo) return pedirVoos<MeusVoos>(token, "");
  return umaVez(`meus|${token ?? ""}`, () => pedirVoos<MeusVoos>(token, ""));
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
}
