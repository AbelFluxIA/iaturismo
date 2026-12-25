// Números de emergência por país (RA-SEG-05). A tabela vai dentro do app e funciona sem internet:
// src/data/emergencia-por-pais.json, gerada de Sol_Numeros_de_Emergencia_por_Pais.json (239 países e territórios).
// Regras: o SOS mostra os números do país ONDE A PESSOA ESTÁ; "Telefones úteis" do roteiro, os do país do DESTINO;
// os números do Brasil nunca aparecem fora do Brasil; quando não dá para saber o país, não se arrisca o Brasil.
// Nenhum número de telefone é escrito aqui de memória: todos vêm da tabela (o plantão consular fica numa constante só).

import dados from "@/data/emergencia-por-pais.json";
import destinos from "@/data/destinos-pais.json";
import { UFS } from "@/lib/fotoLugar";

export type SituacaoEmergencia = "confirmado" | "conferir" | "sem_numero";
export type ServicoEmergencia = "geral" | "ambulancia" | "bombeiros" | "policia";

export interface PaisEmergencia {
  iso: string; // código ISO de 2 letras
  nome: string; // em português, como está na tabela
  en?: string;
  outros?: string[]; // outros jeitos de escrever o nome
  geral?: string[];
  ambulancia?: string[];
  bombeiros?: string[];
  policia?: string[];
  situacao?: "conferir" | "sem_numero"; // sem o campo: confirmado
  limitada?: boolean; // o atendimento de emergência do país é limitado
  obs?: string;
  govuk?: string; // página do país na orientação de viagem do governo britânico
  fonte?: string; // endereço inteiro, quando a fonte não é a página padrão
}

export const VERSAO_DA_TABELA = `${dados.versao} · ${dados.data}`;
const PAISES = dados.paises as unknown as PaisEmergencia[];

// Plantão consular do Itamaraty para brasileiros no exterior (RA-SEG-05, D-599). ÚNICO lugar do número.
// Conferido em 25/12/2026 na página oficial (gov.br/mre, Portal Consular, "Emergências", atualizada em 24/10/2024):
// atende só emergência extrema, fora do horário comercial, por ligação ou mensagem; no horário comercial, o caminho
// é o consulado do país. Para esconder o bloco, mostrar: false.
export const PLANTAO_CONSULAR = {
  mostrar: true,
  numero: "+55 61 98260-0610",
  ligar: "tel:+5561982600610",
  fonte: "https://www.gov.br/mre/pt-br/assuntos/portal-consular/quem-contatar/assistencia-a-brasileiros-que-se-encontram-no-exterior/assistencia-a-brasileiros-que-se-encontram-no-exterior-emergencias",
  consulados: "https://www.gov.br/mre/pt-br/assuntos/portal-consular/reparticoes-consulares-do-brasil/reparticoes-consulares-do-brasil",
};

// No Brasil nada muda (critério 11): os quatro números, com a Anatel como fonte (src/lib/fontesOficiais.ts)
export const TELEFONES_BRASIL = [
  ["190", "Polícia"], ["192", "SAMU"], ["193", "Bombeiros"], ["199", "Defesa Civil"],
] as const;

export const AVISO_CONFERIR = "Confirme no hotel ou com alguém do local";
export const AVISO_SEM_NUMERO = "Este país não tem número nacional de emergência confirmado";

// ─── Consultas ────────────────────────────────────────────────────────────────

export const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const POR_CODIGO = new Map(PAISES.map((p) => [p.iso, p]));

export function paisPorCodigo(iso: string | null | undefined): PaisEmergencia | null {
  return (iso && POR_CODIGO.get(iso.trim().toUpperCase())) || null;
}

// "Tchéquia (República Tcheca)" vale por "Tchéquia" e por "República Tcheca"; "(parte francesa)" não é nome
function partesDoNome(nome: string): string[] {
  const fora = nome.replace(/\s*\([^)]*\)/g, "").trim();
  const dentro = [...nome.matchAll(/\(([^)]+)\)/g)].map((m) => m[1]).filter((x) => !/^parte /.test(x));
  return [nome, fora, ...dentro].filter(Boolean);
}

let indice: Map<string, PaisEmergencia> | null = null;
function nomes(): Map<string, PaisEmergencia> {
  if (!indice) {
    indice = new Map();
    // primeiro os nomes da tabela; os outros só entram se o nome ainda estiver livre
    for (const p of PAISES) for (const n of partesDoNome(p.nome)) indice.set(semAcento(n), p);
    for (const p of PAISES) for (const n of [p.en, ...(p.outros ?? [])]) { const k = n ? semAcento(n) : ""; if (k && !indice.has(k)) indice.set(k, p); }
  }
  return indice;
}

// País pelo nome, em português ou inglês, sem ligar para acento nem maiúscula: "tchequia", "Czech Republic", "EUA"
export function paisPorNome(nome: string | null | undefined): PaisEmergencia | null {
  const k = semAcento(nome ?? "");
  return (k && nomes().get(k)) || null;
}

// Nome para mostrar de um código que pode não estar na tabela (o celular sabe o nome dos países)
export function nomeDoPais(iso: string): string {
  const p = paisPorCodigo(iso);
  if (p) return p.nome;
  try { return new Intl.DisplayNames(["pt-BR"], { type: "region" }).of(iso.toUpperCase()) || iso; } catch { return iso; }
}

// Busca para a pessoa escolher o país: primeiro os nomes que começam com o texto, depois os que o contêm
export function buscarPaises(texto: string, max = 6): PaisEmergencia[] {
  const q = semAcento(texto);
  if (!q) return [];
  const achados: { p: PaisEmergencia; nivel: number }[] = [];
  for (const p of PAISES) {
    const principais = partesDoNome(p.nome).map(semAcento);
    const demais = [p.en, ...(p.outros ?? [])].filter(Boolean).map((n) => semAcento(n as string));
    const nivel = principais.some((n) => n.startsWith(q)) ? 0
      : principais.some((n) => n.includes(` ${q}`)) ? 1
      : demais.some((n) => n.startsWith(q)) ? 2
      : principais.some((n) => n.includes(q)) ? 3
      : demais.some((n) => n.includes(q)) ? 4 : -1;
    if (nivel >= 0) achados.push({ p, nivel });
  }
  return achados.sort((a, b) => a.nivel - b.nivel || a.p.nome.localeCompare(b.p.nome, "pt-BR")).slice(0, max).map((a) => a.p);
}

export const situacaoDoPais = (p: PaisEmergencia): SituacaoEmergencia => p.situacao ?? "confirmado";

// Números prontos para a tela: o geral primeiro, depois ambulância, bombeiros e polícia (critério 5).
// Serviços com o mesmo número viram uma linha só: "Ambulância e bombeiros · 112".
export interface LinhaDeNumero { numero: string; rotulo: string; servicos: ServicoEmergencia[] }
const ROTULO: Record<ServicoEmergencia, string> = { geral: "Emergência", ambulancia: "Ambulância", bombeiros: "Bombeiros", policia: "Polícia" };
const ORDEM: ServicoEmergencia[] = ["geral", "ambulancia", "bombeiros", "policia"];

export function numerosDoPais(p: PaisEmergencia): LinhaDeNumero[] {
  if (situacaoDoPais(p) === "sem_numero") return [];
  const linhas: LinhaDeNumero[] = [];
  for (const servico of ORDEM) {
    for (const numero of p[servico] ?? []) {
      if (!/^\d{2,6}$/.test(numero)) continue; // só número curto de emergência vira botão de ligar
      const ja = linhas.find((l) => l.numero === numero);
      if (ja) { if (!ja.servicos.includes(servico)) ja.servicos.push(servico); } else linhas.push({ numero, rotulo: "", servicos: [servico] });
    }
  }
  for (const l of linhas) {
    const r = l.servicos.map((s) => ROTULO[s]);
    l.rotulo = r.length === 1 ? r[0] : `${r.slice(0, -1).join(", ")} e ${r[r.length - 1].toLowerCase()}`.replace(/, (\p{Lu})/gu, (_, c: string) => `, ${c.toLowerCase()}`);
  }
  return linhas;
}

// De onde vem o número (critério 10: fora do Brasil a fonte é a da tabela, nunca a Anatel)
export function fonteDoPais(p: PaisEmergencia): { nome: string; url: string | null } {
  const url = p.fonte ?? (p.govuk ? `https://www.gov.uk/foreign-travel-advice/${p.govuk}/getting-help` : null);
  return url ? { nome: "GOV.UK, orientação de viagem do governo britânico", url } : { nome: "listas públicas de números de emergência (Wikipédia e Microsoft)", url: null };
}

// ─── País de um destino escrito ───────────────────────────────────────────────
// "Praga, República Tcheca" → CZ · "Lisboa - Portugal" → PT · "João Pessoa - PB" → BR · "Paris" → FR
// Quando não dá para saber (cidade pequena sem estado, nome que existe em dois países), devolve vazio: nunca chuta o Brasil.

const BRASIL = new Set((destinos.brasil as string[]).map(semAcento)); // cidades com 100 mil moradores ou mais e destinos conhecidos
const FORA = new Map<string, string>();
for (const [iso, lista] of Object.entries(destinos.fora as Record<string, string[]>)) for (const n of lista) FORA.set(semAcento(n), iso);
const XARAS = destinos.xaras as Record<string, string[]>; // cidade de fora que também é município do Brasil: em que estados
const DUVIDOSOS = new Set(destinos.duvidosos as string[]); // nome sozinho que pode ser de mais de um lugar
const ESTADOS = new Map(Object.entries(UFS).map(([uf, nome]) => [semAcento(nome), uf]));
// "Geórgia" também é estado dos Estados Unidos e "Granada" é cidade da Espanha: depois de uma cidade, esses nomes não decidem
const NAO_DECIDEM = new Set(["georgia", "granada"]);
// Território → país a que pertence: "Macau, China" é Macau, "Porto Rico, EUA" é Porto Rico
const PERTENCE_A: Record<string, string> = {
  HK: "CN", MO: "CN",
  GP: "FR", MQ: "FR", GF: "FR", RE: "FR", YT: "FR", BL: "FR", MF: "FR", PM: "FR", NC: "FR", PF: "FR", WF: "FR",
  PR: "US", VI: "US", GU: "US", AS: "US", MP: "US",
  AW: "NL", CW: "NL", SX: "NL", BQ: "NL",
  GI: "GB", GG: "GB", JE: "GB", IM: "GB", BM: "GB", KY: "GB", VG: "GB", AI: "GB", MS: "GB", TC: "GB", FK: "GB", SH: "GB",
  GL: "DK", FO: "DK", AX: "FI", SJ: "NO", CX: "AU", CC: "AU", CK: "NZ", NU: "NZ",
};

interface Pedaco { texto: string; n: string }
const semRepetir = (l: string[]) => l.filter((x, i) => l.indexOf(x) === i);

// "Franca" é cidade de São Paulo e "França" é o país: só a cedilha separa os dois
const ehFrancaSP = (p: Pedaco) => p.n === "franca" && !/ç/i.test(p.texto);

// Um nome sozinho: cidade conhecida do Brasil, cidade conhecida de fora, país ou estado do Brasil
function sozinho(p: Pedaco): string | null {
  if (p.n === "franca") return ehFrancaSP(p) ? null : "FR"; // sem cedilha pode ser a cidade ou o país escrito sem acento
  if (DUVIDOSOS.has(p.n)) return null;
  if (BRASIL.has(p.n)) return "BR";
  return FORA.get(p.n) ?? nomes().get(p.n)?.iso ?? (ESTADOS.has(p.n) ? "BR" : null);
}

function paisesDeUmTrecho(trecho: string): string[] {
  // "João Pessoa-PB" e "João Pessoa – PB" valem como "João Pessoa, PB"
  const texto = trecho.replace(/\s*[-–—]\s*([A-Za-z]{2})\s*$/, ", $1");
  const inteiro = semAcento(texto);
  if (!inteiro) return [];
  const pedacos = texto.split(/\s*[,;/|()]\s*|\s+[-–—]\s+/).map((t) => ({ texto: t.trim(), n: semAcento(t) })).filter((p) => p.n);
  if (pedacos.length <= 1) { const iso = sozinho({ texto, n: inteiro }); return iso ? [iso] : []; }
  // Nome de país que tem vírgula ("Bonaire, Santo Eustáquio e Saba")
  const todo = nomes().get(inteiro);
  if (todo) return [todo.iso];

  // 1. "Cidade - UF" ou "Cidade, Estado": Brasil. Exceção: cidade conhecida de fora que não existe nesse estado ("Boston, MA")
  const ultimo = pedacos[pedacos.length - 1];
  const uf = ultimo.n.length === 2 && UFS[ultimo.n.toUpperCase()] ? ultimo.n.toUpperCase() : pedacos.slice(1).map((p) => ESTADOS.get(p.n)).find(Boolean) ?? null;
  if (uf) {
    const cidadeDeFora = FORA.get(pedacos[0].n);
    return cidadeDeFora && !(XARAS[pedacos[0].n] ?? []).includes(uf) ? [cidadeDeFora] : ["BR"];
  }

  // 2. País escrito em algum pedaço: "Praga, República Tcheca", "Lisboa - Portugal", "Portugal, Espanha"
  const temPaisDepois = pedacos.slice(1).some((p) => !NAO_DECIDEM.has(p.n) && !ehFrancaSP(p) && nomes().has(p.n));
  const escritos = semRepetir(pedacos.flatMap((p, i) => {
    if (NAO_DECIDEM.has(p.n) || ehFrancaSP(p)) return [];
    if (i === 0 && DUVIDOSOS.has(p.n) && !temPaisDepois) return []; // "Santa Lúcia, Belo Horizonte" é bairro, não o país
    const pais = nomes().get(p.n);
    return pais ? [pais.iso] : [];
  }));
  if (escritos.length) return escritos.filter((iso) => !escritos.some((outro) => PERTENCE_A[outro] === iso));

  // 3. Cidades conhecidas, na ordem em que aparecem: "Paris, Londres" são dois países; "Atlanta, Geórgia" é um
  return semRepetir(pedacos.flatMap((p, i) => { const iso = i > 0 && NAO_DECIDEM.has(p.n) ? null : sozinho(p); return iso ? [iso] : []; }));
}

// Todos os países de um destino, na ordem da viagem (critério 4): "Lisboa e Madri" → ["PT", "ES"].
// Lista vazia = não deu para saber.
export function paisesDoDestino(texto: string | null | undefined): string[] {
  const t = (texto ?? "").trim();
  if (!t) return [];
  const trechos = t.split(/\s+(?:e|and|&|\+)\s+|\s*(?:→|->|;|\|)\s*/i).filter((x) => x.trim());
  const porTrecho = trechos.length > 1 ? semRepetir(trechos.flatMap(paisesDeUmTrecho)) : [];
  if (porTrecho.length > 1) return porTrecho;
  const inteiro = paisesDeUmTrecho(t); // "Trinidad e Tobago", "Bósnia e Herzegovina": o "e" faz parte do nome
  return inteiro.length ? inteiro : porTrecho;
}

// "João Pessoa - PB", "Recife, PE": destino escrito com a sigla do estado (é o jeito do próprio app para cidades do Brasil)
export function destinoComUF(texto: string | null | undefined): boolean {
  const m = (texto ?? "").trim().match(/[-–—,/]\s*([A-Za-z]{2})$/);
  return !!m && !!UFS[m[1].toUpperCase()];
}

// O país de um destino, quando é um só e dá para saber; senão null (a tela pede para a pessoa escolher)
export function paisDoDestino(texto: string | null | undefined): PaisEmergencia | null {
  const lista = paisesDoDestino(texto);
  return lista.length === 1 ? paisPorCodigo(lista[0]) : null;
}
