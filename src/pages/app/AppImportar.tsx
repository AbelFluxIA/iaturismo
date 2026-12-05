import { useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Check, Film, Link2, X } from "lucide-react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Aviso, Selo, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { BuscaCidade } from "@/components/app/BuscaCidade";

// V2 · Importar de vídeo ou link (IMP-01 a 03). A pessoa cola o link de uma página com texto ou envia um vídeo
// dela; a Sol lista os lugares citados e confere cada um; só o que a pessoa confirma segue para o roteiro.
// Nada do texto ou do vídeo de origem aparece aqui: só os nomes dos lugares e de onde vieram.
// Por enquanto só a equipe, com os recursos desbloqueados, chega nesta tela.
type Estado = "pendente" | "confirmado" | "removido";
interface Lugar { nome: string; cidade: string; tipo: string; identificado: boolean; estado: Estado; conferindo?: boolean }
interface Leitura { origem: string; destino: string | null; lugares: Lugar[] }

const campo = "min-h-[48px] px-3.5 rounded-[14px] border-[1.5px] border-sol-borda bg-white text-[15px] text-sol-fundo";
const MAX_VIDEO = 40 * 1024 * 1024;

export default function AppImportar() {
  const { profile, token } = useClientAuth();
  const navigate = useNavigate();
  const [link, setLink] = useState("");
  const [lendo, setLendo] = useState<"link" | "video" | null>(null);
  const [erro, setErro] = useState<{ texto: string; motivo?: string } | null>(null);
  const [leitura, setLeitura] = useState<Leitura | null>(null);
  const [destino, setDestino] = useState("");
  const arquivo = useRef<HTMLInputElement>(null);

  if (profile && !profile.equipe?.v2) return <Navigate to="/app/perfil" replace />;

  async function receber(r: Response) {
    const d = await r.json().catch(() => null);
    if (!r.ok || !d) { setErro({ texto: d?.error ?? "Não consegui ler agora. Tente de novo em instantes.", motivo: d?.motivo }); return; }
    const lugares: Lugar[] = (Array.isArray(d.lugares) ? d.lugares : []).map((l: Lugar) => ({ nome: String(l.nome), cidade: String(l.cidade || ""), tipo: String(l.tipo || ""), identificado: !!l.identificado, estado: "pendente" as Estado }));
    setLeitura({ origem: String(d.origem || ""), destino: d.destino ?? null, lugares });
    setDestino(d.destino ?? "");
  }
  async function lerLink(e: React.FormEvent) {
    e.preventDefault();
    if (link.trim().length < 4 || lendo) return;
    setErro(null); setLendo("link");
    try {
      await receber(await fetch(`${API_URL}/api/app/v2/importar/link`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ link: link.trim() }) }));
    } catch { setErro({ texto: "Sem conexão. Tente de novo." }); }
    setLendo(null);
  }
  async function lerVideo(f: File | undefined) {
    if (!f || lendo) return;
    if (f.size > MAX_VIDEO) { setErro({ texto: "Esse vídeo passa de 40 MB. Envie um vídeo menor ou mais curto." }); return; }
    setErro(null); setLendo("video");
    try {
      await receber(await fetch(`${API_URL}/api/app/v2/importar/video`, { method: "POST", headers: { "Content-Type": f.type && f.type.startsWith("video/") ? f.type : "application/octet-stream", Authorization: `Bearer ${token}` }, body: f }));
    } catch { setErro({ texto: "Não consegui enviar o vídeo. Confira a conexão e tente de novo." }); }
    setLendo(null);
    if (arquivo.current) arquivo.current.value = "";
  }

  const mudar = (i: number, p: Partial<Lugar>) => setLeitura((x) => (x ? { ...x, lugares: x.lugares.map((l, j) => (j === i ? { ...l, ...p } : l)) } : x));
  async function conferirDeNovo(i: number) {
    const l = leitura?.lugares[i];
    if (!l || l.conferindo || l.nome.trim().length < 2) return;
    mudar(i, { conferindo: true });
    try {
      const r = await fetch(`${API_URL}/api/app/v2/importar/conferir`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ nome: l.nome, cidade: l.cidade || destino }) });
      const d = await r.json().catch(() => null);
      mudar(i, { conferindo: false, identificado: !!d?.identificado, nome: d?.nome ?? l.nome });
    } catch { mudar(i, { conferindo: false }); }
  }
  function recomecar() { setLeitura(null); setErro(null); setLink(""); }

  // ─── Lendo ───
  if (lendo) {
    return (
      <div className="flex flex-col min-h-full">
        <TopBar title="Importar de vídeo ou link" back="/app/v2" />
        <div className="flex-1 flex flex-col items-center justify-center gap-3 px-8 py-16 text-center" role="status" aria-live="polite">
          <span className="w-10 h-10 rounded-full border-4 border-sol-linha border-t-sol-mar animate-spin" aria-hidden="true" />
          <strong className="text-lg">Lendo o conteúdo</strong>
          <span className="text-sm text-sol-texto2">{lendo === "video" ? "A Sol ouve a fala do vídeo e procura os lugares citados. Pode levar um minuto." : "A Sol lê a página e procura os lugares citados."}</span>
        </div>
      </div>
    );
  }

  // ─── Lugares encontrados ───
  if (leitura) {
    const confirmados = leitura.lugares.filter((l) => l.estado === "confirmado");
    const visiveis = leitura.lugares.map((l, i) => ({ l, i })).filter(({ l }) => l.estado !== "removido");
    const pendentesBons = leitura.lugares.filter((l) => l.estado === "pendente" && l.identificado).length;
    const montar = () => {
      try { sessionStorage.setItem("sol_importacao", JSON.stringify({ origem: leitura.origem, destino: destino.trim(), lugares: confirmados.map((l) => l.nome) })); } catch { /* segue */ }
      navigate(`/app/criar?destino=${encodeURIComponent(destino.trim())}&importado=1`);
    };
    return (
      <div className="flex flex-col pb-6">
        <TopBar title="Lugares encontrados" aoVoltar={recomecar} />
        <div className="flex flex-col gap-4 px-5">
          {leitura.lugares.length === 0 ? (
            <>
              <Aviso>Não encontramos lugares neste conteúdo. Isso não conta na sua cota de roteiros.</Aviso>
              <button type="button" onClick={recomecar} className={btnSecundario}>Tentar outro link ou vídeo</button>
              <Link to="/app/criar" className={`${btnPrimario} no-underline`}>Criar roteiro do zero</Link>
            </>
          ) : (
            <>
              <p className="m-0 text-sm leading-snug text-sol-texto2">Lugares citados em <strong className="text-sol-fundo">{leitura.origem}</strong>. Confirme os que você quer no roteiro; a Sol confere cada um para as suas datas.</p>
              <label className="flex flex-col gap-1.5"><span className="text-[13px] font-extrabold text-sol-texto2">Destino do roteiro</span>
                <BuscaCidade className={campo} value={destino} onChange={setDestino} />
              </label>
              {pendentesBons > 1 && (
                <button type="button" onClick={() => setLeitura((x) => (x ? { ...x, lugares: x.lugares.map((l) => (l.estado === "pendente" && l.identificado ? { ...l, estado: "confirmado" } : l)) } : x))} className={`${btnSecundario} !text-sm`}>
                  Confirmar os {pendentesBons} identificados
                </button>
              )}
              <ul className="m-0 p-0 list-none flex flex-col gap-2.5">
                {visiveis.map(({ l, i }) => (
                  <li key={i} className={`${cartao} flex flex-col gap-2.5 p-4`}>
                    {l.identificado ? (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <span className="flex flex-col min-w-0"><strong className="text-[15px] break-words">{l.nome}</strong><span className="text-xs text-sol-texto2">{[l.cidade, l.tipo].filter(Boolean).join(" · ")}</span></span>
                          {l.estado === "confirmado" && <Selo tom="ok">Confirmado</Selo>}
                        </div>
                        <span className="text-xs text-sol-texto2">Citado em {leitura.origem}. Está certo?</span>
                        <div className="grid grid-cols-2 gap-2">
                          <button type="button" onClick={() => mudar(i, { estado: "removido" })} className={`${btnSecundario} !min-h-[44px] !text-sm`}><X size={16} /> Remover</button>
                          {l.estado === "confirmado"
                            ? <button type="button" onClick={() => mudar(i, { estado: "pendente" })} className={`${btnSecundario} !min-h-[44px] !text-sm`}>Desfazer</button>
                            : <button type="button" onClick={() => mudar(i, { estado: "confirmado" })} className={`${btnPrimario} !min-h-[44px] !text-sm`}><Check size={16} /> Confirmar</button>}
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs text-sol-texto2">Citado em {leitura.origem}</span>
                          <Selo tom="atencao">Não identificado</Selo>
                        </div>
                        <span className="text-[13px] leading-snug text-sol-texto2">A Sol não achou este lugar no mapa com segurança. Corrija o nome ou a cidade e confira de novo, ou descarte.</span>
                        <input aria-label="Nome do lugar" className={campo} value={l.nome} maxLength={80} onChange={(e) => mudar(i, { nome: e.target.value })} />
                        <input aria-label="Cidade do lugar" className={campo} value={l.cidade} maxLength={60} placeholder="Cidade" onChange={(e) => mudar(i, { cidade: e.target.value })} />
                        <div className="grid grid-cols-2 gap-2">
                          <button type="button" onClick={() => mudar(i, { estado: "removido" })} className={`${btnSecundario} !min-h-[44px] !text-sm`}>Descartar</button>
                          <button type="button" disabled={l.conferindo} onClick={() => conferirDeNovo(i)} className={`${btnSecundario} !min-h-[44px] !text-sm disabled:opacity-60`}>{l.conferindo ? "Conferindo..." : "Conferir de novo"}</button>
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
              {visiveis.length === 0 && <Aviso>Você removeu todos os lugares. Volte e tente outro conteúdo, ou crie o roteiro do zero.</Aviso>}
              <p className="m-0 text-xs text-sol-texto2">O roteiro importado conta na sua cota como qualquer outro. A Sol não guarda o texto nem o vídeo de origem, só os lugares que você confirmou.</p>
              <button type="button" disabled={confirmados.length === 0 || destino.trim().length < 2} onClick={montar} className={`${btnPrimario} disabled:opacity-50`}>
                Montar roteiro{confirmados.length ? ` com ${confirmados.length} ${confirmados.length === 1 ? "lugar" : "lugares"}` : ""}
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  // ─── Colar o link ou enviar o vídeo ───
  return (
    <div className="flex flex-col pb-6">
      <TopBar title="Importar de vídeo ou link" back="/app/v2" />
      <div className="flex flex-col gap-4 px-5">
        <p className="m-0 text-sm leading-snug text-sol-texto2">Viu um roteiro num blog ou gravou um vídeo com dicas? A Sol lista os lugares citados, você confirma, e eles viram um roteiro conferido para as suas datas.</p>
        {erro && (
          <Aviso tom="atencao">
            {erro.texto}
            {erro.motivo === "origem" && <> Por enquanto a Sol lê páginas com texto (blogs, sites de viagem, notícias) e vídeos enviados por você. Links de redes sociais e de sites de vídeo ainda não.</>}
          </Aviso>
        )}
        <form onSubmit={lerLink} className={`${cartao} flex flex-col gap-3 p-4`}>
          <span className="flex items-center gap-2 text-base font-extrabold"><Link2 size={20} /> Colar um link</span>
          <input type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" aria-label="Link da página" placeholder="https://..." className={campo} value={link} maxLength={600} onChange={(e) => setLink(e.target.value)} />
          <span className="text-xs text-sol-texto2">Páginas com texto aberto, sem precisar de login: blogs, sites de viagem, notícias.</span>
          <button type="submit" disabled={link.trim().length < 4} className={`${btnPrimario} disabled:opacity-50`}>Ler o link</button>
        </form>
        <div className={`${cartao} flex flex-col gap-3 p-4`}>
          <span className="flex items-center gap-2 text-base font-extrabold"><Film size={20} /> Enviar um vídeo seu</span>
          <span className="text-xs text-sol-texto2">Até 40 MB. A Sol usa só a fala dos primeiros 10 minutos; o vídeo não fica guardado.</span>
          <input ref={arquivo} type="file" accept="video/*" className="hidden" aria-label="Escolher vídeo" onChange={(e) => void lerVideo(e.target.files?.[0])} />
          <button type="button" onClick={() => arquivo.current?.click()} className={btnSecundario}>Escolher vídeo</button>
        </div>
        {erro?.motivo === "origem" && <Link to="/app/criar" className={`${btnSecundario} no-underline`}>Criar roteiro do zero</Link>}
      </div>
    </div>
  );
}
