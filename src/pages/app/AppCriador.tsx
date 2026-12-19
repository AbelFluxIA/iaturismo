import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Aviso, Carregando, Chip, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { voltarSeguro } from "@/components/app/DicasDoLugar";
import { LinhaNav, Numero, ajuda, campo, nomeDoCampo, nota, rotuloPequeno, type AvisoTela } from "@/pages/app/AppCriadorPecas";
import MinhaVitrine from "@/pages/app/AppCriadorVitrine";
import ProdutoAdicionar, { type NovoProduto } from "@/pages/app/AppProdutoAdicionar";
import { copiarTexto } from "@/lib/copiar";
import { urlSegura } from "@/lib/utils";
import { temV2 } from "@/lib/v2";
import { MeusVideos } from "@/pages/app/AppCriadorVideos";

// V2 · Criadores e influencers (CRI-01, 02, 04, 05, 06 e 08), no formato do protótipo v2. Uma rota, /app/v2/criador,
// com a tela escolhida pelo estado da conta e, para quem foi aprovado, pelo endereço (?tela=):
//   sem pedido ou recusado   "Quero ser criador" (V2_CriadorPedido)
//   em análise               "Pedido de criador" (V2_CriadorEnviado)
//   aprovado                 "Painel do criador" (V2_PainelCriador)
//   aprovado, ?tela=vitrine  "Minha vitrine" (V2_Vitrine, em AppCriadorVitrine.tsx)
//   aprovado, ?tela=produto  "Adicionar produto" (V2_ProdutoAdicionar, em AppProdutoAdicionar.tsx)
// "voltar=<caminho /app/...>" diz para onde a seta de voltar da primeira tela leva (sem ele, o Perfil).
export interface RoteiroDaVitrine { codigo: string; url: string; destino: string | null; aberturas: number; usos: number; parceriaPaga: boolean; vitrine: string | null }
export interface Produto { id: number; titulo: string; descricao: string | null; site: string; imagem: string | null; publicidade: boolean; estado: string; motivo: string | null; cliques: number }
export interface Painel { estado: "nenhum" | "analise" | "aprovado" | "recusado"; motivo?: string | null; nomePublico?: string; bio?: string | null; especialidade?: string | null; redes?: Record<string, string>; vitrine?: string; cadastrosPeloLink?: number; roteiros?: RoteiroDaVitrine[]; produtos?: Produto[] }

const REDES = ["instagram", "tiktok", "youtube", "site"] as const;
const soma = (numeros: number[]) => numeros.reduce((total, n) => total + (Number.isFinite(n) ? n : 0), 0);

export default function AppCriador() {
  const { profile, token } = useClientAuth();
  const [params] = useSearchParams();
  const navegar = useNavigate();
  const [p, setP] = useState<Painel | null>(null);
  const [semResposta, setSemResposta] = useState(false);
  const [aviso, setAviso] = useState<AvisoTela | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [f, setF] = useState({ nomePublico: "", bio: "", especialidade: "", instagram: "", tiktok: "", youtube: "", site: "", aceitou: false });
  const preenchido = useRef(false);
  const v2 = temV2(profile);

  const carregar = useCallback(async () => {
    try {
      const r = await fetch(`${API_URL}/api/app/v2/criador`, { headers: { Authorization: `Bearer ${token}` } });
      setP(r.ok ? await r.json() : { estado: "nenhum" }); setSemResposta(false);
    } catch { setSemResposta(true); } // sem internet: fica com o que já estava na tela, em vez de mostrar o formulário de pedido
  }, [token]);
  useEffect(() => { if (v2) void carregar(); }, [v2, carregar]);
  // Pedido recusado: o formulário abre com o que foi enviado antes, para a pessoa ajustar
  useEffect(() => {
    if (!p || p.estado !== "recusado" || preenchido.current) return;
    preenchido.current = true;
    setF((antes) => ({ ...antes, nomePublico: p.nomePublico ?? "", bio: p.bio ?? "", especialidade: p.especialidade ?? "", instagram: p.redes?.instagram ?? "", tiktok: p.redes?.tiktok ?? "", youtube: p.redes?.youtube ?? "", site: p.redes?.site ?? "" }));
  }, [p]);

  const voltarDoEndereco = voltarSeguro(params.get("voltar"));
  const voltar = voltarDoEndereco ?? "/app/perfil";
  if (profile && !v2) return <Navigate to="/app/perfil" replace />;
  if (!p && semResposta) {
    return (
      <div className="flex flex-col">
        <TopBar title="Criador" back={voltar} />
        <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
          <Aviso tom="atencao">Não consegui abrir agora. Confira a internet e tente de novo.</Aviso>
          <button type="button" data-tentar-de-novo onClick={() => { setSemResposta(false); void carregar(); }} className={btnSecundario}>Tentar de novo</button>
        </div>
      </div>
    );
  }
  if (!p) return <Carregando />;

  const aprovado = p.estado === "aprovado";
  const tela = aprovado ? params.get("tela") ?? "" : "";
  const avisar = (texto: string, tom: AvisoTela["tom"] = "info", naTela = tela) => setAviso({ texto, tom, tela: naTela });
  const avisoDaTela = aviso && aviso.tela === tela ? aviso : null;
  // Endereço de cada tela do criador, levando junto para onde o painel volta
  const caminho = (t?: string) => {
    const q = new URLSearchParams();
    if (t) q.set("tela", t);
    if (voltarDoEndereco) q.set("voltar", voltarDoEndereco);
    const texto = q.toString();
    return `/app/v2/criador${texto ? `?${texto}` : ""}`;
  };

  async function chamar(rota: string, corpo: Record<string, unknown>): Promise<boolean> {
    setAviso(null); setOcupado(true);
    try {
      const r = await fetch(`${API_URL}/api/app/v2/criador/${rota}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) });
      const j = await r.json().catch(() => null);
      if (!r.ok) { avisar(j?.error ?? "Não consegui agora. Tente de novo.", "erro"); setOcupado(false); return false; }
    } catch { avisar("Sem conexão.", "erro"); setOcupado(false); return false; }
    await carregar(); setOcupado(false); return true;
  }
  function pedir(e: React.FormEvent) {
    e.preventDefault();
    if (!REDES.some((r) => f[r].trim())) { avisar("Informe pelo menos uma rede.", "erro"); return; }
    void chamar("pedir", { nomePublico: f.nomePublico, bio: f.bio, especialidade: f.especialidade, redes: { instagram: f.instagram, tiktok: f.tiktok, youtube: f.youtube, site: f.site }, aceitouTermos: f.aceitou });
  }
  async function enviarProduto(novo: NovoProduto) {
    if (!(await chamar("produto", { ...novo }))) return;
    navegar(caminho("vitrine"), { replace: true });
    avisar("Produto enviado para análise da equipe.", "ok", "vitrine");
  }
  async function retirarProduto(id: number): Promise<boolean> {
    const ok = await chamar("produto/retirar", { id });
    if (ok) avisar("Produto retirado.", "ok");
    return ok;
  }

  // ── Quero ser criador (sem pedido, ou pedido recusado) ──
  if (p.estado === "nenhum" || p.estado === "recusado") {
    return (
      <div className="flex flex-col" data-criador-pedido>
        <TopBar title="Quero ser criador" back={voltar} />
        <form onSubmit={pedir} className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
          {p.estado === "recusado" && (
            <section className={`${cartao} flex flex-col gap-2 px-4 py-3.5`} aria-label="Pedido anterior" data-criador-recusado>
              <div className="flex items-start gap-2"><span className="flex-1 min-w-0 text-base font-extrabold leading-snug">Pedido não aprovado</span><Chip tom="vermelho">Recusado</Chip></div>
              {p.motivo && <p data-motivo className="m-0 text-sm leading-[1.45] [overflow-wrap:anywhere]"><strong>Motivo:</strong> {p.motivo}</p>}
              <p className="m-0 text-sm leading-[1.45] text-sol-texto2">Você pode ajustar e pedir de novo.</p>
            </section>
          )}
          <p className="m-0 text-sm leading-[1.45] text-sol-texto2">Criadores têm uma página pública (vitrine) com os seus roteiros e produtos indicados, e um link próprio de convite.</p>

          <label className="flex flex-col gap-1 min-w-0"><span className={nomeDoCampo}>Nome público</span>
            <input required minLength={3} maxLength={40} value={f.nomePublico} onChange={(e) => setF({ ...f, nomePublico: e.target.value })} className={campo} /></label>
          <fieldset className="m-0 p-0 border-0 min-w-0 flex flex-col gap-2">
            <legend className={`${nomeDoCampo} mb-1 p-0`}>Suas redes (pelo menos uma)</legend>
            {REDES.map((r) => (
              <input key={r} aria-label={r} data-rede={r} maxLength={80} value={f[r]} onChange={(e) => setF({ ...f, [r]: e.target.value })}
                placeholder={r === "site" ? "Site" : `${r[0].toUpperCase()}${r.slice(1)} (ex.: @seunome)`} autoCapitalize="none" autoCorrect="off" className={campo} />
            ))}
          </fieldset>
          <label className="flex flex-col gap-1 min-w-0"><span className={nomeDoCampo}>Destino de especialidade (opcional)</span>
            <input maxLength={60} value={f.especialidade} onChange={(e) => setF({ ...f, especialidade: e.target.value })} placeholder="Ex.: litoral da Paraíba" className={campo} /></label>
          <label className="flex flex-col gap-1 min-w-0"><span className={nomeDoCampo}>Sobre você (opcional)</span>
            <textarea rows={2} maxLength={280} value={f.bio} onChange={(e) => setF({ ...f, bio: e.target.value })} className={`${campo} py-2.5`} />
            <span className={ajuda}>Aparece na sua vitrine, com o nome público, as redes e a especialidade.</span></label>

          <section className={`${cartao} flex flex-col gap-1.5 px-4 py-3.5 text-sm leading-[1.45]`} aria-label="Regras de criador">
            <span className={rotuloPequeno}>Regras de criador</span>
            <span>Todo roteiro e todo link de produto passa pela equipe antes de aparecer.</span>
            <span>Parceria paga, link de afiliado ou qualquer ganho seu precisa ser marcado: o aviso de publicidade aparece para quem vê.</span>
            <span>Só links seguros (https), sem encurtadores. A Sol não vende nem recebe pagamento dos produtos indicados.</span>
            <label className="flex items-center gap-2.5 min-h-[44px] text-sm font-bold">
              <input type="checkbox" data-aceitar-regras checked={f.aceitou} onChange={(e) => setF({ ...f, aceitou: e.target.checked })} className="flex-none w-[22px] h-[22px] accent-sol-mar" />Li e aceito as regras de criador
            </label>
          </section>

          <div role="note" className={nota}>A equipe Sol analisa o pedido. A resposta aparece aqui, no app.</div>
          {avisoDaTela && <Aviso tom={avisoDaTela.tom}>{avisoDaTela.texto}</Aviso>}
          <button type="submit" data-enviar-pedido disabled={ocupado || !f.aceitou} className={`${btnPrimario} mt-1 disabled:opacity-60`}>{ocupado ? "Enviando..." : "Enviar pedido"}</button>
        </form>
      </div>
    );
  }

  // ── Pedido de criador (em análise) ──
  if (p.estado === "analise") {
    return (
      <div className="flex flex-col" data-criador-enviado>
        <TopBar title="Pedido de criador" back={voltar} />
        <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
          <section className={`${cartao} flex flex-col gap-2 px-4 py-3.5`} aria-label="Pedido enviado">
            <div className="flex items-start gap-2"><span className="flex-1 min-w-0 text-base font-extrabold leading-snug">Pedido enviado</span><Chip tom="amarelo">Em análise</Chip></div>
            <p className="m-0 text-sm leading-[1.45] text-sol-texto2 [overflow-wrap:anywhere]">
              Você pediu como <strong className="text-sol-fundo">{p.nomePublico}</strong>. A equipe Sol está analisando; a resposta aparece aqui. Se o pedido for recusado, o motivo informado pela equipe aparece aqui.
            </p>
          </section>
          <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2">Enquanto o pedido está em análise, você não tem painel nem vitrine.</p>
          <Link to="/app/perfil" data-voltar-ao-perfil className={`${btnPrimario} !min-h-[52px] !text-base mt-1 no-underline`}>Voltar ao Perfil</Link>
        </div>
      </div>
    );
  }

  // ── Criador aprovado ──
  const roteiros = p.roteiros ?? [], produtos = p.produtos ?? [];
  const vitrine = urlSegura(p.vitrine ?? null);
  async function copiarVitrine() {
    if (!p?.vitrine) return;
    if (await copiarTexto(p.vitrine)) avisar("Link copiado.", "ok"); else avisar("Não consegui copiar. Toque e segure no link para copiar.");
  }
  async function compartilharVitrine() {
    if (!p?.vitrine) return;
    if (navigator.share) { try { await navigator.share({ title: `${p.nomePublico ?? "Criador"} na Sol`, url: p.vitrine }); return; } catch { /* a pessoa fechou: tenta copiar */ } }
    await copiarVitrine();
  }

  if (tela === "produto") return <ProdutoAdicionar ocupado={ocupado} aviso={avisoDaTela} avisar={avisar} aoEnviar={enviarProduto} voltar={caminho("vitrine")} nomePublico={p.nomePublico} />;
  if (tela === "videos") return <MeusVideos voltar={caminho()} />;
  if (tela === "vitrine") {
    return (
      <MinhaVitrine nomePublico={p.nomePublico} vitrine={vitrine} roteiros={roteiros} produtos={produtos} ocupado={ocupado} aviso={avisoDaTela}
        aoCompartilhar={compartilharVitrine} aoMudarRoteiro={(r, naVitrine, parceriaPaga) => { void chamar("roteiro", { codigo: r.codigo, naVitrine, parceriaPaga }); }} aoRetirarProduto={retirarProduto}
        voltar={caminho()} caminhoProduto={caminho("produto")} caminhoPublicados={`/app/v2?tela=publicados&voltar=${encodeURIComponent(caminho("vitrine"))}`} />
    );
  }

  return (
    <div className="flex flex-col" data-criador-painel>
      <TopBar title="Painel do criador" back={voltar} />
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
        <div className="flex items-center flex-wrap gap-x-2.5 gap-y-1">
          <span className="min-w-0 font-display text-[20px] leading-[1.2] font-extrabold [overflow-wrap:anywhere]">{p.nomePublico}</span>
          <span className="flex-none flex"><Chip tom="azul">Criador aprovado</Chip></span>
        </div>
        {p.especialidade && <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2 [overflow-wrap:anywhere]">{p.especialidade}</p>}

        {p.vitrine && (
          <section className={`${cartao} flex flex-col gap-2 px-4 py-3.5`} aria-label="Seu link próprio">
            <span className={rotuloPequeno}>Seu link próprio</span>
            <span data-url-vitrine className="text-[15px] font-bold [overflow-wrap:anywhere] select-all">{p.vitrine}</span>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" data-copiar-vitrine onClick={copiarVitrine} className={btnSecundario}>Copiar</button>
              <button type="button" data-compartilhar-vitrine onClick={compartilharVitrine} className={btnPrimario}>Compartilhar</button>
            </div>
            <span className={ajuda}>É o endereço da sua vitrine e leva o seu convite.</span>
          </section>
        )}
        {avisoDaTela && <Aviso tom={avisoDaTela.tom}>{avisoDaTela.texto}</Aviso>}

        <span className={rotuloPequeno}>Seus números</span>
        <div className="grid grid-cols-3 gap-2">
          <Numero data-numero="cadastros" valor={p.cadastrosPeloLink ?? 0} rotulo="Cadastros" />
          <Numero data-numero="usos" valor={soma(roteiros.map((r) => r.usos))} rotulo="Usos de roteiros" />
          <Numero data-numero="cliques" valor={soma(produtos.map((x) => x.cliques))} rotulo="Cliques em produtos" />
        </div>
        <p className={`m-0 ${ajuda}`}>Cadastros são os feitos pelo seu convite. Usos e cliques somam os roteiros e os produtos que estão em “Minha vitrine”.</p>

        <LinhaNav data-abrir-vitrine to={caminho("vitrine")} titulo="Minha vitrine" detalhe="Roteiros e produtos" />
        {vitrine && <LinhaNav data-ver-vitrine href={vitrine} titulo="Ver a vitrine" detalhe="Como quem visita vê" />}
        <LinhaNav data-abrir-videos to={caminho("videos")} titulo="Meus vídeos" detalhe="Estado de cada um e toques em “Assistir”" />
        <LinhaNav data-abrir-publicados to={`/app/v2?tela=publicados&voltar=${encodeURIComponent(caminho())}`} titulo="Roteiros publicados" detalhe="Publicar, ver os números e tirar do ar" />
      </div>
    </div>
  );
}
