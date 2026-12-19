import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { API_URL } from "@/contexts/ClientAuthContext";
import { guardarConvite } from "@/lib/convite";
import { btnPrimario, Carregando } from "@/components/app/ui";
import { Reportar } from "@/components/app/Reportar";

// V2 · Diário público (DIA-04): quem recebe o link lê o diário sem instalar nada e pode criar o seu.
interface Dados { destino: string; apelido: string | null; convite: string | null; dias: { numero: number; paradas: { hora: string; nome: string; nota: string; fotos: { url: string; legenda: string | null }[] }[] }[] }

export default function DiarioPublico() {
  const { codigo } = useParams<{ codigo: string }>();
  const [estado, setEstado] = useState<"carregando" | "ok" | "analise" | "fora" | "nao" | "erro">("carregando");
  const [d, setD] = useState<Dados | null>(null);
  const [reportar, setReportar] = useState<{ url: string; legenda: string | null } | null>(null);
  const [denunciando, setDenunciando] = useState(false);

  useEffect(() => {
    let vivo = true;
    const meta = document.createElement("meta"); meta.name = "robots"; meta.content = "noindex, nofollow"; document.head.appendChild(meta);
    (async () => {
      try {
        const r = await fetch(`${API_URL}/api/app/publico/diario/${encodeURIComponent(codigo ?? "")}`);
        if (!vivo) return;
        if (r.status === 202) { setEstado("analise"); return; }
        if (r.status === 410) { setEstado("fora"); return; }
        if (!r.ok) { setEstado(r.status === 404 ? "nao" : "erro"); return; }
        const j = (await r.json()) as Dados; setD(j); setEstado("ok");
        document.title = `Diário de viagem: ${j.destino} | Sol`;
      } catch { if (vivo) setEstado("erro"); }
    })();
    return () => { vivo = false; meta.remove(); };
  }, [codigo]);

  if (estado === "carregando") return <Carregando />;
  if (estado !== "ok" || !d) {
    const titulo = estado === "analise" ? "Diário em análise" : estado === "fora" ? "Este diário não está mais disponível" : estado === "nao" ? "Diário não encontrado" : "Não consegui abrir o diário";
    const texto = estado === "analise" ? "A equipe Sol confere as fotos antes de o diário aparecer. Volte daqui a pouco." : estado === "erro" ? "Confira a internet e tente de novo." : "Quem compartilhou pode ter tirado o link do ar.";
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center bg-sol-areia font-corpo text-sol-fundo">
        <img src="/sol-mark.png" alt="Sol" className="w-16 h-16 object-contain" />
        <h1 className="m-0 font-display font-extrabold text-[24px]">{titulo}</h1>
        <p className="m-0 text-[15px] text-sol-texto2">{texto}</p>
        <Link to="/app/criar" className={`${btnPrimario} no-underline`}>Criar o meu roteiro na Sol</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-sol-areia font-corpo text-sol-fundo">
      {reportar && <Reportar alvo="foto_compartilhada" referencia={{ foto: reportar.url, texto: reportar.legenda ?? undefined, diario: codigo, onde: "diário público" }} fechar={() => setReportar(null)} rotuloVoltar="Voltar para o diário" />}
      <div className="w-full max-w-[560px] mx-auto flex flex-col gap-4 px-5 pt-6 pb-[max(112px,env(safe-area-inset-bottom))]">
        <header className="flex items-center gap-3">
          <img src="/sol-mark.png" alt="Sol" className="flex-none w-11 h-11 object-contain" />
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-bold text-sol-texto2">Diário de viagem{d.apelido ? ` de ${d.apelido}` : ""}</span>
            <h1 className="m-0 font-display font-extrabold text-[24px] leading-tight">{d.destino}</h1>
          </div>
        </header>
        {d.dias.map((dia) => (
          <section key={dia.numero} aria-label={`Dia ${dia.numero}`} className="flex flex-col gap-2.5">
            <h2 className="m-0 text-base font-extrabold">Dia {dia.numero}</h2>
            {dia.paradas.map((p, i) => (
              <article key={`${p.hora}-${i}`} className="flex flex-col gap-2 p-3.5 rounded-[18px] bg-white border border-sol-linha">
                <h3 className="m-0 text-[15px] font-extrabold leading-snug [overflow-wrap:anywhere]">{p.nome}</h3>
                {p.nota && <p className="m-0 text-[15px] leading-snug [overflow-wrap:anywhere]">{p.nota}</p>}
                {p.fotos.length > 0 && (
                  <div className={`grid gap-1.5 ${p.fotos.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
                    {p.fotos.map((f) => (
                      <figure key={f.url} className="m-0 flex flex-col gap-1">
                        <img src={f.url} alt={f.legenda ?? "Foto da viagem"} loading="lazy" className="w-full aspect-square object-cover rounded-xl" />
                        <button type="button" onClick={() => setReportar(f)} className="self-start py-1 text-[11px] text-sol-texto2 underline">Reportar esta foto</button>
                      </figure>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </section>
        ))}
        <p className="m-0 text-xs leading-snug text-sol-texto2">Esta página não mostra a localização exata, a hospedagem, o nome completo nem o contato de quem compartilhou.</p>
        {/* Todo conteúdo público tem "Denunciar" (RA-V2-04): aqui vale para o diário inteiro, inclusive as notas */}
        <button type="button" data-denunciar onClick={() => setDenunciando(true)} className="self-start min-h-[44px] text-[13px] font-bold text-sol-mar underline">Denunciar este diário</button>
      </div>
      {denunciando && <Reportar alvo="pagina_publica" referencia={{ diario: codigo, onde: "diário público" }} fechar={() => setDenunciando(false)} rotuloVoltar="Voltar para o diário" />}
      <div className="fixed inset-x-0 bottom-0 z-20 bg-white border-t border-sol-linha px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <div className="w-full max-w-[560px] mx-auto flex flex-col gap-1.5">
          <Link to={`/app/criar?destino=${encodeURIComponent(d.destino)}`} onClick={() => { if (d.convite) guardarConvite(d.convite); }} className={`${btnPrimario} no-underline`}>Criar o meu</Link>
          <span className="text-center text-xs text-sol-texto2">A Sol monta o seu roteiro em poucos minutos.</span>
        </div>
      </div>
    </div>
  );
}
