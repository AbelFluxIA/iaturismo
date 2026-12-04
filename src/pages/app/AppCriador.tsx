import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Aviso, Carregando, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";

// V2 · Criadores e influencers (CRI-01, 02, 04, 05, 06 e 08): pedido para ser criador, painel com o link da
// vitrine, roteiros na vitrine e links de produtos. Por enquanto só a equipe chega aqui.
interface Roteiro { codigo: string; url: string; destino: string | null; aberturas: number; usos: number; parceriaPaga: boolean; vitrine: string | null }
interface Produto { id: number; titulo: string; descricao: string | null; site: string; imagem: string | null; publicidade: boolean; estado: string; motivo: string | null; cliques: number }
interface Painel { estado: "nenhum" | "analise" | "aprovado" | "recusado"; motivo?: string | null; nomePublico?: string; bio?: string | null; especialidade?: string | null; redes?: Record<string, string>; vitrine?: string; cadastrosPeloLink?: number; roteiros?: Roteiro[]; produtos?: Produto[] }

const campo = "min-h-[48px] px-3.5 rounded-[14px] border-[1.5px] border-sol-borda bg-white text-[15px] text-sol-fundo";
const ESTADO_ITEM: Record<string, string> = { analise: "em análise", aprovado: "no ar", recusado: "não aprovado" };

export default function AppCriador() {
  const { profile, token } = useClientAuth();
  const [p, setP] = useState<Painel | null>(null);
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [f, setF] = useState({ nomePublico: "", bio: "", especialidade: "", instagram: "", tiktok: "", youtube: "", site: "", aceitou: false });
  const [novo, setNovo] = useState<{ titulo: string; descricao: string; url: string; imagem: string; publicidade: boolean | null } | null>(null);

  const carregar = useCallback(async () => {
    try { const r = await fetch(`${API_URL}/api/app/v2/criador`, { headers: { Authorization: `Bearer ${token}` } }); setP(r.ok ? await r.json() : { estado: "nenhum" }); } catch { setP({ estado: "nenhum" }); }
  }, [token]);
  useEffect(() => { if (profile?.equipe?.v2) void carregar(); }, [profile?.equipe?.v2, carregar]);

  if (profile && !profile.equipe?.v2) return <Navigate to="/app/perfil" replace />;
  if (!p) return <Carregando />;

  async function chamar(caminho: string, corpo: Record<string, unknown>): Promise<boolean> {
    setAviso(""); setOcupado(true);
    try {
      const r = await fetch(`${API_URL}/api/app/v2/criador/${caminho}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) });
      const j = await r.json().catch(() => null);
      if (!r.ok) { setAviso(j?.error ?? "Não consegui agora. Tente de novo."); setOcupado(false); return false; }
    } catch { setAviso("Sem conexão."); setOcupado(false); return false; }
    await carregar(); setOcupado(false); return true;
  }
  const pedir = (e: React.FormEvent) => { e.preventDefault(); void chamar("pedir", { nomePublico: f.nomePublico, bio: f.bio, especialidade: f.especialidade, redes: { instagram: f.instagram, tiktok: f.tiktok, youtube: f.youtube, site: f.site }, aceitouTermos: f.aceitou }); };
  async function salvarProduto(e: React.FormEvent) { e.preventDefault(); if (!novo) return; if (await chamar("produto", novo)) { setNovo(null); setAviso("Produto enviado para análise da equipe."); } }
  async function copiar(url: string) { try { await navigator.clipboard.writeText(url); setAviso("Link copiado."); } catch { setAviso(url); } }

  return (
    <div className="flex flex-col">
      <TopBar title="Criador" step="V2 em testes" back="/app/v2" />
      <div className="flex flex-col gap-4 px-5 pb-8">
        {aviso && <p role="status" className="m-0 text-sm font-bold [overflow-wrap:anywhere]">{aviso}</p>}

        {(p.estado === "nenhum" || p.estado === "recusado") && (
          <form onSubmit={pedir} className="flex flex-col gap-3">
            {p.estado === "recusado" && <Aviso tom="neutro">Seu pedido anterior não foi aprovado{p.motivo ? `: ${p.motivo}` : "."} Você pode ajustar e pedir de novo.</Aviso>}
            <p className="m-0 text-sm leading-snug text-sol-texto2">Criadores têm uma página pública (vitrine) com os seus roteiros e produtos indicados, e um link próprio de convite. A equipe Sol analisa cada pedido.</p>
            <label className="flex flex-col gap-1 text-sm font-bold">Nome público<input required minLength={3} maxLength={40} value={f.nomePublico} onChange={(e) => setF({ ...f, nomePublico: e.target.value })} className={campo} /></label>
            <label className="flex flex-col gap-1 text-sm font-bold">Sobre você (opcional)<textarea rows={2} maxLength={280} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} className={`${campo} py-2.5`} /></label>
            <label className="flex flex-col gap-1 text-sm font-bold">Destino de especialidade (opcional)<input maxLength={60} value={f.especialidade} onChange={(e) => setF({ ...f, especialidade: e.target.value })} placeholder="Ex.: litoral da Paraíba" className={campo} /></label>
            <fieldset className="m-0 p-0 border-0 flex flex-col gap-2">
              <legend className="mb-1 text-sm font-bold">Suas redes (pelo menos uma)</legend>
              {(["instagram", "tiktok", "youtube", "site"] as const).map((r) => (
                <input key={r} aria-label={r} maxLength={80} value={f[r]} onChange={(e) => setF({ ...f, [r]: e.target.value })} placeholder={r === "site" ? "Site" : `${r[0].toUpperCase()}${r.slice(1)} (ex.: @seunome)`} className={campo} />
              ))}
            </fieldset>
            <div className={`${cartao} flex flex-col gap-1.5 p-3.5 text-[13px] leading-snug`}>
              <strong>Regras de criador</strong>
              <span>Todo roteiro e todo link de produto passa pela equipe antes de aparecer.</span>
              <span>Parceria paga, link de afiliado ou qualquer ganho seu precisa ser marcado: o aviso de publicidade aparece para quem vê.</span>
              <span>Só links seguros (https), sem encurtadores. A Sol não vende nem recebe pagamento dos produtos indicados.</span>
              <label className="flex items-start gap-2.5 pt-1 text-sm font-bold"><input type="checkbox" checked={f.aceitou} onChange={(e) => setF({ ...f, aceitou: e.target.checked })} className="mt-0.5 w-5 h-5 accent-[#0B5F8A]" />Li e aceito as regras de criador</label>
            </div>
            <button type="submit" disabled={ocupado || !f.aceitou} className={`${btnPrimario} disabled:opacity-60`}>{ocupado ? "Enviando..." : "Quero ser criador"}</button>
          </form>
        )}

        {p.estado === "analise" && <Aviso tom="neutro">Pedido enviado como <strong>{p.nomePublico}</strong>. A equipe Sol está analisando; a resposta aparece aqui.</Aviso>}

        {p.estado === "aprovado" && (
          <>
            <div className={`${cartao} flex flex-col gap-2 p-4`}>
              <strong className="text-[15px]">Você é criador: {p.nomePublico}</strong>
              <span className="text-xs break-all text-sol-texto2">{p.vitrine}</span>
              <span className="text-[13px]"><strong>{p.cadastrosPeloLink ?? 0}</strong> {p.cadastrosPeloLink === 1 ? "cadastro" : "cadastros"} pelo seu convite</span>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => p.vitrine && copiar(p.vitrine)} className={`${btnSecundario} !text-sm`}>Copiar link da vitrine</button>
                <a href={p.vitrine} target="_blank" rel="noopener noreferrer" className={`${btnSecundario} !text-sm no-underline`}>Ver a vitrine</a>
              </div>
            </div>

            <section className="flex flex-col gap-2">
              <h2 className="m-0 text-base font-extrabold">Roteiros na vitrine</h2>
              {(p.roteiros ?? []).length === 0 && <p className={`${cartao} m-0 p-4 text-sm text-sol-texto2`}>Publique um roteiro em Recursos da V2, "Roteiro público compartilhável". Ele aparece aqui para você pôr na vitrine.</p>}
              {(p.roteiros ?? []).map((r) => (
                <div key={r.codigo} className={`${cartao} flex flex-col gap-2 p-3.5`}>
                  <div className="flex items-baseline justify-between gap-2"><strong className="text-[15px]">{r.destino ?? "Roteiro"}</strong><span className="text-xs text-sol-texto2">{r.vitrine ? ESTADO_ITEM[r.vitrine] ?? r.vitrine : "fora da vitrine"}</span></div>
                  <span className="text-xs text-sol-texto2">{r.aberturas} aberturas · {r.usos} usos</span>
                  <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" checked={r.parceriaPaga} disabled={ocupado} onChange={(e) => chamar("roteiro", { codigo: r.codigo, naVitrine: !!r.vitrine, parceriaPaga: e.target.checked })} className="w-5 h-5 accent-[#0B5F8A]" />Tem parceria paga (mostra "Publicidade")</label>
                  <button type="button" disabled={ocupado} onClick={() => chamar("roteiro", { codigo: r.codigo, naVitrine: !r.vitrine, parceriaPaga: r.parceriaPaga })} className={`${btnSecundario} !text-sm`}>{r.vitrine ? "Tirar da vitrine" : "Pôr na vitrine"}</button>
                </div>
              ))}
            </section>

            <section className="flex flex-col gap-2">
              <h2 className="m-0 text-base font-extrabold">Produtos indicados</h2>
              {(p.produtos ?? []).map((x) => (
                <div key={x.id} className={`${cartao} flex flex-col gap-1.5 p-3.5`}>
                  <div className="flex items-baseline justify-between gap-2"><strong className="text-[15px] [overflow-wrap:anywhere]">{x.titulo}</strong><span className="flex-none text-xs text-sol-texto2">{ESTADO_ITEM[x.estado] ?? x.estado}</span></div>
                  <span className="text-xs text-sol-texto2">{x.site}{x.publicidade ? " · com aviso de publicidade" : ""} · {x.cliques} {x.cliques === 1 ? "clique" : "cliques"}</span>
                  {x.estado === "recusado" && x.motivo && <span className="text-xs text-sol-sos">Motivo: {x.motivo}</span>}
                  <button type="button" disabled={ocupado} onClick={() => { if (window.confirm("Retirar este produto? Ele sai do ar na hora.")) void chamar("produto/retirar", { id: x.id }); }} className="self-start min-h-[36px] text-[13px] font-bold text-sol-sos underline">Retirar produto</button>
                </div>
              ))}
              {novo ? (
                <form onSubmit={salvarProduto} className={`${cartao} flex flex-col gap-2.5 p-3.5`}>
                  <label className="flex flex-col gap-1 text-sm font-bold">Título<input required minLength={3} maxLength={80} value={novo.titulo} onChange={(e) => setNovo({ ...novo, titulo: e.target.value })} className={campo} /></label>
                  <label className="flex flex-col gap-1 text-sm font-bold">Descrição curta (opcional)<input maxLength={200} value={novo.descricao} onChange={(e) => setNovo({ ...novo, descricao: e.target.value })} className={campo} /></label>
                  <label className="flex flex-col gap-1 text-sm font-bold">Endereço do produto<input required type="url" inputMode="url" maxLength={500} value={novo.url} onChange={(e) => setNovo({ ...novo, url: e.target.value })} placeholder="https://" className={campo} /></label>
                  <label className="flex flex-col gap-1 text-sm font-bold">Endereço da imagem (opcional)<input type="url" inputMode="url" maxLength={500} value={novo.imagem} onChange={(e) => setNovo({ ...novo, imagem: e.target.value })} placeholder="https://" className={campo} /></label>
                  <fieldset className="m-0 p-0 border-0 flex flex-col gap-1.5">
                    <legend className="mb-1 text-sm font-bold">Este link tem comissão ou parceria paga?</legend>
                    <label className="flex items-center gap-2.5 text-sm"><input type="radio" name="pub" required checked={novo.publicidade === true} onChange={() => setNovo({ ...novo, publicidade: true })} className="w-5 h-5 accent-[#0B5F8A]" />Sim (aparece o aviso de publicidade)</label>
                    <label className="flex items-center gap-2.5 text-sm"><input type="radio" name="pub" checked={novo.publicidade === false} onChange={() => setNovo({ ...novo, publicidade: false })} className="w-5 h-5 accent-[#0B5F8A]" />Não</label>
                  </fieldset>
                  <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => setNovo(null)} className={`${btnSecundario} !text-sm`}>Cancelar</button><button type="submit" disabled={ocupado} className={`${btnPrimario} !text-sm disabled:opacity-60`}>{ocupado ? "Enviando..." : "Enviar para análise"}</button></div>
                </form>
              ) : (
                <button type="button" onClick={() => setNovo({ titulo: "", descricao: "", url: "", imagem: "", publicidade: null })} className={btnSecundario}>Adicionar produto</button>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}
