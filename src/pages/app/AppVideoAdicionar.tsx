import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Carregando, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { LinhaDoVideo } from "@/components/app/VideosDoLugar";
import { temV2 } from "@/lib/v2";
import { idDoYouTube, type PorQueNao, type VideosDoLugarDados } from "@/lib/videos";

// V2 · VID-02: "Adicionar vídeo" (protótipo V2_VideoAdicionar), em /app/v2/video/novo?lugar=...&cidade=...
// O criador aprovado cola o endereço de um vídeo do YouTube e liga ao lugar. A Sol não consulta o YouTube:
// o título e o canal são digitados. A equipe aprova antes de aparecer; até lá só o criador vê, como "Em análise".

const rotulo = "flex flex-col gap-1 min-w-0";
const nomeDoCampo = "text-[13px] font-bold";
const campo = "min-h-[48px] w-full min-w-0 box-border px-3.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] text-sol-fundo focus:outline-none focus:border-sol-mar";
const ajuda = "text-xs text-sol-texto2";
const RECUSA = "Este endereço não é de um vídeo do YouTube. Cole o endereço do vídeo, como youtube.com/watch?v=... ou youtu.be/...";
const SEM_PERMISSAO: Record<Exclude<PorQueNao, null>, string> = {
  conta: "Vídeos são adicionados por contas de maiores de 18 anos, com o cadastro concluído.",
  "nao-criador": "Só criadores aprovados pela equipe Sol adicionam vídeos.",
  lugar: "Você adiciona vídeos nos lugares dos seus roteiros: este lugar precisa ser uma parada de um roteiro seu.",
};

export default function AppVideoAdicionar() {
  const { token, profile } = useClientAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const lugar = (params.get("lugar") ?? "").trim(), cidade = (params.get("cidade") ?? "").trim();
  const [pode, setPode] = useState<"carregando" | "sim" | "sem-internet" | Exclude<PorQueNao, null>>("carregando");
  const [url, setUrl] = useState("");
  const [titulo, setTitulo] = useState("");
  const [canal, setCanal] = useState("");
  const [parceria, setParceria] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const v2 = temV2(profile);

  useEffect(() => {
    if (!v2 || !token || !lugar || !cidade) return;
    let cancelado = false;
    fetch(`${API_URL}/api/app/v2/videos?lugar=${encodeURIComponent(lugar)}&cidade=${encodeURIComponent(cidade)}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (r) => {
        const j = (r.ok ? await r.json() : null) as VideosDoLugarDados | null;
        if (!cancelado) setPode(j?.podeAdicionar ? "sim" : j?.porque ?? "nao-criador");
      })
      .catch(() => { if (!cancelado) setPode("sem-internet"); });
    return () => { cancelado = true; };
  }, [v2, token, lugar, cidade]);

  if (profile && !v2) return <Navigate to="/app/perfil" replace />;

  const youtubeId = idDoYouTube(url);
  const recusado = url.trim().length > 0 && !youtubeId;
  const pronto = !!youtubeId && titulo.trim().length >= 3 && canal.trim().length >= 2;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!pronto || ocupado) return;
    setOcupado(true); setErro("");
    try {
      const r = await fetch(`${API_URL}/api/app/v2/videos`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ url: url.trim(), lugar, cidade, titulo: titulo.trim(), canal: canal.trim(), parceriaPaga: parceria }) });
      const j = await r.json().catch(() => null);
      if (r.ok) { navigate(-1); return; } // volta ao lugar, onde o vídeo aparece para o criador como "Em análise"
      setErro(j?.error ?? "Não consegui enviar agora.");
    } catch { setErro("Sem conexão."); }
    setOcupado(false);
  }

  const semLugar = !lugar || !cidade;
  if (semLugar || (pode !== "sim" && pode !== "carregando")) {
    return (
      <div className="flex flex-col pb-6">
        <TopBar title="Adicionar vídeo" step={lugar || undefined} />
        <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
          <p role="status" className={`${cartao} m-0 p-4 text-sm leading-[1.45] [overflow-wrap:anywhere]`}>
            {semLugar ? "Abra um lugar de um roteiro seu e toque em \"Adicionar vídeo\"." : pode === "sem-internet" ? "Vídeos precisam de internet." : SEM_PERMISSAO[pode as Exclude<PorQueNao, null>]}
          </p>
          {!semLugar && pode === "nao-criador" && <Link to="/app/v2/criador" className={`${btnSecundario} no-underline`}>Abrir a Área do criador</Link>}
        </div>
      </div>
    );
  }
  if (pode === "carregando") return <Carregando />;

  return (
    <div className="flex flex-col pb-6">
      <TopBar title="Adicionar vídeo" step={lugar} />
      <form onSubmit={enviar} data-video-form className="flex flex-col gap-2.5 px-5 pt-1 pb-4">

        <label className={rotulo}>
          <span className={nomeDoCampo}>Endereço do vídeo do YouTube</span>
          <input type="text" inputMode="url" autoComplete="off" autoCapitalize="off" spellCheck={false} value={url} onChange={(e) => setUrl(e.target.value.slice(0, 300))} placeholder="https://youtube.com/watch?v=..." aria-invalid={recusado} className={campo} data-video-endereco />
          {recusado
            ? <span role="alert" className="text-xs font-bold text-sol-sos [overflow-wrap:anywhere]">{RECUSA}</span>
            : <span className={ajuda}>Endereço que não é de vídeo do YouTube é recusado.</span>}
        </label>
        <label className={rotulo}>
          <span className={nomeDoCampo}>Título do vídeo</span>
          <input type="text" value={titulo} onChange={(e) => setTitulo(e.target.value.slice(0, 120))} maxLength={120} className={campo} />
          <span className={ajuda}>Escreva como aparece no YouTube.</span>
        </label>
        <label className={rotulo}>
          <span className={nomeDoCampo}>Nome do canal</span>
          <input type="text" value={canal} onChange={(e) => setCanal(e.target.value.slice(0, 60))} maxLength={60} className={campo} />
          <span className={ajuda}>O crédito é sempre do autor do vídeo.</span>
        </label>

        {youtubeId && (
          <div className={`${cartao} flex flex-col gap-1.5 px-4 py-3.5`} data-video-previa>
            <span className="mt-1 text-xs font-extrabold tracking-[0.04em] uppercase text-sol-texto2">Prévia</span>
            <LinhaDoVideo video={{ youtubeId, titulo: titulo.trim() || "Título do vídeo", canal: canal.trim() || "Canal", parceriaPaga: parceria }} />
          </div>
        )}

        <div className={rotulo}>
          <span className={nomeDoCampo}>Ligar a</span>
          <div className="min-h-[48px] flex items-center px-3.5 py-2 box-border rounded-xl border-[1.5px] border-sol-borda text-[15px] [overflow-wrap:anywhere]">{lugar} (lugar)</div>
        </div>

        <button type="button" role="switch" aria-checked={parceria} aria-label="Tem parceria paga" onClick={() => setParceria((p) => !p)} className="flex items-center gap-3 min-h-[52px] w-full text-left bg-transparent text-sol-fundo">
          <span className="flex-1 min-w-0 flex flex-col gap-0.5">
            <span className="text-[15px] font-bold">Tem parceria paga</span>
            <span className="text-[13px] text-sol-texto2">Mostra o aviso de publicidade</span>
          </span>
          <span aria-hidden className={`relative flex-none w-[52px] h-[30px] rounded-full transition-colors ${parceria ? "bg-sol-mar" : "bg-[#B6BEC6]"}`}>
            <span className={`absolute top-[3px] left-[3px] w-6 h-6 rounded-full bg-white transition-transform ${parceria ? "translate-x-[22px]" : ""}`} />
          </span>
        </button>

        <div role="note" className="px-3.5 py-3 rounded-[14px] bg-sol-claro text-sol-claro-texto text-sm leading-[1.45]">A equipe aprova antes de aparecer. Até lá, só você vê, como "Em análise".</div>
        {erro && <p role="alert" className="m-0 text-sm font-bold text-sol-sos [overflow-wrap:anywhere]">{erro}</p>}
        <div className="flex flex-col gap-2 mt-1">
          <button type="submit" disabled={!pronto || ocupado} data-video-enviar className={btnPrimario}>{ocupado ? "Enviando..." : "Enviar para análise"}</button>
        </div>

      </form>
    </div>
  );
}
