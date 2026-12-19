import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { cartao } from "@/components/app/ui";

// Estimativa de gasto calculada pelo servidor a partir do próprio roteiro (custo de cada parada e trechos de carro).
// É sempre uma estimativa: o aviso aparece junto, sem precisar abrir nada.
export interface Faixa { min: number; max: number }
export interface EstimativaDia {
  dia: number;
  comida: Faixa | null;
  passeios: Faixa | null;
  transporte: (Faixa & { km: number; trechos: number }) | null;
  total: Faixa;
  totalComTransporte: Faixa | null;
  itens: { nome: string; tipo: "comida" | "passeio" | "transporte"; min: number; max: number; porPessoa: boolean }[];
  semPreco: string[];
}
export interface Estimativa {
  pessoas: { adultos: number; criancas: number; informado: boolean; rotulo: string };
  deCarro: boolean;
  dias: EstimativaDia[];
  total: Faixa;
  totalComTransporte: Faixa | null;
  aviso: string;
}

// Só aceita o formato esperado: resposta de servidor antigo (sem o campo) vira "sem estimativa"
export function lerEstimativa(d: unknown): Estimativa | null {
  const e = d as Estimativa | null;
  if (!e || typeof e !== "object" || !Array.isArray(e.dias) || !e.pessoas || typeof e.aviso !== "string" || !e.total) return null;
  return e.dias.every((x) => x && x.total && typeof x.total.min === "number" && Array.isArray(x.itens) && Array.isArray(x.semPreco)) ? e : null;
}

export const reais = (n: number) => `R$ ${Math.round(n).toLocaleString("pt-BR")}`;
export const faixa = (f: Faixa) => (f.min === f.max ? `cerca de ${reais(f.max)}` : `${reais(f.min)} a ${reais(f.max)}`);
const km = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km`;

// Cartão da estimativa (protótipo: raio 16, padding 14 × 16, espaço 8) e o cabeçalho "título + ESTIMATIVA"
const caixa = `${cartao} flex flex-col gap-2 px-4 py-3.5`;
const nota = "m-0 text-xs leading-[1.4] text-sol-texto2";
const linkDaConta = "self-start flex items-center gap-1 min-h-[44px] text-sm font-bold text-sol-mar no-underline";

function Cabecalho({ titulo }: { titulo: string }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h3 className="flex-1 min-w-0 m-0 text-base font-bold leading-tight">{titulo}</h3>
      <span className="flex-none text-xs font-extrabold tracking-[0.04em] uppercase text-sol-texto2">Estimativa</span>
    </div>
  );
}

// Linha "o que é · quanto" da grade de 2 colunas
function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <>
      <dt className="min-w-0">{rotulo}</dt>
      <dd className="m-0 font-bold text-right">{valor}</dd>
    </>
  );
}

// contaEm: endereço da tela "A conta do dia" (protótipo v2). Sem ele, a conta abre aqui mesmo.
export function EstimativaDoDia({ estimativa, indice, contaEm }: { estimativa: Estimativa | null | undefined; indice: number; contaEm?: string }) {
  const [aberta, setAberta] = useState(false);
  const d = estimativa?.dias[indice];
  if (!estimativa || !d) return null;
  const semGasto = d.total.max === 0;
  return (
    <section aria-label="Estimativa de gasto do dia" data-estimativa-dia={d.dia} className={caixa}>
      <Cabecalho titulo="Quanto pode custar este dia" />
      {semGasto ? (
        <p className="m-0 text-sm leading-snug">As paradas deste dia não têm custo de entrada. Leve dinheiro para o que você consumir.</p>
      ) : (
        <p className="m-0 flex flex-wrap items-baseline gap-x-2">
          <span className="font-display font-extrabold text-[22px] leading-tight">{faixa(d.total)}</span>
          <span className="text-sm font-semibold text-sol-texto2">{estimativa.pessoas.rotulo}</span>
        </p>
      )}
      {(d.comida || d.passeios || d.transporte) && (
        <dl className="m-0 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5 text-sm leading-snug">
          {d.comida && <Linha rotulo="Comida" valor={faixa(d.comida)} />}
          {d.passeios && <Linha rotulo="Passeios e ingressos" valor={faixa(d.passeios)} />}
          {d.transporte && <Linha rotulo="Carro de aplicativo, se usar" valor={`+ ${faixa(d.transporte)}`} />}
        </dl>
      )}
      {d.totalComTransporte && !semGasto && (
        <p className="m-0 text-sm leading-snug">Com o carro de aplicativo: <strong>{faixa(d.totalComTransporte)}</strong></p>
      )}
      {estimativa.deCarro && <p className={nota}>Você vai de carro: combustível, pedágio e estacionamento não entram nesta conta.</p>}
      {d.semPreco.length > 0 && <p className={`${nota} break-words`}>Sem preço no roteiro (confira no local): {d.semPreco.join(", ")}.</p>}
      <p className={nota}>
        {d.transporte && `Carro de aplicativo: ${km(d.transporte.km)} em ${d.transporte.trechos} ${d.transporte.trechos === 1 ? "trecho" : "trechos"}; muda com o horário e a procura. `}
        <span data-aviso-estimativa>{estimativa.aviso}</span>
      </p>
      {d.itens.length > 0 && contaEm && (
        <Link to={contaEm} data-ver-a-conta className={linkDaConta}>Ver a conta</Link>
      )}
      {d.itens.length > 0 && !contaEm && (
        <>
          <button type="button" aria-expanded={aberta} onClick={() => setAberta((v) => !v)} className={linkDaConta}>
            {aberta ? "Esconder a conta" : "Ver a conta"} <ChevronDown size={16} className={aberta ? "rotate-180" : ""} aria-hidden />
          </button>
          {aberta && (
            <ul className="m-0 p-0 list-none flex flex-col gap-1.5 text-[13px]">
              {d.itens.map((i, n) => (
                <li key={n} className="flex items-start gap-2">
                  <span className="flex-1 min-w-0 break-words">{i.nome}</span>
                  <span className="flex-none font-semibold">{faixa(i)}</span>
                </li>
              ))}
              {(estimativa.pessoas.criancas > 0 || estimativa.pessoas.informado) && (
                <li className="text-xs text-sol-texto2">
                  Valores já {estimativa.pessoas.rotulo}{estimativa.pessoas.criancas > 0 ? ", com criança contando meia" : ""}.
                </li>
              )}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

// Resumo da viagem inteira (aba Informações do roteiro)
export function EstimativaDaViagem({ estimativa }: { estimativa: Estimativa | null | undefined }) {
  if (!estimativa || estimativa.total.max === 0) return null;
  const n = estimativa.dias.length; // o servidor manda uma linha por dia do roteiro
  const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const rotulo = typeof estimativa.pessoas.rotulo === "string" ? estimativa.pessoas.rotulo : ""; // "para 1 pessoa", "por pessoa"...
  const soma = n === 1 ? "no dia do roteiro" : `somando os ${n} dias`;
  return (
    <section aria-label="Estimativa de gasto da viagem" data-estimativa-viagem className={caixa}>
      <Cabecalho titulo="Quanto pode custar a viagem" />
      <p className="m-0 font-display font-extrabold text-[22px] leading-tight">{faixa(estimativa.total)}</p>
      <p className="m-0 text-sm leading-snug">{maiuscula(rotulo ? `${rotulo}, ${soma}` : soma)}. Comida, passeios e ingressos do roteiro; hospedagem e passagens não entram.</p>
      {estimativa.totalComTransporte && <p className="m-0 text-sm font-bold leading-snug">Com carro de aplicativo nos trechos de carro: {faixa(estimativa.totalComTransporte)}</p>}
      <p className={nota}>O detalhe de cada dia está em Dia a dia. {estimativa.aviso}</p>
    </section>
  );
}
