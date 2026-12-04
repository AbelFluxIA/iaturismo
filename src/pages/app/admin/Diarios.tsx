import { useState } from "react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Estado, Secao, dataHora, fone, useAdmin } from "./comum";

// V2 · fila de diários esperando aprovação. Todo conteúdo que vai ficar público passa pela equipe antes (RA-V2-05).
interface Item { id: number; phone: string; codigo: string; destino: string | null; pedidoEm: string | null; atualizacao?: boolean; conteudo: { apelido: string | null; dias: { numero: number; paradas: { nome: string; nota: string; fotos: { url: string; legenda: string | null }[] }[] }[] } | null }

export default function Diarios() {
  const { token } = useClientAuth();
  const { dados, erro, carregando, recarregar } = useAdmin<{ fila: Item[] }>("/diarios", (x) => Array.isArray(x.fila));
  const [ocupado, setOcupado] = useState<number | null>(null);
  const [falha, setFalha] = useState("");
  async function decidir(item: Item, aprovar: boolean) {
    const motivo = aprovar ? "" : window.prompt("Por que não foi aprovado? (a pessoa vê este texto)", "");
    if (motivo === null) return;
    if (!aprovar && !motivo.trim()) { setFalha("Para recusar, escreva o motivo: a pessoa vai ver."); return; }
    setOcupado(item.id); setFalha("");
    try {
      // pedidoEm vai junto: se a pessoa enviou outra versão depois que a fila foi aberta, a decisão não vale
      const r = await fetch(`${API_URL}/api/app/admin/diarios/decidir`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ id: item.id, aprovar, motivo, pedidoEm: item.pedidoEm }) });
      if (!r.ok) setFalha((await r.json().catch(() => null))?.error ?? "Não consegui registrar a decisão.");
    } catch { setFalha("Sem conexão."); }
    setOcupado(null); recarregar();
  }
  if (!dados) return <Estado carregando={carregando} erro={erro} aoTentar={recarregar} />;
  if (dados.fila.length === 0) return <>{falha && <p role="alert" className="m-0 mb-2 text-sm font-bold text-sol-sos">{falha}</p>}<p className="m-0 p-3 rounded-xl bg-white border border-sol-linha text-sm text-sol-texto2">Nenhum diário esperando aprovação.</p></>;
  return (
    <div className="flex flex-col gap-3">
      {falha && <p role="alert" className="m-0 text-sm font-bold text-sol-sos">{falha}</p>}
      {dados.fila.map((item) => (
        <Secao key={item.id} titulo={`${item.destino ?? "Diário"} · ${fone(item.phone)}`}>
          <div className="flex flex-col gap-2 text-sm">
            <span className="text-xs text-sol-texto2">Pedido em {dataHora(item.pedidoEm)} · aparece como "{item.conteudo?.apelido ?? "sem nome"}"</span>
            {item.atualizacao && <span className="text-xs font-bold text-sol-mar">Atualização: já existe uma versão aprovada no ar; esta é a nova.</span>}
            {(item.conteudo?.dias ?? []).map((d) => d.paradas.map((p, i) => (
              <div key={`${d.numero}-${i}`} className="flex flex-col gap-1.5 pt-2 border-t border-sol-linha">
                <strong>Dia {d.numero} · {p.nome}</strong>
                {p.nota && <span className="whitespace-pre-wrap [overflow-wrap:anywhere]">{p.nota}</span>}
                {p.fotos.length > 0 && <div className="flex flex-wrap gap-1.5">{p.fotos.map((f) => <a key={f.url} href={f.url} target="_blank" rel="noopener noreferrer"><img src={f.url} alt={f.legenda ?? "Foto"} loading="lazy" className="w-24 h-24 object-cover rounded-lg border border-sol-linha" /></a>)}</div>}
              </div>
            )))}
            {!item.conteudo?.dias?.length && <span className="text-sol-texto2">Diário sem fotos visíveis nem notas.</span>}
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
