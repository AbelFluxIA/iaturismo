import { useState } from "react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Estado, Etiqueta, Secao, dataHora, fone, useAdmin } from "./comum";

// V2 · filas de criadores: pedidos para ser criador, roteiros para a vitrine e links de produtos.
// Nada disso aparece para outras pessoas antes da aprovação da equipe (RA-V2-05, RA-CRI-01 e RA-CRI-11).
interface Filas {
  criadores: { phone: string; slug: string; nomePublico: string; bio: string | null; redes: Record<string, string>; especialidade: string | null; pedidoEm: string }[];
  roteiros: { codigo: string; url: string; criador: string; destino: string | null; parceriaPaga: boolean }[];
  produtos: { id: number; titulo: string; descricao: string | null; url: string; site: string; imagem: string | null; publicidade: boolean; criador: string }[];
}
const btn = "min-h-[40px] px-3.5 rounded-xl text-sm font-bold disabled:opacity-50";

export default function Criadores() {
  const { token } = useClientAuth();
  const { dados, erro, carregando, recarregar } = useAdmin<Filas>("/criadores", (x) => Array.isArray(x.criadores) && Array.isArray(x.roteiros) && Array.isArray(x.produtos));
  const [ocupado, setOcupado] = useState(false);
  async function decidir(tipo: "criador" | "roteiro" | "produto", alvo: string, aprovar: boolean) {
    const motivo = aprovar ? "" : window.prompt("Por que não foi aprovado? (a pessoa vê este texto)", "");
    if (motivo === null) return;
    setOcupado(true);
    try { await fetch(`${API_URL}/api/app/admin/criadores/decidir`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ tipo, alvo, aprovar, motivo }) }); } catch { /* a fila recarregada mostra o estado real */ }
    setOcupado(false); recarregar();
  }
  const Botoes = ({ tipo, alvo }: { tipo: "criador" | "roteiro" | "produto"; alvo: string }) => (
    <div className="flex gap-2 pt-1">
      <button type="button" disabled={ocupado} onClick={() => decidir(tipo, alvo, true)} className={`${btn} bg-sol-mar text-white`}>Aprovar</button>
      <button type="button" disabled={ocupado} onClick={() => decidir(tipo, alvo, false)} className={`${btn} bg-white border-[1.5px] border-sol-borda`}>Recusar</button>
    </div>
  );
  if (!dados) return <Estado carregando={carregando} erro={erro} aoTentar={recarregar} />;
  const vazio = <p className="m-0 text-sm text-sol-texto2">Nada esperando.</p>;
  return (
    <div className="flex flex-col gap-3">
      <Secao titulo={`Pedidos para ser criador (${dados.criadores.length})`}>
        {dados.criadores.length === 0 ? vazio : dados.criadores.map((c) => (
          <div key={c.phone} className="flex flex-col gap-1 py-2 border-t border-sol-linha first:border-t-0 text-sm">
            <strong>{c.nomePublico}</strong>
            <span className="text-xs text-sol-texto2">{fone(c.phone)} · pedido em {dataHora(c.pedidoEm)} · vitrine /c/{c.slug}</span>
            {c.especialidade && <span>Especialidade: {c.especialidade}</span>}
            {c.bio && <span className="[overflow-wrap:anywhere]">{c.bio}</span>}
            <span className="[overflow-wrap:anywhere]">{Object.entries(c.redes).map(([k, v]) => `${k}: ${v}`).join(" · ")}</span>
            <Botoes tipo="criador" alvo={c.phone} />
          </div>
        ))}
      </Secao>
      <Secao titulo={`Roteiros para a vitrine (${dados.roteiros.length})`}>
        {dados.roteiros.length === 0 ? vazio : dados.roteiros.map((r) => (
          <div key={r.codigo} className="flex flex-col gap-1 py-2 border-t border-sol-linha first:border-t-0 text-sm">
            <strong>{r.destino ?? "Roteiro"} · {r.criador}</strong>
            {r.parceriaPaga && <span><Etiqueta tom="aviso">parceria paga</Etiqueta></span>}
            <a href={r.url} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline break-all">{r.url}</a>
            <Botoes tipo="roteiro" alvo={r.codigo} />
          </div>
        ))}
      </Secao>
      <Secao titulo={`Links de produtos (${dados.produtos.length})`}>
        {dados.produtos.length === 0 ? vazio : dados.produtos.map((x) => (
          <div key={x.id} className="flex flex-col gap-1 py-2 border-t border-sol-linha first:border-t-0 text-sm">
            <strong className="[overflow-wrap:anywhere]">{x.titulo} · {x.criador}</strong>
            {x.descricao && <span className="[overflow-wrap:anywhere]">{x.descricao}</span>}
            <span>{x.publicidade ? <Etiqueta tom="aviso">com comissão ou parceria</Etiqueta> : <Etiqueta tom="info">sem comissão declarada</Etiqueta>}</span>
            <a href={x.url} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline break-all">{x.url}</a>
            {x.imagem && <img src={x.imagem} alt="" loading="lazy" className="w-24 h-24 object-cover rounded-lg border border-sol-linha" />}
            <Botoes tipo="produto" alvo={String(x.id)} />
          </div>
        ))}
      </Secao>
    </div>
  );
}
