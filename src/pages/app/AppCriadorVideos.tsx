import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { TopBar, Carregando, Aviso, Chip, cartao } from "@/components/app/ui";
import { MiniaturaDoVideo, seloPublicidade } from "@/components/app/VideosDoLugar";
import { Confirmacao } from "@/pages/app/AppGrupoVotos";
import type { EstadoDoVideo, MeuVideo } from "@/lib/videos";

// V2 · VID-02.5: os vídeos que o criador ligou aos lugares, com o estado de cada um e os toques em "Assistir".
// Painel do criador → "Meus vídeos" (/app/v2/criador?tela=videos). Adicionar continua na tela do lugar.
const ESTADO: Record<EstadoDoVideo, { nome: string; tom: "verde" | "amarelo" | "vermelho" | "cinza" }> = {
  aprovado: { nome: "No ar", tom: "verde" },
  analise: { nome: "Em análise", tom: "amarelo" },
  recusado: { nome: "Recusado", tom: "vermelho" },
  retirado: { nome: "Retirado", tom: "cinza" },
};
const linkPequeno = "flex items-center min-h-[44px] text-sm font-bold no-underline";

export function MeusVideos({ voltar }: { voltar: string }) {
  const { token } = useClientAuth();
  const [videos, setVideos] = useState<MeuVideo[] | null>(null);
  const [erro, setErro] = useState("");
  const [apagar, setApagar] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const r = await fetch(`${API_URL}/api/app/v2/videos/meus`, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) throw new Error();
      setVideos(((await r.json())?.videos ?? []) as MeuVideo[]); setErro("");
    } catch { setErro("Não consegui carregar os seus vídeos agora. Confira a internet e tente de novo."); }
  }, [token]);
  useEffect(() => { void carregar(); }, [carregar]);

  async function confirmarApagar(id: number) {
    setOcupado(true);
    try {
      const r = await fetch(`${API_URL}/api/app/v2/videos/apagar`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ id }) });
      if (!r.ok) throw new Error();
      setVideos((v) => (v ?? []).filter((x) => x.id !== id)); setApagar(null); setErro("");
    } catch { setErro("Não consegui apagar agora. O vídeo continua na lista."); }
    setOcupado(false);
  }

  const toques = (videos ?? []).reduce((n, v) => n + (v.toques || 0), 0);

  return (
    <div className="flex flex-col" data-criador-videos>
      <TopBar title="Meus vídeos" back={voltar} />
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
        <p className="m-0 text-[15px] leading-[1.45] text-sol-texto2">Os vídeos do YouTube que você ligou aos lugares dos seus roteiros. Cada um passa pela equipe antes de aparecer.</p>
        {erro && <Aviso tom="erro">{erro}</Aviso>}
        {videos === null && !erro && <Carregando />}
        {videos && videos.length === 0 && (
          <div data-sem-videos className={`${cartao} flex flex-col gap-1.5 px-4 py-3.5`}>
            <strong className="text-[15px]">Você ainda não adicionou vídeos</strong>
            <span className="text-sm leading-[1.45] text-sol-texto2">Abra uma parada de um roteiro seu e toque em “Adicionar vídeo”. O vídeo entra aqui, em análise.</span>
          </div>
        )}
        {videos && videos.length > 0 && (
          <>
            <span data-resumo-videos className="text-[13px] font-bold text-sol-texto2">{videos.length === 1 ? "1 vídeo" : `${videos.length} vídeos`} · {toques === 1 ? "1 toque" : `${toques} toques`} em “Assistir”</span>
            <ul className="m-0 p-0 list-none flex flex-col gap-2">
              {videos.map((v) => (
                <li key={v.id} data-meu-video={v.id} data-estado={v.estado} className={`${cartao} flex flex-col gap-2 px-3.5 py-3`}>
                  <div className="flex items-start gap-3">
                    <MiniaturaDoVideo youtubeId={v.youtubeId} />
                    <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                      <strong className="text-sm leading-snug line-clamp-2 [overflow-wrap:anywhere]">{v.titulo}</strong>
                      <span className="text-xs text-sol-texto2 [overflow-wrap:anywhere]">{v.canal} · YouTube</span>
                      <span className="text-xs text-sol-texto2 [overflow-wrap:anywhere]">{v.lugar}{v.cidade ? ` · ${v.cidade}` : ""}</span>
                    </span>
                  </div>
                  <div className="flex items-center flex-wrap gap-x-2 gap-y-1">
                    <Chip tom={ESTADO[v.estado]?.tom ?? "cinza"}>{ESTADO[v.estado]?.nome ?? v.estado}</Chip>
                    {v.parceriaPaga && <span className={seloPublicidade}>Publicidade</span>}
                    {v.estado === "aprovado" && <span className="text-xs font-bold text-sol-texto2">{v.toques === 1 ? "1 toque" : `${v.toques} toques`} em “Assistir”</span>}
                  </div>
                  {v.motivo && (v.estado === "recusado" || v.estado === "retirado") && <span data-motivo className="text-[13px] leading-[1.45] text-sol-texto2 [overflow-wrap:anywhere]">Motivo: {v.motivo}</span>}
                  {apagar === v.id ? (
                    <Confirmacao titulo="Apagar este vídeo?" texto="Ele sai do lugar e desta lista. O vídeo continua no YouTube." manter="Manter" confirmar="Apagar" perigo ocupado={ocupado} aoManter={() => setApagar(null)} aoConfirmar={() => void confirmarApagar(v.id)} />
                  ) : (
                    <div className="flex items-center justify-between gap-4 -my-1.5">
                      <Link to={`/app/v2/video/${v.id}`} data-abrir-video className={`${linkPequeno} text-sol-mar`}>Abrir o vídeo</Link>
                      <button type="button" data-apagar-video onClick={() => setApagar(v.id)} className={`${linkPequeno} text-sol-sos`}>Apagar</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
