import { useState } from "react";
import { Link } from "react-router-dom";
import { Car, ChevronDown, ChevronRight, Ticket, Utensils, Wallet } from "lucide-react";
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

function Linha({ Icone, rotulo, valor, detalhe }: { Icone: typeof Car; rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <Icone size={18} className="flex-none mt-0.5 text-sol-mar" aria-hidden />
      <span className="flex-1 min-w-0 flex flex-col">
        <span className="text-[14px] font-semibold leading-snug">{rotulo}</span>
        {detalhe && <span className="text-xs leading-snug text-sol-texto2">{detalhe}</span>}
      </span>
      <span className="flex-none text-[14px] font-extrabold text-right">{valor}</span>
    </div>
  );
}

// contaEm: endereço da tela "A conta do dia" (protótipo v2). Sem ele, a conta abre aqui mesmo.
export function EstimativaDoDia({ estimativa, indice, contaEm }: { estimativa: Estimativa | null | undefined; indice: number; contaEm?: string }) {
  const [aberta, setAberta] = useState(false);
  const d = estimativa?.dias[indice];
  if (!estimativa || !d) return null;
  const semGasto = d.total.max === 0;
  return (
    <section aria-label="Estimativa de gasto do dia" data-estimativa-dia={d.dia} className={`${cartao} flex flex-col gap-2.5 p-3.5`}>
      <div className="flex items-center gap-2">
        <Wallet size={18} className="flex-none" aria-hidden />
        <h3 className="flex-1 m-0 text-[15px] font-extrabold leading-tight">Quanto pode custar este dia</h3>
        <span className="flex-none px-2 py-0.5 rounded-full bg-sol-atencao text-sol-atencao-texto text-xs font-extrabold uppercase tracking-wide">Estimativa</span>
      </div>
      {semGasto ? (
        <p className="m-0 text-[14px] leading-snug">As paradas deste dia não têm custo de entrada. Leve dinheiro para o que você consumir.</p>
      ) : (
        <p className="m-0 flex flex-wrap items-baseline gap-x-2">
          <span className="font-display font-extrabold text-[22px] leading-tight">{faixa(d.total)}</span>
          <span className="text-[13px] text-sol-texto2">{estimativa.pessoas.rotulo}</span>
        </p>
      )}
      {d.comida && <Linha Icone={Utensils} rotulo="Comida" valor={faixa(d.comida)} />}
      {d.passeios && <Linha Icone={Ticket} rotulo="Passeios e ingressos" valor={faixa(d.passeios)} />}
      {d.transporte && (
        <Linha Icone={Car} rotulo="Carro de aplicativo, se usar" valor={`+ ${faixa(d.transporte)}`}
          detalhe={`${km(d.transporte.km)} de carro em ${d.transporte.trechos} ${d.transporte.trechos === 1 ? "trecho" : "trechos"} · muda com o horário e a procura`} />
      )}
      {d.totalComTransporte && !semGasto && (
        <p className="m-0 text-[13px] leading-snug">Com o carro de aplicativo: <strong>{faixa(d.totalComTransporte)}</strong></p>
      )}
      {estimativa.deCarro && <p className="m-0 text-xs leading-snug text-sol-texto2">Você vai de carro: combustível, pedágio e estacionamento não entram nesta conta.</p>}
      {d.semPreco.length > 0 && <p className="m-0 text-xs leading-snug text-sol-texto2">Sem preço no roteiro (confira no local): {d.semPreco.join(", ")}.</p>}
      {d.itens.length > 0 && contaEm && (
        <Link to={contaEm} data-ver-a-conta className="self-start flex items-center gap-1 min-h-[44px] text-[13px] font-bold text-sol-mar no-underline">Ver a conta <ChevronRight size={16} aria-hidden /></Link>
      )}
      {d.itens.length > 0 && !contaEm && (
        <>
          <button type="button" aria-expanded={aberta} onClick={() => setAberta((v) => !v)} className="self-start flex items-center gap-1 min-h-[36px] text-[13px] font-bold text-sol-mar">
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
      <p className="m-0 pt-2 border-t border-sol-linha text-xs leading-snug text-sol-texto2" data-aviso-estimativa>{estimativa.aviso}</p>
    </section>
  );
}

// Resumo da viagem inteira (aba Info do roteiro)
export function EstimativaDaViagem({ estimativa }: { estimativa: Estimativa | null | undefined }) {
  if (!estimativa || estimativa.total.max === 0) return null;
  return (
    <section aria-label="Estimativa de gasto da viagem" data-estimativa-viagem className={`${cartao} flex flex-col gap-1.5 p-3.5`}>
      <div className="flex items-center gap-2">
        <Wallet size={18} className="flex-none" aria-hidden />
        <h3 className="flex-1 m-0 text-[15px] font-extrabold leading-tight">Quanto pode custar a viagem</h3>
        <span className="flex-none px-2 py-0.5 rounded-full bg-sol-atencao text-sol-atencao-texto text-xs font-extrabold uppercase tracking-wide">Estimativa</span>
      </div>
      <p className="m-0 flex flex-wrap items-baseline gap-x-2">
        <span className="font-display font-extrabold text-[22px] leading-tight">{faixa(estimativa.total)}</span>
        <span className="text-[13px] text-sol-texto2">{estimativa.pessoas.rotulo}, somando os dias do roteiro</span>
      </p>
      <p className="m-0 text-[13px] leading-snug">Comida, passeios e ingressos do roteiro. Hospedagem e passagens não entram.</p>
      {estimativa.totalComTransporte && <p className="m-0 text-[13px] leading-snug">Com carro de aplicativo nos trechos de carro: <strong>{faixa(estimativa.totalComTransporte)}</strong></p>}
      <p className="m-0 text-xs leading-snug text-sol-texto2">O detalhe de cada dia está na aba Dias. {estimativa.aviso}</p>
    </section>
  );
}
