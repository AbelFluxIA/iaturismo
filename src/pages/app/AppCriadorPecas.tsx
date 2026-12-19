import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronRight, ExternalLink, X } from "lucide-react";
import { btnSecundario } from "@/components/app/ui";

// Peças das telas de publicar roteiro (RPU) e do criador (CRI), no formato do protótipo v2:
// interruptor, bloco de número, linha de navegação e linha de "aparece / não aparece".

// Aviso de uma tela: só é mostrado na tela em que nasceu (as telas são passos da mesma página, com ?tela=)
export interface AvisoTela { texto: string; tom: "info" | "erro" | "ok"; tela: string }

// Atributos data-* (usados nos testes) repassados ao elemento de verdade
type Dados = { [chave: `data-${string}`]: string | number | boolean | undefined };

export const rotuloPequeno = "mt-1 text-xs font-extrabold tracking-[0.04em] uppercase text-sol-texto2";
export const campo = "min-h-[48px] w-full min-w-0 box-border px-3.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] text-sol-fundo focus:outline-none focus:border-sol-mar";
export const nomeDoCampo = "text-[13px] font-bold";
export const ajuda = "text-xs leading-[1.45] text-sol-texto2";
// Ação que tira algo do ar: botão branco com o texto em vermelho
export const btnPerigo = `${btnSecundario} !text-sol-sos disabled:opacity-60`;
export const nota = "px-3.5 py-3 rounded-[14px] bg-sol-claro text-sol-claro-texto text-sm leading-[1.45]";

// Interruptor de sim/não (52 x 30), com a linha inteira tocável
export function Interruptor({ ligado, aoMudar, titulo, detalhe, desabilitado = false, ...dados }: {
  ligado: boolean; aoMudar: (ligado: boolean) => void; titulo: string; detalhe?: string; desabilitado?: boolean
} & Dados) {
  return (
    <button type="button" role="switch" aria-checked={ligado} aria-label={titulo} disabled={desabilitado} onClick={() => aoMudar(!ligado)} {...dados}
      className="flex items-center gap-3 min-h-[52px] w-full text-left bg-transparent text-sol-fundo disabled:opacity-60">
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className="text-[15px] font-bold [overflow-wrap:anywhere]">{titulo}</span>
        {detalhe && <span className="text-[13px] leading-snug text-sol-texto2 [overflow-wrap:anywhere]">{detalhe}</span>}
      </span>
      <span aria-hidden className={`relative flex-none w-[52px] h-[30px] rounded-full transition-colors ${ligado ? "bg-sol-mar" : "bg-sol-texto2/60"}`}>
        <span className={`absolute top-[3px] left-[3px] w-6 h-6 rounded-full bg-white transition-transform ${ligado ? "translate-x-[22px]" : ""}`} />
      </span>
    </button>
  );
}

// Bloco de número (22px/800) com a legenda embaixo
export function Numero({ valor, rotulo, ...dados }: { valor: number; rotulo: string } & Dados) {
  return (
    <div className="flex flex-col gap-0.5 min-w-0 px-3 py-2.5 rounded-[14px] bg-sol-painel" {...dados}>
      <span className="font-display text-[22px] leading-tight font-extrabold">{valor.toLocaleString("pt-BR")}</span>
      <span className="text-xs leading-snug text-sol-texto2 [overflow-wrap:anywhere]">{rotulo}</span>
    </div>
  );
}

// Linha de navegação (56 px): título e uma frase curta. Com "href", abre fora do app, em outra aba (só https).
export function LinhaNav({ to, href, titulo, detalhe, ...dados }: { to?: string; href?: string; titulo: string; detalhe?: string } & Dados) {
  const classe = "flex items-center gap-3 min-h-[56px] px-3.5 py-2 rounded-[14px] border border-sol-linha bg-white text-sol-fundo no-underline";
  const dentro = (
    <>
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className="text-[15px] font-bold [overflow-wrap:anywhere]">{titulo}</span>
        {detalhe && <span className="text-[13px] leading-snug text-sol-texto2 [overflow-wrap:anywhere]">{detalhe}</span>}
      </span>
      {href ? <ExternalLink size={18} className="flex-none text-sol-texto2" aria-hidden /> : <ChevronRight size={18} className="flex-none text-sol-texto2" aria-hidden />}
    </>
  );
  if (href) return <a href={href} target="_blank" rel="noopener noreferrer" className={classe} {...dados}>{dentro}</a>;
  return <Link to={to ?? "/app"} className={classe} {...dados}>{dentro}</Link>;
}

// Linha das listas "Vai aparecer" (marca verde) e "Não vai aparecer" (marca vermelha)
export function LinhaMarca({ aparece, children }: { aparece: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5 min-h-[36px] text-sm leading-[1.45]">
      <span aria-hidden className={`flex-none flex items-center justify-center w-[22px] h-[22px] mt-px rounded-full ${aparece ? "bg-sol-ok-claro text-sol-ok-texto" : "bg-sol-sos-claro text-sol-sos"}`}>
        {aparece ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}
      </span>
      <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </li>
  );
}

// Só endereço https abre fora do app
export const soHttps = (url: string | null | undefined): string | null => (typeof url === "string" && /^https:\/\//i.test(url.trim()) ? url.trim() : null);
