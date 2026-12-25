import { useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import { API_URL } from "@/contexts/ClientAuthContext";
import { btnPrimario } from "@/components/app/ui";

// "Reportar" (telas ReportarConteudo e ReportarEnviado do protótipo de 26/11): a pessoa avisa a equipe de um
// comentário da Sol (gerado por IA) errado, ofensivo ou perigoso, ou de uma foto imprópria ou sem permissão.
// Abre por cima da tela onde a pessoa está: conversa, foto do álbum ou página pública de uma viagem.

export const AVISO_DE_IA = "Resposta gerada por IA, pode conter erros.";

const MOTIVOS = [
  "Comentário da Sol errado, ofensivo ou perigoso",
  "Foto ofensiva ou imprópria",
  "Foto minha ou de alguém, sem permissão",
  "Outro motivo",
];
// Páginas públicas da V2 (roteiro público e vitrine do criador): "Denunciar" (RA-V2-04)
const MOTIVOS_DE_PAGINA = [
  "Conteúdo enganoso, ofensivo ou impróprio",
  "Link de produto suspeito ou golpe",
  "Outro motivo",
];

export interface AlvoDoReporte {
  alvo: "resposta" | "foto" | "foto_compartilhada" | "pagina_publica";
  referencia: { texto?: string; foto?: string; viagem?: string; diario?: string; roteiro?: string; criador?: string; onde?: string };
}

export function Reportar({ alvo, referencia, fechar, rotuloVoltar = "Voltar" }: AlvoDoReporte & { fechar: () => void; rotuloVoltar?: string }) {
  // A página pública de uma viagem não tem sessão: ali o reporte vai sem conta
  const pagina = alvo === "pagina_publica";
  const publico = alvo === "foto_compartilhada" || pagina;
  const motivos = pagina ? MOTIVOS_DE_PAGINA : MOTIVOS;
  const token = publico ? null : (() => { try { return localStorage.getItem("sol_client_token"); } catch { return null; } })();
  const [motivo, setMotivo] = useState(alvo === "resposta" || pagina ? 0 : 1);
  const [detalhe, setDetalhe] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [numero, setNumero] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      const res = await fetch(`${API_URL}/api/app/${publico ? "publico/reportar" : "reportar"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(publico || !token ? {} : { Authorization: `Bearer ${token}` }) },
        body: JSON.stringify({ alvo, motivo: motivos[motivo], detalhe: detalhe.trim(), referencia }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok || !d?.numero) { setErro(d?.error ?? "Não consegui enviar agora. Tente de novo."); return; }
      setNumero(d.numero);
    } catch {
      setErro("Sem conexão. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="reportar-titulo" className="fixed inset-0 z-[95] flex flex-col bg-sol-areia text-sol-fundo font-corpo overflow-y-auto">
      <div className="w-full max-w-[430px] mx-auto flex-1 flex flex-col gap-4 px-5 pt-[max(16px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between">
          <h1 id="reportar-titulo" className="m-0 font-display font-extrabold text-[23px]">{numero ? (pagina ? "Recebemos sua denúncia" : "Recebemos seu reporte") : pagina ? "Denunciar" : "Reportar"}</h1>
          <button type="button" aria-label="Fechar" onClick={fechar} className="w-12 h-12 -mr-3 flex items-center justify-center"><X size={24} /></button>
        </div>

        {numero ? (
          <>
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <CheckCircle2 size={48} className="text-sol-ok" aria-hidden />
              <p className="m-0 text-[15px] leading-snug">
                A equipe Sol analisa em até 2 dias úteis. Se o conteúdo violar as regras, ele é removido ou corrigido.
                {publico ? "" : " Se precisarmos de mais informação, falamos com você pelo WhatsApp."}
              </p>
              <p className="m-0 text-[15px] font-extrabold">{pagina ? "Número da denúncia" : "Número do reporte"}: {numero}</p>
            </div>
            <button type="button" onClick={fechar} className={`${btnPrimario} mt-auto`}>{rotuloVoltar}</button>
          </>
        ) : (
          <form onSubmit={enviar} className="flex-1 flex flex-col gap-4">
            <p className="m-0 text-[15px] leading-snug text-sol-texto2">
              {pagina ? "Esta página tem algo errado? Conte para a equipe Sol." : "O comentário da Sol ou a foto tem algo errado? Conte para a equipe Sol."}
            </p>
            <fieldset className="m-0 p-0 border-0 flex flex-col gap-2">
              <legend className="mb-2 text-sm font-extrabold">O que há de errado?</legend>
              {motivos.map((m, i) => (
                <label key={m} className={`flex items-center gap-3 min-h-[52px] px-3.5 py-2 rounded-[14px] bg-white text-[15px] leading-snug cursor-pointer ${motivo === i ? "border-2 border-sol-mar bg-[#DFF3F7]" : "border-[1.5px] border-sol-borda"}`}>
                  <input type="radio" name="motivo" checked={motivo === i} onChange={() => setMotivo(i)} className="flex-none w-5 h-5 accent-[#0B5F8A]" />
                  {m}
                </label>
              ))}
            </fieldset>
            <label className="flex flex-col gap-1.5 text-sm font-extrabold">
              Conte mais (opcional)
              <textarea value={detalhe} onChange={(e) => setDetalhe(e.target.value)} rows={3} maxLength={1000} placeholder="O que aconteceu?"
                className="px-3 py-2.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] font-normal text-sol-fundo" />
            </label>
            <p className="m-0 text-[13px] leading-snug text-sol-texto2">
              A equipe Sol analisa em até 2 dias úteis{publico ? "" : " e responde pelo WhatsApp se precisar"}. {pagina ? "Esta denúncia" : "Este reporte"} não é um canal de emergência: em perigo, ligue para o número de emergência do país onde você está.
            </p>
            {erro && <p role="alert" className="m-0 text-sm font-bold text-sol-sos">{erro}</p>}
            <button type="submit" disabled={enviando} className={`${btnPrimario} mt-auto disabled:opacity-60`}>{enviando ? "Enviando..." : pagina ? "Enviar denúncia" : "Enviar reporte"}</button>
          </form>
        )}
      </div>
    </div>
  );
}
