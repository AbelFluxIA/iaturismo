import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BadgeCheck, Car } from "lucide-react";
import { API_URL } from "@/contexts/ClientAuthContext";
import { guardarConvite } from "@/lib/convite";
import { btnPrimario, Carregando } from "@/components/app/ui";

// V2 · Roteiro público compartilhável (RPU-02 e RPU-03): quem recebe o link vê o roteiro sem instalar nada
// e pode levá-lo para as próprias datas. Não mostra hospedagem, nome completo nem contato do dono.
interface Parada { periodo: string; hora: string; nome: string; deslocamento: string | null; custo: string | null; conferido: boolean }
interface Dados { codigo: string; destino: string; dias: number; apelido: string | null; conferidoEm: string; roteiro: { numero: number; paradas: Parada[] }[]; convite: string | null }

export default function RoteiroPublico() {
  const { codigo } = useParams<{ codigo: string }>();
  const navegar = useNavigate();
  const [estado, setEstado] = useState<"carregando" | "ok" | "fora" | "nao" | "erro">("carregando");
  const [r, setR] = useState<Dados | null>(null);

  useEffect(() => {
    let vivo = true;
    // A página é de quem recebeu o link: buscadores não a indexam no início (RA-RPU-06)
    const meta = document.createElement("meta"); meta.name = "robots"; meta.content = "noindex, nofollow"; document.head.appendChild(meta);
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/app/publico/roteiro/${encodeURIComponent(codigo ?? "")}`);
        if (!vivo) return;
        if (res.status === 410) { setEstado("fora"); return; }
        if (!res.ok) { setEstado(res.status === 404 ? "nao" : "erro"); return; }
        const d = (await res.json()) as Dados;
        setR(d); setEstado("ok");
        document.title = `Roteiro: ${d.destino} em ${d.dias} ${d.dias === 1 ? "dia" : "dias"} | Sol`;
      } catch { if (vivo) setEstado("erro"); }
    })();
    return () => { vivo = false; meta.remove(); };
  }, [codigo]);

  function usar() {
    if (!r) return;
    if (r.convite) guardarConvite(r.convite); // quem se cadastra por aqui fica ligado ao dono do roteiro (RA-RPU-04)
    void fetch(`${API_URL}/api/app/publico/roteiro/${encodeURIComponent(r.codigo)}/usar`, { method: "POST" }).catch(() => {});
    navegar(`/app/criar?destino=${encodeURIComponent(r.destino)}&modelo=${encodeURIComponent(r.codigo)}`);
  }

  if (estado === "carregando") return <Carregando />;
  if (estado !== "ok" || !r) {
    const titulo = estado === "fora" ? "Este roteiro não está mais disponível" : estado === "nao" ? "Roteiro não encontrado" : "Não consegui abrir o roteiro";
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center bg-sol-areia font-corpo text-sol-fundo">
        <img src="/sol-mark.png" alt="Sol" className="w-16 h-16 object-contain" />
        <h1 className="m-0 font-display font-extrabold text-[24px]">{titulo}</h1>
        <p className="m-0 text-[15px] text-sol-texto2">{estado === "erro" ? "Confira a internet e tente de novo." : "Quem compartilhou pode ter tirado o link do ar. Que tal montar o seu?"}</p>
        <Link to="/app/criar" className={`${btnPrimario} no-underline`}>Criar o meu roteiro na Sol</Link>
      </div>
    );
  }

  const conferido = new Date(r.conferidoEm).toLocaleDateString("pt-BR");
  return (
    <div className="min-h-screen bg-sol-areia font-corpo text-sol-fundo">
      <div className="w-full max-w-[560px] mx-auto flex flex-col gap-4 px-5 pt-6 pb-[max(112px,env(safe-area-inset-bottom))]">
        <header className="flex items-center gap-3">
          <img src="/sol-mark.png" alt="Sol" className="flex-none w-11 h-11 object-contain" />
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-bold text-sol-texto2">Roteiro feito na Sol{r.apelido ? ` por ${r.apelido}` : ""}</span>
            <h1 className="m-0 font-display font-extrabold text-[24px] leading-tight">{r.destino} em {r.dias} {r.dias === 1 ? "dia" : "dias"}</h1>
          </div>
        </header>
        <p className="m-0 flex items-center gap-1.5 text-[13px] font-bold text-sol-ok"><BadgeCheck size={16} aria-hidden /> Lugares conferidos em {conferido}</p>
        <p className="m-0 text-[13px] leading-snug text-sol-texto2">Horários e preços mudam. Ao usar este roteiro, a Sol confere tudo de novo para as suas datas.</p>

        {r.roteiro.map((d) => (
          <section key={d.numero} aria-label={`Dia ${d.numero}`} className="flex flex-col gap-2">
            <h2 className="m-0 text-base font-extrabold">Dia {d.numero}</h2>
            <ol className="m-0 p-0 list-none flex flex-col rounded-[18px] bg-white border border-sol-linha overflow-hidden">
              {d.paradas.map((p, i) => (
                <li key={`${p.hora}-${i}`} className="flex gap-3 px-4 py-3 border-t border-sol-linha first:border-t-0">
                  <span className="flex-none w-12 pt-0.5 text-sm font-extrabold">{p.hora}</span>
                  <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <strong className="text-[15px] leading-snug [overflow-wrap:anywhere]">{p.nome}</strong>
                    {p.deslocamento && <span className="flex items-start gap-1.5 text-xs text-sol-texto2"><Car size={13} className="flex-none mt-0.5" aria-hidden />{p.deslocamento}</span>}
                    <span className="text-xs text-sol-texto2">{p.conferido && <span className="font-bold text-sol-ok">Conferido</span>}{p.conferido && p.custo ? " · " : ""}{p.custo}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        ))}
        <p className="m-0 text-xs leading-snug text-sol-texto2">Esta página não mostra a hospedagem, o nome completo nem o contato de quem compartilhou. O roteiro foi montado por inteligência artificial e pode conter erros.</p>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-20 bg-white border-t border-sol-linha px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <div className="w-full max-w-[560px] mx-auto flex flex-col gap-1.5">
          <button type="button" onClick={usar} className={btnPrimario}>Usar este roteiro</button>
          <span className="text-center text-xs text-sol-texto2">A Sol refaz o roteiro para as suas datas. Grátis para começar.</span>
        </div>
      </div>
    </div>
  );
}
