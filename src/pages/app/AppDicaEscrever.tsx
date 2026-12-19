import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Aviso, Carregando, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { buscarDicas, caminhoDasDicas, voltarSeguro, type DadosDicas } from "@/components/app/DicasDoLugar";
import { temV2 } from "@/lib/v2";

// V2 · DIC: tela "Escrever dica" (protótipo V2_DicaEscrever). Também edita a dica que a pessoa já mandou.
// /app/v2/dicas/escrever?lugar=<nome>&cidade=<cidade>&voltar=<caminho /app/...>
const MINIMO = 20;

export default function AppDicaEscrever() {
  const [params] = useSearchParams();
  const navegar = useNavigate();
  const { token, profile } = useClientAuth();
  const lugar = (params.get("lugar") ?? "").trim();
  const cidade = (params.get("cidade") ?? "").trim();
  const voltar = voltarSeguro(params.get("voltar"));
  const [d, setD] = useState<DadosDicas | null>(null);
  const [estado, setEstado] = useState<"carregando" | "ok" | "erro">("carregando");
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const v2 = temV2(profile);
  const lista = caminhoDasDicas(lugar, cidade, voltar);

  useEffect(() => {
    if (!v2 || !token || !lugar || !cidade) return;
    let vivo = true;
    setEstado("carregando");
    buscarDicas(token, lugar, cidade)
      .then((j) => { if (!vivo) return; if (j) { setD(j); setTexto((j.minha?.texto ?? "").slice(0, j.limite)); setEstado("ok"); } else setEstado("erro"); })
      .catch(() => { if (vivo) setEstado("erro"); });
    return () => { vivo = false; };
  }, [v2, token, lugar, cidade]);

  if (profile && !v2) return <Navigate to="/app/perfil" replace />;
  if (!lugar || !cidade) return <Navigate to={voltar ?? "/app/roteiro"} replace />;
  if (!profile || estado === "carregando") return <Carregando />;

  const barra = <TopBar title="Escrever dica" step={lugar} back={lista} />;
  if (estado === "erro" || !d) {
    return (
      <div className="flex flex-col">
        {barra}
        <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
          <Aviso tom="erro">Não consegui abrir agora. Confira a internet e tente de novo.</Aviso>
          <Link to={lista} className={`${btnSecundario} no-underline`}>Voltar para as dicas</Link>
        </div>
      </div>
    );
  }
  if (!d.podeEscrever) {
    return (
      <div className="flex flex-col">
        {barra}
        <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
          <Aviso>{d.porque === "nao-esteve" ? "Você poderá escrever uma dica deste lugar a partir do dia em que a sua viagem começar." : "Esta conta ainda não pode escrever dicas."}</Aviso>
          <Link to={lista} className={`${btnSecundario} no-underline`}>Voltar para as dicas</Link>
        </div>
      </div>
    );
  }

  const limite = d.limite;
  const curta = texto.trim().length < MINIMO;
  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true); setErro("");
    try {
      const r = await fetch(`${API_URL}/api/app/v2/dicas`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ lugar, cidade, texto }) });
      const j = await r.json().catch(() => null);
      if (r.ok) { navegar(lista, { replace: true, state: { aviso: "Dica enviada. A equipe Sol confere antes de ela aparecer para outras pessoas." } }); return; }
      setErro(j?.error ?? "Não consegui enviar agora.");
    } catch { setErro("Sem conexão."); }
    setOcupado(false);
  }

  return (
    <div className="flex flex-col">
      {barra}
      <form onSubmit={enviar} data-dica-escrever className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="dica-texto" className="text-[13px] font-bold">Sua dica</label>
          <textarea id="dica-texto" data-dica-texto value={texto} onChange={(e) => { setTexto(e.target.value.slice(0, limite)); setErro(""); }} rows={4} maxLength={limite} aria-describedby="dica-conta"
            placeholder="O que vale saber antes de ir? Melhor horário, o que levar, o que evitar."
            className="min-h-[88px] px-3.5 py-3 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] leading-[1.45] text-sol-fundo" />
          <span id="dica-conta" className="text-xs text-sol-texto2">Até {limite} caracteres · {texto.length} de {limite}{texto.length > 0 && curta ? ` · escreva pelo menos ${MINIMO}` : ""}</span>
        </div>

        <div className={`${cartao} flex flex-col gap-1 px-4 py-3.5`}>
          <span className="mt-1 text-xs font-extrabold tracking-[0.04em] uppercase text-sol-texto2">Regras</span>
          <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2">Sem link, telefone, contato ou nome de pessoa. Sem foto. A equipe aprova antes de aparecer.</p>
        </div>

        <Aviso tom="atencao">Dica com link ou telefone é bloqueada, e o app explica o motivo.</Aviso>

        {erro && <div data-dica-recusa><Aviso tom="erro">{erro}</Aviso></div>}

        <button type="submit" data-enviar-dica disabled={ocupado || curta} className={`${btnPrimario} mt-1`}>{ocupado ? "Enviando..." : "Enviar"}</button>
      </form>
    </div>
  );
}
