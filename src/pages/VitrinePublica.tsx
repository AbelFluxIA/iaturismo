import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronRight, ExternalLink } from "lucide-react";
import { API_URL } from "@/contexts/ClientAuthContext";
import { guardarConvite } from "@/lib/convite";
import { btnPrimario, btnSecundario, Carregando } from "@/components/app/ui";
import { Reportar } from "@/components/app/Reportar";

// V2 · Vitrine pública do criador (CRI-03, 05 e 07): roteiros e produtos indicados. O link de produto leva
// para fora da Sol; antes de abrir, a pessoa é avisada (RA-CRI-10) e vê o aviso de publicidade quando há (RA-CRI-12).
interface Produto { id: number; titulo: string; descricao: string | null; url: string; site: string; imagem: string | null; publicidade: boolean }
interface Dados { slug: string; nomePublico: string; bio: string | null; especialidade: string | null; redes: Record<string, string>; convite: string | null; roteiros: { codigo: string; destino: string; parceriaPaga: boolean }[]; produtos: Produto[] }
const selo = "self-start px-2 py-0.5 rounded-full bg-[#FFF1D6] text-[11px] font-extrabold text-[#7A4B00]";

export default function VitrinePublica() {
  const { slug } = useParams<{ slug: string }>();
  const [estado, setEstado] = useState<"carregando" | "ok" | "nao" | "erro">("carregando");
  const [d, setD] = useState<Dados | null>(null);
  const [saindo, setSaindo] = useState<Produto | null>(null);
  const [denunciando, setDenunciando] = useState(false);

  useEffect(() => {
    let vivo = true;
    const meta = document.createElement("meta"); meta.name = "robots"; meta.content = "noindex, nofollow"; document.head.appendChild(meta);
    (async () => {
      try {
        // quem está logado manda a sessão: conta de menor de idade não recebe os links de produtos
        let token: string | null = null; try { token = localStorage.getItem("sol_client_token"); } catch { /* sem armazenamento */ }
        const r = await fetch(`${API_URL}/api/app/publico/criador/${encodeURIComponent(slug ?? "")}`, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
        if (!vivo) return;
        if (!r.ok) { setEstado(r.status === 404 ? "nao" : "erro"); return; }
        const j = (await r.json()) as Dados; setD(j); setEstado("ok");
        if (j.convite) guardarConvite(j.convite); // quem se cadastra por aqui fica ligado ao criador (RA-CRI-03)
        document.title = `${j.nomePublico} | Sol`;
      } catch { if (vivo) setEstado("erro"); }
    })();
    return () => { vivo = false; meta.remove(); };
  }, [slug]);

  if (estado === "carregando") return <Carregando />;
  if (estado !== "ok" || !d) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center bg-sol-areia font-corpo text-sol-fundo">
        <img src="/sol-mark.png" alt="Sol" className="w-16 h-16 object-contain" />
        <h1 className="m-0 font-display font-extrabold text-[24px]">{estado === "nao" ? "Página não encontrada" : "Não consegui abrir a página"}</h1>
        <Link to="/app/criar" className={`${btnPrimario} no-underline`}>Criar o meu roteiro na Sol</Link>
      </div>
    );
  }
  function continuar() {
    if (!saindo) return;
    void fetch(`${API_URL}/api/app/publico/produto/${saindo.id}/clique`, { method: "POST" }).catch(() => {});
    window.open(saindo.url, "_blank", "noopener,noreferrer");
    setSaindo(null);
  }
  const redes = Object.entries(d.redes ?? {}).filter(([, v]) => v);

  return (
    <div className="min-h-screen bg-sol-areia font-corpo text-sol-fundo">
      <div className="w-full max-w-[560px] mx-auto flex flex-col gap-5 px-5 pt-6 pb-12">
        <header className="flex flex-col gap-2">
          <span className="flex items-center gap-2 text-xs font-bold text-sol-texto2"><img src="/sol-mark.png" alt="" className="w-6 h-6 object-contain" />Criador na Sol</span>
          <h1 className="m-0 font-display font-extrabold text-[28px] leading-tight [overflow-wrap:anywhere]">{d.nomePublico}</h1>
          {d.especialidade && <span className="text-sm font-bold text-sol-mar">{d.especialidade}</span>}
          {d.bio && <p className="m-0 text-[15px] leading-snug [overflow-wrap:anywhere]">{d.bio}</p>}
          {redes.length > 0 && <p className="m-0 text-[13px] text-sol-texto2 [overflow-wrap:anywhere]">{redes.map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>}
        </header>

        <section className="flex flex-col gap-2">
          <h2 className="m-0 text-base font-extrabold">Roteiros</h2>
          {d.roteiros.length === 0 && <p className="m-0 p-4 rounded-[18px] bg-white border border-sol-linha text-sm text-sol-texto2">Nenhum roteiro publicado ainda.</p>}
          {d.roteiros.map((r) => (
            <Link key={r.codigo} to={`/roteiro/${r.codigo}`} className="flex items-center justify-between gap-3 p-4 rounded-[18px] bg-white border border-sol-linha no-underline text-sol-fundo">
              <span className="flex flex-col gap-1"><strong className="text-[15px]">{r.destino}</strong>{r.parceriaPaga && <span className={selo}>Publicidade</span>}</span>
              <ChevronRight size={18} className="flex-none text-sol-texto2" aria-hidden />
            </Link>
          ))}
        </section>

        {d.produtos.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className="m-0 text-base font-extrabold">Produtos indicados</h2>
            <p className="m-0 text-xs text-sol-texto2">São links para outros sites. A Sol não vende nem recebe pagamento.</p>
            {d.produtos.map((x) => (
              <button key={x.id} type="button" onClick={() => setSaindo(x)} className="flex items-center gap-3 p-3.5 rounded-[18px] bg-white border border-sol-linha text-left">
                {x.imagem && <img src={x.imagem} alt="" loading="lazy" className="flex-none w-16 h-16 rounded-xl object-cover" />}
                <span className="flex-1 min-w-0 flex flex-col gap-1">
                  {x.publicidade && <span className={selo}>Publicidade · link com comissão</span>}
                  <strong className="text-[15px] leading-snug [overflow-wrap:anywhere]">{x.titulo}</strong>
                  {x.descricao && <span className="text-[13px] leading-snug text-sol-texto2 [overflow-wrap:anywhere]">{x.descricao}</span>}
                  <span className="text-xs text-sol-texto2">{x.site}</span>
                </span>
                <ExternalLink size={16} className="flex-none text-sol-texto2" aria-hidden />
              </button>
            ))}
          </section>
        )}
        <Link to="/app/criar" className={`${btnPrimario} no-underline`}>Criar o meu roteiro na Sol</Link>
        {/* Todo conteúdo público tem "Denunciar" (RA-V2-04) */}
        <button type="button" data-denunciar onClick={() => setDenunciando(true)} className="self-center min-h-[44px] text-[13px] font-bold text-sol-mar underline">Denunciar esta página</button>
      </div>
      {denunciando && <Reportar alvo="pagina_publica" referencia={{ criador: d.slug, onde: "vitrine do criador" }} fechar={() => setDenunciando(false)} />}

      {saindo && (
        <div role="dialog" aria-modal="true" aria-labelledby="sair-titulo" className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/50" onClick={() => setSaindo(null)}>
          <div className="w-full max-w-[430px] flex flex-col gap-3 p-5 pb-[max(20px,env(safe-area-inset-bottom))] rounded-t-3xl sm:rounded-3xl bg-white" onClick={(e) => e.stopPropagation()}>
            <h2 id="sair-titulo" className="m-0 font-display font-extrabold text-[20px]">Você vai sair da Sol</h2>
            <p className="m-0 text-[15px] leading-snug">A compra é feita no site de <strong>{saindo.site}</strong>. A Sol não vende nem recebe o seu pagamento.</p>
            {saindo.publicidade && <p className="m-0 text-[13px] leading-snug text-sol-texto2">Publicidade: {d.nomePublico} pode ganhar comissão por este link.</p>}
            <div className="grid grid-cols-2 gap-2.5"><button type="button" onClick={() => setSaindo(null)} className={btnSecundario}>Voltar</button><button type="button" onClick={continuar} className={btnPrimario}>Continuar</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
