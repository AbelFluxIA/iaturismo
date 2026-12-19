import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ChevronRight, ExternalLink } from "lucide-react";
import { API_URL } from "@/contexts/ClientAuthContext";
import { guardarConvite } from "@/lib/convite";
import { btnPrimario, btnSecundario, CabecalhoWeb, Carregando, Chip, formatarData } from "@/components/app/ui";
import { Reportar } from "@/components/app/Reportar";

// V2 · Vitrine pública do criador (CRI-03, 05 e 07): roteiros e produtos indicados. O link de produto leva
// para fora da Sol; antes de abrir, a pessoa é avisada (RA-CRI-10) e vê o aviso de publicidade quando há (RA-CRI-12).
interface Produto { id: number; titulo: string; descricao: string | null; url: string; site: string; imagem: string | null; publicidade: boolean }
interface Dados { slug: string; nomePublico: string; bio: string | null; especialidade: string | null; redes: Record<string, string>; convite: string | null; roteiros: { codigo: string; destino: string; parceriaPaga: boolean; dias?: number | null; conferidoEm?: string | null }[]; videos?: { id: number; youtubeId: string; titulo: string; canal: string; lugar: string; parceriaPaga: boolean }[]; produtos: Produto[] }
const h2 = "m-0 mt-2 font-display font-extrabold text-[20px] leading-[1.2]";
const linha = "flex items-center gap-3 min-h-[56px] p-4 rounded-2xl bg-white border border-sol-linha no-underline text-left text-sol-fundo";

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

  const moldura = "min-h-screen bg-sol-areia font-corpo text-sol-fundo";
  const coluna = "w-full max-w-[560px] mx-auto flex flex-col gap-3 px-5 pb-[max(24px,env(safe-area-inset-bottom))]";
  if (estado === "carregando") return <Carregando />;
  if (estado !== "ok" || !d) {
    return (
      <div className={moldura} data-vitrine-estado={estado}>
        <div className={coluna}>
          <CabecalhoWeb rotulo="Página pública" />
          <h1 className="m-0 mt-1 font-display font-extrabold text-[24px] leading-[1.15]">{estado === "nao" ? "Página não encontrada" : "Não consegui abrir a página"}</h1>
          <p className="m-0 text-[15px] leading-snug text-sol-texto2">{estado === "nao" ? "Confira se o endereço está completo. A página pode ter saído do ar." : "Confira a internet e tente de novo."}</p>
          <Link to="/app/criar" className={`${btnPrimario} mt-1 no-underline`}>Conhecer a Sol</Link>
        </div>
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

  const logado = (() => { try { return !!localStorage.getItem("sol_client_token"); } catch { return false; } })();
  const videos = d.videos ?? [];

  return (
    <div className={moldura} data-vitrine>
      <div className={coluna}>
        <CabecalhoWeb rotulo="Página pública" />
        <header className="flex items-center gap-3 mt-1">
          <span aria-hidden className="flex-none w-14 h-14 rounded-full bg-sol-sun flex items-center justify-center font-display font-extrabold text-[24px] text-sol-fundo">{(d.nomePublico.trim().charAt(0) || "S").toUpperCase()}</span>
          <div className="flex flex-col gap-0.5 min-w-0">
            <h1 className="m-0 font-display font-extrabold text-[22px] leading-[1.15] [overflow-wrap:anywhere]">{d.nomePublico}</h1>
            <span className="text-[13px] leading-snug text-sol-texto2 [overflow-wrap:anywhere]">{d.especialidade ? `${d.especialidade} · ` : ""}Criador na Sol</span>
          </div>
        </header>
        {d.bio && <p className="m-0 text-[15px] leading-normal [overflow-wrap:anywhere]">{d.bio}</p>}
        {redes.length > 0 && <p className="m-0 text-[13px] text-sol-texto2 [overflow-wrap:anywhere]">{redes.map(([k, v]) => `${k}: ${v}`).join(" · ")}</p>}
        <Link data-abrir to="/app/criar" className={`${btnPrimario} no-underline`}>Abrir na Sol</Link>

        <section className="flex flex-col gap-2.5">
          <h2 className={h2}>Roteiros</h2>
          {d.roteiros.length === 0 && <p className="m-0 p-4 rounded-2xl bg-white border border-sol-linha text-sm text-sol-texto2">Nenhum roteiro publicado ainda.</p>}
          {d.roteiros.map((r) => {
            const conferido = formatarData(r.conferidoEm);
            const sub = [r.dias ? `${r.dias} ${r.dias === 1 ? "dia" : "dias"}` : null, conferido ? `conferido em ${conferido}` : null].filter(Boolean).join(" · ");
            return (
              <Link key={r.codigo} data-roteiro to={`/roteiro/${r.codigo}`} className={linha}>
                <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <strong className="text-base leading-snug [overflow-wrap:anywhere]">{r.destino}</strong>
                  {sub && <span className="text-[13px] text-sol-texto2">{sub}</span>}
                </span>
                {r.parceriaPaga && <Chip tom="amarelo">Publicidade</Chip>}
                <ChevronRight size={18} className="flex-none text-sol-texto2" aria-hidden />
              </Link>
            );
          })}
        </section>

        {d.produtos.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <h2 className={h2}>Produtos que eu uso</h2>
            {d.produtos.map((x) => (
              <button key={x.id} type="button" data-produto onClick={() => setSaindo(x)} className={linha}>
                {x.imagem && <img src={x.imagem} alt="" loading="lazy" className="flex-none w-14 h-14 rounded-xl object-cover bg-[#EEF1F4]" />}
                <span className="flex-1 min-w-0 flex flex-col gap-1">
                  <strong className="text-base leading-snug [overflow-wrap:anywhere]">{x.titulo}</strong>
                  <span className="text-[13px] leading-snug text-sol-texto2 [overflow-wrap:anywhere]">{x.descricao ? `${x.descricao} · ` : ""}{x.site}</span>
                  {x.publicidade && <Chip tom="amarelo">Link com comissão para o criador</Chip>}
                </span>
                <ExternalLink size={16} className="flex-none text-sol-texto2" aria-hidden />
              </button>
            ))}
            <p className="m-0 text-xs leading-normal text-sol-texto2">São links para outros sites. A Sol não vende nem recebe pagamento.</p>
          </section>
        )}

        {videos.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <h2 className={h2}>Vídeos</h2>
            {videos.map((v) => {
              const dentro = (
                <>
                  <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <strong className="text-base leading-snug [overflow-wrap:anywhere]">{v.titulo}</strong>
                    <span className="text-[13px] leading-snug text-sol-texto2 [overflow-wrap:anywhere]">{v.lugar} · {v.canal} · YouTube</span>
                  </span>
                  {v.parceriaPaga && <Chip tom="amarelo">Publicidade</Chip>}
                </>
              );
              // quem já tem a Sol vê o vídeo dentro do app; visitante vai para o YouTube, em outra aba
              return logado
                ? <Link key={v.id} data-video to={`/app/v2/video/${v.id}`} className={linha}>{dentro}<ChevronRight size={18} className="flex-none text-sol-texto2" aria-hidden /></Link>
                : <a key={v.id} data-video href={`https://www.youtube.com/watch?v=${encodeURIComponent(v.youtubeId)}`} target="_blank" rel="noopener noreferrer" className={linha}>{dentro}<ExternalLink size={16} className="flex-none text-sol-texto2" aria-hidden /></a>;
            })}
          </section>
        )}

        <p className="m-0 mt-1 text-xs leading-normal text-sol-texto2">
          Conta de menor de 18 anos não vê os produtos.
        </p>
        {/* Todo conteúdo público tem "Denunciar" (RA-V2-04) */}
        <button type="button" data-denunciar onClick={() => setDenunciando(true)} className="self-start -mt-2 min-h-[44px] text-[13px] font-bold text-sol-mar underline">Denunciar</button>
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
