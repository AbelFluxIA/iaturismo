import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { API_URL } from "@/contexts/ClientAuthContext";
import { guardarConvite, guardarViaLink } from "@/lib/convite";
import { btnPrimario, CabecalhoWeb, Carregando, H1 } from "@/components/app/ui";
import { Reportar } from "@/components/app/Reportar";

// V2 · RPU-05 (D-488): roteiro enviado por link privado. Quem recebeu o link vê sem conta: destino, dias, paradas,
// tempo de deslocamento, "conferido em" e o dono pelo apelido. Não mostra hospedagem nem contato, não é indexado
// por buscador e não tem "Usar este roteiro". Link desativado: "Este roteiro não está mais disponível".
// Roteiro apagado ou conta excluída: "Roteiro não encontrado".
function quemSou(): Record<string, string> {
  try { const t = localStorage.getItem("sol_client_token"); return t ? { Authorization: `Bearer ${t}` } : {}; } catch { return {}; }
}
interface Parada { periodo: string; hora: string; nome: string; deslocamento: string | null; custo: string | null; conferido: boolean }
interface Dados {
  codigo: string; destino: string; dias: number; apelido: string | null; conferidoEm: string; chegada: string | null; convite: string | null
  roteiro: { numero: number; paradas: Parada[] }[]
  alertas?: { titulo: string; texto: string; link: string | null }[]
}

// "Dia 1 · dom 04/10" quando a viagem tem data; sem data, só "Dia 1"
function rotuloDoDia(chegada: string | null, numero: number) {
  if (!chegada || !/^\d{4}-\d{2}-\d{2}/.test(chegada)) return `Dia ${numero}`;
  const d = new Date(`${chegada.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + numero - 1);
  const semana = d.toLocaleDateString("pt-BR", { weekday: "short", timeZone: "UTC" }).replace(".", "");
  return `Dia ${numero} · ${semana} ${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" })}`;
}

export default function LinkPrivadoPublico() {
  const { codigo } = useParams<{ codigo: string }>();
  const navegar = useNavigate();
  const [estado, setEstado] = useState<"carregando" | "ok" | "fora" | "vencido" | "nao" | "erro">("carregando");
  const [r, setR] = useState<Dados | null>(null);
  const [denunciando, setDenunciando] = useState(false);

  useEffect(() => {
    let vivo = true;
    const meta = document.createElement("meta"); meta.name = "robots"; meta.content = "noindex, nofollow"; document.head.appendChild(meta);
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/app/publico/p/${encodeURIComponent(codigo ?? "")}`, { headers: quemSou() });
        if (!vivo) return;
        // 410: o dono desativou ou o link venceu (3 dias depois do fim da viagem, D-556)
        if (res.status === 410) { const j = await res.json().catch(() => ({})); if (vivo) setEstado(j?.motivo === "vencido" ? "vencido" : "fora"); return; }
        if (!res.ok) { setEstado(res.status === 404 ? "nao" : "erro"); return; }
        const d = (await res.json()) as Dados;
        setR(d); setEstado("ok");
        document.title = `${d.destino} em ${d.dias} ${d.dias === 1 ? "dia" : "dias"} | Sol`;
      } catch { if (vivo) setEstado("erro"); }
    })();
    return () => { vivo = false; meta.remove(); };
  }, [codigo]);

  // "Criar o meu na Sol": guarda o convite do dono (RA-RPU-04) e de qual link a pessoa veio; nada é enviado agora
  function criar() {
    if (r?.convite) guardarConvite(r.convite);
    if (r && codigo) guardarViaLink(codigo);
    navegar("/app/criar");
  }

  if (estado === "carregando") return <Carregando />;
  const moldura = "min-h-screen bg-sol-areia font-corpo text-sol-fundo";
  const coluna = "w-full max-w-[560px] mx-auto flex flex-col gap-3 px-5 pb-[max(24px,env(safe-area-inset-bottom))]";

  if (estado !== "ok" || !r) {
    return (
      <div className={moldura} data-link-privado-fora={estado}>
        <div className={coluna}>
          <CabecalhoWeb rotulo="Link privado" />
          <H1>{estado === "fora" || estado === "vencido" ? "Este roteiro não está mais disponível" : estado === "nao" ? "Roteiro não encontrado" : "Não consegui abrir o roteiro"}</H1>
          <p className="m-0 text-[15px] leading-snug text-sol-texto2">
            {estado === "vencido" ? "Este link valia até 3 dias depois do fim da viagem." : estado === "fora" ? "Quem enviou o link desativou ou apagou o roteiro." : estado === "nao" ? "Confira se o link está completo. O roteiro pode ter sido apagado." : "Confira a internet e tente de novo."}
          </p>
          <button type="button" onClick={() => navegar("/app/criar")} className={`${btnPrimario} mt-1`}>Criar o meu na Sol</button>
        </div>
      </div>
    );
  }

  return (
    <div className={moldura} data-link-privado-pagina>
      <div className={coluna}>
        <CabecalhoWeb rotulo="Link privado" />
        {/* Alerta oficial em vigor no destino: sempre no topo (RA-V2-07) */}
        {(r.alertas ?? []).map((a) => (
          <div key={a.titulo} role="note" className="px-3.5 py-3 rounded-[14px] bg-[#FDECEA] text-[#7A1A12] text-sm leading-snug">
            <strong>{a.titulo}</strong><br />{a.texto}{" "}
            {a.link && /^https:\/\//.test(a.link) && <a href={a.link} target="_blank" rel="noopener noreferrer" className="font-extrabold text-[#7A1A12] underline">Ver alerta</a>}
          </div>
        ))}
        <span className="text-[13px] text-sol-texto2">Roteiro{r.apelido ? ` de ${r.apelido}` : ""} · conferido em {new Date(r.conferidoEm).toLocaleDateString("pt-BR")}</span>
        <H1>{r.destino} em {r.dias} {r.dias === 1 ? "dia" : "dias"}</H1>
        {r.roteiro.map((d) => (
          <section key={d.numero} className="flex flex-col px-4 pt-3.5 pb-1 rounded-2xl bg-white border border-sol-linha">
            <strong className="pb-2">{rotuloDoDia(r.chegada, d.numero)}</strong>
            {d.paradas.map((p, i) => (
              <div key={`${p.hora}-${i}`} className="flex gap-2.5 items-start py-2.5 border-t border-sol-linha">
                <span className="flex-none w-[46px] text-sm font-extrabold">{p.hora}</span>
                <span className="flex-1 min-w-0 flex flex-col">
                  <span className="text-[15px] font-bold leading-snug [overflow-wrap:anywhere]">{p.nome}</span>
                  {p.deslocamento && <span className="text-xs text-sol-texto2 [overflow-wrap:anywhere]">{p.deslocamento}</span>}
                </span>
              </div>
            ))}
          </section>
        ))}
        <button type="button" data-criar onClick={criar} className={`${btnPrimario} mt-1`}>Criar o meu na Sol</button>
        <p className="m-0 text-[13px] leading-snug text-sol-texto2">Link privado: não aparece em buscadores nem na vitrine. Hospedagem e contato do dono não aparecem. O roteiro foi montado por inteligência artificial e pode conter erros.</p>
        <button type="button" data-denunciar onClick={() => setDenunciando(true)} className="self-start min-h-[44px] text-[13px] font-bold text-sol-mar underline">Denunciar este roteiro</button>
      </div>
      {denunciando && <Reportar alvo="pagina_publica" referencia={{ roteiro: r.codigo, onde: "roteiro por link privado" }} fechar={() => setDenunciando(false)} />}
    </div>
  );
}
