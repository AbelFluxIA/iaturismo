import { useCallback, useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Copy, ExternalLink, Share2 } from "lucide-react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Aviso, Carregando, TopBar, btnPrimario, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import { useViagens } from "@/contexts/ViagensContext";
import { equipeV2, temV2 } from "@/lib/v2";
import { nomeCurto } from "@/lib/roteiro";

// Diário, criadores e importar (Sol_V2_Especificacao_Social). Desde 19/12/2026 para todo mundo (perfil.v2).
// O roteiro público (página aberta com "Usar este roteiro") é só de criador aprovado (RA-RPU-09, D-420):
// para as outras contas o botão de publicar não aparece.
interface Publicado { codigo: string; url: string; itineraryId: string; destino: string | null; chegada: string | null; publicadoEm: string; despublicadoEm: string | null; aberturas: number; usos: number; apagado: boolean }

export default function AppV2() {
  const { profile, token } = useClientAuth();
  const { viagens } = useViagens();
  const [publicados, setPublicados] = useState<Publicado[] | null>(null);
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);

  // Só criador aprovado (ou a equipe com os recursos desbloqueados, para testar) publica roteiro numa página aberta
  const [criador, setCriador] = useState<string | null>(null);
  const [grupos, setGrupos] = useState<{ codigo: string; itineraryId: string | null; dono: boolean; fechado: boolean; destino: string; chegada: string | null; pessoas: number }[]>([]);
  const v2 = temV2(profile);
  const podePublicar = equipeV2(profile) || criador === "aprovado";

  const carregar = useCallback(async () => {
    try {
      const r = await fetch(`${API_URL}/api/app/v2/roteiros-publicados`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) setPublicados((await r.json()).publicados ?? []);
      else setPublicados([]);
    } catch { setPublicados([]); }
  }, [token]);
  useEffect(() => {
    if (!v2) return;
    void carregar();
    fetch(`${API_URL}/api/app/v2/criador`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null)).then((d) => setCriador(d?.estado ?? "nenhum")).catch(() => setCriador("nenhum"));
    fetch(`${API_URL}/api/app/v2/grupos`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null)).then((d) => setGrupos(Array.isArray(d?.grupos) ? d.grupos : [])).catch(() => { /* a seção mostra só os botões de criar */ });
  }, [v2, carregar, token]);

  if (profile && !v2) return <Navigate to="/app/perfil" replace />;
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
      <TopBar title="Diário e criadores" back="/app/perfil" />
      <div className="flex flex-col gap-4 px-5">
        {aviso && <p role="status" className="m-0 text-sm font-bold break-all">{aviso}</p>}

        <section className="flex flex-col gap-2.5">
          <h2 className="m-0 text-base font-extrabold">Diário da viagem</h2>
          <p className="m-0 text-sm leading-snug text-sol-texto2">Junta o roteiro com as fotos do álbum e uma nota por parada. Fica privado até você pedir para publicar; a equipe Sol confere antes de o link funcionar.</p>
          {prontos.length === 0 && <p className={`${cartao} m-0 p-4 text-sm text-sol-texto2`}>Você ainda não tem roteiro pronto para montar o diário.</p>}
          {prontos.map((v) => (
            <Link key={v.id} to={`/app/v2/diario/${v.id}`} className={`${cartao} flex items-center justify-between gap-3 p-4 no-underline text-sol-fundo`}>
              <span className="flex flex-col"><strong className="text-[15px]">{nomeCurto(v.destination) || "Roteiro"}</strong><span className="text-xs text-sol-texto2">{v.arrivalDate ? formatarData(v.arrivalDate) : ""}</span></span>
              <span className="text-sm font-bold text-sol-mar">Montar diário</span>
            </Link>
          ))}
          <p className="m-0 text-xs text-sol-texto2">No Álbum, o botão “Tirar foto para a Sol” abre a câmera e a foto vai direto para o álbum da viagem.</p>
        </section>

        <section className="flex flex-col gap-2.5" data-secao-grupos>
          <h2 className="m-0 text-base font-extrabold">Roteiro em grupo</h2>
          <p className="m-0 text-sm leading-snug text-sol-texto2">Convide por link quem vai viajar junto. Cada pessoa sugere paradas e vota; você decide, fecha a versão final e vê quem confirmou.</p>
          {grupos.map((g) => (
            <Link key={g.codigo} to={`/app/v2/grupo/${g.codigo}`} className={`${cartao} flex items-center justify-between gap-3 p-4 no-underline text-sol-fundo`}>
              <span className="flex flex-col min-w-0"><strong className="text-[15px] [overflow-wrap:anywhere]">{nomeCurto(g.destino) || "Roteiro"}</strong><span className="text-xs text-sol-texto2">{g.dono ? "Grupo seu" : "Você participa"} · {g.pessoas} {g.pessoas === 1 ? "pessoa" : "pessoas"}{g.fechado ? " · versão final" : ""}</span></span>
              <span className="flex-none text-sm font-bold text-sol-mar">Abrir</span>
            </Link>
          ))}
          {prontos.filter((v) => !grupos.some((g) => g.itineraryId === v.id)).map((v) => (
            <Link key={v.id} to={`/app/v2/grupo/roteiro/${v.id}`} className={`${cartao} flex items-center justify-between gap-3 p-4 no-underline text-sol-fundo`}>
              <span className="flex flex-col min-w-0"><strong className="text-[15px] [overflow-wrap:anywhere]">{nomeCurto(v.destination) || "Roteiro"}</strong><span className="text-xs text-sol-texto2">{v.arrivalDate ? formatarData(v.arrivalDate) : ""}</span></span>
              <span className="flex-none text-sm font-bold text-sol-mar">Montar em grupo</span>
            </Link>
          ))}
          {prontos.length === 0 && grupos.length === 0 && <p className={`${cartao} m-0 p-4 text-sm text-sol-texto2`}>Você ainda não tem roteiro pronto para montar em grupo.</p>}
        </section>

        <section className="flex flex-col gap-2.5" data-secao-voos>
          <h2 className="m-0 text-base font-extrabold">Voos</h2>
          <p className="m-0 text-sm leading-snug text-sol-texto2">Guarde o seu voo na viagem e veja opções de passagem com o preço de agora. A compra é feita no site da companhia.</p>
          <Link to="/app/v2/voos" className={`${btnSecundario} no-underline`}>Abrir voos</Link>
        </section>

        <section className="flex flex-col gap-2.5">
          <h2 className="m-0 text-base font-extrabold">Importar de vídeo ou link</h2>
          <p className="m-0 text-sm leading-snug text-sol-texto2">Cole o link de uma página de viagem ou envie um vídeo seu. A Sol lista os lugares citados, você confirma, e eles viram um roteiro conferido para as suas datas.</p>
          <Link to="/app/v2/importar" className={`${btnSecundario} no-underline`}>Importar agora</Link>
        </section>

        <section className="flex flex-col gap-2.5">
          <h2 className="m-0 text-base font-extrabold">Criadores e influencers</h2>
          <p className="m-0 text-sm leading-snug text-sol-texto2">Para quem cria conteúdo de viagem: peça para ser criador, monte a sua vitrine pública com roteiros e produtos indicados e acompanhe os cliques. A equipe Sol confere cada pedido antes de aparecer.</p>
          <Link to="/app/v2/criador" className={`${btnSecundario} no-underline`}>{criador === "aprovado" ? "Abrir a área do criador" : criador === "analise" ? "Ver o meu pedido" : "Quero ser criador"}</Link>
        </section>

        {podePublicar && (
        <section className="flex flex-col gap-2.5">
          <h2 className="m-0 text-base font-extrabold">Roteiro público compartilhável</h2>
          <p className="m-0 text-sm leading-snug text-sol-texto2">Só para criadores aprovados. Publique o link de um roteiro: quem abre vê destino, dias e paradas, sem instalar nada, e pode usar o roteiro nas datas dele.</p>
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
                  <div className="flex flex-col gap-2 p-3 rounded-xl bg-sol-painel text-[13px] leading-snug">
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
        )}
      </div>
    </div>
  );
}
