import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { btnSecundario, cartao } from "@/components/app/ui";
import { temV2 } from "@/lib/v2";
import { guardarVideosDoLugar, linhaDoCanal, miniaturaDoVideo, telaAdicionarVideo, videosGuardadosDoLugar, type MeuVideo, type Video, type VideosDoLugarDados } from "@/lib/videos";

// V2 · VID: "Vídeos do lugar" no detalhe de um lugar (protótipo V2_LugarVideos). Aparece só a miniatura, o
// título e o canal: nada toca sozinho. O toque abre a tela do vídeo, onde o player oficial do YouTube só
// carrega no "Assistir". Vídeo de criador só aparece para os outros depois que a equipe Sol aprova.

export const seloPublicidade = "self-start px-2 py-0.5 rounded-full bg-[#FFF1D6] text-xs font-extrabold text-[#7A4B00]";

/** Miniatura 104 x 58 com o sinal de tocar. Se a imagem não carregar (sem internet), fica o bloco escuro do protótipo. */
export function MiniaturaDoVideo({ youtubeId }: { youtubeId: string }) {
  const [falhou, setFalhou] = useState(false);
  return (
    <span aria-hidden className="relative flex-none w-[104px] h-[58px] rounded-[10px] bg-sol-fundo text-white flex items-center justify-center overflow-hidden">
      {!falhou && <img src={miniaturaDoVideo(youtubeId)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFalhou(true)} className="absolute inset-0 w-full h-full object-cover" />}
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden className="relative [filter:drop-shadow(0_1px_3px_rgba(0,0,0,.7))]"><path d="M8 5v14l11-7z" /></svg>
    </span>
  );
}

/** Miniatura, título e "canal · idioma · YouTube", como no protótipo. Com "para", a linha inteira leva à tela do vídeo. */
export function LinhaDoVideo({ video, para, extra }: { video: { id?: number; youtubeId: string; titulo: string; canal: string; idioma?: string | null; parceriaPaga?: boolean }; para?: string; extra?: ReactNode }) {
  const dentro = (
    <>
      <MiniaturaDoVideo youtubeId={video.youtubeId} />
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className="text-sm font-bold [overflow-wrap:anywhere]">{video.titulo}</span>
        <span className="text-xs text-sol-texto2 [overflow-wrap:anywhere]">{linhaDoCanal(video)}</span>
        {video.parceriaPaga && <span className={seloPublicidade}>Publicidade</span>}
        {extra}
      </span>
    </>
  );
  const classe = "flex gap-2.5 items-center min-h-[64px] no-underline text-sol-fundo";
  return para
    ? <Link to={para} data-video={video.id} aria-label={`Assistir: ${video.titulo}, canal ${video.canal}`} className={classe}>{dentro}</Link>
    : <div data-video={video.id} className={classe}>{dentro}</div>;
}

const ESTADO: Record<MeuVideo["estado"], string> = { analise: "Em análise", aprovado: "No ar", recusado: "Não foi aprovado", retirado: "Retirado pela equipe Sol" };

export default function VideosDoLugar({ lugar, cidade }: { lugar: string; cidade: string }) {
  const { token, profile } = useClientAuth();
  const [d, setD] = useState<VideosDoLugarDados | null>(null);
  const [semInternet, setSemInternet] = useState(false);
  const [guardados, setGuardados] = useState<Video[]>([]);
  const [aviso, setAviso] = useState("");
  const v2 = temV2(profile);

  const carregar = useCallback(async () => {
    if (!token) return;
    try {
      const r = await fetch(`${API_URL}/api/app/v2/videos?lugar=${encodeURIComponent(lugar)}&cidade=${encodeURIComponent(cidade)}`, { headers: { Authorization: `Bearer ${token}` } });
      const j = r.ok ? await r.json() : null;
      setSemInternet(false);
      if (j && Array.isArray(j.videos) && Array.isArray(j.meus)) { setD(j as VideosDoLugarDados); guardarVideosDoLugar(token, lugar, cidade, j.videos as Video[]); }
    } catch {
      // VID-01.4: sem internet, o lugar continua funcionando e esta parte diz que precisa de conexão
      setSemInternet(true);
      setGuardados(videosGuardadosDoLugar(token, lugar, cidade));
    }
  }, [lugar, cidade, token]);
  useEffect(() => { setD(null); setSemInternet(false); setGuardados([]); setAviso(""); if (v2 && token && lugar && cidade) void carregar(); }, [v2, token, lugar, cidade, carregar]);
  useEffect(() => {
    if (!semInternet) return;
    const voltou = () => { void carregar(); };
    window.addEventListener("online", voltou);
    return () => window.removeEventListener("online", voltou);
  }, [semInternet, carregar]);

  if (!v2) return null;
  const offline = semInternet && !d;
  const videos = offline ? guardados : d?.videos ?? [];
  const meus = offline ? [] : d?.meus ?? [];
  const podeAdicionar = !offline && !!d?.podeAdicionar;
  // Nada para mostrar e a conta não adiciona vídeo: a seção não existe
  if (videos.length === 0 && meus.length === 0 && !podeAdicionar) return null;

  async function apagar(v: MeuVideo) {
    if (!window.confirm("Apagar este vídeo deste lugar?")) return;
    try {
      const r = await fetch(`${API_URL}/api/app/v2/videos/apagar`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ id: v.id }) });
      if (!r.ok) setAviso((await r.json().catch(() => null))?.error ?? "Não consegui apagar agora.");
      else setAviso("");
    } catch { setAviso("Sem conexão."); }
    await carregar();
  }

  const noAr = videos.filter((v) => !v.indisponivel);
  const fora = videos.filter((v) => v.indisponivel);
  return (
    <section data-videos-do-lugar aria-label="Vídeos do lugar" className="flex flex-col gap-2.5 min-w-0">
      <h2 className="m-0 text-[15px] font-extrabold">Vídeos do lugar</h2>
      {videos.length > 0 && <p className="m-0 text-sm leading-[1.45] text-sol-texto2">Nada toca sozinho. O vídeo só carrega quando você toca em "Assistir".</p>}
      {videos.length === 0 && meus.length === 0 && <p className="m-0 text-sm leading-[1.45] text-sol-texto2">Ainda não há vídeos deste lugar.</p>}

      {noAr.length > 0 && (
        <div className={`${cartao} flex flex-col gap-1.5 px-4 py-3.5`}>
          {noAr.map((v) => (
            <LinhaDoVideo key={v.id} video={v} para={offline ? undefined : `/app/v2/video/${v.id}`}
              extra={v.meu && typeof v.toques === "number" ? <span className="text-xs text-sol-texto2">Seu vídeo · {v.toques} {v.toques === 1 ? "toque" : "toques"} em "Assistir"</span> : undefined} />
          ))}
        </div>
      )}
      {fora.map((v) => (
        <div key={v.id} data-video={v.id} data-video-indisponivel className={`${cartao} flex flex-col gap-1 px-4 py-3.5`}>
          <div className="flex items-center gap-2">
            <span className="flex-1 min-w-0 text-sm text-sol-texto2 [overflow-wrap:anywhere]">{v.titulo}</span>
            <span className="flex-none text-xs font-extrabold px-[9px] py-[3px] rounded-full bg-[#EEF1F4] text-sol-texto2 whitespace-nowrap">Vídeo indisponível</span>
          </div>
        </div>
      ))}
      {offline && <p role="status" className="m-0 text-xs leading-[1.45] text-sol-texto2">Vídeos precisam de internet. O resto do lugar continua funcionando.</p>}

      {meus.map((v) => (
        <div key={v.id} data-video-meu={v.estado} className="flex flex-col gap-1.5 p-3 rounded-xl bg-sol-painel text-sm">
          <strong>{ESTADO[v.estado]}</strong>
          <LinhaDoVideo video={v} para={`/app/v2/video/${v.id}`} />
          {v.estado === "analise" && <span className="text-xs text-sol-texto2">Só você vê por enquanto. A equipe Sol aprova antes de aparecer para outras pessoas.</span>}
          {v.estado !== "analise" && v.motivo && <span className="text-sol-texto2 [overflow-wrap:anywhere]">Motivo: {v.motivo}</span>}
          {v.estado !== "retirado" && <button type="button" onClick={() => apagar(v)} className="self-start min-h-[44px] text-[13px] font-bold text-sol-sos underline">Apagar este vídeo</button>}
        </div>
      ))}
      {aviso && <p role="status" className="m-0 text-sm font-bold [overflow-wrap:anywhere]">{aviso}</p>}

      {podeAdicionar && <Link to={telaAdicionarVideo(lugar, cidade)} data-video-adicionar className={`${btnSecundario} no-underline`}>Adicionar vídeo</Link>}
    </section>
  );
}
