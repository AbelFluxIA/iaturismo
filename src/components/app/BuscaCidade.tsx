import { useEffect, useId, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { buscarCidades, type CidadeAchada } from "@/lib/geo";
import { UFS } from "@/lib/fotoLugar";

// Campo de destino com sugestões de cidades do Brasil enquanto digita ("Curit" → "Curitiba - PR").
// Sem datalist nativo: no iPhone ele brigava com a lista. A pessoa também pode seguir com o
// texto livre (país, bairro, lugar), como antes.

// A lista (lib/geo) só responde a partir de 3 letras; com menos, não há o que mostrar
const MIN_LETRAS = 3;

// Linha de apoio de cada sugestão, só com o que a lista entrega: o estado (lugar do Brasil) ou o país (fora dele)
function apoio(c: CidadeAchada): string | null {
  if (c.uf) return UFS[c.uf] ? `${UFS[c.uf]} · Brasil` : `${c.uf} · Brasil`;
  const resto = c.rotulo.startsWith(`${c.nome}, `) ? c.rotulo.slice(c.nome.length + 2).trim() : "";
  return resto || null;
}

export function BuscaCidade({ value, onChange, placeholder, className, autoFocus }: {
  value: string;
  onChange: (texto: string) => void;
  placeholder?: string;
  className: string;
  autoFocus?: boolean;
}) {
  const [sugestoes, setSugestoes] = useState<CidadeAchada[]>([]);
  const [aberto, setAberto] = useState(false);
  const [semResultado, setSemResultado] = useState(false);
  const escolhido = useRef<string | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const idLista = useId();

  useEffect(() => {
    if (!aberto || value.trim().length < MIN_LETRAS || value === escolhido.current) { setSugestoes([]); setSemResultado(false); return; }
    let cancelado = false;
    const t = window.setTimeout(() => {
      buscarCidades(value).then((lista) => { if (!cancelado) { setSugestoes(lista.filter((c) => c.rotulo !== value)); setSemResultado(lista.length === 0); } });
    }, 300);
    return () => { cancelado = true; window.clearTimeout(t); };
  }, [value, aberto]);

  const comLista = aberto && sugestoes.length > 0;
  const vazio = aberto && semResultado && sugestoes.length === 0 && value.trim().length >= MIN_LETRAS;

  return (
    <div ref={caixa} className="relative">
      <input
        className={className}
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        autoCorrect="off"
        autoFocus={autoFocus}
        role="combobox"
        aria-expanded={comLista}
        aria-controls={idLista}
        aria-autocomplete="list"
        onFocus={() => setAberto(true)}
        onBlur={(e) => { if (!caixa.current?.contains(e.relatedTarget as Node | null)) window.setTimeout(() => setAberto(false), 150); }}
        onChange={(e) => { escolhido.current = null; onChange(e.target.value); }}
      />
      {(comLista || vazio) && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1 p-1 flex flex-col rounded-[14px] bg-white border border-sol-linha shadow-[0_10px_24px_rgba(14,47,69,0.16)]">
          {comLista ? (
            <ul id={idLista} role="listbox" aria-label="Lugares encontrados" className="m-0 p-0 list-none flex flex-col">
              {sugestoes.map((c) => {
                const linha = apoio(c);
                return (
                  <li key={c.rotulo} role="none">
                    <button
                      type="button"
                      role="option"
                      aria-selected={false}
                      onMouseDown={(e) => e.preventDefault()}
                      onBlur={(e) => { if (!caixa.current?.contains(e.relatedTarget as Node | null)) setAberto(false); }}
                      onClick={() => { escolhido.current = c.rotulo; onChange(c.rotulo); setSugestoes([]); setAberto(false); }}
                      className="w-full flex items-center gap-2.5 min-h-[48px] px-2.5 py-1 rounded-[10px] text-left text-sol-fundo hover:bg-sol-painel"
                    >
                      <span aria-hidden className="flex-none w-[30px] h-[30px] rounded-full bg-sol-claro text-sol-claro-texto flex items-center justify-center"><MapPin size={16} /></span>
                      <span className="flex-1 min-w-0 flex flex-col [overflow-wrap:anywhere]">
                        <span className="text-[15px] font-bold leading-tight">{c.nome}</span>
                        {linha && <span className="text-xs text-sol-texto2">{linha}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p role="status" className="m-0 px-2.5 py-3 text-sm leading-snug text-sol-texto2">Nenhum lugar com esse nome na lista. Confira a grafia ou tente o nome do estado. Se preferir, siga com o nome como está.</p>
          )}
        </div>
      )}
    </div>
  );
}
