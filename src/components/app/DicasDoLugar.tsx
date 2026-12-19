import { useCallback, useEffect, useState } from "react";
import { MessageSquareText, ThumbsUp } from "lucide-react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { temV2 } from "@/lib/v2";

// V2 · DIC: "Dicas dos viajantes" no detalhe de um lugar. Dica curta de quem esteve lá, sem foto, link
// nem contato; só aparece para os outros depois que a equipe Sol aprova. "Útil" é um voto por conta.
interface Dica { id: number; texto: string; apelido: string | null; uteis: number; votei: boolean; minha: boolean; quando: string }
interface Minha { id: number; texto: string; estado: "analise" | "aprovado" | "recusado"; motivo: string | null }
interface Dados { dicas: Dica[]; minha: Minha | null; limite: number; podeEscrever: boolean; porque: "conta" | "nao-esteve" | null }

export default function DicasDoLugar({ lugar, cidade }: { lugar: string; cidade: string }) {
  const { token, profile } = useClientAuth();
  const [d, setD] = useState<Dados | null>(null);
  const [escrevendo, setEscrevendo] = useState(false);
  const [texto, setTexto] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState("");
  const v2 = temV2(profile);
  const cab = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  const carregar = useCallback(async () => {
    try {
      const r = await fetch(`${API_URL}/api/app/v2/dicas?lugar=${encodeURIComponent(lugar)}&cidade=${encodeURIComponent(cidade)}`, { headers: { Authorization: `Bearer ${token}` } });
      const j = r.ok ? await r.json() : null;
      if (j && Array.isArray(j.dicas)) setD(j as Dados);
    } catch { /* sem internet: a seção não aparece */ }
  }, [lugar, cidade, token]);
  useEffect(() => { setD(null); setEscrevendo(false); setAviso(""); if (v2 && token && lugar && cidade) void carregar(); }, [v2, token, lugar, cidade, carregar]);

  if (!v2 || !d) return null;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setOcupado(true); setAviso("");
    try {
      const r = await fetch(`${API_URL}/api/app/v2/dicas`, { method: "POST", headers: cab, body: JSON.stringify({ lugar, cidade, texto }) });
      const j = await r.json().catch(() => null);
      if (!r.ok) setAviso(j?.error ?? "Não consegui enviar agora.");
      else { setEscrevendo(false); setTexto(""); setAviso("Dica enviada. A equipe Sol confere antes de ela aparecer para outras pessoas."); await carregar(); }
    } catch { setAviso("Sem conexão."); }
    setOcupado(false);
  }
  async function apagar(id: number) {
    if (!window.confirm("Apagar a sua dica deste lugar?")) return;
    await fetch(`${API_URL}/api/app/v2/dicas/apagar`, { method: "POST", headers: cab, body: JSON.stringify({ id }) }).catch(() => null);
    setAviso(""); await carregar();
  }
  async function util(dica: Dica) {
    try {
      const r = await fetch(`${API_URL}/api/app/v2/dicas/util`, { method: "POST", headers: cab, body: JSON.stringify({ id: dica.id }) });
      const j = r.ok ? await r.json() : null;
      if (j) setD((atual) => atual && { ...atual, dicas: atual.dicas.map((x) => (x.id === dica.id ? { ...x, uteis: j.uteis, votei: j.votei } : x)) });
    } catch { /* fica como estava */ }
  }
  async function denunciar(dica: Dica) {
    if (!window.confirm("Denunciar esta dica para a equipe Sol? Ela some para você e a equipe analisa em até 2 dias úteis.")) return;
    try {
      const r = await fetch(`${API_URL}/api/app/v2/dicas/denunciar`, { method: "POST", headers: cab, body: JSON.stringify({ id: dica.id }) });
      const j = await r.json().catch(() => null);
      if (r.ok) { setD((atual) => atual && { ...atual, dicas: atual.dicas.filter((x) => x.id !== dica.id) }); setAviso(`Denúncia recebida${j?.numero ? ` (${j.numero})` : ""}. A equipe Sol analisa em até 2 dias úteis.`); }
      else setAviso(j?.error ?? "Não consegui enviar agora.");
    } catch { setAviso("Sem conexão."); }
  }

  const minha = d.minha;
  const outras = d.dicas;
  return (
    <section data-dicas-do-lugar aria-label="Dicas dos viajantes" className={`${cartao} flex flex-col gap-3 p-4`}>
      <h2 className="m-0 flex items-center gap-2 text-[15px] font-extrabold"><MessageSquareText size={18} aria-hidden /> Dicas dos viajantes</h2>
      {outras.length === 0 && !minha && <p className="m-0 text-sm text-sol-texto2">Ainda não há dicas deste lugar.</p>}
      {outras.map((x) => (
        <article key={x.id} className="flex flex-col gap-1.5 pt-3 border-t border-[#EEF1F4] first:border-t-0 first:pt-0">
          <p className="m-0 text-[15px] leading-snug whitespace-pre-wrap [overflow-wrap:anywhere]">{x.texto}</p>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-sol-texto2">
            <span>{x.minha ? "Sua dica" : x.apelido ?? "Viajante"} · {new Date(x.quando).toLocaleDateString("pt-BR", { month: "short", year: "numeric" })}</span>
            {x.minha ? <span>{x.uteis} {x.uteis === 1 ? "pessoa achou útil" : "pessoas acharam útil"}</span> : (
              <>
                <button type="button" aria-pressed={x.votei} onClick={() => util(x)} className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-full border-[1.5px] text-[13px] font-bold ${x.votei ? "bg-sol-mar border-sol-mar text-white" : "bg-white border-sol-borda text-sol-fundo"}`}>
                  <ThumbsUp size={14} aria-hidden /> Útil{x.uteis > 0 ? ` · ${x.uteis}` : ""}
                </button>
                <button type="button" onClick={() => denunciar(x)} className="min-h-[36px] text-[13px] font-bold text-sol-mar underline">Denunciar</button>
              </>
            )}
          </div>
        </article>
      ))}

      {minha && minha.estado !== "aprovado" && (
        <div className="flex flex-col gap-1.5 p-3 rounded-xl bg-sol-painel text-sm">
          <strong>{minha.estado === "analise" ? "Sua dica está em análise" : "Sua dica não foi aprovada"}</strong>
          <span className="whitespace-pre-wrap [overflow-wrap:anywhere]">{minha.texto}</span>
          {minha.estado === "recusado" && minha.motivo && <span className="text-sol-texto2">Motivo: {minha.motivo}</span>}
          {minha.estado === "analise" && <span className="text-xs text-sol-texto2">Só você vê por enquanto. A equipe Sol confere antes de aparecer para outras pessoas.</span>}
        </div>
      )}
      {aviso && <p role="status" className="m-0 text-sm font-bold [overflow-wrap:anywhere]">{aviso}</p>}

      {escrevendo ? (
        <form onSubmit={enviar} className="flex flex-col gap-2">
          <label className="flex flex-col gap-1.5 text-sm font-extrabold">
            Sua dica para quem vai a este lugar
            <textarea value={texto} onChange={(e) => setTexto(e.target.value.slice(0, d.limite))} rows={4} maxLength={d.limite} placeholder="O que vale saber antes de ir? Melhor horário, o que levar, o que evitar."
              className="px-3 py-2.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] font-normal text-sol-fundo" />
          </label>
          <span className="text-xs text-sol-texto2">{texto.length} de {d.limite} letras. Sem link, telefone, @ de rede social nem nome de outras pessoas. Conte só a sua experiência; nada de ofensa ou propaganda.</span>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => { setEscrevendo(false); setAviso(""); }} className={`${btnSecundario} !text-sm`}>Cancelar</button>
            <button type="submit" disabled={ocupado || texto.trim().length < 20} className={`${btnPrimario} !text-sm disabled:opacity-60`}>{ocupado ? "Enviando..." : "Enviar dica"}</button>
          </div>
        </form>
      ) : d.podeEscrever ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { setTexto(minha?.texto ?? ""); setEscrevendo(true); setAviso(""); }} className={`${btnSecundario} !text-sm`}>{minha ? "Editar a minha dica" : "Escrever dica"}</button>
          {minha && <button type="button" onClick={() => apagar(minha.id)} className="min-h-[44px] px-2 text-[13px] font-bold text-sol-sos underline">Apagar a minha dica</button>}
        </div>
      ) : d.porque === "nao-esteve" ? (
        <p className="m-0 text-xs text-sol-texto2">Você poderá escrever uma dica deste lugar a partir do dia em que a sua viagem começar.</p>
      ) : null}
    </section>
  );
}
