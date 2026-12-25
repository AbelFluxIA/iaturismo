// Localização de lugares (Nominatim/OpenStreetMap), rota pelas ruas (OSRM) e
// previsão do tempo (Open-Meteo). Serviços gratuitos e sem chave.

import { UFS } from "@/lib/fotoLugar";
import { ehNativo } from "@/lib/nativo";
import { registerPlugin } from "@capacitor/core";
import type { BackgroundGeolocationPlugin } from "@capacitor-community/background-geolocation";
import { anotarMotivo, ligarLocalizacaoDoCelular, localizacaoDoCelularLigada, motivoSemPosicao } from "@/lib/gps";

export type Coord = { lat: number; lng: number };

// O Nominatim aceita no máximo 1 consulta por segundo: fila única + memória no aparelho.
// v2: a v1 guardava "não achei" para todo lugar fora do Brasil (a busca só olhava o Brasil).
const GEO_CHAVE = "sol_geo_v2";
const geoCache: Record<string, Coord | null> = (() => {
  try { localStorage.removeItem("sol_geo_v1"); return JSON.parse(localStorage.getItem(GEO_CHAVE) || "{}"); } catch { return {}; }
})();
let filaGeo: Promise<unknown> = Promise.resolve();

/** O texto é de um lugar no Brasil? "João Pessoa - PB", "Gramado, RS", "Recife, Brasil". Fora disso, não dá para afirmar. */
export function ehDoBrasil(texto: string | null | undefined): boolean {
  const t = (texto ?? "").trim();
  if (!t) return false;
  if (/(?:,|-|–)\s*bra[sz]il\s*$/i.test(t)) return true;
  const fim = t.match(/(?:\s[-–]\s*|,\s*|\/\s*)([A-Za-z]{2})\s*$/);
  return !!fim && !!UFS[fim[1].toUpperCase()];
}
/** O texto diz que o lugar é de outro país? "Praga, República Tcheca", "Lisboa - Portugal" */
export function ehDeFora(texto: string | null | undefined): boolean {
  const t = (texto ?? "").trim();
  return !!t && !ehDoBrasil(t) && /(?:,|\s[-–]\s)\s*\p{L}[\p{L} .'-]{2,}$/u.test(t);
}

async function buscarNoMapa(query: string, filtro: string): Promise<Coord | null | undefined> {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1${filtro}`,
    { headers: { "Accept-Language": "pt-BR" } }
  );
  if (!res.ok) return undefined; // erro do serviço: não memoriza, tenta de novo depois
  const data = await res.json();
  return data[0] ? { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) } : null;
}

/**
 * Onde fica um lugar (cidade ou parada do roteiro).
 *  - `brasil: true`  → procura só no Brasil (roteiro em cidade brasileira);
 *  - `brasil: false` → procura no mundo; com `perto` (o centro do destino), só na região dele, para não cair num
 *    lugar de mesmo nome em outro país;
 *  - sem dizer: "Cidade - UF" procura no Brasil, "Cidade, País" no mundo, e nome solto tenta o Brasil e depois o mundo.
 * Antes a busca era sempre só no Brasil: viagem para fora ficava sem previsão do tempo e sem mapa.
 */
export function geocode(query: string, opts: { brasil?: boolean; perto?: Coord | null } = {}): Promise<Coord | null> {
  const brasil = opts.brasil ?? (ehDoBrasil(query) ? true : ehDeFora(query) ? false : undefined);
  const caixa = brasil === false && opts.perto
    ? `&viewbox=${(opts.perto.lng - 1.5).toFixed(3)},${(opts.perto.lat + 1.5).toFixed(3)},${(opts.perto.lng + 1.5).toFixed(3)},${(opts.perto.lat - 1.5).toFixed(3)}&bounded=1`
    : "";
  const chave = brasil === true ? query : `${query}|${brasil === false ? "mundo" : "auto"}${caixa ? `|${opts.perto!.lat.toFixed(1)},${opts.perto!.lng.toFixed(1)}` : ""}`;
  if (chave in geoCache) return Promise.resolve(geoCache[chave]);
  const espera = () => new Promise((r) => setTimeout(r, 1100));
  const tarefa = filaGeo.then(async () => {
    if (chave in geoCache) return geoCache[chave];
    let pt: Coord | null | undefined;
    try {
      if (brasil === true) pt = await buscarNoMapa(query, "&countrycodes=br");
      else if (brasil === false) pt = await buscarNoMapa(query, caixa);
      else {
        pt = await buscarNoMapa(query, "&countrycodes=br");
        if (pt === null) { await espera(); pt = await buscarNoMapa(query, ""); }
      }
      if (pt !== undefined) {
        geoCache[chave] = pt; // só memoriza respostas válidas (erro de rede tenta de novo depois)
        try { localStorage.setItem(GEO_CHAVE, JSON.stringify(geoCache)); } catch { /* sem armazenamento */ }
      }
    } catch { /* tenta de novo numa próxima abertura */ }
    await espera();
    return pt ?? null;
  });
  filaGeo = tarefa.catch(() => null);
  return tarefa;
}

// Ponto no mapa → nome da cidade ("João Pessoa - PB" no Brasil, "Lisboa, Portugal" fora), pelo Nominatim.
// Usado para sugerir a cidade de uma viagem passada a partir do lugar das fotos (RA-VIA-06).
export function cidadeDoPonto(c: Coord): Promise<string | null> {
  const tarefa = filaGeo.then(async () => {
    let nome: string | null = null;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${c.lat.toFixed(2)}&lon=${c.lng.toFixed(2)}&format=json&zoom=10&addressdetails=1`,
        { headers: { "Accept-Language": "pt-BR" } }
      );
      if (res.ok) {
        const a = (await res.json())?.address ?? {};
        const cidade: string | undefined = a.city ?? a.town ?? a.village ?? a.municipality ?? a.county;
        const uf = typeof a["ISO3166-2-lvl4"] === "string" && a["ISO3166-2-lvl4"].startsWith("BR-") ? a["ISO3166-2-lvl4"].slice(3) : null;
        if (cidade) nome = a.country_code === "br" ? (uf ? `${cidade} - ${uf}` : cidade) : a.country ? `${cidade}, ${a.country}` : cidade;
      }
    } catch { /* sem sugestão de cidade */ }
    await new Promise((r) => setTimeout(r, 1100));
    return nome;
  });
  filaGeo = tarefa.catch(() => null);
  return tarefa;
}

// ─── Busca de cidades enquanto a pessoa digita ──────────────────────────────
// "Curit" → [{ nome: "Curitiba", uf: "PR", rotulo: "Curitiba - PR" }]
// A lista vem dos municípios oficiais do IBGE com a população do Censo 2022 (src/data/cidades-br.json, gerada
// das APIs públicas do IBGE), e não mais de um serviço de mapas: ele devolvia povoados e sítios com o nome
// digitado ("Paraíba - PE") na frente das cidades. Cidade maior aparece primeiro; nome de estado traz as
// principais cidades dele. Só quando nada bate (lugar fora do Brasil, vila) a busca vai ao serviço de mapas.
export interface CidadeAchada { nome: string; uf: string | null; rotulo: string }

const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const CAPITAIS: Record<string, string> = {
  AC: "Rio Branco", AL: "Maceió", AP: "Macapá", AM: "Manaus", BA: "Salvador", CE: "Fortaleza", DF: "Brasília", ES: "Vitória", GO: "Goiânia",
  MA: "São Luís", MT: "Cuiabá", MS: "Campo Grande", MG: "Belo Horizonte", PA: "Belém", PB: "João Pessoa", PR: "Curitiba", PE: "Recife",
  PI: "Teresina", RJ: "Rio de Janeiro", RN: "Natal", RS: "Porto Alegre", RO: "Porto Velho", RR: "Boa Vista", SC: "Florianópolis",
  SP: "São Paulo", SE: "Aracaju", TO: "Palmas",
};
// Quem digita o nome do estado vê primeiro estas cidades (depois da capital); nos outros estados, as maiores
const DESTAQUES_UF: Record<string, string[]> = { PB: ["Campina Grande", "Cabedelo", "Conde", "Bananeiras", "Areia"] };
// Lugares de viagem conhecidos que não são município (ficam dentro de um); entram na busca como as cidades
const LUGARES: [string, string][] = [
  ["Porto de Galinhas", "PE"], ["Pipa", "RN"], ["Jericoacoara", "CE"], ["Canoa Quebrada", "CE"], ["Morro de São Paulo", "BA"],
  ["Trancoso", "BA"], ["Arraial d'Ajuda", "BA"], ["Caraíva", "BA"], ["Praia do Forte", "BA"], ["Boipeba", "BA"],
  ["Chapada Diamantina", "BA"], ["Chapada dos Veadeiros", "GO"], ["Lençóis Maranhenses", "MA"], ["Jalapão", "TO"],
  ["Alter do Chão", "PA"], ["Ilha Grande", "RJ"], ["Monte Verde", "MG"], ["Ilha do Mel", "PR"], ["Praia do Rosa", "SC"],
  ["Jacumã", "PB"], ["Praia de Coqueirinho", "PB"], ["Picãozinho", "PB"],
];

interface Cidade { nome: string; uf: string; n: string }
let cidadesBR: Promise<Cidade[]> | null = null;
function carregarCidades(): Promise<Cidade[]> {
  if (!cidadesBR) {
    cidadesBR = import("@/data/cidades-br.json").then((m) => {
      // Cada linha: "Nome|UF|população", já da maior para a menor
      const lista = (m.default as string[]).map((l) => { const [nome, uf, pop] = l.split("|"); return { nome, uf, n: semAcento(nome), pop: Number(pop) || 0 }; });
      for (const [nome, uf] of LUGARES) lista.push({ nome, uf, n: semAcento(nome), pop: 150_000 });
      return lista.sort((a, b) => b.pop - a.pop).map(({ nome, uf, n }) => ({ nome, uf, n }));
    });
    cidadesBR.catch(() => { cidadesBR = null; });
  }
  return cidadesBR;
}

const ESTADOS = Object.entries(UFS).map(([uf, nome]) => ({ uf, n: semAcento(nome) }));
const UF_POR_NOME: Record<string, string> = Object.fromEntries(Object.entries(UFS).map(([uf, nome]) => [nome.toLowerCase(), uf]));
const MAX_CIDADES = 5; // RA-ROT-14: até 5 itens

// Ordem da lista: 1 cidade com exatamente o nome digitado; 2 cidades do estado digitado; 3 cidades que começam com
// o texto; 4 as que têm uma palavra começando com ele; 5 as que o contêm. Cidade de outro país entra logo depois
// das brasileiras do mesmo nível (1,5 e 3,5). Dentro do nível, a maior primeiro.
interface Achado extends CidadeAchada { nivel: number }

function procurarNoBrasil(cidades: Cidade[], texto: string): Achado[] {
  let q = semAcento(texto);
  // "joao pessoa pb", "João Pessoa - PB": a sigla no fim limita a busca ao estado
  let soUf: string | null = null;
  const fim = q.match(/^(.{3,}) ([a-z]{2})$/);
  if (fim && UFS[fim[2].toUpperCase()]) { q = fim[1]; soUf = fim[2].toUpperCase(); }
  if (q.length < 2) return []; // RA-ROT-14: a partir de 2 letras
  const base = soUf ? cidades.filter((c) => c.uf === soUf) : cidades;

  const achadas: Achado[] = [];
  const vistos = new Set<string>();
  const por = (c: Cidade, nivel: number) => {
    if (vistos.has(`${c.n}|${c.uf}`)) return;
    vistos.add(`${c.n}|${c.uf}`);
    achadas.push({ nome: c.nome, uf: c.uf, rotulo: `${c.nome} - ${c.uf}`, nivel });
  };

  const exatas = base.filter((c) => c.n === q).slice(0, 2);
  exatas.forEach((c) => por(c, 1));

  // O estado: nome inteiro ("paraiba") ou um começo que cobre a maior parte do nome de um só estado ("parai", "pernam");
  // "santa" não puxa Santa Catarina, nem "minas" puxa Minas Gerais: aí a pessoa costuma querer uma cidade
  const mesmoNome = ESTADOS.find((e) => e.n === q) ?? null;
  const comeca = ESTADOS.filter((e) => e.n.startsWith(q));
  const quase = !mesmoNome && q.length >= 4 && comeca.length === 1 && q.length >= comeca[0].n.length * 0.6 ? comeca[0] : null;
  const estado = soUf ? null : mesmoNome ?? quase;
  if (estado) {
    const doEstado = cidades.filter((c) => c.uf === estado.uf);
    const nomes = [CAPITAIS[estado.uf], ...(DESTAQUES_UF[estado.uf] ?? [])].map(semAcento);
    const frente = nomes.map((n) => doEstado.find((c) => c.n === n)).filter(Boolean) as Cidade[];
    // Nome que também é de cidade ("São Paulo") ou começo de outro estado ("Pará" de Paraíba, Paraná): poucas do estado
    const quantas = !mesmoNome ? 3 : comeca.length > 1 ? 2 : exatas.length ? 3 : 5;
    const limite = achadas.length + quantas;
    for (const c of [...frente, ...doEstado]) { if (achadas.length >= limite) break; por(c, 2); }
  }

  const grupos: [number, Cidade[]][] = [
    [3, base.filter((c) => c.n.startsWith(q))],
    [4, base.filter((c) => c.n.includes(` ${q}`))],
    [5, q.length >= 4 ? base.filter((c) => c.n.includes(q)) : []],
  ];
  for (const [nivel, g] of grupos) for (const c of g) { if (achadas.length >= MAX_CIDADES + 2) break; por(c, nivel); }
  // Nada bateu: nome escrito com um errinho ("Curitba", "Florianopolis" sem uma letra). Vale a cidade de nome
  // mais parecido, com até 1 letra de diferença (2 em nome comprido); a lista já vem da maior para a menor.
  if (achadas.length === 0 && q.length >= 4) {
    const teto = q.length >= 8 ? 2 : 1;
    const perto = base.map((c) => ({ c, d: Math.abs(c.n.length - q.length) > teto ? 9 : distanciaDeGrafia(c.n, q, teto) })).filter((x) => x.d <= teto).sort((a, b) => a.d - b.d);
    for (const { c } of perto.slice(0, 3)) por(c, 6);
  }
  return achadas;
}

// Quantas letras de diferença entre dois nomes (trocar, pôr, tirar ou inverter duas vizinhas). Para em `teto`.
function distanciaDeGrafia(a: string, b: string, teto: number): number {
  const n = a.length, m = b.length;
  let ant2: number[] = [], ant = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const linha = [i];
    let menor = i;
    for (let j = 1; j <= m; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(ant[j] + 1, linha[j - 1] + 1, ant[j - 1] + custo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, ant2[j - 2] + 1);
      linha.push(v);
      if (v < menor) menor = v;
    }
    if (menor > teto) return teto + 1;
    ant2 = ant; ant = linha;
  }
  return ant[m];
}

// Fora da lista do Brasil, pelo serviço de mapas (Open-Meteo): cidade de porte de outro país ("Lisboa, Portugal")
// e, se nada do Brasil bateu, povoado brasileiro que começa com o texto
async function procurarNoMapa(texto: string, comBrasil: boolean): Promise<Achado[]> {
  const controle = new AbortController();
  const prazo = setTimeout(() => controle.abort(), 2500);
  try {
    // "Porto, Portugal": procura pelo nome antes da vírgula e confere o país depois dela
    const [antes, depois] = texto.split(",").map((p) => p.trim());
    const pais = depois ? semAcento(depois) : "";
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(antes)}&count=10&language=pt`, { signal: controle.signal });
    if (!r.ok) return [];
    const d = await r.json();
    const q = semAcento(antes);
    const lista: Achado[] = [];
    const vistos = new Set<string>();
    for (const c of (d.results ?? []) as { name: string; admin1?: string; country?: string; country_code?: string; feature_code?: string; population?: number }[]) {
      if (!/^PPL/.test(c.feature_code ?? "")) continue; // só lugares habitados (não rios, serras...)
      const n = semAcento(c.name);
      if (!n.startsWith(q)) continue;
      if (pais && !semAcento(c.country ?? "").startsWith(pais)) continue;
      const noBrasil = c.country_code === "BR";
      // Fora do Brasil: cidade de porte pelo começo do nome; cidade pequena só pelo nome inteiro ("Aspen" tem 7 mil
      // moradores e é destino de verdade: em 23/12 a lista respondia "nenhum lugar com esse nome")
      const dePorte = (c.population ?? 0) >= 100_000 || c.feature_code === "PPLC";
      if (noBrasil ? !comBrasil : !dePorte && !(n === q && (c.population ?? 0) >= 1_000)) continue;
      const uf = noBrasil && c.admin1 ? UF_POR_NOME[c.admin1.toLowerCase()] ?? null : null;
      const rotulo = noBrasil ? (uf ? `${c.name} - ${uf}` : c.name) : c.country ? `${c.name}, ${c.country}` : c.name;
      if (vistos.has(rotulo)) continue;
      vistos.add(rotulo);
      lista.push({ nome: c.name, uf, rotulo, nivel: n === q ? 1.5 : 3.5 });
      if (lista.length === 3) break;
    }
    return lista;
  } catch {
    return [];
  } finally {
    clearTimeout(prazo);
  }
}

const cidadesCache = new Map<string, Promise<CidadeAchada[]>>();

export function buscarCidades(texto: string): Promise<CidadeAchada[]> {
  const q = texto.trim();
  if (q.length < 2) return Promise.resolve([]);
  const chave = q.toLowerCase();
  if (!cidadesCache.has(chave)) {
    cidadesCache.set(chave, (async () => {
      try {
        const cidades = await carregarCidades();
        const noBrasil = procurarNoBrasil(cidades, q);
        const fora = await procurarNoMapa(q, noBrasil.length === 0);
        return [...noBrasil, ...fora]
          .sort((a, b) => a.nivel - b.nivel) // a ordem de chegada se mantém dentro do nível
          .slice(0, MAX_CIDADES)
          .map(({ nome, uf, rotulo }) => ({ nome, uf, rotulo }));
      } catch { cidadesCache.delete(chave); return []; }
    })());
  }
  return cidadesCache.get(chave)!;
}

// Cidade do Brasil de nome mais parecido com o que foi escrito (para a tela de "destino sem dados", RA-ROT-15)
export async function cidadeParecida(texto: string): Promise<CidadeAchada | null> {
  try {
    const achadas = procurarNoBrasil(await carregarCidades(), texto.split(/\s*[-,]\s*/)[0] ?? texto);
    const a = achadas[0];
    return a ? { nome: a.nome, uf: a.uf, rotulo: a.rotulo } : null;
  } catch { return null; }
}

export function queryDoMapa(mapUrl: string) {
  try { return new URL(mapUrl).searchParams.get("query"); } catch { return null; }
}

// Rota de carro pelas ruas, separada em trechos (um entre cada par de pontos seguidos),
// com tempo e distância de cada um. Sem resposta do OSRM, vira linha reta sem tempo.
export interface Trecho { linha: [number, number][]; minutos: number | null; km: number | null }

const trechosCache = new Map<string, Promise<Trecho[]>>();

export function rotaPorTrechos(points: Coord[]): Promise<Trecho[]> {
  if (points.length < 2) return Promise.resolve([]);
  const coords = points.map((p) => `${p.lng.toFixed(5)},${p.lat.toFixed(5)}`).join(";");
  if (!trechosCache.has(coords)) {
    const retas = (): Trecho[] => points.slice(1).map((p, i) => ({ linha: [[points[i].lat, points[i].lng], [p.lat, p.lng]], minutos: null, km: null }));
    trechosCache.set(coords, (async () => {
      try {
        const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=false&steps=true&geometries=geojson`);
        const data = await res.json();
        const legs = data.routes?.[0]?.legs;
        if (Array.isArray(legs) && legs.length === points.length - 1) {
          return legs.map((leg: { duration: number; distance: number; steps: { geometry: { coordinates: [number, number][] } }[] }) => ({
            linha: leg.steps.flatMap((s) => s.geometry.coordinates.map(([lng, lat]): [number, number] => [lat, lng])),
            minutos: Math.max(1, Math.round(leg.duration / 60)),
            km: Math.round(leg.distance / 100) / 10,
          }));
        }
      } catch { /* linha reta */ }
      trechosCache.delete(coords); // tenta as ruas de novo numa próxima vez
      return retas();
    })());
  }
  return trechosCache.get(coords)!;
}

// Distância em linha reta (km)
export function distanciaKm(a: Coord, b: Coord) {
  const r = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

// Posição do aparelho só se a pessoa já deu permissão (não abre o pedido sozinho)
// Lembra que a pessoa já liberou a localização neste aparelho: o Safari do iPhone não
// responde à Permissions API, e sem isso o app nunca usava a posição mesmo depois de liberada
const JA_LIBEROU = "sol_geo_permitida";

// opts.fresca: a posição tem de ser de agora (até 1 minuto), lida com o GPS. É o que a conversa com a Sol usa:
// com posição de 5 minutos atrás, quem está num ônibus já saiu de lá e "perto de mim" sai errado (relato de 23/12).
export async function posicaoSePermitida(opts: { fresca?: boolean } = {}): Promise<Coord | null> {
  if (ehNativo) return posicaoAtual(8000, opts); // o plugin não abre pedido de permissão sozinho
  try {
    const p = await navigator.permissions?.query({ name: "geolocation" as PermissionName });
    if (p?.state === "granted") return posicaoAtual(10000, opts);
    if (p?.state === "denied") return null;
  } catch { /* Safari: sem Permissions API para geolocalização */ }
  try { if (localStorage.getItem(JA_LIBEROU) === "1") return posicaoAtual(10000, opts); } catch { /* sem armazenamento */ }
  return null;
}

// Última posição lida neste aparelho (por qualquer tela), com a hora da leitura. Fica só na memória do app.
let ultimaLida: { c: Coord; em: number } | null = null;
const guardarLida = (c: Coord | null, em = Date.now()): Coord | null => { if (c && (!ultimaLida || em >= ultimaLida.em)) ultimaLida = { c, em }; return c; };
export const posicaoGuardada = (idadeMaximaMs: number): Coord | null => (ultimaLida && Date.now() - ultimaLida.em <= idadeMaximaMs ? ultimaLida.c : null);

// Começa a ler a posição em segundo plano (só se a pessoa já liberou; não abre pedido). A conversa chama ao abrir
// e quando a pessoa começa a escrever ou gravar: na hora de enviar, a posição de agora já está pronta.
let aquecendo: Promise<unknown> | null = null;
export function aquecerPosicao(): void {
  if (aquecendo || posicaoGuardada(30_000)) return;
  aquecendo = posicaoSePermitida({ fresca: true }).catch(() => null).finally(() => { aquecendo = null; });
}

// Posição para mandar junto com uma mensagem: a guardada do último minuto, ou uma leitura nova (espera até 2,5 s);
// se o GPS demorar mais que isso, vale a guardada de até 3 minutos. Mais velha que isso, não manda nenhuma.
export async function posicaoParaMensagem(): Promise<Coord | null> {
  const ja = posicaoGuardada(60_000);
  if (ja) return ja;
  const nova = await Promise.race([posicaoSePermitida({ fresca: true }).catch(() => null), new Promise<null>((ok) => setTimeout(() => ok(null), 2500))]);
  return nova ?? posicaoGuardada(3 * 60_000);
}

// opts.ligar: a pessoa tocou em algo que precisa da posição. Se a localização do CELULAR
// estiver desligada, o app Android pede para ligar antes (aviso do sistema). Leituras
// automáticas (ao abrir uma tela) não passam ligar, para não abrir aviso sozinho.
// Quando não vem posição, motivoSemPosicao() diz por quê.
export async function posicaoAtual(timeout = 10000, opts: { ligar?: boolean; fresca?: boolean } = {}): Promise<Coord | null> {
  anotarMotivo(null);
  if (ehNativo) {
    if (opts.ligar && !(await ligarLocalizacaoDoCelular())) { anotarMotivo("desligada"); return null; }
    // App das lojas: lê pelo plugin nativo (a permissão foi dada a ele; o caminho do navegador
    // dentro do app às vezes não devolve nada). Se falhar, tenta o do navegador.
    const c = await posicaoNativa(timeout, !!opts.fresca);
    if (c) return c;
    const motivo = motivoSemPosicao();
    const pelo = await posicaoDoNavegador(timeout, !!opts.fresca);
    if (!pelo && motivo) anotarMotivo(motivo);
    if (!pelo && !motivoSemPosicao() && (await localizacaoDoCelularLigada()) === false) anotarMotivo("desligada");
    return pelo;
  }
  return posicaoDoNavegador(timeout, !!opts.fresca);
}

function posicaoNativa(timeout: number, fresca = false): Promise<Coord | null> {
  return new Promise((ok) => {
    const BG = registerPlugin<BackgroundGeolocationPlugin>("BackgroundGeolocation");
    let id: string | null = null;
    let fim = false;
    // O plugin entrega primeiro a última posição conhecida, que pode ser de muito antes. Com "fresca", ela só
    // vale se for de até 1 minuto; senão espera a leitura nova e, se o tempo acabar, usa a antiga de até 3 minutos.
    let antiga: { c: Coord; em: number } | null = null;
    const terminar = (c: Coord | null, em = Date.now()) => {
      if (fim) return;
      fim = true;
      if (id) BG.removeWatcher({ id }).catch(() => { /* ok */ });
      if (c) { try { localStorage.setItem(JA_LIBEROU, "1"); } catch { /* ok */ } }
      ok(guardarLida(c, em));
    };
    // O plugin responde "Location services disabled." quando a localização do celular está desligada
    const anotar = (e: unknown) => anotarMotivo(/disabled|desligad/i.test(String((e as { message?: string })?.message ?? e)) ? "desligada" : "negada");
    BG.addWatcher({ requestPermissions: false, stale: true }, (pos, erro) => {
      if (erro) { anotar(erro); terminar(null); return; }
      if (!pos) return;
      const c = { lat: pos.latitude, lng: pos.longitude };
      const em = typeof pos.time === "number" && pos.time > 0 ? Math.min(pos.time, Date.now()) : Date.now();
      if (fresca && Date.now() - em > 60_000) { if (!antiga || em > antiga.em) antiga = { c, em }; return; }
      terminar(c, em);
    })
      .then((i) => { id = i; if (fim) BG.removeWatcher({ id: i }).catch(() => { /* ok */ }); })
      .catch((e) => { anotar(e); terminar(null); });
    window.setTimeout(() => (antiga && Date.now() - antiga.em <= 3 * 60_000 ? terminar(antiga.c, antiga.em) : terminar(null)), timeout);
  });
}

function posicaoDoNavegador(timeout: number, fresca = false): Promise<Coord | null> {
  return new Promise((ok) => {
    if (!navigator.geolocation) return ok(null);
    const ler = (preciso: boolean, depois?: () => void) => navigator.geolocation.getCurrentPosition(
      (p) => {
        try { localStorage.setItem(JA_LIBEROU, "1"); } catch { /* ok */ }
        ok(guardarLida({ lat: p.coords.latitude, lng: p.coords.longitude }, typeof p.timestamp === "number" && p.timestamp > 0 ? Math.min(p.timestamp, Date.now()) : Date.now()));
      },
      (e) => {
        if (e.code === e.PERMISSION_DENIED) { try { localStorage.removeItem(JA_LIBEROU); } catch { /* ok */ } anotarMotivo("negada"); ok(null); return; }
        // POSITION_UNAVAILABLE ou tempo esgotado: quase sempre é a localização do celular desligada
        if (depois) depois(); else { anotarMotivo(e.code === e.POSITION_UNAVAILABLE ? "desligada" : "indisponivel"); ok(null); }
      },
      { enableHighAccuracy: preciso, timeout: fresca && preciso ? Math.min(timeout, 6000) : timeout, maximumAge: fresca ? 45 * 1000 : 5 * 60 * 1000 },
    );
    // Primeiro a posição rápida (rede); se não vier, tenta com GPS. Para a conversa ("fresca"), o contrário:
    // primeiro o GPS, que é exato; a da rede pode errar por mais de 1 km.
    if (fresca) ler(true, () => ler(false)); else ler(false, () => ler(true));
  });
}

// ─── Previsão do tempo (Open-Meteo) ──────────────────────────────────────────

export interface PrevisaoDia {
  data: string; // AAAA-MM-DD
  max: number;
  min: number;
  chuva: number; // probabilidade máxima de chuva (%)
  codigo: number; // código WMO
  restoDoDia?: boolean; // hoje: vale de agora até o fim do dia (o que já passou não conta)
}

// A previsão envelhece: guardada por 20 minutos (antes ficava a mesma enquanto o app estivesse aberto)
const VALIDADE_PREVISAO_MS = 20 * 60 * 1000;
// Qual código de tempo é "pior" (para resumir várias horas num só)
const gravidade = (c: number) => (c >= 95 ? 4 : (c >= 51 && c <= 67) || (c >= 80 && c <= 82) ? 3 : c >= 3 ? 2 : c >= 1 ? 1 : 0);

const prevCache = new Map<string, { em: number; p: Promise<PrevisaoDia[] | null> }>();

export function previsao(c: Coord, dias = 7): Promise<PrevisaoDia[] | null> {
  const chave = `${c.lat.toFixed(2)},${c.lng.toFixed(2)},${dias}`;
  const guardada = prevCache.get(chave);
  if (!guardada || Date.now() - guardada.em > VALIDADE_PREVISAO_MS) {
    prevCache.set(chave, { em: Date.now(), p: (async () => {
      try {
        const r = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lng}` +
          `&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weathercode` +
          `&current=temperature_2m&hourly=temperature_2m,precipitation_probability,weathercode&forecast_hours=24` +
          `&timezone=auto&forecast_days=${dias}`
        );
        if (!r.ok) return null;
        const d = await r.json();
        const lista: PrevisaoDia[] = (d.daily?.time ?? []).map((t: string, i: number) => ({
          data: t,
          max: Math.round(d.daily.temperature_2m_max[i]),
          min: Math.round(d.daily.temperature_2m_min[i]),
          chuva: d.daily.precipitation_probability_max[i] ?? 0,
          codigo: d.daily.weathercode[i] ?? 0,
        }));
        // HOJE: o resumo do dia inteiro inclui o que já passou (choveu de madrugada e a linha de hoje dizia
        // "chuva" o dia todo, enquanto as próximas horas não tinham chuva nenhuma). A linha de hoje passa a
        // valer de agora até o fim do dia, pelas mesmas horas que a tela mostra em "Próximas horas".
        const agora: string = typeof d.current?.time === "string" ? d.current.time : "";
        const hoje = agora.slice(0, 10);
        const k = lista.findIndex((x) => x.data === hoje);
        const horas: string[] = d.hourly?.time ?? [];
        const restantes = horas.map((t, i) => ({ t, i })).filter(({ t }) => t.slice(0, 10) === hoje && t.slice(0, 13) >= agora.slice(0, 13));
        if (k >= 0 && restantes.length) {
          const codigos = restantes.map(({ i }) => Number(d.hourly.weathercode?.[i] ?? 0));
          lista[k] = {
            ...lista[k],
            max: Math.round(Math.max(...restantes.map(({ i }) => Number(d.hourly.temperature_2m?.[i] ?? -99)), Number(d.current?.temperature_2m ?? -99))),
            chuva: Math.max(...restantes.map(({ i }) => Number(d.hourly.precipitation_probability?.[i] ?? 0))),
            codigo: codigos.reduce((pior, x) => (gravidade(x) > gravidade(pior) || (gravidade(x) === gravidade(pior) && x > pior) ? x : pior), codigos[0]),
            restoDoDia: true,
          };
        }
        return lista;
      } catch { return null; }
    })() });
  }
  return prevCache.get(chave)!.p;
}

export interface TempoAgora {
  temp: number;
  codigo: number;
  horas: { hora: string; temp: number; chuva: number; codigo: number }[]; // próximas 12 h
}

const agoraCache = new Map<string, { em: number; p: Promise<TempoAgora | null> }>();

export function tempoAgora(c: Coord): Promise<TempoAgora | null> {
  const chave = `${c.lat.toFixed(2)},${c.lng.toFixed(2)}`;
  const guardada = agoraCache.get(chave);
  if (!guardada || Date.now() - guardada.em > VALIDADE_PREVISAO_MS) {
    agoraCache.set(chave, { em: Date.now(), p: (async () => {
      try {
        const r = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lng}` +
          `&current=temperature_2m,weathercode&hourly=temperature_2m,precipitation_probability,weathercode&forecast_hours=12&timezone=auto`
        );
        if (!r.ok) return null;
        const d = await r.json();
        return {
          temp: Math.round(d.current?.temperature_2m),
          codigo: d.current?.weathercode ?? 0,
          horas: (d.hourly?.time ?? []).map((t: string, i: number) => ({
            hora: t.slice(11, 16),
            temp: Math.round(d.hourly.temperature_2m[i]),
            chuva: d.hourly.precipitation_probability[i] ?? 0,
            codigo: d.hourly.weathercode[i] ?? 0,
          })),
        };
      } catch { return null; }
    })() });
  }
  return agoraCache.get(chave)!.p;
}

export function tipoDeTempo(codigo: number): "sol" | "nuvens" | "nublado" | "chuva" | "trovoada" {
  if (codigo === 0) return "sol";
  if (codigo <= 3) return "nuvens";
  if (codigo <= 48) return "nublado";
  if (codigo >= 95) return "trovoada";
  return "chuva";
}

export function descreverTempo(p: PrevisaoDia) {
  const c = p.codigo;
  const ceu = c === 0 ? "sol" : c <= 3 ? "parcialmente nublado" : c <= 48 ? "nublado" : c <= 67 || (c >= 80 && c <= 82) ? "chuva" : c >= 95 ? "trovoadas" : "nublado";
  return `${p.max}°C · ${ceu}${p.chuva >= 40 ? ` · ${p.chuva}% de chance de chuva` : ""}`;
}
