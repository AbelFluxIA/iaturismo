import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { Check } from "lucide-react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Aviso, Carregando, Chip, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { buscarDicas, caminhoDasDicas, voltarSeguro, type DadosDicas, type Dica } from "@/components/app/DicasDoLugar";
import { temV2 } from "@/lib/v2";

// V2 · DIC: tela "Dicas dos viajantes" de um lugar (protótipo V2_Dicas).
// /app/v2/dicas?lugar=<nome>&cidade=<cidade>&voltar=<caminho /app/... de onde a pessoa veio>
interface AvisoDicas { texto: string; tom: "info" | "erro" | "ok" }
const linkAcao = "inline-flex items-center gap-1 min-h-[44px] px-1 text-[13px] disabled:opacity-50";

// "há 3 dias", "há 2 semanas", "há 2 meses"
export function haQuanto(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const dias = Math.floor((Date.now() - t) / 86_400_000);
  if (dias < 1) return "hoje";
  if (dias === 1) return "ontem";
  if (dias < 14) return `há ${dias} dias`;
  if (dias < 60) return `há ${Math.floor(dias / 7)} semanas`;
  if (dias < 365) return `há ${Math.floor(dias / 30)} meses`;
  const anos = Math.floor(dias / 365);
  return anos === 1 ? "há 1 ano" : `há ${anos} anos`;
}

function Confirmacao({ titulo, texto, confirmar, perigo = false, ocupado, aoManter, aoConfirmar }: {
  titulo: string; texto?: string; confirmar: string; perigo?: boolean; ocupado: boolean; aoManter: () => void; aoConfirmar: () => void
}) {
  return (
    <div role="alertdialog" aria-label={titulo} data-confirmacao className={`${cartao} flex flex-col gap-2 px-4 py-3.5`}>
      <strong className="text-[15px] leading-snug">{titulo}</strong>
      {texto && <span className="text-sm leading-snug text-sol-texto2">{texto}</span>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={ocupado} onClick={aoManter} className={btnSecundario}>Cancelar</button>
        <button type="button" data-confirmar disabled={ocupado} onClick={aoConfirmar} className={`${btnPrimario} ${perigo ? "!bg-sol-sos !text-white" : ""} disabled:opacity-60`}>{confirmar}</button>
      </div>
    </div>
  );
}

export default function AppDicas() {
  const [params] = useSearchParams();
  const local = useLocation();
  const { token, profile } = useClientAuth();
  const lugar = (params.get("lugar") ?? "").trim();
  const cidade = (params.get("cidade") ?? "").trim();
  const voltar = voltarSeguro(params.get("voltar"));
  const [d, setD] = useState<DadosDicas | null>(null);
  const [estado, setEstado] = useState<"carregando" | "ok" | "erro">("carregando");
  // A tela de escrever volta para cá com o aviso de "dica enviada"
  const [aviso, setAviso] = useState<AvisoDicas | null>(() => {
    const texto = (local.state as { aviso?: unknown } | null)?.aviso;
    return typeof texto === "string" && texto ? { texto, tom: "ok" } : null;
  });
  const [confirmando, setConfirmando] = useState<{ tipo: "apagar" | "denunciar"; id: number } | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const v2 = temV2(profile);
  const cab = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  const carregar = useCallback(async () => {
    try {
      const j = await buscarDicas(token, lugar, cidade);
      if (j) { setD(j); setEstado("ok"); } else setEstado("erro");
    } catch { setEstado("erro"); }
  }, [lugar, cidade, token]);
  useEffect(() => { if (v2 && token && lugar && cidade) void carregar(); }, [v2, token, lugar, cidade, carregar]);

  if (profile && !v2) return <Navigate to="/app/perfil" replace />;
  if (!lugar || !cidade) return <Navigate to={voltar ?? "/app/roteiro"} replace />;
  if (!profile || estado === "carregando") return <Carregando />;

  const barra = <TopBar title="Dicas dos viajantes" step={lugar} back={voltar ?? undefined} />;
  if (estado === "erro" || !d) {
    return (
      <div className="flex flex-col">
        {barra}
        <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
          <Aviso tom="erro">Não consegui abrir as dicas agora. Confira a internet e tente de novo.</Aviso>
          <button type="button" onClick={() => { setEstado("carregando"); void carregar(); }} className={btnSecundario}>Tentar de novo</button>
        </div>
      </div>
    );
  }

  async function apagar(id: number) {
    setOcupado(true); setAviso(null);
    try {
      const r = await fetch(`${API_URL}/api/app/v2/dicas/apagar`, { method: "POST", headers: cab, body: JSON.stringify({ id }) });
      const j = await r.json().catch(() => null);
      if (r.ok) setAviso({ texto: "Dica apagada.", tom: "ok" });
      else setAviso({ texto: j?.error ?? "Não consegui apagar agora.", tom: "erro" });
      await carregar();
    } catch { setAviso({ texto: "Sem conexão.", tom: "erro" }); }
    setOcupado(false); setConfirmando(null);
  }
  async function util(dica: Dica) {
    try {
      const r = await fetch(`${API_URL}/api/app/v2/dicas/util`, { method: "POST", headers: cab, body: JSON.stringify({ id: dica.id }) });
      const j = r.ok ? await r.json() : null;
      if (j) setD((atual) => atual && { ...atual, dicas: atual.dicas.map((x) => (x.id === dica.id ? { ...x, uteis: j.uteis, votei: j.votei } : x)) });
    } catch { /* fica como estava */ }
  }
  async function denunciar(id: number) {
    setOcupado(true); setAviso(null);
    try {
      const r = await fetch(`${API_URL}/api/app/v2/dicas/denunciar`, { method: "POST", headers: cab, body: JSON.stringify({ id }) });
      const j = await r.json().catch(() => null);
      if (r.ok) { setD((atual) => atual && { ...atual, dicas: atual.dicas.filter((x) => x.id !== id) }); setAviso({ texto: `Denúncia recebida${j?.numero ? ` (${j.numero})` : ""}. A equipe Sol analisa em até 2 dias úteis.`, tom: "ok" }); }
      else setAviso({ texto: j?.error ?? "Não consegui enviar agora.", tom: "erro" });
    } catch { setAviso({ texto: "Sem conexão.", tom: "erro" }); }
    setOcupado(false); setConfirmando(null);
  }

  const minha = d.minha;
  const pendente = minha && minha.estado !== "aprovado" ? minha : null;
  return (
    <div className="flex flex-col">
      {barra}
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4" data-dicas>
        <p className="m-0 text-sm leading-[1.45] text-sol-texto2">Dicas curtas de quem esteve aqui, aprovadas pela equipe. As mais úteis e recentes primeiro.</p>

        {d.dicas.length === 0 && !pendente && <p className={`${cartao} m-0 px-4 py-3.5 text-sm text-sol-texto2`}>Ainda não há dicas deste lugar.</p>}

        {d.dicas.map((x) => {
          const quando = haQuanto(x.quando);
          return (
            <article key={x.id} data-dica={x.id} className={`${cartao} flex flex-col gap-1 px-4 py-3.5`}>
              <p className="m-0 text-[15px] leading-[1.45] whitespace-pre-wrap [overflow-wrap:anywhere]">{x.texto}</p>
              <div className="flex flex-wrap items-center gap-x-2 text-[13px] text-sol-texto2">
                <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">{x.minha ? "Sua dica" : x.apelido ?? "Viajante"}{quando ? ` · ${quando}` : ""}</span>
                {x.minha ? (
                  <span className="inline-flex items-center min-h-[44px]">{x.uteis} {x.uteis === 1 ? "pessoa achou útil" : "pessoas acharam útil"}</span>
                ) : (
                  <>
                    <button type="button" data-util aria-pressed={x.votei} onClick={() => util(x)} className={`${linkAcao} font-extrabold ${x.votei ? "text-sol-mar" : "text-sol-fundo"}`}>
                      {x.votei && <Check size={14} strokeWidth={3} aria-hidden />}Útil{x.uteis > 0 ? ` · ${x.uteis}` : ""}
                    </button>
                    <button type="button" data-denunciar-dica onClick={() => { setConfirmando({ tipo: "denunciar", id: x.id }); setAviso(null); }} className={`${linkAcao} font-bold text-sol-texto2 underline`}>Denunciar</button>
                  </>
                )}
              </div>
              {confirmando?.tipo === "denunciar" && confirmando.id === x.id && (
                <Confirmacao titulo="Denunciar esta dica?" texto="Ela some para você e a equipe Sol analisa em até 2 dias úteis." confirmar={ocupado ? "Enviando..." : "Denunciar"} ocupado={ocupado}
                  aoManter={() => setConfirmando(null)} aoConfirmar={() => denunciar(x.id)} />
              )}
            </article>
          );
        })}

        {pendente && (
          <article data-minha-dica={pendente.estado} className={`${cartao} flex flex-col gap-1 px-4 py-3.5`}>
            <p className="m-0 text-[15px] leading-[1.45] whitespace-pre-wrap [overflow-wrap:anywhere]">{pendente.texto}</p>
            <div className="flex items-center gap-2 min-h-[32px] text-[13px] text-sol-texto2">
              <span className="flex-1 min-w-0">Sua dica · só você vê</span>
              <span className="flex-none flex">{pendente.estado === "analise" ? <Chip tom="amarelo">Em análise</Chip> : <Chip tom="vermelho">Recusada</Chip>}</span>
            </div>
            {pendente.estado === "recusado" && pendente.motivo && <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2 [overflow-wrap:anywhere]">Motivo: {pendente.motivo}</p>}
          </article>
        )}

        {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

        {d.podeEscrever ? (
          <div className="flex flex-col gap-1 mt-1">
            <Link to={caminhoDasDicas(lugar, cidade, voltar, true)} data-escrever-dica className={`${btnPrimario} no-underline`}>{minha ? "Editar a minha dica" : "Escrever dica"}</Link>
            {minha && (confirmando?.tipo === "apagar" ? (
              <div className="pt-1">
                <Confirmacao titulo="Apagar a sua dica deste lugar?" confirmar={ocupado ? "Apagando..." : "Apagar"} perigo ocupado={ocupado}
                  aoManter={() => setConfirmando(null)} aoConfirmar={() => apagar(minha.id)} />
              </div>
            ) : (
              <button type="button" data-apagar-dica onClick={() => { setConfirmando({ tipo: "apagar", id: minha.id }); setAviso(null); }} className={`${linkAcao} self-center font-bold text-sol-sos underline`}>Apagar a minha dica</button>
            ))}
          </div>
        ) : d.porque === "nao-esteve" ? (
          <p className="m-0 text-xs leading-[1.45] text-sol-texto2">Você poderá escrever uma dica deste lugar a partir do dia em que a sua viagem começar.</p>
        ) : null}
      </div>
    </div>
  );
}
