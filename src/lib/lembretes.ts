import { LocalNotifications } from "@capacitor/local-notifications";
import { ehNativo, plataforma } from "@/lib/nativo";
import { horaInicio, nomeCurto, parseItinerary, type Viagem } from "@/lib/roteiro";

// Lembretes da viagem nos apps de loja (Android e iPhone): notificações agendadas no próprio celular,
// que aparecem mesmo com o app fechado. Não dependem de servidor de notificações.
//   - véspera: "Amanhã começa a sua viagem"
//   - manhã de cada dia de viagem: quantas paradas e a primeira
//   - 30 minutos antes de cada parada com hora marcada
//   - dia seguinte ao fim: convite para montar o diário
// Só entre 7h e 22h (silêncio das 22h às 7h, RA-ALE-07). O app refaz a agenda sempre que abre.

const LIGADO = "sol_lembretes";
const BASE = 7_100_000; // faixa de números só dos lembretes: dá para apagar os nossos sem tocar em outros
const MAXIMO = 48; // o iPhone guarda no máximo 64 notificações agendadas por app
const CANAL = "sol-viagem";
const TESTE = BASE - 1; // aviso de teste ao ligar: fora da faixa, para a agenda nova não apagá-lo antes de aparecer
// "Ponto de partida do dia" é uma linha de apoio do roteiro (de onde a pessoa sai), não uma parada
const ehPontoDePartida = (s: string) => /^[^\p{L}\d]*ponto de partida/iu.test(s);

export interface Lembrete { quando: Date; titulo: string; texto: string; link: string }
export type EstadoLembretes = "indisponivel" | "bloqueado" | "desligado" | "ligado";

const ligadoAqui = () => { try { return localStorage.getItem(LIGADO) === "1"; } catch { return false; } };
const noDia = (iso: string, mais: number, hora: number, minuto: number) => new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + mais, hora, minuto, 0, 0);
const ehData = (s: string | null | undefined): s is string => !!s && /^\d{4}-\d{2}-\d{2}/.test(s);
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const cortar = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Monta a agenda de lembretes de um roteiro (função pura: fácil de conferir). */
export function lembretesDoRoteiro(v: Pick<Viagem, "id" | "destination" | "arrivalDate" | "departureDate">, texto: string | null, agora: Date, comDiario: boolean): Lembrete[] {
  if (!ehData(v.arrivalDate)) return [];
  const chegada = v.arrivalDate.slice(0, 10);
  const destino = nomeCurto(v.destination) || "sua viagem";
  const dias = texto ? parseItinerary(texto) : [];
  const fim = ehData(v.departureDate) && v.departureDate.slice(0, 10) >= chegada ? v.departureDate.slice(0, 10) : chegada;
  const totalDias = Math.max(dias.length, Math.round((noDia(fim, 0, 12, 0).getTime() - noDia(chegada, 0, 12, 0).getTime()) / 86400000) + 1);
  const lista: Lembrete[] = [];
  const por = (quando: Date, titulo: string, textoDoAviso: string, link: string) => {
    const h = quando.getHours() + quando.getMinutes() / 60;
    if (quando.getTime() > agora.getTime() + 60_000 && h >= 7 && h < 22) lista.push({ quando, titulo: cortar(titulo, 60), texto: cortar(textoDoAviso, 160), link });
  };
  const roteiro = `/app/roteiro?id=${encodeURIComponent(v.id)}`;

  por(noDia(chegada, -1, 18, 0), `Amanhã começa a sua viagem para ${destino}`, "Veja o roteiro e o checklist antes de sair.", roteiro);
  for (let i = 0; i < Math.min(totalDias, 14); i++) {
    const paradas = (dias[i]?.activities ?? []).map((a) => {
      const m = horaInicio(a).match(/^(\d{1,2})[:h](\d{2})/);
      return { nome: a.name, hora: m ? +m[1] : null, minuto: m ? +m[2] : 0, deslocamento: a.travel };
    }).filter((p) => p.nome && !ehPontoDePartida(p.nome));
    const primeira = paradas.find((p) => p.hora !== null);
    if (paradas.length) {
      por(noDia(chegada, i, 7, 30), `Hoje em ${destino}: ${paradas.length} ${paradas.length === 1 ? "parada" : "paradas"}`,
        primeira ? `A primeira é às ${String(primeira.hora).padStart(2, "0")}:${String(primeira.minuto).padStart(2, "0")}: ${primeira.nome}.` : `Começa com ${paradas[0].nome}.`, "/app/hoje");
    }
    for (const p of paradas) {
      if (p.hora === null || p.hora > 23 || p.minuto > 59) continue;
      const inicio = noDia(chegada, i, p.hora, p.minuto);
      por(new Date(inicio.getTime() - 30 * 60_000), `Às ${hhmm(inicio)}: ${p.nome}`, p.deslocamento && !ehPontoDePartida(p.deslocamento) ? `Como chegar: ${p.deslocamento.replace(/^[^\p{L}\d~]+/u, "")}` : "Toque para ver a rota e os detalhes.", "/app/hoje");
    }
  }
  if (comDiario) por(noDia(fim, 1, 10, 0), `Como foi ${destino}?`, "Monte o diário da viagem com as suas fotos e uma nota por parada.", `/app/v2/diario/${encodeURIComponent(v.id)}`);
  return lista.sort((a, b) => a.quando.getTime() - b.quando.getTime());
}

export async function estadoDosLembretes(): Promise<EstadoLembretes> {
  if (!ehNativo) return "indisponivel";
  try {
    const p = await LocalNotifications.checkPermissions();
    if (p.display === "denied") return ligadoAqui() ? "bloqueado" : "desligado";
    return p.display === "granted" && ligadoAqui() ? "ligado" : "desligado";
  } catch { return "indisponivel"; }
}

async function apagarOsNossos() {
  const pendentes = (await LocalNotifications.getPending()).notifications.filter((n) => n.id >= BASE && n.id < BASE + 100_000);
  if (pendentes.length) await LocalNotifications.cancel({ notifications: pendentes.map((n) => ({ id: n.id })) });
}

/** Pede a permissão (vem de um toque da pessoa), marca como ligado e manda um aviso de teste. */
export async function ligarLembretes(): Promise<{ estado: EstadoLembretes; erro?: string }> {
  if (!ehNativo) return { estado: "indisponivel" };
  try {
    const p = await LocalNotifications.requestPermissions();
    if (p.display !== "granted") return { estado: p.display === "denied" ? "bloqueado" : "desligado", erro: "Você não permitiu as notificações. Dá para liberar depois nos ajustes do celular, em Sol." };
    if (plataforma === "android") await LocalNotifications.createChannel({ id: CANAL, name: "Lembretes da viagem", description: "Véspera da viagem, resumo da manhã e próxima parada", importance: 4, visibility: 1 }).catch(() => { /* o canal padrão serve */ });
    try { localStorage.setItem(LIGADO, "1"); } catch { /* segue ligado nesta sessão */ }
    await LocalNotifications.schedule({ notifications: [{ id: TESTE, title: "Avisos da Sol ligados", body: "É assim que os lembretes da sua viagem vão aparecer.", schedule: { at: new Date(Date.now() + 4000), allowWhileIdle: true }, channelId: CANAL, extra: { link: "/app/notificacoes" } }] });
    return { estado: "ligado" };
  } catch {
    return { estado: "desligado", erro: "Não consegui ligar as notificações neste aparelho." };
  }
}

export async function desligarLembretes(): Promise<EstadoLembretes> {
  try { localStorage.removeItem(LIGADO); } catch { /* ok */ }
  if (ehNativo) { await apagarOsNossos().catch(() => { /* ok */ }); await LocalNotifications.cancel({ notifications: [{ id: TESTE }] }).catch(() => { /* ok */ }); }
  return "desligado";
}

/** Refaz a agenda do celular com os lembretes dados (apaga os antigos da Sol antes). Devolve quantos ficaram. */
export async function programarLembretes(lembretes: Lembrete[]): Promise<number> {
  if (!ehNativo || (await estadoDosLembretes()) !== "ligado") return 0;
  await apagarOsNossos();
  const lista = [...lembretes].sort((a, b) => a.quando.getTime() - b.quando.getTime()).slice(0, MAXIMO);
  if (!lista.length) return 0;
  await LocalNotifications.schedule({
    notifications: lista.map((l, i) => ({ id: BASE + i, title: l.titulo, body: l.texto, schedule: { at: l.quando, allowWhileIdle: true }, channelId: CANAL, extra: { link: l.link } })),
  });
  return lista.length;
}

/** Toque num lembrete: devolve a tela a abrir (sempre dentro de /app). */
export function aoTocarNoLembrete(abrir: (link: string) => void): () => void {
  if (!ehNativo) return () => { /* nada a desligar */ };
  // (se o plugin não existir neste aparelho, segue sem o toque: nada quebra)
  const ouvinte = LocalNotifications.addListener("localNotificationActionPerformed", (a) => {
    const link = (a.notification.extra as { link?: unknown } | undefined)?.link;
    if (typeof link === "string" && link.startsWith("/app")) abrir(link);
  }).catch(() => null);
  return () => { void ouvinte.then((o) => o?.remove()).catch(() => { /* ok */ }); };
}
