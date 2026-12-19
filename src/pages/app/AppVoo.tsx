import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useClientAuth } from "@/contexts/ClientAuthContext";
import { useViagens } from "@/contexts/ViagensContext";
import { Carregando, LinhaValor, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { nomeCurto } from "@/lib/roteiro";
import { temV2 } from "@/lib/v2";
import {
  FONTE_DE_VOOS, carregarMeusVoos, chegaOutroDia, datasDaViagem, diaDaSemana, esquecerParaViagem, hora, lerOrigem, pedirVoos, rotaAdicionarVoo, rotuloDoSentido, sentidoDoVoo,
  type MeusVoos,
} from "@/lib/voos";

// V2 · VOO: "Voo da viagem" (/app/v2/voo/:id). Um voo que a pessoa guardou: dia, trajeto, partida e chegada,
// "Adicionar outro voo" e "Remover voo" (com confirmação na própria tela).
// Ainda não há fonte de situação do voo: a tela não mostra atraso, portão, "hora de sair" nem lembrete de check-in.
// A Sol não faz o check-in e não guarda localizador, bilhete nem documento.

export default function AppVoo() {
  const { id } = useParams();
  const { token, profile } = useClientAuth();
  const { viagensReais } = useViagens();
  const navigate = useNavigate();
  const v2 = temV2(profile);
  const vooId = Number(id);

  const [dados, setDados] = useState<MeusVoos | null>(null);
  const [estado, setEstado] = useState<"carregando" | "ok" | "negado" | "erro">("carregando");
  const [motivo, setMotivo] = useState("");
  const [confirmando, setConfirmando] = useState(false);
  const [removendo, setRemovendo] = useState(false);
  const [aviso, setAviso] = useState("");

  const carregar = useCallback(async (deNovo = false) => {
    const r = await carregarMeusVoos(token, deNovo);
    if (r.ok && r.dados && Array.isArray(r.dados.voos)) { setDados(r.dados); setEstado("ok"); }
    else if (r.status === 403) { setMotivo(r.erro ?? ""); setEstado("negado"); }
    else setEstado("erro");
  }, [token]);
  useEffect(() => { if (v2 && token) void carregar(); }, [v2, token, carregar]);
  useEffect(() => { setConfirmando(false); setAviso(""); }, [vooId]);

  if (profile && !v2) return <Navigate to="/app/perfil" replace />;
  if (!profile || estado === "carregando") return <Carregando />;

  const sair = () => ((window.history.state as { idx?: number } | null)?.idx ? navigate(-1) : navigate("/app/v2/voos"));
  const voo = dados?.voos.find((v) => v.id === vooId) ?? null;

  if (estado !== "ok" || !dados || !voo) {
    return (
      <div className="flex flex-col">
        <TopBar title="Voo da viagem" step="Viagem" aoVoltar={sair} />
        <div className="flex flex-col gap-3 px-5">
          <p role="status" className={`${cartao} m-0 p-4 text-sm [overflow-wrap:anywhere]`}>
            {estado === "negado" ? motivo || "A sua conta ainda não pode usar os voos."
              : estado === "erro" ? "Não consegui abrir o voo agora. Confira a internet e tente de novo."
              : "Não achei este voo. Ele pode ter sido removido."}
          </p>
          {estado === "erro" && <button type="button" onClick={() => { setEstado("carregando"); void carregar(true); }} className={btnSecundario}>Tentar de novo</button>}
          {estado === "ok" && <Link to="/app/v2/voos" className={`${btnSecundario} no-underline`}>Ver meus voos</Link>}
        </div>
      </div>
    );
  }

  const viagem = voo.viagemId != null ? viagensReais.find((v) => v.id === voo.viagemId) ?? null : null;
  const daViagem = voo.viagemId != null ? dados.voos.filter((v) => v.viagemId === voo.viagemId) : [voo];
  const casa = lerOrigem()?.codigo ?? dados.origemPadrao?.codigo ?? null;
  const sentido = sentidoDoVoo(voo, viagem, daViagem, casa);
  const sai = hora(voo.partida), chega = hora(voo.chegada);
  const diasDepois = chegaOutroDia(voo);
  const nome = `${voo.companhia} ${voo.numero}`;

  // "Adicionar outro voo": quando este é a ida (ou a volta) e a viagem ainda não tem o outro, os campos já vêm
  // com o trajeto ao contrário e o outro dia da viagem. Só preenche: a pessoa confere e procura.
  const outro = sentido === "ida" ? "volta" : sentido === "volta" ? "ida" : null;
  const faltaOutro = !!outro && !!viagem && !daViagem.some((v) => v.id !== voo.id && sentidoDoVoo(v, viagem, daViagem, casa) === outro);
  const adicionarOutro = rotaAdicionarVoo(faltaOutro && viagem
    ? { viagemId: voo.viagemId, de: voo.destino, para: voo.origem, data: (outro === "volta" ? viagem.saida : viagem.chegada).slice(0, 10) }
    : { viagemId: voo.viagemId });

  async function remover() {
    if (removendo || !voo) return;
    setRemovendo(true); setAviso("");
    const r = await pedirVoos<{ ok: true }>(token, "/apagar", { id: voo.id });
    if (r.ok || r.status === 404) {
      // 404 = o voo já não existe: o resultado para a pessoa é o mesmo
      esquecerParaViagem();
      sair();
      return;
    }
    setAviso(r.erro ?? (r.status === 0 ? "Sem conexão." : "Não consegui remover agora. Tente de novo."));
    setRemovendo(false);
  }

  return (
    <div className="flex flex-col">
      <TopBar title="Voo da viagem" step="Viagem" aoVoltar={sair} />
      <div className="flex flex-col gap-3 px-5 pt-1 pb-4" data-voo-da-viagem={voo.id}>
        <div className={`${cartao} flex flex-col gap-2 px-4 py-3.5`}>
          <div className="flex flex-col gap-0.5">
            <strong className="text-base leading-snug [overflow-wrap:anywhere]" data-voo-titulo>{rotuloDoSentido(sentido)} · {nome}</strong>
            <span className="text-[13px] text-sol-texto2 [overflow-wrap:anywhere]">{diaDaSemana(voo.data) || voo.data} · {voo.origem} → {voo.destino}</span>
          </div>
          <div className="flex flex-col">
            {voo.companhiaNome && <LinhaValor rotulo="Companhia">{voo.companhiaNome}</LinhaValor>}
            <LinhaValor rotulo="Partida">{sai || "horário não informado"}</LinhaValor>
            <LinhaValor rotulo="Chegada">{chega ? `${chega}${diasDepois > 0 && diaDaSemana(voo.chegada) ? ` de ${diaDaSemana(voo.chegada)}` : ""}` : "horário não informado"}</LinhaValor>
            {viagem && <LinhaValor rotulo="Viagem">{nomeCurto(viagem.destino) || viagem.destino}{datasDaViagem(viagem.chegada, viagem.saida) ? `, ${datasDaViagem(viagem.chegada, viagem.saida)}` : ""}</LinhaValor>}
          </div>
          <span className="text-xs leading-snug text-sol-texto2">
            {voo.fonte === "ignav" ? `Fonte: ${FONTE_DE_VOOS} · horário conferido quando o voo foi adicionado.`
              : sai || chega ? "Horário informado por você."
              : "Voo salvo sem horário."}
            {" "}A Sol não avisa atraso, portão nem cancelamento: confira com a companhia.
          </span>
        </div>

        {aviso && <p role="status" className="m-0 text-sm font-bold [overflow-wrap:anywhere]">{aviso}</p>}

        {!confirmando ? (
          <div className="flex flex-col gap-2 mt-1">
            <Link to={adicionarOutro} data-adicionar-outro-voo className={`${btnSecundario} no-underline`}>Adicionar outro voo</Link>
            <button type="button" data-remover-voo onClick={() => { setConfirmando(true); setAviso(""); }} className={`${btnSecundario} !text-sol-sos !border-[#F1CFCA]`}>Remover voo</button>
          </div>
        ) : (
          <div role="group" aria-label="Confirmar a remoção do voo" data-remover-voo-confirmar className={`${cartao} flex flex-col gap-3 p-4 mt-1`}>
            <p className="m-0 text-[15px] leading-[1.45]"><strong>Remover o voo {nome}?</strong> Ele sai da viagem e dos roteiros dela.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" data-remover-voo-cancelar disabled={removendo} onClick={() => setConfirmando(false)} className={btnSecundario}>Cancelar</button>
              <button type="button" data-remover-voo-sim disabled={removendo} onClick={remover} className={`${btnPrimario} !bg-sol-sos !text-white disabled:opacity-60`}>{removendo ? "Removendo..." : "Remover"}</button>
            </div>
          </div>
        )}

        <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2">A Sol não faz o check-in e não guarda localizador, bilhete nem documento.</p>
      </div>
    </div>
  );
}
