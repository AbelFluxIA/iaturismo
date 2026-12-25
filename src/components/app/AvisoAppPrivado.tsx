import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ExternalLink, Info, Landmark } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { FONTES_OFICIAIS } from "@/lib/fontesOficiais";

// Aviso de que a Sol é um app privado, com os links das fontes oficiais (RA-PRI-13 e RA-ALE-09).
// É exigência do Google Play, que recusou o app em 17/12/2026 porque o aviso ficava escondido.
// Por isso ele aparece igual no navegador e nos apps das lojas: nunca atrás de `ehNativo`.
//
// Formato de 25/12/2026 (D-645): a LINHA "App privado, não é órgão do governo" (LinhaAppPrivado),
// que fica no detalhe de cada alerta, junto da fonte, e no Perfil, logo abaixo do nome. O toque
// abre um painel na parte de baixo da tela com o texto e os 4 links.
// O BLOCO antigo (export default) continua aqui só para as telas que ainda o usam.

// ─── Linha + painel (formato novo) ───────────────────────────────────────────

// Painel de baixo: fecha em "Entendi", no toque fora dele e na tecla Esc. Vai direto no <body>
// para cobrir a barra de abas e não ficar dentro da região "alert" de um aviso.
function PainelAppPrivado({ publico, aoFechar }: { publico: boolean; aoFechar: () => void }) {
  const caixa = useRef<HTMLDivElement>(null);
  const entendi = useRef<HTMLButtonElement>(null);
  const fechar = useRef(aoFechar);
  fechar.current = aoFechar;
  const idTitulo = useId();
  const idTexto = useId();
  const { pathname } = useLocation();

  useEffect(() => {
    // Guarda quem tinha o foco, para devolver ao fechar; o foco entra em "Entendi"
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    entendi.current?.focus();
    const rolagem = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); fechar.current(); return; }
      if (e.key !== "Tab") return;
      // O Tab dá a volta dentro do painel
      const itens = caixa.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
      if (!itens?.length) return;
      const primeiro = itens[0];
      const ultimo = itens[itens.length - 1];
      const fora = !caixa.current?.contains(document.activeElement);
      if (e.shiftKey && (fora || document.activeElement === primeiro)) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && (fora || document.activeElement === ultimo)) { e.preventDefault(); primeiro.focus(); }
    };
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("keydown", tecla);
      document.body.style.overflow = rolagem;
      antes?.focus();
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-sol-fundo/45 font-corpo" onClick={(e) => { e.stopPropagation(); aoFechar(); }}>
      <div
        ref={caixa}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        aria-describedby={idTexto}
        data-painel-app-privado
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] max-h-[90vh] overflow-y-auto flex flex-col gap-3 px-5 pt-5 pb-[max(24px,env(safe-area-inset-bottom))] rounded-t-[20px] sm:rounded-[20px] bg-white text-sol-fundo text-left"
      >
        <h2 id={idTitulo} className="m-0 font-display font-extrabold text-[21px] leading-[1.2]">A Sol não é um órgão do governo</h2>
        <p id={idTexto} className="m-0 text-[15px] leading-[1.45]">
          É um aplicativo privado. Não é um órgão do governo e não representa nenhum órgão público. Os alertas e os telefones de emergência vêm destas fontes oficiais:
        </p>
        <ul className="m-0 p-0 list-none flex flex-col rounded-[14px] border border-sol-linha overflow-hidden">
          {FONTES_OFICIAIS.map((f) => (
            <li key={f.url} className="border-b border-[#EEF1F4] last:border-b-0">
              <a href={f.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 min-h-[54px] px-3.5 py-1 text-sol-fundo no-underline">
                <span className="flex-1 min-w-0 flex flex-col">
                  <span className="text-[15px] font-bold">{f.nome}</span>
                  <span className="text-[13px] text-sol-texto2 break-words">{f.assunto} · <span className="text-sol-mar underline">{f.endereco}</span></span>
                </span>
                <ExternalLink size={18} className="flex-none text-sol-mar" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
        <div className="grid grid-cols-2 gap-2">
          {/* A tela "Fontes oficiais" volta para onde a pessoa estava (o Início, quando o painel abriu de um alerta) */}
          <Link
            to={publico ? "/fontes-oficiais" : "/app/fontes"}
            state={publico ? undefined : { de: pathname }}
            onClick={aoFechar}
            className="flex items-center justify-center min-h-[48px] px-3 rounded-[14px] border-[1.5px] border-sol-borda bg-white text-[15px] font-bold text-sol-fundo text-center no-underline"
          >
            Saber mais
          </Link>
          <button ref={entendi} type="button" onClick={aoFechar} className="flex items-center justify-center min-h-[48px] px-3 rounded-[14px] border-0 bg-sol-mar text-[15px] font-bold text-white text-center">
            Entendi
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// A linha. Não tem como fechar nem esconder: quem decide onde ela aparece é a tela.
//   publico: tela vista sem login (o "Saber mais" abre a página pública de fontes)
//   herdarCor: usa a cor do texto em volta (dentro do cartão colorido de um alerta)
export function LinhaAppPrivado({ publico = false, herdarCor = false, className = "" }: { publico?: boolean; herdarCor?: boolean; className?: string }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button
        type="button"
        data-aviso-app-privado="linha"
        aria-haspopup="dialog"
        aria-expanded={aberto}
        onClick={() => setAberto(true)}
        className={`self-start flex items-center gap-1.5 min-h-[44px] p-0 border-0 bg-transparent text-left text-sm font-semibold ${herdarCor ? "text-inherit" : "text-sol-texto2"} ${className}`}
      >
        <Info size={16} className="flex-none" aria-hidden />
        <span className="underline underline-offset-[3px]">App privado, não é órgão do governo</span>
      </button>
      {aberto && <PainelAppPrivado publico={publico} aoFechar={() => setAberto(false)} />}
    </>
  );
}

// ─── Bloco antigo ────────────────────────────────────────────────────────────
// Sai das telas na mesma versão em que a linha entra (D-652). Enquanto uma tela ainda importar
// este bloco, ele continua funcionando.
//   publico: a tela é vista sem login (o "ver todas" abre a página pública)
//   curto: só a frase e os endereços, sem o título (Início)
export default function AvisoAppPrivado({ publico = false, curto = false }: { publico?: boolean; curto?: boolean }) {
  return (
    <section aria-label="Aviso: a Sol é um aplicativo privado" data-aviso-app-privado className="flex flex-col gap-2 p-3.5 rounded-2xl bg-white border-[1.5px] border-sol-mar/40 text-sol-fundo">
      <div className="flex items-start gap-2.5">
        <Landmark size={20} className="flex-none mt-0.5 text-sol-mar" aria-hidden />
        <p className="m-0 text-sm leading-snug">
          <strong>A Sol é um aplicativo privado. Não é um órgão do governo, não representa nenhum órgão público e não tem vínculo com eles.</strong>
          {!curto && <> Os alertas de tempo e os telefones de emergência que aparecem aqui vêm de fontes oficiais. Toque para abrir a fonte original:</>}
          {curto && <> Fontes oficiais dos alertas e dos telefones de emergência:</>}
        </p>
      </div>
      <ul className="m-0 p-0 list-none flex flex-col">
        {FONTES_OFICIAIS.map((f) => (
          <li key={f.url}>
            <a href={f.url} target="_blank" rel="noopener noreferrer" className="min-h-[44px] flex items-center gap-1.5 text-[13px] leading-tight text-sol-mar">
              <ExternalLink size={14} className="flex-none" aria-hidden />
              <span className="min-w-0 break-words"><span className="font-bold text-sol-fundo">{f.nome} ({f.assunto.charAt(0).toLowerCase() + f.assunto.slice(1)}):</span> <span className="font-bold underline">{f.endereco}</span></span>
            </a>
          </li>
        ))}
      </ul>
      <Link to={publico ? "/fontes-oficiais" : "/app/fontes"} className="self-start min-h-[44px] flex items-center text-[13px] font-bold text-sol-mar underline">Ver o que vem de cada fonte</Link>
    </section>
  );
}
