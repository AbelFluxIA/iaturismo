import { useCallback, useEffect, useMemo, useState } from "react";
import { useViagens } from "@/contexts/ViagensContext";
import { distanciaKm, posicaoAtual, posicaoGuardada, posicaoSePermitida, type Coord } from "@/lib/geo";
import { hojeISO } from "@/lib/roteiro";
import { paisesDoDestino, semAcento } from "@/lib/emergencia";

// País ONDE A PESSOA ESTÁ, para o SOS e a tela de Segurança (RA-SEG-05, critérios 3, 7 e 8).
// Ordem: 1) a posição do celular (o país é lido uma vez pela internet e fica guardado no aparelho, com o ponto:
// perto dali, vale sem internet); 2) o país que a pessoa escolheu em "Mudar país"; 3) o país da viagem de hoje;
// 4) nenhum: a tela pede para escolher. Sem saber o país, nunca se assume o Brasil.

export type OrigemDoPais = "posicao" | "escolha" | "viagem" | null;

export interface Memoria {
  iso: string;
  origem: "posicao" | "escolha";
  em: number; // quando foi lido ou escolhido
  lat?: number;
  lng?: number;
  fuso?: string; // fuso do celular naquela hora: se mudou, a pessoa provavelmente mudou de país
}

const CHAVE = "sol_pais_atual_v1";
const CHAVE_VIAGEM = "sol_pais_viagem_v1";
const CHAVE_DESTINOS = "sol_pais_destino_v1";
const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;
const PERTO_KM = 25; // até aqui do ponto guardado, o país é o mesmo

const ehCodigo = (v: unknown): v is string => typeof v === "string" && /^[A-Z]{2}$/.test(v);

function ler<T>(chave: string): T | null {
  try { const v = localStorage.getItem(chave); return v ? (JSON.parse(v) as T) : null; } catch { return null; }
}
function gravar(chave: string, valor: unknown) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* sem armazenamento */ }
}

export function lerMemoria(): Memoria | null {
  const m = ler<Memoria>(CHAVE);
  return m && ehCodigo(m.iso) && typeof m.em === "number" && (m.origem === "posicao" || m.origem === "escolha") ? m : null;
}

const fusoDoCelular = (): string | null => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch { return null; }
};

// ─── A decisão (função pura, sem tela nem internet) ───────────────────────────

export interface ViagemDeHoje { iso: string; desde: number }

export function decidirPais(e: { memoria: Memoria | null; posicao: Coord | null; fuso: string | null; agora: number; viagem: ViagemDeHoje | null }): { iso: string | null; origem: OrigemDoPais } {
  const { memoria: m, posicao, fuso, agora, viagem } = e;
  const daViagem = viagem ? { iso: viagem.iso, origem: "viagem" as const } : { iso: null, origem: null };
  if (!m) return daViagem;
  const guardado = { iso: m.iso, origem: m.origem };
  const idade = Math.max(0, agora - m.em);
  const temPonto = typeof m.lat === "number" && typeof m.lng === "number";
  // A pessoa continua perto de onde o país foi lido ou escolhido: vale o guardado, com ou sem internet
  if (posicao && temPonto && distanciaKm(posicao, { lat: m.lat as number, lng: m.lng as number }) <= PERTO_KM) return guardado;
  if (viagem) {
    // Sem a posição para confirmar, a viagem de hoje vale mais que um país guardado antes; só fica o que a
    // pessoa escolheu durante esta viagem, por um dia
    if (m.iso === viagem.iso) return guardado;
    if (m.origem === "escolha" && m.em >= viagem.desde && idade <= DIA) return guardado;
    return daViagem;
  }
  // Saiu de perto do ponto guardado e não deu para ler o país novo: não se sabe
  if (posicao && temPonto) return { iso: null, origem: null };
  // Sem posição: o guardado vale enquanto o celular estiver no mesmo fuso (até 30 dias); sem saber o fuso, 12 horas
  const mesmoFuso = m.fuso && fuso ? m.fuso === fuso : null;
  if (mesmoFuso === true ? idade <= 30 * DIA : mesmoFuso === null && idade <= 12 * HORA) return guardado;
  return { iso: null, origem: null };
}

// ─── País de um ponto (pela internet, uma vez) ────────────────────────────────

// Territórios que o serviço de mapas devolve dentro de outro país, mas que têm números de emergência próprios
const TERRITORIOS: Record<string, string> = { "CN-HK": "HK", "CN-MO": "MO", "US-PR": "PR", "US-VI": "VI", "US-GU": "GU", "US-AS": "AS", "US-MP": "MP" };

// Mesmo serviço de mapas que o app já usa para o nome da cidade (Nominatim/OpenStreetMap). O ponto vai arredondado (cerca de 1 km).
export async function paisDaPosicao(c: Coord): Promise<string | null> {
  const controle = new AbortController();
  const prazo = setTimeout(() => controle.abort(), 6000);
  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${c.lat.toFixed(2)}&lon=${c.lng.toFixed(2)}&format=json&zoom=10&addressdetails=1`,
      { headers: { "Accept-Language": "pt-BR" }, signal: controle.signal },
    );
    if (!r.ok) return null;
    const a = ((await r.json())?.address ?? {}) as Record<string, unknown>;
    for (const [campo, valor] of Object.entries(a)) {
      if (campo.startsWith("ISO3166-2") && typeof valor === "string" && TERRITORIOS[valor]) return TERRITORIOS[valor];
    }
    const iso = typeof a.country_code === "string" ? a.country_code.toUpperCase() : null;
    return ehCodigo(iso) ? iso : null;
  } catch {
    return null; // sem internet ou serviço fora: fica o que já se sabia
  } finally {
    clearTimeout(prazo);
  }
}

// Guarda no aparelho o país lido de um ponto. Serve também para outras telas que já consultam o serviço de mapas
// (a resposta traz o código do país): assim o SOS já sabe o país sem internet, mesmo sem a Segurança ter sido aberta antes.
export function guardarPaisDaPosicao(pos: Coord, codigo: string | null | undefined): boolean {
  const iso = (codigo ?? "").trim().toUpperCase();
  if (!ehCodigo(iso)) return false;
  gravar(CHAVE, { iso, origem: "posicao", em: Date.now(), lat: pos.lat, lng: pos.lng, fuso: fusoDoCelular() ?? undefined } satisfies Memoria);
  return true;
}

// Lê o país do ponto pela internet e guarda. Perto do ponto guardado há menos de um dia, não consulta de novo;
// e não troca o país que a pessoa escolheu ali mesmo. true = o país desse ponto está guardado.
export async function conferirPais(pos: Coord, forcar = false): Promise<boolean> {
  const m = lerMemoria();
  const perto = !!m && typeof m.lat === "number" && typeof m.lng === "number" && distanciaKm(pos, { lat: m.lat, lng: m.lng }) <= PERTO_KM;
  if (!forcar && perto && Date.now() - (m as Memoria).em < DIA) return true;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return false;
  const iso = await paisDaPosicao(pos);
  if (!iso) return false;
  if (!forcar && perto && m?.origem === "escolha" && m.iso !== iso) return true;
  return guardarPaisDaPosicao(pos, iso);
}

// Para chamar ao abrir o app (opcional): se a pessoa já liberou a localização, deixa o país guardado para o SOS
// funcionar sem internet depois. Não abre pedido de permissão.
export async function aquecerPaisAtual(): Promise<void> {
  try {
    const pos = posicaoGuardada(5 * 60 * 1000) ?? (await posicaoSePermitida());
    if (pos) await conferirPais(pos);
  } catch { /* fica para a próxima */ }
}

// ─── País do destino de uma viagem ────────────────────────────────────────────

// O que a pessoa respondeu quando a Sol não soube o país de um destino ("É no Brasil" / "Escolher outro país")
export function paisLembradoDoDestino(destino: string | null | undefined): string | null {
  const k = semAcento(destino ?? "");
  const iso = k ? ler<Record<string, string>>(CHAVE_DESTINOS)?.[k] : null;
  return ehCodigo(iso) ? iso : null;
}
export function lembrarPaisDoDestino(destino: string | null | undefined, iso: string | null) {
  const k = semAcento(destino ?? "");
  if (!k) return;
  const mapa = ler<Record<string, string>>(CHAVE_DESTINOS) ?? {};
  if (iso && ehCodigo(iso)) mapa[k] = iso; else delete mapa[k];
  gravar(CHAVE_DESTINOS, mapa);
}

// Países de um destino, na ordem da viagem: a resposta da pessoa vale mais que a leitura do texto
export function paisesDaViagem(destino: string | null | undefined): string[] {
  const lembrado = paisLembradoDoDestino(destino);
  return lembrado ? [lembrado] : paisesDoDestino(destino);
}

// ─── Para as telas ────────────────────────────────────────────────────────────

export interface PaisAtual {
  iso: string | null; // código do país onde a pessoa está; pode ser um país fora da tabela
  origem: OrigemDoPais;
  conferindo: boolean; // ainda lendo a posição do celular
  escolher: (iso: string) => void; // "Mudar país"
  usarPosicao: () => Promise<boolean>; // a pessoa tocou em "Usar minha localização": pode abrir o pedido do celular
}

export function usePaisAtual(): PaisAtual {
  const { atual, viagens, falhou } = useViagens();
  const [memoria, setMemoria] = useState<Memoria | null>(lerMemoria);
  const [posicao, setPosicao] = useState<Coord | null>(() => posicaoGuardada(5 * 60 * 1000));
  const [conferindo, setConferindo] = useState(true);

  // Viagem de hoje: só conta com as datas (chegou e ainda não saiu) e com um país só. Fica guardada no
  // aparelho para valer também quando a lista de viagens não carrega (sem internet).
  const hoje = hojeISO();
  const carregou = viagens !== null && !falhou;
  const daLista = useMemo(() => {
    if (!atual?.destination || !atual.arrivalDate || atual.arrivalDate > hoje || (atual.departureDate && atual.departureDate < hoje)) return null;
    const paises = paisesDaViagem(atual.destination);
    return paises.length === 1 ? { iso: paises[0], chegada: atual.arrivalDate, saida: atual.departureDate } : null;
  }, [atual, hoje]);
  useEffect(() => { if (carregou) gravar(CHAVE_VIAGEM, daLista); }, [carregou, daLista]);
  const viagem = useMemo<ViagemDeHoje | null>(() => {
    const v = carregou ? daLista : ler<{ iso: string; chegada: string; saida: string | null }>(CHAVE_VIAGEM);
    if (!v || !ehCodigo(v.iso) || typeof v.chegada !== "string" || v.chegada > hoje || (v.saida && v.saida < hoje)) return null;
    return { iso: v.iso, desde: new Date(`${v.chegada}T00:00:00`).getTime() };
  }, [carregou, daLista, hoje]);

  const conferir = useCallback(async (pos: Coord, forcar = false): Promise<boolean> => {
    const ok = await conferirPais(pos, forcar);
    setMemoria(lerMemoria());
    return ok;
  }, []);

  useEffect(() => {
    let vivo = true;
    (async () => {
      // Só lê a posição se a pessoa já liberou: abrir a tela não abre pedido de permissão
      const pos = posicaoGuardada(5 * 60 * 1000) ?? (await posicaoSePermitida().catch(() => null));
      if (!vivo) return;
      if (pos) { setPosicao(pos); await conferir(pos); }
      if (vivo) setConferindo(false);
    })();
    return () => { vivo = false; };
  }, [conferir]);

  const escolher = useCallback((iso: string) => {
    const codigo = iso.trim().toUpperCase();
    if (!ehCodigo(codigo)) return;
    const pos = posicaoGuardada(10 * 60 * 1000);
    const nova: Memoria = { iso: codigo, origem: "escolha", em: Date.now(), ...(pos ? { lat: pos.lat, lng: pos.lng } : {}), fuso: fusoDoCelular() ?? undefined };
    gravar(CHAVE, nova);
    setMemoria(nova);
    if (pos) setPosicao(pos);
  }, []);

  const usarPosicao = useCallback(async () => {
    const pos = await posicaoAtual(10000, { ligar: true });
    if (!pos) return false;
    setPosicao(pos);
    return conferir(pos, true);
  }, [conferir]);

  const decidido = useMemo(() => decidirPais({ memoria, posicao, fuso: fusoDoCelular(), agora: Date.now(), viagem }), [memoria, posicao, viagem]);
  return { ...decidido, conferindo: conferindo && !decidido.iso, escolher, usarPosicao };
}
