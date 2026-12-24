import { useEffect } from "react";
import { useClientAuth } from "@/contexts/ClientAuthContext";
import { ehNativo } from "@/lib/nativo";

// Plugin Central de Bugs (relatar bug, melhoria ou ajuste com prints).
// Carregado da própria Central para receber atualizações automáticas.
// Quem decide a permissão é a Central (via /api/central-bugs/access). O código da Central só é
// carregado na página DEPOIS que essa conferência diz que a conta tem permissão (D-567): para as
// outras contas, nenhum código de fora roda no app. Visitantes e modo demonstração não veem nada.
const CENTRAL_ORIGIN = "https://central-de-bugs.vercel.app";

interface Instancia { destroy: () => void }
interface CentralBugsApi {
  connect: (config: {
    accessEndpoint: string;
    signal?: AbortSignal;
    position?: string;
    accessHeaders?: () => Record<string, string> | Promise<Record<string, string>>;
  }) => Promise<Instancia | null>;
}
declare global {
  interface Window { CentralBugs?: CentralBugsApi }
}

let carregando: Promise<void> | null = null;
function carregarScript() {
  if (window.CentralBugs) return Promise.resolve();
  if (!carregando) {
    carregando = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = `${CENTRAL_ORIGIN}/central-bugs.js`;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { carregando = null; reject(new Error("Central de Bugs indisponível")); };
      document.head.appendChild(s);
    });
  }
  return carregando;
}

export default function CentralBugs() {
  const { token, isDemo } = useClientAuth();

  useEffect(() => {
    // No app nativo o endpoint /api/central-bugs/access (função da Vercel) não existe
    if (!token || isDemo || ehNativo) return;
    const ciclo = new AbortController();
    let instancia: Instancia | null = null;
    let espera: number | undefined;

    // Se a conexão com a Central falhar (internet lenta, Central fora), tenta de novo:
    // antes o botão só voltava recarregando o app.
    // Conta sem permissão (ou Central não configurada): para aqui, sem carregar nada de fora.
    const temPermissao = async () => {
      const r = await fetch("/api/central-bugs/access", { method: "POST", headers: { Authorization: `Bearer ${token}` }, signal: ciclo.signal });
      if (r.status === 200) return true;
      if (r.status >= 500) throw new Error("Central de Bugs indisponível");
      return false;
    };
    const conectar = (tentativa: number) => {
      temPermissao()
        .then((pode) => (pode ? carregarScript().then(() => true) : false))
        .then((pode) => {
          if (!pode) return null;
          if (ciclo.signal.aborted || !window.CentralBugs) return null;
          return window.CentralBugs.connect({
            accessEndpoint: "/api/central-bugs/access",
            signal: ciclo.signal,
            position: "top-right", // embaixo fica a barra de abas
            accessHeaders: () => ({ Authorization: `Bearer ${token}` }),
          });
        })
        .then((inst) => {
          if (ciclo.signal.aborted) inst?.destroy();
          else instancia = inst ?? null;
        })
        .catch((err) => {
          if (ciclo.signal.aborted) return;
          console.warn("[Central de Bugs]", err?.message || err);
          if (!ciclo.signal.aborted && tentativa < 4) espera = window.setTimeout(() => conectar(tentativa + 1), 20000 * tentativa);
        });
    };
    conectar(1);

    // Sair, trocar de conta ou entrar no modo demonstração remove o botão.
    return () => { ciclo.abort(); window.clearTimeout(espera); instancia?.destroy(); };
  }, [token, isDemo]);

  return null;
}
