import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { useViagens } from "@/contexts/ViagensContext";
import { ehNativo } from "@/lib/nativo";
import { aoTocarNoLembrete, estadoDosLembretes, lembretesDoRoteiro, programarLembretes, type Lembrete } from "@/lib/lembretes";
import { hojeISO } from "@/lib/roteiro";
import { temV2 } from "@/lib/v2";

// Apps de loja: mantém em dia a agenda de lembretes da viagem no celular (lib/lembretes).
// Refaz quando a lista de viagens muda, quando a pessoa liga os avisos e quando o app volta para a frente.
// Não desenha nada na tela.
export const LEMBRETES_MUDARAM = "sol-lembretes";
const textos = new Map<string, string | null>(); // roteiro já lido nesta sessão

export default function LembretesDaViagem() {
  const { token, profile, isDemo } = useClientAuth();
  const { viagens } = useViagens();
  const navegar = useNavigate();
  const ultima = useRef(0);

  useEffect(() => aoTocarNoLembrete((link) => navegar(link)), [navegar]);

  useEffect(() => {
    if (!ehNativo || !token || isDemo || !viagens) return;
    let vivo = true;
    const refazer = async (forcar: boolean) => {
      if (!forcar && Date.now() - ultima.current < 10 * 60_000) return;
      if ((await estadoDosLembretes()) !== "ligado" || !vivo) return;
      ultima.current = Date.now();
      const ontem = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
      const limite = (() => { const d = new Date(); d.setDate(d.getDate() + 30); return d.toISOString().slice(0, 10); })();
      // Viagens em andamento, as próximas (até 30 dias) e a que acabou ontem (para o convite do diário)
      const alvo = viagens
        .filter((v) => v.arrivalDate && (v.departureDate ?? v.arrivalDate) >= ontem && v.arrivalDate <= limite)
        .sort((a, b) => (a.arrivalDate ?? "").localeCompare(b.arrivalDate ?? "")).slice(0, 3);
      const todos: Lembrete[] = [];
      for (const v of alvo) {
        if (!textos.has(v.id) && (v.departureDate ?? v.arrivalDate ?? "") >= hojeISO()) {
          try {
            const r = await fetch(`${API_URL}/api/app/roteiro?id=${encodeURIComponent(v.id)}`, { headers: { Authorization: `Bearer ${token}` } });
            const d = r.ok ? await r.json() : null;
            if (r.ok) textos.set(v.id, typeof d?.rawItinerary === "string" ? d.rawItinerary : null);
          } catch { /* sem internet: fica só com os lembretes que não dependem das paradas */ }
        }
        todos.push(...lembretesDoRoteiro(v, textos.get(v.id) ?? null, new Date(), temV2(profile)));
      }
      if (vivo) await programarLembretes(todos).catch(() => { /* tenta de novo na próxima abertura */ });
    };
    void refazer(true);
    const aoVoltar = () => { if (document.visibilityState === "visible") void refazer(false); };
    const aoMudar = () => { void refazer(true); };
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener(LEMBRETES_MUDARAM, aoMudar);
    return () => { vivo = false; document.removeEventListener("visibilitychange", aoVoltar); window.removeEventListener(LEMBRETES_MUDARAM, aoMudar); };
  }, [token, isDemo, viagens, profile]);

  return null;
}
