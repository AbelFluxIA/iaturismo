import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Aviso, Carregando, H2, TopBar, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import { voltarSeguro } from "@/components/app/DicasDoLugar";
import { useViagens } from "@/contexts/ViagensContext";
import { equipeV2, temV2 } from "@/lib/v2";
import { nomeCurto } from "@/lib/roteiro";
import { LinhaNav, type AvisoTela } from "@/pages/app/AppCriadorPecas";
import { PublicarRoteiro, PublicarSoCriador, RoteiroPublicado } from "@/pages/app/AppPublicar";
import MeusPublicados, { estaNoAr } from "@/pages/app/AppPublicados";

// Diário, grupo, voos, importar e criadores (Sol_V2_Especificacao_Social). Desde 19/12/2026 para todo mundo (perfil.v2).
// O roteiro público (página aberta com "Usar este roteiro") é só de criador aprovado (RA-RPU-09, D-420):
// as outras contas veem a explicação e o caminho para pedir para ser criador.
// A página tem passos escolhidos pelo endereço (?tela=), no formato do protótipo v2:
//   (sem tela)                  a lista de recursos
//   ?tela=publicados            "Roteiros publicados" (AppPublicados.tsx)
//   ?tela=publicar&id=<roteiro> "Publicar na internet?" e, com o link no ar, "Roteiro publicado" (AppPublicar.tsx)
//   ?tela=so-criador[&id=]      "Publicar é só para criadores aprovados" (AppPublicar.tsx)
// "voltar=<caminho /app/...>" diz para onde a seta de voltar leva.
export interface Publicado { codigo: string; url: string; itineraryId: string; destino: string | null; chegada: string | null; publicadoEm: string; despublicadoEm: string | null; aberturas: number; usos: number; apagado: boolean }
// O que o painel do criador diz de cada roteiro publicado: estado na vitrine (null = fora) e parceria paga
export interface RoteiroCriador { codigo: string; vitrine: string | null; parceriaPaga: boolean }

const caminho = (tela: string, extra: Record<string, string> = {}, voltar?: string | null) => {
  const q = new URLSearchParams({ tela, ...extra });
  if (voltar) q.set("voltar", voltar);
  return `/app/v2?${q.toString()}`;
};

export default function AppV2() {
  const { profile, token } = useClientAuth();
  const { viagens } = useViagens();
  const [params] = useSearchParams();
  const navegar = useNavigate();
  const [publicados, setPublicados] = useState<Publicado[] | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [aviso, setAviso] = useState<AvisoTela | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  // Só criador aprovado (ou a equipe com os recursos desbloqueados, para testar) publica roteiro numa página aberta
  const [criador, setCriador] = useState<string | null>(null);
  const [roteirosCriador, setRoteirosCriador] = useState<RoteiroCriador[]>([]);
  const [grupos, setGrupos] = useState<{ codigo: string; itineraryId: string | null; dono: boolean; fechado: boolean; destino: string; chegada: string | null; pessoas: number }[]>([]);
  const v2 = temV2(profile);
  const podePublicar = equipeV2(profile) || criador === "aprovado";
  const tela = params.get("tela") ?? "";
  const voltar = voltarSeguro(params.get("voltar"));

  const carregar = useCallback(async (): Promise<Publicado[] | null> => {
    try {
      const r = await fetch(`${API_URL}/api/app/v2/roteiros-publicados`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.ok) {
        const lista = ((await r.json()).publicados ?? []) as Publicado[];
        setPublicados(lista); setFalhou(false);
        return lista;
      }
    } catch { /* cai no aviso de falha */ }
    // Sem resposta: fica com a lista que já estava na tela e avisa, em vez de mostrar "nenhum roteiro"
    setPublicados((antes) => antes ?? []); setFalhou(true);
    return null;
  }, [token]);
  const carregarCriador = useCallback(async (): Promise<RoteiroCriador[]> => {
    try {
      const r = await fetch(`${API_URL}/api/app/v2/criador`, { headers: { Authorization: `Bearer ${token}` } });
      const d = r.ok ? await r.json() : null;
      const lista = Array.isArray(d?.roteiros) ? (d.roteiros as RoteiroCriador[]) : [];
      setCriador(d?.estado ?? "nenhum"); setRoteirosCriador(lista);
      return lista;
    } catch { setCriador((antes) => antes ?? "nenhum"); return []; }
  }, [token]);
  useEffect(() => {
    if (!v2) return;
    void carregar();
    void carregarCriador();
    fetch(`${API_URL}/api/app/v2/grupos`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null)).then((d) => setGrupos(Array.isArray(d?.grupos) ? d.grupos : [])).catch(() => { /* a seção mostra só os botões de criar */ });
  }, [v2, carregar, carregarCriador, token]);

  if (profile && !v2) return <Navigate to="/app/perfil" replace />;
  if (!profile || publicados === null) return <Carregando />;

  const avisar = (texto: string, tom: AvisoTela["tom"] = "info", naTela = tela) => setAviso({ texto, tom, tela: naTela });
  const avisoDaTela = aviso && aviso.tela === tela ? aviso : null;

  // Devolve null quando deu certo, ou a frase do erro
  async function postar(rota: string, corpo: Record<string, unknown>): Promise<string | null> {
    try {
      const r = await fetch(`${API_URL}/api/app/v2/${rota}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) });
      if (r.ok) return null;
      const d = await r.json().catch(() => null);
      return typeof d?.error === "string" && d.error ? d.error : "Não consegui agora. Tente de novo.";
    } catch { return "Sem conexão."; }
  }

  // Publica (o link funciona na hora). Com parceria paga marcada, a página já nasce com o aviso de publicidade:
  // o servidor grava as duas coisas juntas. A segunda chamada só acontece se o aviso não tiver ficado ligado.
  async function publicar(itineraryId: string, parceriaPaga: boolean) {
    setAviso(null); setOcupado("publicar");
    const erro = await postar("roteiro/publicar", { itineraryId, parceriaPaga });
    const lista = await carregar();
    if (erro) avisar(erro, "erro");
    else {
      const doCriador = await carregarCriador();
      if (parceriaPaga) {
        const pub = lista?.find((p) => p.itineraryId === itineraryId && estaNoAr(p));
        const r = pub ? doCriador.find((x) => x.codigo === pub.codigo) : undefined;
        const falha = !r ? "sem-roteiro" : r.parceriaPaga ? null : await postar("criador/roteiro", { codigo: r.codigo, naVitrine: !!r.vitrine, parceriaPaga: true });
        if (!falha) await carregarCriador();
        else avisar(r ? "O roteiro foi publicado, mas não consegui ligar o aviso de publicidade. Ligue em “Tem parceria paga”, nesta tela, ou despublique o roteiro."
          : "O roteiro foi publicado, mas não consegui ligar o aviso de publicidade. Se ele tem parceria paga, despublique e tente de novo.", "erro");
      }
    }
    setOcupado(null);
  }
  async function despublicar(codigo: string, depois?: string): Promise<boolean> {
    setAviso(null); setOcupado(codigo);
    const erro = await postar("roteiro/despublicar", { codigo });
    // Sai da tela do roteiro antes de recarregar a lista, para ela não piscar como "ainda não publicado"
    if (!erro && depois) navegar(depois, { replace: true });
    await carregar();
    setOcupado(null);
    if (erro) { avisar(erro, "erro"); return false; }
    void carregarCriador();
    avisar("Roteiro despublicado. O link saiu do ar.", "ok", "publicados");
    return true;
  }
  async function mudarVitrine(codigo: string, naVitrine: boolean, parceriaPaga: boolean) {
    setAviso(null); setOcupado("vitrine");
    const erro = await postar("criador/roteiro", { codigo, naVitrine, parceriaPaga });
    await carregarCriador();
    if (erro) avisar(erro, "erro");
    setOcupado(null);
  }

  const ativos = publicados.filter(estaNoAr);
  const prontos = (viagens ?? []).filter((v) => v.pdfUrl || v.days > 0);
  const titulo = (destino: string | null | undefined, dias: number) => {
    const d = nomeCurto(destino) || "Roteiro";
    return dias > 0 ? `${d} em ${dias} ${dias === 1 ? "dia" : "dias"}` : d;
  };
  const tituloDe = (p: Publicado) => titulo(p.destino, (viagens ?? []).find((v) => v.id === p.itineraryId)?.days ?? 0);
  const aqui = `/app/v2?${params.toString()}`;

  // ── Roteiros publicados ──
  if (tela === "publicados") {
    if (criador === null) return <Carregando />;
    const volta = voltar ?? "/app/v2";
    if (!podePublicar && publicados.length === 0 && !falhou) return <PublicarSoCriador criador={criador} idRoteiro={null} voltar={volta} />;
    return (
      <MeusPublicados publicados={publicados} tituloDe={tituloDe} podePublicar={podePublicar} ocupado={ocupado} aviso={avisoDaTela} falhou={falhou} voltar={volta}
        paraPublicar={prontos.filter((v) => !ativos.some((p) => p.itineraryId === v.id)).map((v) => ({ id: v.id, titulo: titulo(v.destination, v.days), detalhe: formatarData(v.arrivalDate) ?? undefined }))}
        caminhoPublicar={(id) => caminho("publicar", { id }, aqui)} caminhoSoCriador={caminho("so-criador", {}, aqui)}
        aoTentar={() => { void carregar(); }} aoDespublicar={(codigo) => despublicar(codigo)} />
    );
  }

  // ── Publicar um roteiro / roteiro publicado ──
  if (tela === "publicar") {
    const id = params.get("id") ?? "";
    const volta = voltar ?? caminho("publicados");
    if (criador === null || viagens == null) return <Carregando />;
    const viagem = prontos.find((v) => v.id === id);
    const pub = ativos.find((p) => p.itineraryId === id);
    // Enquanto a publicação (e o aviso de publicidade, quando marcado) não termina, a tela de confirmar continua
    if (pub && ocupado !== "publicar") {
      const destino = nomeCurto(pub.destino ?? viagem?.destination);
      return (
        <RoteiroPublicado pub={pub} titulo={tituloDe(pub)} destino={destino} naVitrine={roteirosCriador.find((r) => r.codigo === pub.codigo) ?? null} ocupado={ocupado} aviso={avisoDaTela} avisar={avisar}
          voltar={volta} caminhoPublicados={voltar?.startsWith("/app/v2?tela=publicados") ? voltar : caminho("publicados")}
          aoDespublicar={() => { void despublicar(pub.codigo, voltar?.startsWith("/app/v2?tela=publicados") ? voltar : caminho("publicados")); }}
          aoMudarVitrine={(naVitrine, parceriaPaga) => { void mudarVitrine(pub.codigo, naVitrine, parceriaPaga); }} />
      );
    }
    if (!podePublicar) return <PublicarSoCriador criador={criador} idRoteiro={viagem ? id : null} voltar={voltar ?? "/app/v2"} />;
    if (!viagem) {
      return (
        <div className="flex flex-col">
          <TopBar title="Compartilhar roteiro" back={volta} />
          <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
            <Aviso tom="atencao">Este roteiro não foi encontrado ou ainda não está pronto.</Aviso>
            <Link to={caminho("publicados")} className={`${btnSecundario} no-underline`}>Ver os roteiros publicados</Link>
          </div>
        </div>
      );
    }
    return <PublicarRoteiro titulo={titulo(viagem.destination, viagem.days)} destino={nomeCurto(viagem.destination)} criadorAprovado={criador === "aprovado"} ocupado={ocupado === "publicar"} aviso={avisoDaTela}
      aoPublicar={(parceriaPaga) => { void publicar(id, parceriaPaga); }} voltar={volta} />;
  }

  // ── Publicar é só para criadores aprovados ──
  if (tela === "so-criador") {
    if (criador === null) return <Carregando />;
    const id = params.get("id");
    if (podePublicar) return <Navigate to={id ? caminho("publicar", { id }, voltar) : caminho("publicados", {}, voltar)} replace />;
    return <PublicarSoCriador criador={criador} idRoteiro={id && prontos.some((v) => v.id === id) ? id : null} voltar={voltar ?? "/app/v2"} />;
  }

  // ── Lista de recursos ──
  const linha = `${cartao} flex items-center justify-between gap-3 min-h-[56px] p-4 no-underline text-sol-fundo`;
  const texto = "m-0 text-sm leading-[1.45] text-sol-texto2";
  return (
    <div className="flex flex-col">
      <TopBar title="Diário e criadores" back="/app/perfil" />
      <div className="flex flex-col gap-5 px-5 pt-1 pb-4">
        <section className="flex flex-col gap-2.5" data-secao-diario>
          <H2>Diário da viagem</H2>
          <p className={texto}>Junta o roteiro com as fotos do álbum e uma nota por parada. Fica privado até você pedir para publicar; a equipe Sol confere antes de o link funcionar.</p>
          {prontos.length === 0 && <p className={`${cartao} m-0 p-4 text-sm text-sol-texto2`}>Você ainda não tem roteiro pronto para montar o diário.</p>}
          {prontos.map((v) => (
            <Link key={v.id} to={`/app/v2/diario/${v.id}`} className={linha}>
              <span className="flex flex-col min-w-0"><strong className="text-[15px] [overflow-wrap:anywhere]">{nomeCurto(v.destination) || "Roteiro"}</strong><span className="text-xs text-sol-texto2">{v.arrivalDate ? formatarData(v.arrivalDate) : ""}</span></span>
              <span className="flex-none text-sm font-bold text-sol-mar">Montar diário</span>
            </Link>
          ))}
          <p className="m-0 text-xs leading-[1.45] text-sol-texto2">No Álbum, o botão “Tirar foto” abre a câmera e a foto vai direto para o álbum da viagem.</p>
        </section>

        <section className="flex flex-col gap-2.5" data-secao-grupos>
          <H2>Roteiro em grupo</H2>
          <p className={texto}>Convide por link quem vai viajar junto. Cada pessoa sugere paradas e vota; você decide, fecha a versão final e vê quem confirmou.</p>
          {grupos.map((g) => (
            <Link key={g.codigo} to={`/app/v2/grupo/${g.codigo}`} className={linha}>
              <span className="flex flex-col min-w-0"><strong className="text-[15px] [overflow-wrap:anywhere]">{nomeCurto(g.destino) || "Roteiro"}</strong><span className="text-xs text-sol-texto2">{g.dono ? "Grupo seu" : "Você participa"} · {g.pessoas} {g.pessoas === 1 ? "pessoa" : "pessoas"}{g.fechado ? " · versão final" : ""}</span></span>
              <span className="flex-none text-sm font-bold text-sol-mar">Abrir</span>
            </Link>
          ))}
          {prontos.filter((v) => !grupos.some((g) => g.itineraryId === v.id)).map((v) => (
            <Link key={v.id} to={`/app/v2/grupo/roteiro/${v.id}`} className={linha}>
              <span className="flex flex-col min-w-0"><strong className="text-[15px] [overflow-wrap:anywhere]">{nomeCurto(v.destination) || "Roteiro"}</strong><span className="text-xs text-sol-texto2">{v.arrivalDate ? formatarData(v.arrivalDate) : ""}</span></span>
              <span className="flex-none text-sm font-bold text-sol-mar">Montar em grupo</span>
            </Link>
          ))}
          {prontos.length === 0 && grupos.length === 0 && <p className={`${cartao} m-0 p-4 text-sm text-sol-texto2`}>Você ainda não tem roteiro pronto para montar em grupo.</p>}
        </section>

        <section className="flex flex-col gap-2.5" data-secao-voos>
          <H2>Voos</H2>
          <p className={texto}>Guarde o seu voo na viagem e veja opções de passagem com o preço de agora. A compra é feita no site da companhia.</p>
          <Link to="/app/v2/voos" className={`${btnSecundario} no-underline`}>Abrir voos</Link>
        </section>

        <section className="flex flex-col gap-2.5" data-secao-importar>
          <H2>Importar de vídeo ou link</H2>
          <p className={texto}>Cole o link de uma página de viagem ou envie um vídeo seu. A Sol lista os lugares citados, você confirma, e eles viram um roteiro conferido para as suas datas.</p>
          <Link to="/app/v2/importar" className={`${btnSecundario} no-underline`}>Importar agora</Link>
        </section>

        <section className="flex flex-col gap-2.5" data-secao-criador>
          <H2>Criadores e influencers</H2>
          <p className={texto}>Para quem cria conteúdo de viagem: peça para ser criador, monte a sua vitrine pública com roteiros e produtos indicados e acompanhe os cliques. A equipe Sol confere cada pedido antes de aparecer.</p>
          <Link to="/app/v2/criador?voltar=%2Fapp%2Fv2" data-abrir-criador className={`${btnSecundario} no-underline`}>{criador === "aprovado" ? "Abrir o painel do criador" : criador === "analise" ? "Ver o meu pedido" : "Quero ser criador"}</Link>
        </section>

        <section className="flex flex-col gap-2.5" data-secao-publicar>
          <H2>Roteiro público</H2>
          <p className={texto}>Só para criadores aprovados. Publique o link de um roteiro: quem abre vê destino, dias e paradas, sem instalar nada, e pode usar o roteiro nas próprias datas.</p>
          {criador !== null && (podePublicar || publicados.length > 0
            ? <LinhaNav data-abrir-publicados to={caminho("publicados")} titulo="Roteiros publicados" detalhe={falhou ? "Publicar, ver os números e tirar do ar" : ativos.length === 0 ? "Nenhum link no ar" : `${ativos.length} ${ativos.length === 1 ? "link" : "links"} no ar`} />
            : <LinhaNav data-abrir-so-criador to={caminho("so-criador")} titulo="Publicar roteiro" detalhe="Só para criadores aprovados" />)}
        </section>
      </div>
    </div>
  );
}
