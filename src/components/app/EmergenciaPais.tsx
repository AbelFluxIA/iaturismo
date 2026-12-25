import { useState } from "react";
import { Phone } from "lucide-react";
import {
  AVISO_CONFERIR, AVISO_SEM_NUMERO, PLANTAO_CONSULAR, buscarPaises, fonteDoPais, nomeDoPais, numerosDoPais, paisPorCodigo, situacaoDoPais,
} from "@/lib/emergencia";

// Peças dos números de emergência fora do Brasil (RA-SEG-05), usadas no SOS, na Segurança e em "Telefones úteis" do roteiro.
// Os números vêm da tabela que fica dentro do app (src/lib/emergencia.ts): aparecem sem internet.
// tom "sos": botões escuros das telas do SOS; tom "cartao": cartões brancos das outras telas.

type Tom = "sos" | "cartao";

const nota = "m-0 px-3.5 py-2.5 rounded-[14px] bg-sol-atencao text-sol-atencao-texto border border-sol-atencao-borda text-sm leading-[1.45]";
const ligarSos = "flex items-center justify-between gap-3 min-h-[56px] px-[18px] rounded-2xl bg-sol-fundo text-white text-base font-bold no-underline";
const ligarCartao = "flex items-center gap-2.5 min-h-[56px] px-3.5 rounded-2xl bg-white border border-sol-linha text-sol-fundo no-underline";

// Números de um país, pelo código. Para o Brasil a tela usa o bloco de sempre (190, 192, 193 e 199, fonte Anatel), não este.
export function NumerosDoPais({ iso, tom = "cartao" }: { iso: string; tom?: Tom }) {
  const pais = paisPorCodigo(iso);
  const linhas = pais ? numerosDoPais(pais) : [];
  // País sem número na tabela, ou fora dela (critério 9): avisa, e nunca mostra os números do Brasil
  if (!pais || linhas.length === 0) {
    return <p role="note" className={nota}><strong>{AVISO_SEM_NUMERO}.</strong> Peça ajuda no hotel ou a alguém do local.</p>;
  }
  const fonte = fonteDoPais(pais);
  return (
    <div className="flex flex-col gap-2">
      {situacaoDoPais(pais) === "conferir" && (
        <p role="note" className={nota}><strong>{AVISO_CONFERIR}.</strong> As fontes não confirmam todos os números deste país.</p>
      )}
      <div className={tom === "sos" ? "flex flex-col gap-2.5" : linhas.length === 1 ? "grid grid-cols-1" : "grid grid-cols-2 gap-2"}>
        {linhas.map((l) => tom === "sos" ? (
          <a key={l.numero} href={`tel:${l.numero}`} aria-label={`Ligar para ${l.rotulo}: ${l.numero}`} className={ligarSos}>
            <span className="flex items-center gap-2 min-w-0"><Phone size={18} aria-hidden className="flex-none" /> <span className="leading-tight">{l.rotulo}</span></span>
            <span className="flex-none font-display font-extrabold text-[26px] leading-none">{l.numero}</span>
          </a>
        ) : (
          <a key={l.numero} href={`tel:${l.numero}`} aria-label={`Ligar para ${l.rotulo}: ${l.numero}`} className={ligarCartao}>
            <Phone size={18} aria-hidden className="flex-none text-sol-sos" />
            <span className="flex flex-col gap-0.5 py-1.5"><span className="font-display font-extrabold text-lg leading-none">{l.numero}</span><span className="text-xs leading-tight text-sol-texto2">{l.rotulo}</span></span>
          </a>
        ))}
      </div>
      {(pais.obs || pais.limitada) && (
        <p className="m-0 text-sm leading-snug text-sol-fundo">
          {pais.obs ? `${pais.obs}. ` : ""}{pais.limitada ? "O atendimento de emergência neste país é limitado." : ""}
        </p>
      )}
      <p className="m-0 text-[13px] leading-snug text-sol-texto2">
        Fonte:{" "}
        {fonte.url
          ? <a href={fonte.url} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline">{fonte.nome}</a>
          : fonte.nome}
        . A Sol é um aplicativo privado, não é órgão do governo.
      </p>
    </div>
  );
}

// "Apoio a brasileiros": plantão consular do Itamaraty, só fora do Brasil (critério 12). O número fica em PLANTAO_CONSULAR.
export function ApoioBrasileiros() {
  if (!PLANTAO_CONSULAR.mostrar) return null;
  return (
    <>
      <a href={PLANTAO_CONSULAR.ligar} className="flex items-center justify-between gap-2.5 min-h-[52px] px-4 py-1.5 rounded-[14px] bg-white border-[1.5px] border-sol-fundo text-sol-fundo no-underline">
        <span className="flex flex-col"><strong className="text-[15px]">Apoio a brasileiros</strong><span className="text-[13px] text-sol-texto2">Plantão do Itamaraty</span></span>
        <strong className="text-[15px] whitespace-nowrap">{PLANTAO_CONSULAR.numero}</strong>
      </a>
      <p className="m-0 text-[13px] leading-snug text-sol-texto2" data-apoio-a-brasileiros>
        Só para emergência grave com brasileiro fora do Brasil (risco à vida ou à segurança), fora do horário comercial. Não substitui a polícia nem a ambulância do país. No horário comercial, procure o{" "}
        <a href={PLANTAO_CONSULAR.consulados} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline">consulado do Brasil no país</a>. Fonte:{" "}
        <a href={PLANTAO_CONSULAR.fonte} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline">Itamaraty (gov.br/mre)</a>.
      </p>
    </>
  );
}

// Escolher o país pelo nome (tela "Mudar país" do protótipo). Os atalhos aparecem antes de a pessoa digitar.
export function EscolherPais({ aoEscolher, aoFechar, atalhos = [], rotulo = "País" }: { aoEscolher: (iso: string) => void; aoFechar?: () => void; atalhos?: string[]; rotulo?: string }) {
  const [texto, setTexto] = useState("");
  const achados = buscarPaises(texto, 6);
  const lista = texto.trim() ? achados.map((p) => p.iso) : atalhos;
  const item = "flex items-center min-h-[48px] px-3.5 border-0 border-b border-sol-linha bg-white text-sol-fundo text-[15px] font-semibold text-left last:border-b-0";
  return (
    <div className="flex flex-col gap-2 p-3.5 rounded-2xl bg-white border border-sol-linha">
      <label className="flex flex-col gap-1">
        <span className="text-[13px] font-bold">{rotulo}</span>
        <input
          type="text"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Digite o nome do país"
          autoComplete="off"
          className="h-12 px-3.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-base focus:outline-none focus:border-sol-mar"
        />
      </label>
      {lista.length > 0 && (
        <div className="flex flex-col rounded-xl border border-sol-linha overflow-hidden">
          {lista.map((iso) => (
            <button key={iso} type="button" onClick={() => aoEscolher(iso)} className={item}>{nomeDoPais(iso)}</button>
          ))}
        </div>
      )}
      {texto.trim() && achados.length === 0 && <span role="status" className="text-sm leading-[1.45] text-sol-texto2">Nenhum país com esse nome.</span>}
      <p className="m-0 text-xs leading-[1.45] text-sol-texto2">Os números ficam no celular e aparecem sem internet.</p>
      {aoFechar && <button type="button" onClick={aoFechar} className="flex items-center justify-center min-h-[44px] text-sm font-bold text-sol-mar">Cancelar</button>}
    </div>
  );
}
