import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Copy, ExternalLink, Share2 } from "lucide-react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Aviso, Carregando, TopBar, btnPrimario, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import { useViagens } from "@/contexts/ViagensContext";
import { nomeCurto } from "@/lib/roteiro";

// Recursos da V2 (Sol_V2_Especificacao_Social). Por enquanto só a equipe, com os recursos desbloqueados,
// chega aqui: nada desta tela aparece para os outros usuários, e a V1 não muda.
interface Publicado { codigo: string; url: string; itineraryId: string; destino: string | null; chegada: string | null; publicadoEm: string; despublicadoEm: string | null; aberturas: number; usos: number; apagado: boolean }

const AREAS: [string, string, string][] = [
  ["Criadores: venda de roteiros e comissões", "Venda de roteiro com comissão e 5% por indicação da Guia", "a fazer"],
  ["Roteiro em grupo", "Convidar pessoas, votar paradas, ver quem confirmou", "a fazer"],
  ["Dicas por lugar", "Dicas curtas dos viajantes, com aprovação", "a fazer"],
  ["Diário: PDF e livro impresso", "Exportar o diário em PDF; o livro depende de decisão", "a fazer"],
  ["Instagram, widget e vídeos do YouTube", "Pedidos do David, junto com o diário e o roteiro público", "a fazer"],
  ["Bairros (segurança e serviços)", "Selo por bairro com dado oficial; condição para liberar o Rio", "a fazer"],
];

export default function AppV2() {
  const { profile, token } = useClientAuth();
  const { viagens } = useViagens();
  const [publicados, setPublicados] = useState<Publicado[] | null>(null);
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    try {
      const r = await fetch(`${API_URL}/api/app/v2/roteiros-publicados`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setPublicados((await r.json()).publicados ?? []);
      else setPublicados([]);
    } catch { setPublicados([]); }
  }, [token]);
  useEffect(() => { if (profile?.equipe?.v2) void carregar(); }, [profile?.equipe?.v2, carregar]);

  if (profile && !profile.equipe?.v2) return <Navigate to="/app/perfil" replace />;
  if (!profile || publicados === null) return <Carregando />;

  async function chamar(caminho: string, corpo: Record<string, string>, chave: string) {
    setAviso(""); setOcupado(chave);
    try {
      const r = await fetch(`${API_URL}/api/app/v2/roteiro/${caminho}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) });
      const d = await r.json().catch(() => null);
      if (!r.ok) setAviso(d?.error ?? "Não consegui agora. Tente de novo.");
      await carregar();
    } catch { setAviso("Sem conexão."); }
    setOcupado(null); setPrevia(null);
  }
  async function copiar(url: string) { try { await navigator.clipboard.writeText(url); setAviso("Link copiado."); } catch { setAviso(url); } }
  async function compartilhar(url: string, destino: string | null) {
    try { if (navigator.share) await navigator.share({ title: `Roteiro: ${destino ?? "viagem"}`, url }); else await copiar(url); } catch { /* a pessoa fechou */ }
  }

  const ativos = publicados.filter((p) => !p.despublicadoEm && !p.apagado);
  const prontos = (viagens ?? []).filter((v) => v.pdfUrl || v.days > 0);

  return (
    <div className="flex flex-col">
      <TopBar title="Recursos da V2" step="Em testes, só para a equipe" back="/app/perfil" />
      <div className="flex flex-col gap-4 px-5">
        <Aviso tom="neutro">Estes recursos ainda não aparecem para os usuários. O que você publicar aqui gera um link de verdade, que qualquer pessoa com o link consegue abrir.</Aviso>
        {aviso && <p role="status" className="m-0 text-sm font-bold break-all">{aviso}</p>}

        <section className="flex flex-col gap-2.5">
          <h2 className="m-0 text-base font-extrabold">Roteiro público compartilhável</h2>
          <p className="m-0 text-sm leading-snug text-sol-texto2">Publique o link de um roteiro. Quem abre vê destino, dias e paradas, sem instalar nada, e pode usar o roteiro nas datas dele.</p>
          {prontos.length === 0 && <p className={`${cartao} m-0 p-4 text-sm text-sol-texto2`}>Você ainda não tem roteiro pronto para publicar.</p>}
          {prontos.map((v) => {
            const pub = ativos.find((p) => p.itineraryId === v.id);
            return (
              <div key={v.id} className={`${cartao} flex flex-col gap-2.5 p-4`}>
                <div className="flex items-baseline justify-between gap-2">
                  <strong className="text-[15px]">{nomeCurto(v.destination) || "Roteiro"}</strong>
                  <span className="text-xs text-sol-texto2">{v.arrivalDate ? formatarData(v.arrivalDate) : ""}</span>
                </div>
                {pub ? (
                  <>
                    <p className="m-0 text-[13px]"><strong>{pub.aberturas}</strong> {pub.aberturas === 1 ? "abertura" : "aberturas"} · <strong>{pub.usos}</strong> {pub.usos === 1 ? "pessoa tocou" : "pessoas tocaram"} em “Usar este roteiro”</p>
                    <div className="grid grid-cols-3 gap-2">
                      <button type="button" onClick={() => compartilhar(pub.url, v.destination)} className={`${btnSecundario} !text-[13px] !px-2`}><Share2 size={15} /> Enviar</button>
                      <button type="button" onClick={() => copiar(pub.url)} className={`${btnSecundario} !text-[13px] !px-2`}><Copy size={15} /> Copiar</button>
                      <a href={pub.url} target="_blank" rel="noopener noreferrer" className={`${btnSecundario} !text-[13px] !px-2 no-underline`}><ExternalLink size={15} /> Ver</a>
                    </div>
                    <button type="button" disabled={ocupado === pub.codigo} onClick={() => { if (window.confirm("Despublicar? O link sai do ar na hora.")) void chamar("despublicar", { codigo: pub.codigo }, pub.codigo); }}
                      className="self-start min-h-[36px] text-[13px] font-bold text-sol-sos underline disabled:opacity-50">{ocupado === pub.codigo ? "Despublicando..." : "Despublicar"}</button>
                  </>
                ) : previa === v.id ? (
                  <div className="flex flex-col gap-2 p-3 rounded-xl bg-sol-areia text-[13px] leading-snug">
                    <strong>Publicar na internet?</strong>
                    <span><strong>Aparece:</strong> destino, número de dias, paradas de cada dia com o tempo de deslocamento, a data da conferência e o seu primeiro nome.</span>
                    <span><strong>Não aparece:</strong> sua hospedagem, seu nome completo, seu telefone e as suas datas.</span>
                    <span>O link vale até você despublicar.</span>
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button type="button" onClick={() => setPrevia(null)} className={`${btnSecundario} !text-sm`}>Agora não</button>
                      <button type="button" disabled={ocupado === v.id} onClick={() => chamar("publicar", { itineraryId: v.id }, v.id)} className={`${btnPrimario} !text-sm disabled:opacity-60`}>{ocupado === v.id ? "Publicando..." : "Publicar"}</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => setPrevia(v.id)} className={`${btnSecundario} !text-sm`}><Share2 size={16} /> Compartilhar roteiro</button>
                )}
              </div>
            );
          })}
        </section>

        <section className="flex flex-col gap-2.5">
          <h2 className="m-0 text-base font-extrabold">Diário da viagem</h2>
          <p className="m-0 text-sm leading-snug text-sol-texto2">Junta o roteiro com as fotos do álbum e uma nota por parada. Fica privado até você pedir para publicar; a equipe aprova antes de o link funcionar.</p>
          {prontos.length === 0 && <p className={`${cartao} m-0 p-4 text-sm text-sol-texto2`}>Você ainda não tem roteiro pronto para montar o diário.</p>}
          {prontos.map((v) => (
            <Link key={v.id} to={`/app/v2/diario/${v.id}`} className={`${cartao} flex items-center justify-between gap-3 p-4 no-underline text-sol-fundo`}>
              <span className="flex flex-col"><strong className="text-[15px]">{nomeCurto(v.destination) || "Roteiro"}</strong><span className="text-xs text-sol-texto2">{v.arrivalDate ? formatarData(v.arrivalDate) : ""}</span></span>
              <span className="text-sm font-bold text-sol-mar">Montar diário</span>
            </Link>
          ))}
          <p className="m-0 text-xs text-sol-texto2">Também da V2: no Álbum, o botão “Tirar foto para a Sol” abre a câmera direto.</p>
        </section>

        <section className="flex flex-col gap-2.5">
          <h2 className="m-0 text-base font-extrabold">Criadores e influencers</h2>
          <p className="m-0 text-sm leading-snug text-sol-texto2">Peça para ser criador, monte a sua vitrine pública com roteiros e produtos indicados e acompanhe os cliques. A equipe aprova cada item em Administração, aba Criadores.</p>
          <Link to="/app/v2/criador" className={`${btnSecundario} no-underline`}>Abrir a área do criador</Link>
        </section>

        <section className="flex flex-col gap-2.5">
          <h2 className="m-0 text-base font-extrabold">Importar de vídeo ou link</h2>
          <p className="m-0 text-sm leading-snug text-sol-texto2">Cole o link de uma página de viagem ou envie um vídeo seu. A Sol lista os lugares citados, você confirma, e eles viram um roteiro conferido para as suas datas.</p>
          <Link to="/app/v2/importar" className={`${btnSecundario} no-underline`}>Importar agora</Link>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="m-0 text-base font-extrabold">Próximas áreas da V2</h2>
          <ul className="m-0 p-0 list-none flex flex-col rounded-[18px] bg-white border border-sol-linha overflow-hidden">
            {AREAS.map(([nome, texto, estado]) => (
              <li key={nome} className="flex items-start justify-between gap-3 px-4 py-3 border-t border-sol-linha first:border-t-0">
                <span className="flex flex-col"><strong className="text-sm">{nome}</strong><span className="text-xs text-sol-texto2">{texto}</span></span>
                <span className="flex-none px-2 py-1 rounded-full bg-sol-areia text-[11px] font-bold">{estado}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
