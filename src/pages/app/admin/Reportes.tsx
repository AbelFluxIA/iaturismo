import { useState } from "react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Estado, Etiqueta, Secao, dataHora, fone, useAdmin, type AbaAdmin } from "./comum";

// Reportes de conteúdo: comentário da Sol (IA) ou foto que alguém avisou que está errado, ofensivo ou sem permissão.
// Prazo combinado com quem reporta: análise em até 2 dias úteis.
interface Reporte {
  id: number; numero: string; phone: string | null; origem: string; alvo: string; motivo: string; detalhe: string | null;
  referencia: { texto?: string; foto?: string; viagem?: string; diario?: string; roteiro?: string; criador?: string; dica?: string; video?: string; onde?: string };
  criadoEm: string; resolvidoEm: string | null; resolvidoPor: string | null; nota: string | null;
}
const ALVO: Record<string, string> = { resposta: "Resposta da Sol", foto: "Foto do álbum", foto_compartilhada: "Foto de viagem compartilhada", pagina_publica: "Página pública (denúncia)", dica: "Dica de viajante (denúncia)", video: "Vídeo de lugar (denúncia)", grupo: "Sugestão em roteiro em grupo (denúncia)" };

export default function Reportes({ ir }: { ir: (aba: AbaAdmin, extra?: Record<string, string>) => void }) {
  const { token } = useClientAuth();
  const [todos, setTodos] = useState(false);
  const { dados, erro, carregando, recarregar } = useAdmin<{ abertos: number; reportes: Reporte[] }>(`/reportes${todos ? "?todos=1" : ""}`, (x) => Array.isArray(x.reportes));
  const [ocupado, setOcupado] = useState<number | null>(null);

  async function resolver(r: Reporte) {
    const nota = window.prompt(`O que foi feito no reporte ${r.numero}? (fica registrado)`, "");
    if (nota === null) return;
    setOcupado(r.id);
    try {
      await fetch(`${API_URL}/api/app/admin/reportes/resolver`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ id: r.id, nota }) });
    } catch { /* a lista recarregada mostra o estado real */ }
    setOcupado(null);
    recarregar();
  }

  // Denúncia aceita: a equipe tira do ar o roteiro público, o diário ou a vitrine (sai na hora, RA-V2-04)
  async function retirar(r: Reporte) {
    const tipo = r.referencia.video ? "video" : r.referencia.dica ? "dica" : r.referencia.roteiro ? "roteiro" : r.referencia.criador ? "criador" : "diario";
    const alvo = r.referencia.video ?? r.referencia.dica ?? r.referencia.roteiro ?? r.referencia.criador ?? r.referencia.diario ?? "";
    const nome = tipo === "video" ? "o vídeo" : tipo === "dica" ? "a dica" : tipo === "roteiro" ? "o roteiro público" : tipo === "criador" ? `a vitrine de ${alvo} (e os roteiros públicos dela)` : "o diário";
    const motivo = window.prompt(`Tirar do ar ${nome}? Sai na hora. Escreva o motivo (o dono vê):`, "");
    if (motivo === null) return;
    setOcupado(r.id);
    try {
      const res = await fetch(`${API_URL}/api/app/admin/v2/retirar`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ tipo, alvo, motivo }) });
      const d = await res.json().catch(() => null);
      window.alert(res.ok ? "Tirado do ar." : d?.error ?? "Não consegui tirar do ar agora.");
    } catch { window.alert("Sem conexão."); }
    setOcupado(null);
  }

  if (!dados) return <Estado carregando={carregando} erro={erro} aoTentar={recarregar} />;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="m-0 text-sm"><strong>{dados.abertos}</strong> {dados.abertos === 1 ? "reporte aberto" : "reportes abertos"} · prazo de análise: 2 dias úteis</p>
        <button type="button" onClick={() => setTodos((t) => !t)} className="min-h-[40px] px-3 rounded-full border-[1.5px] border-sol-borda bg-white text-sm font-bold">{todos ? "Só os abertos" : "Ver também os resolvidos"}</button>
      </div>
      {dados.reportes.length === 0 ? <p className="m-0 p-3 rounded-xl bg-white border border-sol-linha text-sm text-sol-texto2">Nenhum reporte {todos ? "até agora" : "aberto"}.</p> : dados.reportes.map((r) => (
        <Secao key={r.id} titulo={`${r.numero} · ${ALVO[r.alvo] ?? r.alvo}`}>
          <div className="flex flex-col gap-2 text-sm">
            <p className="m-0 flex flex-wrap items-center gap-2">
              <Etiqueta tom={r.resolvidoEm ? "ok" : "aviso"}>{r.resolvidoEm ? "resolvido" : "aberto"}</Etiqueta>
              <span>{dataHora(r.criadoEm)}</span>
              {r.phone ? <button type="button" className="font-bold text-sol-mar underline" onClick={() => ir("usuarios", { phone: r.phone! })}>{fone(r.phone)}</button> : <span className="text-sol-texto2">visitante de link público</span>}
            </p>
            <p className="m-0"><strong>Motivo:</strong> {r.motivo}</p>
            {r.detalhe && <p className="m-0 whitespace-pre-wrap [overflow-wrap:anywhere]"><strong>O que a pessoa contou:</strong> {r.detalhe}</p>}
            {r.referencia.texto && <p className="m-0 p-2.5 rounded-xl bg-sol-painel whitespace-pre-wrap [overflow-wrap:anywhere]"><strong>Texto reportado:</strong> {r.referencia.texto}</p>}
            {r.referencia.foto && <a href={r.referencia.foto} target="_blank" rel="noopener noreferrer" className="self-start"><img src={r.referencia.foto} alt="Foto reportada" loading="lazy" className="w-32 h-32 object-cover rounded-xl border border-sol-linha" /></a>}
            {r.referencia.onde && <p className="m-0 text-xs text-sol-texto2">Onde: {r.referencia.onde}{r.referencia.viagem ? ` · link ${r.referencia.viagem.slice(0, 8)}…` : ""}{r.referencia.diario ? <> · <a className="underline" href={`/diario/${r.referencia.diario}`} target="_blank" rel="noreferrer">diário {r.referencia.diario.slice(0, 8)}…</a></> : null}{r.referencia.roteiro ? <> · <a className="underline" href={`/roteiro/${r.referencia.roteiro}`} target="_blank" rel="noreferrer">roteiro público {r.referencia.roteiro.slice(0, 8)}…</a></> : null}{r.referencia.criador ? <> · <a className="underline" href={`/c/${r.referencia.criador}`} target="_blank" rel="noreferrer">vitrine de {r.referencia.criador}</a></> : null}</p>}
            {!r.resolvidoEm && (r.referencia.video || r.referencia.dica || r.referencia.roteiro || r.referencia.criador || r.referencia.diario) && (
              <button type="button" disabled={ocupado === r.id} onClick={() => retirar(r)} className="self-start min-h-[40px] px-3.5 rounded-xl border-[1.5px] border-sol-sos bg-white text-sol-sos text-sm font-bold disabled:opacity-50">Tirar do ar</button>
            )}
            {r.resolvidoEm ? <p className="m-0 text-xs text-sol-texto2">Resolvido em {dataHora(r.resolvidoEm)} por {fone(r.resolvidoPor)}{r.nota ? `: ${r.nota}` : ""}</p>
              : <button type="button" disabled={ocupado === r.id} onClick={() => resolver(r)} className="self-start min-h-[40px] px-3.5 rounded-xl bg-sol-mar text-white text-sm font-bold disabled:opacity-50">{ocupado === r.id ? "Gravando…" : "Marcar como resolvido"}</button>}
          </div>
        </Secao>
      ))}
    </div>
  );
}
