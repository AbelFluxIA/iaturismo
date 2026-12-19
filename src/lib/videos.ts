// V2 · VID: vídeos do YouTube nos lugares (Sol_V2_Especificacao_Social, seção 13).
// A Sol guarda só o código de 11 letras do vídeo. O player é o oficial do YouTube e só carrega depois do
// toque em "Assistir" (RA-VID-04, RA-VID-08). Antes disso aparece só a miniatura, o título e o canal.

export interface Video { id: number; youtubeId: string; titulo: string; canal: string; idioma: string | null; parceriaPaga: boolean; indisponivel: boolean; meu: boolean; toques?: number }
export type EstadoDoVideo = "analise" | "aprovado" | "recusado" | "retirado";
export interface MeuVideo { id: number; youtubeId: string; titulo: string; canal: string; lugar: string; cidade: string; estado: EstadoDoVideo; motivo: string | null; parceriaPaga: boolean; toques: number }
export interface VideoAberto extends Video { lugar: string; cidade: string; estado: EstadoDoVideo; motivo: string | null }
export type PorQueNao = "conta" | "nao-criador" | "lugar" | null;
export interface VideosDoLugarDados { videos: Video[]; meus: MeuVideo[]; podeAdicionar: boolean; porque: PorQueNao; maximoPorLugar: number }

const ID = /^[A-Za-z0-9_-]{11}$/;

/** Mesma conferência do servidor: só youtube.com/watch?v=, youtu.be/ e youtube.com/shorts/. Devolve o código, ou null. */
export function idDoYouTube(bruto: string): string | null {
  const t = bruto.trim();
  if (!t || t.length > 300 || /\s/.test(t)) return null;
  let u: URL;
  try { u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`); } catch { return null; }
  if ((u.protocol !== "https:" && u.protocol !== "http:") || u.username || u.password || u.port) return null;
  const site = u.hostname.toLowerCase().replace(/^(www|m)\./, "");
  const partes = u.pathname.split("/").filter(Boolean);
  let id = "";
  if (site === "youtu.be" && partes.length === 1) id = partes[0];
  else if (site === "youtube.com" && partes.length === 1 && partes[0] === "watch") id = u.searchParams.get("v") ?? "";
  else if (site === "youtube.com" && partes.length === 2 && partes[0] === "shorts") id = partes[1];
  return ID.test(id) ? id : null;
}

const seguro = (id: string) => (ID.test(id) ? id : "");
/** Miniatura pública do vídeo (imagem parada; o player não é carregado) */
export const miniaturaDoVideo = (id: string) => `https://i.ytimg.com/vi/${seguro(id)}/hqdefault.jpg`;
/** "Ver no YouTube": abre o vídeo no app ou no site do YouTube (RA-VID-05) */
export const verNoYouTube = (id: string) => `https://www.youtube.com/watch?v=${seguro(id)}`;
/** Player oficial, sem modificação (RA-VID-03). Só é posto na tela depois do toque em "Assistir"; por isso já
 *  começa tocando: foi a pessoa que pediu (RA-VID-04). Para exigir um segundo toque, no próprio player, tire "autoplay=1". */
export const playerDoYouTube = (id: string) => `https://www.youtube-nocookie.com/embed/${seguro(id)}?autoplay=1&playsinline=1`;

/** Endereço da tela "Adicionar vídeo" para um lugar */
export const telaAdicionarVideo = (lugar: string, cidade: string) => `/app/v2/video/novo?lugar=${encodeURIComponent(lugar)}&cidade=${encodeURIComponent(cidade)}`;

export const linhaDoCanal = (v: { canal: string; idioma?: string | null }) => [v.canal, v.idioma, "YouTube"].filter(Boolean).join(" · ");

// ─── Sem internet (VID-01.4) ───
// O aparelho lembra os vídeos no ar do lugar (só título, canal e código: é o que todos veem) para poder dizer
// "Vídeos precisam de internet" quando a pessoa abre o lugar sem conexão. Vale só para a sessão que guardou.
const CHAVE = "sol_videos_lugar:";
const marca = (t: string) => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const chave = (lugar: string, cidade: string) => `${CHAVE}${lugar.trim().toLowerCase()}|${cidade.trim().toLowerCase()}`.slice(0, 240);

export function guardarVideosDoLugar(token: string, lugar: string, cidade: string, videos: Video[]) {
  try {
    if (videos.length === 0) { localStorage.removeItem(chave(lugar, cidade)); return; }
    const publicos = videos.map((v) => ({ id: v.id, youtubeId: v.youtubeId, titulo: v.titulo, canal: v.canal, idioma: v.idioma, parceriaPaga: v.parceriaPaga, indisponivel: v.indisponivel, meu: false }));
    localStorage.setItem(chave(lugar, cidade), JSON.stringify({ de: marca(token), videos: publicos }));
  } catch { /* sem armazenamento */ }
}
export function videosGuardadosDoLugar(token: string, lugar: string, cidade: string): Video[] {
  try {
    const d = JSON.parse(localStorage.getItem(chave(lugar, cidade)) ?? "null");
    if (!d || d.de !== marca(token) || !Array.isArray(d.videos)) return [];
    return (d.videos as Video[]).filter((v) => v && typeof v.id === "number" && typeof v.titulo === "string" && typeof v.canal === "string" && ID.test(String(v.youtubeId)));
  } catch { return []; }
}
