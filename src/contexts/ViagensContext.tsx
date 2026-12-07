import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { supabase } from "@/integrations/supabase/client";
import { DEMO_ROTEIRO, demoViagens } from "@/lib/demo";
import { lerEstimativa, type Estimativa } from "@/components/app/EstimativaGastos";
import { chaveChecklist, chaveFeitas, escolherAtual, gravarFeitas, lerFeitas, type Viagem, type ViagemReal } from "@/lib/roteiro";

// Viagens da pessoa, compartilhadas entre as telas do app (Início, abas,
// Roteiros, Hoje). Carrega uma vez e recarrega quando um roteiro novo fica pronto.

interface ViagensState {
  viagens: Viagem[] | null; // null = carregando
  /** A lista não pôde ser carregada (servidor fora ou sem internet). As telas avisam em vez de mostrar "nenhum roteiro". */
  falhou: boolean;
  atual: Viagem | null; // em andamento, senão a próxima
  recarregar: () => Promise<Viagem[]>;
  /** Viagens de verdade (RA-VIA): independentes do roteiro, com 0, 1 ou vários roteiros cada */
  viagensReais: ViagemReal[];
  /** Exclui um roteiro. As fotos e a viagem ficam; o limite da semana não volta. Devolve o erro, se houver. */
  excluirRoteiro: (id: string) => Promise<{ ok: true; viagemFicou: boolean } | { ok: false; erro: string }>;
  /** Marca o roteiro principal de uma viagem com mais de um roteiro (RA-VIA-03) */
  definirPrincipal: (viagemId: number, roteiroId: string) => Promise<boolean>;
  removerViagem: (viagemId: number) => Promise<boolean>;
}

const ViagensContext = createContext<ViagensState | null>(null);

export function ViagensProvider({ children }: { children: ReactNode }) {
  const { token, isDemo, profile } = useClientAuth();
  const [viagens, setViagens] = useState<Viagem[] | null>(null);
  const [viagensReais, setViagensReais] = useState<ViagemReal[]>([]);
  const [falhou, setFalhou] = useState(false);

  const recarregar = useCallback(async (): Promise<Viagem[]> => {
    if (!token) { setFalhou(false); setViagens([]); return []; }
    if (isDemo) { const d = demoViagens(); setFalhou(false); setViagens(d); return d; }
    try {
      const r = await fetch(`${API_URL}/api/app/roteiros`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) {
        // Datas só como AAAA-MM-DD (se vierem com hora, as contas de "hoje" quebram)
        const corpo = await r.json();
        setViagensReais(Array.isArray(corpo.viagens) ? (corpo.viagens as ViagemReal[]) : []);
        const lista = ((corpo.roteiros ?? []) as Viagem[]).map((v) => ({
          ...v,
          arrivalDate: v.arrivalDate ? String(v.arrivalDate).slice(0, 10) : v.arrivalDate,
          departureDate: v.departureDate ? String(v.departureDate).slice(0, 10) : v.departureDate,
        }));
        setViagens(lista);
        setFalhou(false);
        return lista;
      }
    } catch { /* sem conexão: mantém o que tinha */ }
    // Não carregou (servidor fora ou sem internet): avisa e tenta de novo sozinho, em vez de parecer que não há roteiro
    setFalhou(true);
    setViagens((v) => v ?? []);
    return [];
  }, [token, isDemo]);

  useEffect(() => { recarregar(); }, [recarregar]);
  // Enquanto não carregar, tenta de novo a cada 8 segundos e quando a internet ou a tela voltam
  useEffect(() => {
    if (!falhou) return;
    const id = window.setInterval(() => { if (document.visibilityState === "visible") void recarregar(); }, 8000);
    const agora = () => { void recarregar(); };
    window.addEventListener("online", agora);
    return () => { window.clearInterval(id); window.removeEventListener("online", agora); };
  }, [falhou, recarregar]);

  const pedir = useCallback((caminho: string, corpo: object) =>
    fetch(`${API_URL}${caminho}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) }), [token]);

  const excluirRoteiro = useCallback(async (id: string) => {
    if (!token || isDemo) return { ok: false as const, erro: "No modo demonstração o roteiro não é excluído." };
    try {
      const r = await pedir("/api/app/roteiros/excluir", { id });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) return { ok: false as const, erro: typeof d.error === "string" ? d.error : "Não consegui excluir agora. Tente de novo." };
      // O que o aparelho guardava deste roteiro sai junto (texto, atividades feitas, checklist)
      cacheRoteiros.delete(`id:${id}`);
      try { localStorage.removeItem(chaveFeitas(id)); localStorage.removeItem(chaveChecklist(id)); } catch { /* sem armazenamento */ }
      await recarregar();
      return { ok: true as const, viagemFicou: d.viagemFicou === true };
    } catch { return { ok: false as const, erro: "Sem conexão. Confira a internet e tente de novo." }; }
  }, [token, isDemo, pedir, recarregar]);

  const definirPrincipal = useCallback(async (viagemId: number, roteiroId: string) => {
    if (!token || isDemo) return false;
    try { const r = await pedir("/api/app/viagens/principal", { viagemId, itineraryId: roteiroId }); if (r.ok) await recarregar(); return r.ok; } catch { return false; }
  }, [token, isDemo, pedir, recarregar]);

  const removerViagem = useCallback(async (viagemId: number) => {
    if (!token || isDemo) return false;
    try { const r = await pedir("/api/app/viagens/remover", { viagemId }); if (r.ok) await recarregar(); return r.ok; } catch { return false; }
  }, [token, isDemo, pedir, recarregar]);

  // Bot antigo (sem a lista): usa o roteiro mais recente do perfil
  const lista = viagens?.length || !profile?.itinerary
    ? viagens
    : [{ id: profile.itinerary.id, destination: profile.destination, arrivalDate: profile.arrivalDate?.slice(0, 10) ?? null, departureDate: profile.departureDate?.slice(0, 10) ?? null, days: profile.itinerary.days, pdfUrl: profile.itinerary.pdfUrl }];

  return (
    <ViagensContext.Provider value={{ viagens: lista, atual: lista ? escolherAtual(lista, new Set(viagensReais.map((v) => v.principal).filter((p): p is string => !!p))) : null, falhou, recarregar, viagensReais, excluirRoteiro, definirPrincipal, removerViagem }}>
      {children}
    </ViagensContext.Provider>
  );
}

export function useViagens() {
  const ctx = useContext(ViagensContext);
  if (!ctx) throw new Error("useViagens fora do ViagensProvider");
  return ctx;
}

// ─── Texto de um roteiro (por id da viagem ou código do link /r/) ─────────────

export interface DadosRoteiro {
  texto: string;
  destino: string | null;
  chegada: string | null;
  saida: string | null;
  pdfUrl: string | null;
  /** V2 (IMP): de onde vieram os lugares, quando o roteiro nasceu de um link ou vídeo importado */
  importadoDe?: string | null;
  avaliacoes?: Record<string, number>; // atividade → 1 (gostei) ou -1 (não gostei)
  estimativa?: Estimativa | null; // gasto estimado por dia (calculado pelo servidor)
}

const cacheRoteiros = new Map<string, DadosRoteiro>();

// Troca de atividade ou avaliação: atualiza o roteiro guardado e avisa as telas abertas
export function atualizarRoteiroGuardado(id: string, mudanca: Partial<DadosRoteiro>) {
  const chave = `id:${id}`;
  const atual = cacheRoteiros.get(chave);
  if (!atual) return;
  cacheRoteiros.set(chave, { ...atual, ...mudanca });
  window.dispatchEvent(new CustomEvent("sol-roteiro", { detail: chave }));
}

export function useRoteiro(id: string | null, codigo: string | null = null) {
  const { token, isDemo } = useClientAuth();
  const chave = id ? `id:${id}` : codigo ? `cod:${codigo}` : null;
  const [dados, setDados] = useState<DadosRoteiro | null>(chave ? cacheRoteiros.get(chave) ?? null : null);
  const [loading, setLoading] = useState(!!chave && !cacheRoteiros.has(chave));

  useEffect(() => {
    const ouvir = (e: Event) => { if ((e as CustomEvent).detail === chave && chave) setDados(cacheRoteiros.get(chave) ?? null); };
    window.addEventListener("sol-roteiro", ouvir);
    return () => window.removeEventListener("sol-roteiro", ouvir);
  }, [chave]);

  useEffect(() => {
    if (!chave) { setDados(null); setLoading(false); return; }
    if (cacheRoteiros.has(chave)) { setDados(cacheRoteiros.get(chave)!); setLoading(false); return; }
    if (!token) { setLoading(false); return; }
    let cancelado = false;
    setLoading(true);
    (async (): Promise<DadosRoteiro | null> => {
      if (isDemo) {
        const v = demoViagens().find((x) => x.id === id) ?? demoViagens()[0];
        return { texto: DEMO_ROTEIRO, destino: v.destination, chegada: v.arrivalDate, saida: v.departureDate, pdfUrl: null };
      }
      if (codigo) {
        // Função pública do banco: devolve só o roteiro desse código (a tabela não é aberta)
        const { data: linhas } = await (supabase as any).rpc("roteiro_publico", { codigo });
        const data = Array.isArray(linhas) ? linhas[0] : null;
        return data?.text_content
          ? { texto: data.text_content, destino: data.destination, chegada: null, saida: null, pdfUrl: data.pdf_url }
          : null;
      }
      const r = await fetch(`${API_URL}/api/app/roteiro?id=${encodeURIComponent(id ?? "")}`, { headers: { Authorization: `Bearer ${token}` } });
      const d = r.ok ? await r.json() : null;
      return d?.rawItinerary
        ? { texto: d.rawItinerary, destino: d.destination ?? null, chegada: d.arrivalDate ?? null, saida: d.departureDate ?? null, pdfUrl: d.pdfUrl ?? null, importadoDe: typeof d.importadoDe === "string" ? d.importadoDe : null, avaliacoes: d.avaliacoes && typeof d.avaliacoes === "object" ? d.avaliacoes : {}, estimativa: lerEstimativa(d.estimativa) }
        : null;
    })()
      .then((d) => {
        if (d) cacheRoteiros.set(chave, d);
        if (!cancelado) setDados(d);
      })
      .catch(() => {})
      .finally(() => { if (!cancelado) setLoading(false); });
    return () => { cancelado = true; };
  }, [chave, token, isDemo, id, codigo]);

  return { dados, loading };
}

// ─── Atividades feitas (sincronizadas entre telas abertas) ───────────────────

// Ao marcar como feita, o check-in vai para o servidor (dados de locais visitados)
export function useFeitas(id: string | null) {
  const { token, isDemo } = useClientAuth();
  const [feitas, setFeitas] = useState<Record<string, boolean>>(() => lerFeitas(id));
  useEffect(() => {
    setFeitas(lerFeitas(id));
    const ouvir = (e: Event) => { if ((e as CustomEvent).detail === id) setFeitas(lerFeitas(id)); };
    window.addEventListener("sol-feitas", ouvir);
    return () => window.removeEventListener("sol-feitas", ouvir);
  }, [id]);
  const alternar = (chave: string, info?: { atividade: string; localBusca?: string | null }) => {
    if (!id) return;
    const novo = { ...lerFeitas(id), [chave]: !lerFeitas(id)[chave] };
    gravarFeitas(id, novo);
    if (novo[chave] && info && token && !isDemo) {
      fetch(`${API_URL}/api/app/presenca`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ tipo: "checkin", itineraryId: id, atividade: info.atividade, localBusca: info.localBusca ?? undefined }),
      }).catch(() => { /* sem conexão: o check-in fica só no aparelho */ });
    }
  };
  return { feitas, alternar };
}
