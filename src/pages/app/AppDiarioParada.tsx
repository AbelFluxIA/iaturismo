import { Check } from "lucide-react";
import { Aviso, TopBar, btnPrimario } from "@/components/app/ui";
import { rotuloPequeno, type AvisoDiario, type Diario, type Parada } from "@/pages/app/AppDiarioComum";

// V2 · Diário: tela de uma parada (protótipo V2_DiarioParada). A nota curta e as fotos que aparecem ou não
// no diário. É um passo da mesma página (/app/v2/diario/:id?tela=parada&p=...): os dados e o "salvar"
// vêm de AppDiario, que guarda o diário inteiro de uma vez.
export const LIMITE_DA_NOTA = 300;

export default function DiarioParada({ d, parada, quando, nota, ocultas, mudou, ocupado, aviso, aoMudarNota, aoAlternarFoto, aoSalvar, voltar }: {
  d: Diario
  parada: Parada
  quando: string // "Domingo, 04/10 · 09:00"
  nota: string
  ocultas: Set<string>
  mudou: boolean
  ocupado: boolean
  aviso: AvisoDiario | null
  aoMudarNota: (texto: string) => void
  aoAlternarFoto: (url: string) => void
  aoSalvar: () => void
  voltar: () => void
}) {
  return (
    <div className="flex flex-col">
      <TopBar title={parada.nome} step={d.destino ? `Diário · ${d.destino}` : "Diário"} aoVoltar={voltar} />
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4" data-diario-tela="parada" data-diario-estado={d.estado}>
        {quando && <p className="m-0 text-[13px] leading-snug text-sol-texto2 [overflow-wrap:anywhere]">{quando}</p>}

        <div className="flex flex-col gap-1">
          <label className="flex flex-col gap-1 text-[13px] font-bold">
            Nota curta
            <textarea data-nota rows={3} maxLength={LIMITE_DA_NOTA} value={nota} onChange={(e) => aoMudarNota(e.target.value)} placeholder="O que você achou?" aria-describedby="diario-nota-ajuda"
              className="min-h-[88px] px-3.5 py-3 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] font-normal leading-[1.45] text-sol-fundo" />
          </label>
          <span className="flex justify-between gap-3 text-xs leading-[1.45] text-sol-texto2">
            <span id="diario-nota-ajuda">Opcional. Aparece no diário junto com as fotos desta parada.</span>
            <span className="flex-none" aria-label={`${nota.length} de ${LIMITE_DA_NOTA} letras`}>{nota.length}/{LIMITE_DA_NOTA}</span>
          </span>
        </div>

        <span className={rotuloPequeno}>Fotos desta parada</span>
        {parada.fotos.length === 0 ? (
          <p data-sem-fotos className="m-0 px-4 py-3.5 rounded-2xl bg-sol-painel text-sm leading-snug text-sol-texto2">Nenhuma foto nesta parada ainda.</p>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-1.5">
              {parada.fotos.map((f) => {
                const fora = ocultas.has(f.url);
                return (
                  <button key={f.url} type="button" data-foto={fora ? "oculta" : "visivel"} onClick={() => aoAlternarFoto(f.url)} aria-pressed={!fora}
                    aria-label={fora ? "Foto oculta: tocar para mostrar no diário" : "Foto visível: tocar para ocultar do diário"}
                    className={`relative h-24 rounded-xl overflow-hidden ${fora ? "bg-sol-bege" : "bg-sol-azul-suave"}`}>
                    <img src={f.url} alt={f.legenda ?? "Foto da viagem"} loading="lazy" className={`w-full h-full object-cover ${fora ? "opacity-30" : ""}`} />
                    {fora
                      ? <span aria-hidden className="absolute left-1/2 bottom-1.5 -translate-x-1/2 px-2 py-0.5 rounded-full bg-white text-xs font-extrabold text-sol-texto2">Oculta</span>
                      : <span aria-hidden className="absolute right-1.5 top-1.5 w-6 h-6 rounded-full bg-sol-mar text-white flex items-center justify-center"><Check size={15} strokeWidth={3} /></span>}
                  </button>
                );
              })}
            </div>
            <p className="m-0 text-xs leading-[1.45] text-sol-texto2">Toque numa foto para mostrar ou esconder no diário.</p>
          </>
        )}

        {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

        <button type="button" data-salvar-parada disabled={ocupado} onClick={aoSalvar} className={`${btnPrimario} mt-1`}>{ocupado ? "Salvando..." : "Salvar"}</button>
        {mudou && <p data-parada-nao-salva className="m-0 text-xs leading-[1.45] text-sol-texto2">As mudanças só ficam guardadas depois de salvar.</p>}
      </div>
    </div>
  );
}
