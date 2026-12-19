import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Carregando, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { seloPublicidade } from "@/components/app/VideosDoLugar";
import AppVideoAdicionar from "@/pages/app/AppVideoAdicionar";
import { temV2 } from "@/lib/v2";
import { miniaturaDoVideo, playerDoYouTube, verNoYouTube, type VideoAberto } from "@/lib/videos";

// V2 · VID-01: tela do vídeo (protótipo V2_VideoPlayer), em /app/v2/video/:id.
// O player é o oficial do YouTube, sem modificação e sem nada da Sol por cima (RA-VID-03). Ele só entra na
// tela depois do toque em "Assistir" (RA-VID-04, RA-VID-08); antes disso aparece só a miniatura.
// /app/v2/video/novo é a tela "Adicionar vídeo" (AppVideoAdicionar), na mesma rota.

export default function AppVideo() {
  const { id } = useParams();
  if (id === "novo") return <AppVideoAdicionar />;
  return <Player id={Number(id)} />;
}

function Player({ id }: { id: number }) {
  const { token, profile } = useClientAuth();
  const navigate = useNavigate();
  const [video, setVideo] = useState<VideoAberto | null>(null);
  const [estado, setEstado] = useState<"carregando" | "ok" | "nao-achei" | "sem-internet" | "denunciado">("carregando");
  const [tocando, setTocando] = useState(false);
  const [semMiniatura, setSemMiniatura] = useState(false);
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const v2 = temV2(profile);
  const cab = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  useEffect(() => {
    if (!v2 || !token) return;
    if (!Number.isInteger(id) || id <= 0) { setEstado("nao-achei"); return; }
    let cancelado = false;
    setEstado("carregando"); setVideo(null); setTocando(false); setAviso("");
    fetch(`${API_URL}/api/app/v2/video/${id}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (r) => {
        const j = r.ok ? await r.json().catch(() => null) : null;
        if (cancelado) return;
        if (j?.video && typeof j.video.youtubeId === "string") { setVideo(j.video as VideoAberto); setEstado("ok"); } else setEstado("nao-achei");
      })
      .catch(() => { if (!cancelado) setEstado("sem-internet"); });
    return () => { cancelado = true; };
  }, [v2, token, id]);

  if (profile && !v2) return <Navigate to="/app/perfil" replace />;
  if (estado === "carregando") return <Carregando />;

  if (estado !== "ok" || !video) {
    return (
      <div className="flex flex-col pb-6">
        <TopBar title="Vídeo" />
        <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
          <p role="status" className={`${cartao} m-0 p-4 text-sm leading-[1.45] [overflow-wrap:anywhere]`}>
            {estado === "sem-internet" ? "Vídeos precisam de internet." : estado === "denunciado" ? aviso : "Vídeo indisponível."}
          </p>
          <button type="button" onClick={() => navigate(-1)} className={btnSecundario}>Voltar</button>
        </div>
      </div>
    );
  }

  const noAr = video.estado === "aprovado";
  function assistir() {
    if (typeof navigator !== "undefined" && navigator.onLine === false) { setAviso("Vídeos precisam de internet."); return; }
    setAviso(""); setTocando(true);
    // RA-VID-10: a Sol conta só o toque em "Assistir" (um número, sem dizer quem tocou)
    if (noAr && !video?.meu) void fetch(`${API_URL}/api/app/v2/videos/assistir`, { method: "POST", headers: cab, body: JSON.stringify({ id }) }).catch(() => null);
  }
  async function denunciar() {
    if (ocupado || !window.confirm("Denunciar este vídeo para a equipe Sol? Ele some para você e a equipe analisa em até 2 dias úteis.")) return;
    setOcupado(true);
    try {
      const r = await fetch(`${API_URL}/api/app/v2/videos/denunciar`, { method: "POST", headers: cab, body: JSON.stringify({ id }) });
      const j = await r.json().catch(() => null);
      if (r.ok) { setTocando(false); setAviso(`Denúncia recebida${j?.numero ? ` (${j.numero})` : ""}. A equipe Sol analisa em até 2 dias úteis.`); setEstado("denunciado"); }
      else setAviso(j?.error ?? "Não consegui enviar agora.");
    } catch { setAviso("Sem conexão."); }
    setOcupado(false);
  }

  return (
    <div className="flex flex-col pb-6">
      <TopBar title="Vídeo" step={video.lugar} />
      <div data-video={video.id} className="flex flex-col gap-2.5 px-5 pt-1 pb-4">

        {video.meu && !noAr && (
          <div className="flex flex-col gap-1 p-3 rounded-xl bg-sol-painel text-sm" data-video-meu={video.estado}>
            <strong>{video.estado === "analise" ? "Em análise" : video.estado === "recusado" ? "Não foi aprovado" : "Retirado pela equipe Sol"}</strong>
            {video.estado === "analise" && <span className="text-xs text-sol-texto2">Só você vê por enquanto. A equipe Sol aprova antes de aparecer para outras pessoas.</span>}
            {video.estado !== "analise" && video.motivo && <span className="text-sol-texto2 [overflow-wrap:anywhere]">Motivo: {video.motivo}</span>}
          </div>
        )}

        {/* 16:9, nunca com menos de 200 px de altura (tamanho mínimo exigido pelo YouTube) */}
        {tocando ? (
          <div aria-label="Player oficial do YouTube" className="relative w-full aspect-video min-h-[200px] bg-black">
            <iframe data-video-player title={`Vídeo do YouTube: ${video.titulo}`} src={playerDoYouTube(video.youtubeId)} className="absolute inset-0 w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
          </div>
        ) : (
          <div className="relative w-full aspect-video min-h-[200px] rounded-xl bg-black text-white overflow-hidden flex items-center justify-center">
            {!semMiniatura && !video.indisponivel && <img src={miniaturaDoVideo(video.youtubeId)} alt="" referrerPolicy="no-referrer" onError={() => setSemMiniatura(true)} className="absolute inset-0 w-full h-full object-cover opacity-70" />}
            {video.indisponivel
              ? <span role="status" className="relative text-sm font-bold">Vídeo indisponível</span>
              : <button type="button" data-video-tocar onClick={assistir} className={`${btnPrimario} relative !rounded-full px-6 shadow-[0_2px_10px_rgba(0,0,0,.45)]`}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M8 5v14l11-7z" /></svg>
                  Assistir
                </button>}
          </div>
        )}

        <span className="text-base font-extrabold [overflow-wrap:anywhere]">{video.titulo}</span>
        <span className="text-sm text-sol-texto2 [overflow-wrap:anywhere]">{[video.canal, video.idioma].filter(Boolean).join(" · ")}</span>
        {video.parceriaPaga && <span className={seloPublicidade}>Publicidade: este vídeo tem parceria paga</span>}

        {!video.indisponivel && (
          <div className="flex flex-col gap-2 mt-1">
            <a href={verNoYouTube(video.youtubeId)} target="_blank" rel="noopener noreferrer" data-video-youtube className={`${btnSecundario} no-underline text-center`}>Ver no YouTube</a>
          </div>
        )}
        {aviso && <p role="status" className="m-0 text-sm font-bold [overflow-wrap:anywhere]">{aviso}</p>}
        <p className="m-0 text-xs leading-[1.45] text-sol-texto2">Nada da Sol fica por cima do player ou dos controles. O player do YouTube pode coletar dados de quem assiste.</p>
        {noAr && !video.meu && <button type="button" data-video-denunciar disabled={ocupado} onClick={denunciar} className="self-start -mt-2 min-h-[44px] text-xs font-bold text-sol-mar underline disabled:opacity-60">Denunciar</button>}

      </div>
    </div>
  );
}
