import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { Aviso, LinhaValor, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { urlSegura } from "@/lib/utils";
import { consultadoQuando, diaDaSemana, preco, rotaAdicionarVoo, vooDaOpcao, type LinkDeCompra, type Opcao } from "@/lib/voos";

// V2 · VOO: "Você vai sair da Sol". Aparece antes de abrir o site do parceiro. O site só abre quando a
// pessoa toca em "Continuar" (um link de verdade, em outra aba), com o endereço que o servidor devolveu.
// Depois de sair, a mesma camada pergunta se a pessoa quer adicionar o voo à viagem: a tela "Adicionar voo"
// abre preenchida e nada é salvo sem ela conferir.

export default function VooSaindo({ link, opcao, consultadoEm, viagemId, aoFechar }: {
  link: LinkDeCompra;
  opcao: Opcao;
  consultadoEm?: string | null;
  viagemId?: number | null;
  aoFechar: () => void;
}) {
  const [saiu, setSaiu] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);

  useEffect(() => { titulo.current?.focus(); }, [saiu]);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") aoFechar(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aoFechar]);

  const seguro = urlSegura(link.url);
  const url = seguro && /^https:\/\//i.test(seguro) ? seguro : null;
  if (!url) return null;

  const parceiro = (link.parceiro ?? "").trim();
  // Link que vale só para um dos trechos de uma passagem de ida e volta
  const soUm = !!opcao.volta && Array.isArray(link.trechos) && link.trechos.length === 1 ? link.trechos[0] : null;
  const trecho = soUm === "volta" && opcao.volta ? opcao.volta : opcao.ida;
  const oferta = [
    opcao.mista && !soUm ? "Companhias diferentes" : trecho.companhia,
    `${trecho.origem} → ${trecho.destino}`,
    diaDaSemana(trecho.partida),
    soUm ? `só a ${soUm}` : opcao.volta ? `volta ${diaDaSemana(opcao.volta.partida)}` : null,
  ].filter(Boolean).join(" · ");
  // Sem preço no link, vale o preço da opção inteira; para um trecho só, a Sol não sabe o preço
  const valor = typeof link.preco === "number" ? preco(link.preco, link.moeda ?? opcao.moeda) : soUm ? "" : preco(opcao.preco, opcao.moeda);
  const quando = consultadoQuando(consultadoEm);
  const variosVoos = !!opcao.volta || (opcao.ida.segmentos ?? []).length > 1;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-labelledby="voo-saindo-titulo" data-voo-saindo={saiu ? "voltou" : "saindo"} className="fixed inset-0 z-[90] overflow-y-auto bg-sol-areia text-sol-fundo font-corpo">
      <div className="w-full max-w-[480px] mx-auto flex flex-col">
        <div className="flex items-center gap-1 px-4 pt-[max(24px,env(safe-area-inset-top))] pb-1.5">
          <button type="button" aria-label="Voltar" onClick={aoFechar} className="flex-none flex items-center justify-center w-12 h-12 -ml-2 text-sol-fundo"><ChevronLeft size={24} /></button>
          <div className="flex-1 min-w-0 flex flex-col">
            <span className="text-xs font-semibold text-sol-texto2">Voos</span>
            <span className="font-display font-extrabold text-[21px] leading-[1.15] tracking-[-0.01em]">Passagem</span>
          </div>
        </div>

        {!saiu ? (
          <div className="flex flex-col gap-3 px-5 pt-1 pb-[max(20px,env(safe-area-inset-bottom))]">
            <h2 id="voo-saindo-titulo" ref={titulo} tabIndex={-1} className="m-0 mt-1 font-display font-extrabold text-[24px] leading-[1.15] focus:outline-none">Você vai sair da Sol</h2>
            <p className="m-0 text-[15px] leading-[1.45] [overflow-wrap:anywhere]">
              {parceiro ? <>A compra é com <strong>{parceiro}</strong>, no site ou no app dele.</> : "A compra é no site do parceiro."}{" "}
              A Sol não vende nem emite passagem e não recebe seus dados de pagamento.
            </p>
            <div className={`${cartao} flex flex-col px-4 py-1.5`}>
              <LinhaValor rotulo="Oferta">{oferta}</LinhaValor>
              {link.tarifa && <LinhaValor rotulo="Tarifa">{link.tarifa}</LinhaValor>}
              {valor && <LinhaValor rotulo="Preço">a partir de {valor}</LinhaValor>}
              {quando && <LinhaValor rotulo="Consultado">{quando}</LinhaValor>}
            </div>
            <div className="grid grid-cols-2 gap-2 mt-1">
              <button type="button" data-voo-saindo-voltar onClick={aoFechar} className={btnSecundario}>Voltar</button>
              <a data-link-de-compra href={url} target="_blank" rel="noopener noreferrer" onClick={() => setSaiu(true)}
                aria-label={`Continuar para o site${parceiro ? ` de ${parceiro}` : ""} (abre fora do app)`} className={`${btnPrimario} no-underline`}>
                Continuar
              </a>
            </div>
            <Aviso>Quando você voltar, a Sol pergunta se quer adicionar o voo à viagem.</Aviso>
          </div>
        ) : (
          <div className="flex flex-col gap-3 px-5 pt-1 pb-[max(20px,env(safe-area-inset-bottom))]">
            <h2 id="voo-saindo-titulo" ref={titulo} tabIndex={-1} className="m-0 mt-1 font-display font-extrabold text-[24px] leading-[1.15] focus:outline-none">Comprou a passagem?</h2>
            <p className="m-0 text-[15px] leading-[1.45]">
              Se comprou, adicione o voo à viagem. A Sol preenche o que já sabe e você confere antes de salvar.
              {variosVoos ? " Esta passagem tem mais de um voo: adicione um de cada vez." : ""}
            </p>
            <div className="flex flex-col gap-2 mt-1">
              <Link data-adicionar-este-voo to={rotaAdicionarVoo({ viagemId, ...vooDaOpcao(opcao, link.trechos) })} className={`${btnPrimario} no-underline`}>Adicionar este voo à viagem</Link>
              <button type="button" data-voo-saindo-voltar onClick={aoFechar} className={btnSecundario}>Agora não</button>
            </div>
            <a data-link-de-compra href={url} target="_blank" rel="noopener noreferrer" className="self-start inline-flex items-center min-h-[44px] text-[13px] font-bold text-sol-mar underline [overflow-wrap:anywhere]">
              Abrir o site{parceiro ? ` de ${parceiro}` : ""} de novo
            </a>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
