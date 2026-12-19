import { API_URL } from "@/contexts/ClientAuthContext";

// "Padrões da viagem" (V2): o que a Sol já deixa preenchido em cada viagem nova. Ficam guardados na conta
// (GET/PUT /api/app/v2/padroes) e uma cópia fica neste aparelho, para o formulário abrir já preenchido.
export type QuemVaiPadrao = "sozinho" | "casal" | "família";
export interface Padroes { origem: string | null; horaChegada: string | null; horaPartida: string | null; quemVai: QuemVaiPadrao | null }

const CHAVE = "sol_padroes_viagem";
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const QUEM: QuemVaiPadrao[] = ["sozinho", "casal", "família"];

function limpar(d: unknown): Padroes {
  const x = (d ?? {}) as Record<string, unknown>;
  const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
  const hora = (v: unknown) => (typeof v === "string" && HORA.test(v) ? v : null);
  return { origem: texto(x.origem), horaChegada: hora(x.horaChegada), horaPartida: hora(x.horaPartida), quemVai: QUEM.includes(x.quemVai as QuemVaiPadrao) ? (x.quemVai as QuemVaiPadrao) : null };
}

/** Cópia guardada neste aparelho (null se a pessoa nunca salvou ou se o app ainda não buscou). */
export function padroesGuardados(): Padroes | null {
  try { const d = JSON.parse(localStorage.getItem(CHAVE) || "null"); return d ? limpar(d) : null; } catch { return null; }
}
const guardar = (p: Padroes) => { try { localStorage.setItem(CHAVE, JSON.stringify(p)); } catch { /* sem espaço: segue sem a cópia */ } };
export const esquecerPadroes = () => { try { localStorage.removeItem(CHAVE); } catch { /* ok */ } };

export async function buscarPadroes(token: string): Promise<Padroes | null> {
  try {
    const r = await fetch(`${API_URL}/api/app/v2/padroes`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) return null;
    const p = limpar((await r.json())?.padroes);
    guardar(p);
    return p;
  } catch { return null; }
}

export async function salvarPadroes(token: string, p: Padroes): Promise<{ ok: true; padroes: Padroes } | { ok: false; erro: string }> {
  try {
    const r = await fetch(`${API_URL}/api/app/v2/padroes`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ origem: p.origem ?? "", horaChegada: p.horaChegada ?? "", horaPartida: p.horaPartida ?? "", quemVai: p.quemVai ?? "" }),
    });
    const d = await r.json().catch(() => null);
    if (!r.ok) return { ok: false, erro: (d?.error as string) || "Não consegui salvar agora. Tente de novo." };
    const salvo = limpar(d?.padroes);
    guardar(salvo);
    return { ok: true, padroes: salvo };
  } catch { return { ok: false, erro: "Sem internet agora. Seus padrões não foram salvos." }; }
}
