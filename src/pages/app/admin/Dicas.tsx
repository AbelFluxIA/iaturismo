import { useState } from "react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Estado, Secao, dataHora, fone, useAdmin } from "./comum";

// V2 · fila de dicas dos viajantes esperando aprovação (RA-DIC-01, RA-V2-05).
// Conferir: é experiência de quem esteve no lugar, sem link, contato, nome de outra pessoa, ofensa ou propaganda.
interface Item { id: number; phone: string; lugar: string; cidade: string; texto: string; apelido: string | null; criadoEm: string }

export default function Dicas() {
  const { token } = useClientAuth();
  const { dados, erro, carregando, recarregar } = useAdmin<{ fila: Item[] }>("/dicas", (x) => Array.isArray(x.fila));
  const [ocupado, setOcupado] = useState<number | null>(null);
  const [falha, setFalha] = useState("");
  async function decidir(item: Item, aprovar: boolean) {
    const motivo = aprovar ? "" : window.prompt("Por que não foi aprovada? (a pessoa vê este texto)", "");
    if (motivo === null) return;
    if (!aprovar && !motivo.trim()) { setFalha("Para recusar, escreva o motivo: a pessoa vai ver."); return; }
    setOcupado(item.id); setFalha("");
    try {
      const r = await fetch(`${API_URL}/api/app/admin/dicas/decidir`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ id: item.id, aprovar, motivo }) });
      if (!r.ok) setFalha((await r.json().catch(() => null))?.error ?? "Não consegui registrar a decisão.");
    } catch { setFalha("Sem conexão."); }
    setOcupado(null); recarregar();
  }
  if (!dados) return <Estado carregando={carregando} erro={erro} aoTentar={recarregar} />;
  return (
    <div className="flex flex-col gap-3">
      {falha && <p role="alert" className="m-0 text-sm font-bold text-sol-sos">{falha}</p>}
      {dados.fila.length === 0 && <p className="m-0 p-3 rounded-xl bg-white border border-sol-linha text-sm text-sol-texto2">Nenhuma dica esperando aprovação.</p>}
      {dados.fila.map((item) => (
        <Secao key={item.id} titulo={`${item.lugar} · ${item.cidade}`}>
          <div className="flex flex-col gap-2 text-sm">
            <span className="text-xs text-sol-texto2">{fone(item.phone)} · enviada em {dataHora(item.criadoEm)} · aparece como "{item.apelido ?? "Viajante"}"</span>
            <p className="m-0 p-2.5 rounded-xl bg-sol-painel whitespace-pre-wrap [overflow-wrap:anywhere]">{item.texto}</p>
            <div className="flex gap-2 pt-1">
              <button type="button" disabled={ocupado === item.id} onClick={() => decidir(item, true)} className="min-h-[40px] px-3.5 rounded-xl bg-sol-mar text-white text-sm font-bold disabled:opacity-50">Aprovar</button>
              <button type="button" disabled={ocupado === item.id} onClick={() => decidir(item, false)} className="min-h-[40px] px-3.5 rounded-xl bg-white border-[1.5px] border-sol-borda text-sm font-bold disabled:opacity-50">Recusar</button>
            </div>
          </div>
        </Secao>
      ))}
    </div>
  );
}
