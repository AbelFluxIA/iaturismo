// Destino que veio de um artigo do site (botão "Montar meu roteiro de X" → /app/entrar?destino=X).
// Fica guardado no aparelho porque, entre o toque no site e a tela de criar, a pessoa pode ir ao WhatsApp pegar o código
// e passar pelo cadastro. Vale por 2 horas e é esquecido quando a tela de criar abre.
const CHAVE = "sol_destino_do_site";
const VALE_MS = 2 * 3600_000;

export function guardarDestinoDoSite(destino: string | null | undefined) {
  const d = (destino ?? "").trim().slice(0, 80);
  if (!d) return;
  try { localStorage.setItem(CHAVE, JSON.stringify({ d, em: Date.now() })); } catch { /* sem armazenamento */ }
}

export function lerDestinoDoSite(): string | null {
  try {
    const g = JSON.parse(localStorage.getItem(CHAVE) || "null") as { d?: unknown; em?: unknown } | null;
    if (g && typeof g.d === "string" && g.d.trim() && typeof g.em === "number" && Date.now() - g.em < VALE_MS) return g.d.trim();
  } catch { /* guardado estragado: ignora */ }
  return null;
}

export function esquecerDestinoDoSite() {
  try { localStorage.removeItem(CHAVE); } catch { /* sem armazenamento */ }
}
