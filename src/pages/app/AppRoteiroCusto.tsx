import { Navigate, useSearchParams } from "react-router-dom";
import { useRoteiro, useViagens } from "@/contexts/ViagensContext";
import { Carregando, H1, TopBar, cartao } from "@/components/app/ui";
import { faixa, type Faixa } from "@/components/app/EstimativaGastos";
import { nomeCurto, parseItinerary, rotuloDia } from "@/lib/roteiro";

// V2 · PRD-02 "A conta do dia": a tela que abre em "Ver a conta", no cartão "Quanto pode custar este dia".
// Mostra o valor de cada parada e a soma, com e sem o carro de aplicativo. É sempre uma estimativa.
const valor = (f: Faixa) => (f.max === 0 ? "Grátis" : faixa(f));

function Linha({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <div className="flex justify-between gap-3 py-[9px] border-t border-[#EEF1F4] first:border-t-0 text-sm">
      <span className={forte ? "font-extrabold" : "min-w-0 [overflow-wrap:anywhere]"}>{rotulo}</span>
      <strong className={`flex-none text-right ${forte ? "font-extrabold" : "font-bold"}`}>{valor}</strong>
    </div>
  );
}

export default function AppRoteiroCusto() {
  const [params] = useSearchParams();
  const id = params.get("id");
  const codigo = params.get("codigo");
  const indice = Math.max(0, Number(params.get("d")) || 0);
  const { viagens } = useViagens();
  const { dados, loading } = useRoteiro(id, codigo);
  if (loading) return <Carregando />;
  const voltar = `/app/roteiro?${id ? `id=${encodeURIComponent(id)}` : `codigo=${encodeURIComponent(codigo ?? "")}`}`;
  const e = dados?.estimativa;
  const d = e?.dias[indice];
  if (!dados || !e || !d) return <Navigate to={id || codigo ? voltar : "/app/roteiro"} replace />;
  const viagem = viagens?.find((v) => v.id === id);
  const chegada = dados.chegada ?? viagem?.arrivalDate ?? null;
  const dias = parseItinerary(dados.texto);
  const paradas = d.itens.filter((i) => i.tipo !== "transporte");
  return (
    <div className="flex flex-col" data-conta-do-dia>
      <TopBar title="Quanto pode custar" step="Roteiro" back={voltar} />
      <div className="flex flex-col gap-3 px-5 pt-1 pb-4">
        <H1>A conta do dia</H1>
        <p className="m-0 text-[15px] leading-snug text-sol-texto2">{rotuloDia(chegada, indice, dias[indice]?.label ?? "")} · {nomeCurto(dados.destino) || "Sua viagem"} · {e.pessoas.rotulo}</p>
        {paradas.length > 0 && (
          <div className={`${cartao} flex flex-col px-4 py-1.5`}>
            {paradas.map((i, n) => <Linha key={n} rotulo={i.nome} valor={valor(i)} />)}
          </div>
        )}
        <div className={`${cartao} flex flex-col px-4 py-1.5`}>
          {d.comida && <Linha rotulo="Comida" valor={faixa(d.comida)} />}
          {d.passeios && <Linha rotulo="Passeios e ingressos" valor={faixa(d.passeios)} />}
          <Linha rotulo={d.transporte ? "Total sem carro" : "Total do dia"} valor={valor(d.total)} forte />
          {d.transporte && <Linha rotulo={`Carro de aplicativo (${d.transporte.trechos} ${d.transporte.trechos === 1 ? "trecho" : "trechos"}, ${d.transporte.km.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km)`} valor={`+ ${faixa(d.transporte)}`} />}
          {d.transporte && d.totalComTransporte && <Linha rotulo="Total com carro" valor={faixa(d.totalComTransporte)} forte />}
        </div>
        {d.semPreco.length > 0 && <p className="m-0 text-[13px] leading-snug text-sol-texto2">Sem preço no roteiro (confira no local): {d.semPreco.join(", ")}.</p>}
        {e.deCarro && <p className="m-0 text-[13px] leading-snug text-sol-texto2">Você vai de carro: combustível, pedágio e estacionamento não entram nesta conta.</p>}
        <p className="m-0 text-[13px] leading-snug text-sol-texto2" data-aviso-estimativa>
          Valores {e.pessoas.rotulo}, pelo preço que a Sol encontrou ao montar o roteiro. É só uma estimativa, para você se planejar. Os preços mudam e a Sol não garante esses valores. Bebidas, compras, gorjetas e passeios opcionais não entram na conta.
        </p>
      </div>
    </div>
  );
}
