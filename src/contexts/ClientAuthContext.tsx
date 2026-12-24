import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { DEMO_TOKEN } from "@/lib/demo";
import { API_NATIVA, ehNativo } from "@/lib/nativo";
import { limparWidget } from "@/lib/widget";

// No site, as chamadas são relativas (a Vercel repassa /api/app para o bot).
// No app nativo não há Vercel: vai direto para o endereço do bot.
const API_URL = import.meta.env.VITE_API_URL || (ehNativo ? API_NATIVA : "");

export interface ClientProfile {
  name: string | null;
  phone: string;
  destination: string | null;
  arrivalDate: string | null;
  departureDate: string | null;
  arrivalTime?: string | null;
  departureTime?: string | null;
  originCity?: string | null;
  groupType?: string | null;
  touristProfile?: string | null;
  // semCompra: app baixado da loja, sem preço, botão de compra nem Pix (D-393)
  ofertas?: { gratisDuranteTeste: boolean; guiaPreco: string; semCompra?: boolean };
  cota?: { usados: number; limite: number; renovaEm: string };
  cadastro?: {
    nascimento: string | null;
    concluidoEm: string | null;
    gostos?: string[];
    viagem?: { destino: string; chegada: string | null; saida: string | null } | null;
    lugaresDesejados?: string[];
    fotoUrl?: string | null;
    instagram?: string | null;
  };
  consentimentos?: Record<"termos" | "sos" | "localizacao_viagem" | "ia_terceiros", { versao: string; aceito: boolean; em: string } | null>;
  // Parâmetros das regras, vindos do servidor (o app só mostra)
  regras?: {
    roteirosGratisSemana: number;
    diaRoteiroPreco: number;
    maxDiasSemGuia: number;
    guiaRoteirosSemana: number;
    maxDiasComGuia: number;
    guiaPrecoDia: number;
    guiaPrecoMes: number;
    chatMensagensDia: number;
    guiaMensagensDia: number;
    tradutorMensagensDia: number;
  };
  // Recursos ligados no servidor (ex.: fotos dos locais pelo Google Maps)
  recursos?: { fotosLocais: boolean };
  admin?: boolean; // telefone em ADMIN_PHONES: vê a tela de administração
  // Só para a equipe: recursos desbloqueados (tudo sem limite e sem pagamento) e recursos da V2 visíveis
  equipe?: { desbloqueado: boolean; v2: boolean };
  /** Recursos da V2 liberados para esta conta (diário, criadores, importar, câmera direta) */
  v2?: boolean;
  // Conversa por voz (V2 · VOZ) ligada para esta conta; o tempo que sobra vem de GET /api/app/voz
  voz?: boolean;
  // Som da Sol ao chegar mensagem na conversa (RA-SOL-14) ligado para esta conta; por enquanto, só a equipe
  somDaSol?: boolean;
  hasPaid: boolean;
  hasCompanion: boolean;
  // Prazo da Guia comprada: ativa até quando, dias que faltam e, se acabou, quando acabou
  // liberadaAte: Guia liberada para todo mundo até esse dia (sem compra nem renovação enquanto vale)
  guia?: { ativa: boolean; ate: string | null; diasRestantes: number | null; terminouEm: string | null; liberadaAte?: string | null };
  freeCredits: number;
  referralCode: string | null;
  referralStats: {
    totalReferrals: number;
    convertedReferrals: number;
    freeCredits: number;
    referralCode: string | null;
  } | null;
  mural: { id: string; share_code: string; title: string | null; cover_photo_url: string | null } | null;
  itinerary: { id: string; days: number; status: string; pdfUrl: string | null } | null;
}

interface ClientAuthState {
  token: string | null;
  phone: string | null;
  name: string | null;
  profile: ClientProfile | null;
  profileLoading: boolean;
  isDemo: boolean;
  login: (token: string, phone: string, name: string) => void;
  logout: (opcoes?: { expirou?: boolean }) => void;
  refreshProfile: () => Promise<void>;
}

const ClientAuthContext = createContext<ClientAuthState | null>(null);

export function ClientAuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => {
    // O modo demonstração acabou: sessão antiga de demonstração guardada no aparelho é apagada
    // (o Android restaura dados do backup mesmo depois de desinstalar)
    try {
      const t = localStorage.getItem("sol_client_token");
      if (t === DEMO_TOKEN) { for (const k of Object.keys(localStorage)) if (k.startsWith("sol_")) localStorage.removeItem(k); return null; }
      return t;
    } catch { return null; }
  });
  const [phone, setPhone] = useState<string | null>(() => localStorage.getItem("sol_client_phone"));
  const [name, setName] = useState<string | null>(() => localStorage.getItem("sol_client_name"));
  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const login = (newToken: string, newPhone: string, newName: string) => {
    localStorage.setItem("sol_client_token", newToken);
    localStorage.setItem("sol_client_phone", newPhone);
    localStorage.setItem("sol_client_name", newName);
    setToken(newToken);
    setPhone(newPhone);
    setName(newName);
  };

  const logout = (opcoes?: { expirou?: boolean }) => {
    // Sair: apaga tudo que é da pessoa (sessão, feitas, checklist, contatos de emergência...):
    // num celular emprestado, quem entra depois não vê nada de quem saiu.
    // Sessão que VENCEU (a pessoa não pediu para sair): os contatos de emergência e a mensagem de socorro
    // ficam no aparelho (só existem nele) e a tela de entrada explica o que houve.
    const MANTER = ["sol_contatos_emergencia", "sol_mensagem_socorro"];
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith("sol_") && !(opcoes?.expirou && MANTER.includes(k))) localStorage.removeItem(k);
      sessionStorage.clear();
      if (opcoes?.expirou) sessionStorage.setItem("sol_sessao_expirou", "1");
    } catch { /* sem armazenamento */ }
    void limparWidget(); // widgets da tela inicial voltam a "Entre na Sol" (RA-WID-13)
    setToken(null);
    setPhone(null);
    setName(null);
    setProfile(null);
  };

  const isDemo = false; // sem modo demonstração: só entra com o WhatsApp

  const refreshProfile = async () => {
    if (!token) return;
    setProfileLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/app/perfil`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) { logout({ expirou: true }); return; }
      if (!res.ok) return;
      const data = await res.json();
      setProfile(data);
      if (data.name) {
        setName(data.name);
        localStorage.setItem("sol_client_name", data.name);
      }
    } catch {
      // silently fail — show cached data
    } finally {
      setProfileLoading(false);
    }
  };

  useEffect(() => {
    if (token) refreshProfile();
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ClientAuthContext.Provider value={{ token, phone, name, profile, profileLoading, isDemo, login, logout, refreshProfile }}>
      {children}
    </ClientAuthContext.Provider>
  );
}

export function useClientAuth() {
  const ctx = useContext(ClientAuthContext);
  if (!ctx) throw new Error("useClientAuth must be used inside ClientAuthProvider");
  return ctx;
}

export { API_URL };
