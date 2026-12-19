import { useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Check, Film } from "lucide-react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Aviso, Chip, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { BuscaCidade } from "@/components/app/BuscaCidade";
import { temV2 } from "@/lib/v2";

// V2 · Importar de vídeo ou link (IMP-01 a 03). A pessoa cola o link de uma página com texto ou envia um vídeo
// dela; a Sol lista os lugares citados e confere cada um; só o que a pessoa confirma segue para o roteiro.
// Nada do texto ou do vídeo de origem aparece aqui: só os nomes dos lugares e de onde vieram.
type Estado = "pendente" | "confirmado" | "removido";
interface Lugar { nome: string; cidade: string; tipo: string; identificado: boolean; estado: Estado; conferindo?: boolean; resolvendo?: boolean }
interface Leitura { origem: string; destino: string | null; lugares: Lugar[] }

const campo = "min-h-[48px] px-3.5 rounded-[14px] border-[1.5px] border-sol-borda bg-white text-[15px] text-sol-fundo";
const MAX_VIDEO = 40 * 1024 * 1024;
// Botão de "Remover"/"Descartar" do protótipo: branco, com texto e borda vermelhos
const btnRemover = `${btnSecundario} !text-[#7A1A12] !border-[#E8B4B0]`;

export default function AppImportar() {
  const { profile, token } = useClientAuth();
  const navigate = useNavigate();
  const [link, setLink] = useState("");
  const [lendo, setLendo] = useState<"link" | "video" | null>(null);
  const [erro, setErro] = useState<{ texto: string; motivo?: string } | null>(null);
  const [leitura, setLeitura] = useState<Leitura | null>(null);
  const [destino, setDestino] = useState("");
  const arquivo = useRef<HTMLInputElement>(null);

  if (profile && !temV2(profile)) return <Navigate to="/app/perfil" replace />;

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
      mudar(i, { conferindo: false, identificado: !!d?.identificado, nome: d?.nome ?? l.nome, resolvendo: !d?.identificado });
    } catch { mudar(i, { conferindo: false }); }
  }
  function recomecar() { setLeitura(null); setErro(null); setLink(""); }
  // Voltar: para a tela de onde a pessoa veio (Criar roteiro ou a área V2); sem histórico, vai para Criar roteiro
  const sair = () => ((window.history.state as { idx?: number } | null)?.idx ? navigate(-1) : navigate("/app/criar"));

  // ─── Lendo ───
  if (lendo) {
    return (
      <div className="flex flex-col min-h-full">
        <TopBar title="Importar de vídeo ou link" aoVoltar={sair} />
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
              <div className="grid grid-cols-2 gap-2">
                <Link to="/app/criar" className={`${btnSecundario} no-underline`}>Criar do zero</Link>
                <button type="button" onClick={recomecar} className={btnPrimario}>Tentar outro</button>
              </div>
            </>
          ) : (
            <>
              <p className="m-0 text-sm leading-[1.45] text-sol-texto2 [overflow-wrap:anywhere]">Lugares citados em <strong className="text-sol-fundo">{leitura.origem}</strong>. Confirme cada um antes de montar o roteiro.</p>
              <label className="flex flex-col gap-1.5"><span className="text-sm font-bold">Destino do roteiro</span>
                <BuscaCidade className={`${campo} w-full`} value={destino} onChange={setDestino} />
              </label>
              {pendentesBons > 1 && (
                <button type="button" data-confirmar-todos onClick={() => setLeitura((x) => (x ? { ...x, lugares: x.lugares.map((l) => (l.estado === "pendente" && l.identificado ? { ...l, estado: "confirmado" } : l)) } : x))} className={btnSecundario}>
                  Confirmar os {pendentesBons} identificados
                </button>
              )}
              <ul className="m-0 p-0 list-none flex flex-col gap-2.5">
                {visiveis.map(({ l, i }) => (
                  <li key={i} data-lugar={l.identificado ? l.estado : "nao-identificado"} className={`${cartao} flex flex-col gap-1.5 px-4 py-3.5`}>
                    {l.identificado ? (
                      <>
                        <div className="flex items-center gap-2">
                          <strong className="flex-1 min-w-0 font-extrabold [overflow-wrap:anywhere]">{l.nome}</strong>
                          {l.estado === "confirmado" && <Chip tom="verde">Confirmado</Chip>}
                        </div>
                        <span className="text-[13px] text-sol-texto2 [overflow-wrap:anywhere]">{[l.cidade, l.tipo].filter(Boolean).join(" · ") || "Lugar conferido no mapa"}</span>
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          <button type="button" data-esta-certo aria-pressed={l.estado === "confirmado"} onClick={() => mudar(i, { estado: l.estado === "confirmado" ? "pendente" : "confirmado" })}
                            className={`${btnSecundario} ${l.estado === "confirmado" ? "!border-sol-mar !bg-sol-claro" : ""}`}>{l.estado === "confirmado" && <Check size={16} aria-hidden />} Está certo</button>
                          <button type="button" data-remover onClick={() => mudar(i, { estado: "removido" })} className={btnRemover}>Remover</button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex items-center gap-2">
                          <strong className="flex-1 min-w-0 font-extrabold [overflow-wrap:anywhere]">“{l.nome}”</strong>
                          <Chip tom="amarelo">Não identificado</Chip>
                        </div>
                        <span className="text-[13px] text-sol-texto2 [overflow-wrap:anywhere]">{l.cidade || "Cidade não identificada"}</span>
                        {l.resolvendo ? (
                          <div className="flex flex-col gap-2 mt-1">
                            <span className="text-[13px] leading-snug text-sol-texto2">A Sol não achou este lugar no mapa com segurança. Corrija o nome ou a cidade e confira de novo.</span>
                            <label className="flex flex-col gap-1 text-sm font-bold">Nome do lugar
                              <input className={`${campo} font-normal`} value={l.nome} maxLength={80} onChange={(e) => mudar(i, { nome: e.target.value })} />
                            </label>
                            <label className="flex flex-col gap-1 text-sm font-bold">Cidade
                              <input className={`${campo} font-normal`} value={l.cidade} maxLength={60} onChange={(e) => mudar(i, { cidade: e.target.value })} />
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                              <button type="button" data-descartar onClick={() => mudar(i, { estado: "removido" })} className={btnRemover}>Descartar</button>
                              <button type="button" data-conferir-de-novo disabled={l.conferindo || l.nome.trim().length < 2} onClick={() => conferirDeNovo(i)} className={`${btnPrimario} disabled:opacity-60`}>{l.conferindo ? "Conferindo..." : "Conferir de novo"}</button>
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2 mt-1">
                            <button type="button" data-resolver onClick={() => mudar(i, { resolvendo: true })} className={btnSecundario}>Resolver</button>
                            <button type="button" data-descartar onClick={() => mudar(i, { estado: "removido" })} className={btnRemover}>Descartar</button>
                          </div>
                        )}
                      </>
                    )}
                  </li>
                ))}
              </ul>
              {visiveis.length === 0 && <Aviso>Você removeu todos os lugares. Volte e tente outro conteúdo, ou crie o roteiro do zero.</Aviso>}
              <Aviso>A Sol não guarda o vídeo nem o texto da origem: só os lugares confirmados e de onde vieram.</Aviso>
              <button type="button" data-montar disabled={confirmados.length === 0 || destino.trim().length < 2} onClick={montar} className={`${btnPrimario} mt-1 disabled:opacity-50`}>Montar roteiro</button>
              <p className="m-0 text-xs leading-[1.45] text-sol-texto2" aria-live="polite">
                {confirmados.length === 0 ? "Toque em “Está certo” nos lugares que você quer no roteiro." : `${confirmados.length} ${confirmados.length === 1 ? "lugar confirmado" : "lugares confirmados"}.`}
                {destino.trim().length < 2 ? " Escreva o destino do roteiro." : ""} O roteiro importado conta na sua cota como qualquer outro.
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  // ─── Colar o link ou enviar o vídeo ───
  return (
    <div className="flex flex-col pb-6">
      <TopBar title="Importar de vídeo ou link" aoVoltar={sair} />
      <div className="flex flex-col gap-4 px-5">
        <p className="m-0 text-sm leading-[1.45] text-sol-texto2">Cole o link de uma página com lugares ou envie um vídeo seu. A Sol lista os lugares, você confirma e ela monta um roteiro conferido.</p>
        {erro && (
          <Aviso tom="atencao">
            {erro.texto}
            {erro.motivo === "origem" && <> Por enquanto a Sol lê páginas com texto (blogs, sites de viagem, notícias) e vídeos enviados por você. Links de redes sociais e de sites de vídeo ainda não.</>}
          </Aviso>
        )}
        <form onSubmit={lerLink} data-importar-link className="flex flex-col gap-2.5">
          <label className="flex flex-col gap-1.5 text-sm font-bold">Link
            <input type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" placeholder="https://..." className={`${campo} font-normal`} value={link} maxLength={600} onChange={(e) => setLink(e.target.value)} />
          </label>
          <span className="text-xs leading-[1.45] text-sol-texto2">Páginas com texto aberto, sem precisar de login: blogs, sites de viagem, notícias.</span>
          <div className="grid grid-cols-2 gap-2">
            <Link to="/app/criar" data-criar-do-zero className={`${btnSecundario} no-underline`}>Criar do zero</Link>
            <button type="submit" data-ler-conteudo disabled={link.trim().length < 4} className={`${btnPrimario} disabled:opacity-50`}>Ler conteúdo</button>
          </div>
        </form>
        <div className={`${cartao} flex flex-col gap-3 p-4`}>
          <span className="flex items-center gap-2 text-base font-extrabold"><Film size={20} /> Enviar um vídeo seu</span>
          <span className="text-xs text-sol-texto2">Até 40 MB. A Sol usa só a fala dos primeiros 10 minutos; o vídeo não fica guardado.</span>
          <input ref={arquivo} type="file" accept="video/*" className="hidden" aria-label="Escolher vídeo" onChange={(e) => void lerVideo(e.target.files?.[0])} />
          <button type="button" onClick={() => arquivo.current?.click()} className={btnSecundario}>Escolher vídeo</button>
        </div>
      </div>
    </div>
  );
}
