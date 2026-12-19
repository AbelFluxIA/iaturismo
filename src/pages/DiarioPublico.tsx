import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { API_URL } from "@/contexts/ClientAuthContext";
import { guardarConvite } from "@/lib/convite";
import { btnPrimario, CabecalhoWeb, Carregando, Chip } from "@/components/app/ui";
import { Reportar } from "@/components/app/Reportar";

// V2 · Diário público (DIA-04): quem recebe o link lê o diário sem instalar nada e pode criar o seu.
// Desenho do protótipo v2 (V2_DiarioWeb, V2_DiarioSemFotos, V2_DiarioForaDoAr).
interface Dados { destino: string; apelido: string | null; convite: string | null; dias: { numero: number; data?: string | null; paradas: { hora: string; nome: string; nota: string; fotos: { url: string; legenda: string | null }[] }[] }[] }

// "2026-10-04" → "Domingo, 04/10" (meio-dia UTC para o dia não mudar com o fuso)
function diaPorExtenso(iso: string | null | undefined): string | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  const semana = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(d).replace("-feira", "");
  return `${semana.charAt(0).toUpperCase()}${semana.slice(1)}, ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}
function mesPorExtenso(iso: string | null | undefined): string | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(`${iso}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
}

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

  const moldura = "min-h-screen bg-sol-areia font-corpo text-sol-fundo";
  const coluna = "w-full max-w-[560px] mx-auto flex flex-col gap-3 px-5 pb-[max(24px,env(safe-area-inset-bottom))]";
  if (estado === "carregando") return <Carregando />;
  if (estado !== "ok" || !d) {
    const titulo = estado === "analise" ? "Diário em análise" : estado === "fora" ? "Este diário não está mais disponível" : estado === "nao" ? "Diário não encontrado" : "Não consegui abrir o diário";
    const texto = estado === "analise" ? "A equipe Sol confere as fotos antes de o diário aparecer. Volte daqui a pouco." : estado === "erro" ? "Confira a internet e tente de novo." : "Quem compartilhou pode ter tirado o link do ar.";
    return (
      <div className={moldura} data-diario-estado={estado}>
        <div className={coluna}>
          <CabecalhoWeb rotulo="Link privado" />
          <h1 className="m-0 mt-1 font-display font-extrabold text-[24px] leading-[1.15]">{titulo}</h1>
          <p className="m-0 text-[15px] leading-snug text-sol-texto2">{texto}</p>
          <Link to="/app/criar" className={`${btnPrimario} mt-1 no-underline`}>Conhecer a Sol</Link>
        </div>
      </div>
    );
  }

  const temFotos = d.dias.some((dia) => dia.paradas.some((p) => p.fotos.length > 0));
  const mes = mesPorExtenso(d.dias[0]?.data);

  return (
    <div className={moldura} data-diario-publico>
      {reportar && <Reportar alvo="foto_compartilhada" referencia={{ foto: reportar.url, texto: reportar.legenda ?? undefined, diario: codigo, onde: "diário público" }} fechar={() => setReportar(null)} rotuloVoltar="Voltar para o diário" />}
      <div className={coluna}>
        <CabecalhoWeb rotulo="Link privado" />
        {!temFotos && <Chip tom="cinza">Diário sem fotos</Chip>}
        <span className="text-[13px] text-sol-texto2 [overflow-wrap:anywhere]">Diário{d.apelido ? ` de ${d.apelido}` : " de viagem"}{mes ? ` · ${mes}` : ""}</span>
        <h1 className="m-0 font-display font-extrabold text-[28px] leading-[1.1] tracking-[-0.02em] [overflow-wrap:anywhere]">{d.destino}</h1>
        {d.dias.map((dia) => {
          const rotulo = diaPorExtenso(dia.data) ?? `Dia ${dia.numero}`;
          return (
            <section key={dia.numero} aria-label={rotulo} className="flex flex-col gap-2.5">
              <h2 className="m-0 mt-2 font-display font-extrabold text-[20px] leading-[1.2]">{rotulo}</h2>
              {dia.paradas.map((p, i) => (
                <article key={`${p.hora}-${i}`} className="flex flex-col gap-2.5 p-4 rounded-2xl bg-white border border-sol-linha">
                  <h3 className="m-0 text-base font-extrabold leading-snug [overflow-wrap:anywhere]">{p.nome}</h3>
                  {p.fotos.length > 0 && (
                    <div className={`grid gap-2 ${p.fotos.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
                      {p.fotos.map((f) => (
                        <figure key={f.url} className="m-0 flex flex-col gap-0.5 min-w-0">
                          <img src={f.url} alt={f.legenda ?? "Foto da viagem"} loading="lazy" className={`w-full object-cover rounded-xl bg-sol-fundo-2 ${p.fotos.length === 1 ? "h-[140px] sm:h-[220px]" : "h-[120px] sm:h-[180px]"}`} />
                          <button type="button" onClick={() => setReportar(f)} className="self-start min-h-[44px] text-xs text-sol-texto2 underline">Reportar esta foto</button>
                        </figure>
                      ))}
                    </div>
                  )}
                  {p.nota && <p className="m-0 text-[15px] leading-normal [overflow-wrap:anywhere]">{p.nota}</p>}
                </article>
              ))}
            </section>
          );
        })}
        <Link data-criar to={`/app/criar?destino=${encodeURIComponent(d.destino)}`} onClick={() => { if (d.convite) guardarConvite(d.convite); }} className={`${btnPrimario} mt-2 no-underline`}>Criar o meu na Sol</Link>
        <p className="m-0 text-xs leading-normal text-sol-texto2">
          {temFotos ? "Fotos sem localização exata, com marca d’água. " : "Este diário está sem fotos no momento. O link continua o mesmo. "}
          A página não mostra a hospedagem, o nome completo nem o contato de quem compartilhou.
        </p>
        {/* Todo conteúdo público tem "Denunciar" (RA-V2-04): vale para o diário inteiro, inclusive as notas */}
        <button type="button" data-denunciar onClick={() => setDenunciando(true)} className="self-start -mt-2 min-h-[44px] text-[13px] font-bold text-sol-mar underline">Denunciar</button>
      </div>
      {denunciando && <Reportar alvo="pagina_publica" referencia={{ diario: codigo, onde: "diário público" }} fechar={() => setDenunciando(false)} rotuloVoltar="Voltar para o diário" />}
    </div>
  );
}
