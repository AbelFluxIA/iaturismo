import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { temV2 } from "@/lib/v2";

// V2 · DIC: "Dicas dos viajantes". Dica curta de quem esteve no lugar, sem foto, link nem contato; só aparece
// para os outros depois que a equipe Sol aprova. "Útil" é um voto por conta.
// Este componente é a ENTRADA no detalhe da atividade: uma pílula que abre a tela própria (AppDicas.tsx,
// /app/v2/dicas). A lista e o formulário ficam lá (AppDicas.tsx e AppDicaEscrever.tsx).
export interface Dica { id: number; texto: string; apelido: string | null; uteis: number; votei: boolean; minha: boolean; quando: string }
export interface MinhaDica { id: number; texto: string; estado: "analise" | "aprovado" | "recusado"; motivo: string | null }
export interface DadosDicas { dicas: Dica[]; minha: MinhaDica | null; limite: number; podeEscrever: boolean; porque: "conta" | "nao-esteve" | null }

// "voltar" chega pelo endereço: só vale caminho de dentro do app ("/app/..."), sem barra invertida nem ".."
export function voltarSeguro(v: string | null | undefined): string | null {
  // eslint-disable-next-line no-control-regex
  return v && /^\/app\/[^\\\u0000-\u001f]*$/.test(v) && !v.includes("..") ? v : null;
}

// Endereço da tela de dicas de um lugar (ou da tela de escrever), levando para onde o "voltar" deve ir
export function caminhoDasDicas(lugar: string, cidade: string, voltar?: string | null, escrever = false): string {
  const q = new URLSearchParams({ lugar, cidade });
  const v = voltarSeguro(voltar);
  if (v) q.set("voltar", v);
  return `/app/v2/dicas${escrever ? "/escrever" : ""}?${q.toString()}`;
}

export async function buscarDicas(token: string | null, lugar: string, cidade: string): Promise<DadosDicas | null> {
  const r = await fetch(`${API_URL}/api/app/v2/dicas?lugar=${encodeURIComponent(lugar)}&cidade=${encodeURIComponent(cidade)}`, { headers: { Authorization: `Bearer ${token}` } });
  const j = r.ok ? await r.json() : null;
  return j && Array.isArray(j.dicas) ? (j as DadosDicas) : null;
}

export default function DicasDoLugar({ lugar, cidade }: { lugar: string; cidade: string }) {
  const { token, profile } = useClientAuth();
  const local = useLocation();
  const [d, setD] = useState<DadosDicas | null>(null);
  const v2 = temV2(profile);

  useEffect(() => {
    setD(null);
    if (!v2 || !token || !lugar || !cidade) return;
    let vivo = true;
    buscarDicas(token, lugar, cidade).then((j) => { if (vivo && j) setD(j); }).catch(() => { /* sem internet: a pílula abre a tela, que avisa */ });
    return () => { vivo = false; };
  }, [v2, token, lugar, cidade]);

  if (!v2) return null;

  const total = d?.dicas.length ?? 0;
  const primeira = d?.dicas[0];
  return (
    <section data-dicas-do-lugar aria-label="Dicas dos viajantes" className="flex flex-col items-start gap-1.5">
      <Link to={caminhoDasDicas(lugar, cidade, `${local.pathname}${local.search}`)} data-abrir-dicas
        className="inline-flex items-center min-h-[44px] px-4 rounded-full bg-white border-[1.5px] border-sol-borda text-[13px] font-bold text-sol-fundo no-underline">
        Dicas dos viajantes{total > 0 ? ` · ${total}` : ""}
      </Link>
      {primeira && <p data-dica-amostra className="m-0 text-[13px] leading-snug text-sol-texto2 line-clamp-2 [overflow-wrap:anywhere]">“{primeira.texto}”</p>}
    </section>
  );
}
