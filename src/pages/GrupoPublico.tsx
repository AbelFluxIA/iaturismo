import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { API_URL } from "@/contexts/ClientAuthContext";
import { btnPrimario, Carregando } from "@/components/app/ui";
import { RoteiroDoGrupo, type Grupo } from "@/pages/app/AppGrupo";

// V2 · GRU-01: página do convite de um roteiro em grupo. Quem recebe o link vê o roteiro sem ter conta
// (sem hospedagem, datas, nomes ou contatos); para sugerir, votar e confirmar presença, entra com a conta da Sol.
export default function GrupoPublico() {
  const { codigo } = useParams<{ codigo: string }>();
  const [estado, setEstado] = useState<"carregando" | "ok" | "nao" | "erro">("carregando");
  const [g, setG] = useState<Grupo | null>(null);

  useEffect(() => {
    let vivo = true;
    const meta = document.createElement("meta"); meta.name = "robots"; meta.content = "noindex, nofollow"; document.head.appendChild(meta);
    (async () => {
      try {
        const r = await fetch(`${API_URL}/api/app/publico/grupo/${encodeURIComponent(codigo ?? "")}`);
        if (!vivo) return;
        if (!r.ok) { setEstado(r.status === 404 ? "nao" : "erro"); return; }
        const j = (await r.json()) as Grupo; setG(j); setEstado("ok");
        document.title = `Convite: roteiro em grupo para ${j.destino} | Sol`;
      } catch { if (vivo) setEstado("erro"); }
    })();
    return () => { vivo = false; meta.remove(); };
  }, [codigo]);

  if (estado === "carregando") return <Carregando />;
  if (estado !== "ok" || !g) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center bg-sol-areia font-corpo text-sol-fundo">
        <img src="/sol-mark.png" alt="Sol" className="w-16 h-16 object-contain" />
        <h1 className="m-0 font-display font-extrabold text-[24px]">{estado === "nao" ? "Este convite não existe mais" : "Não consegui abrir o convite"}</h1>
        <p className="m-0 text-[15px] text-sol-texto2">{estado === "nao" ? "Quem convidou pode ter encerrado o grupo." : "Confira a internet e tente de novo."}</p>
        <Link to="/app/criar" className={`${btnPrimario} no-underline`}>Criar o meu roteiro na Sol</Link>
      </div>
    );
  }

  const pessoas = g.membros.length;
  return (
    <div className="min-h-screen bg-sol-areia font-corpo text-sol-fundo">
      <div className="w-full max-w-[560px] mx-auto flex flex-col gap-4 px-5 pt-6 pb-[max(132px,env(safe-area-inset-bottom))]">
        <header className="flex items-center gap-3">
          <img src="/sol-mark.png" alt="Sol" className="flex-none w-11 h-11 object-contain" />
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-bold text-sol-texto2">Convite{g.dono ? ` de ${g.dono}` : ""} · roteiro em grupo</span>
            <h1 className="m-0 font-display font-extrabold text-[24px] leading-tight [overflow-wrap:anywhere]">{g.destino}</h1>
          </div>
        </header>
        <p className="m-0 text-[15px] leading-snug">{g.roteiro.length} {g.roteiro.length === 1 ? "dia" : "dias"} de roteiro · {pessoas} {pessoas === 1 ? "pessoa no grupo" : "pessoas no grupo"}. Entre para sugerir paradas, votar e dizer se você vai.</p>
        <RoteiroDoGrupo roteiro={g.roteiro} />
        <p className="m-0 text-xs leading-snug text-sol-texto2">Esta página não mostra a hospedagem, as datas, o nome completo nem o contato de ninguém. A Sol não divide custos nem move dinheiro entre as pessoas.</p>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-20 bg-white border-t border-sol-linha px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <div className="w-full max-w-[560px] mx-auto flex flex-col gap-1.5">
          {g.cheio
            ? <p className="m-0 py-2 text-center text-[15px] font-bold">Grupo cheio.</p>
            : <Link to={`/app/v2/grupo/${encodeURIComponent(g.codigo)}`} data-participar className={`${btnPrimario} no-underline`}>Participar do grupo</Link>}
          <span className="text-center text-xs text-sol-texto2">Você entra com a sua conta da Sol (ou cria uma em um minuto).</span>
        </div>
      </div>
    </div>
  );
}
