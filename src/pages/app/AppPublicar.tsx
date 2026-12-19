import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Aviso, Chip, H1, H2, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { Confirmacao } from "@/pages/app/AppGrupoVotos";
import { Interruptor, LinhaMarca, LinhaNav, btnPerigo, nota, rotuloPequeno, type AvisoTela } from "@/pages/app/AppCriadorPecas";
import type { Publicado, RoteiroCriador } from "@/pages/app/AppV2";
import { copiarTexto } from "@/lib/copiar";
import { urlSegura } from "@/lib/utils";

// V2 · RPU: publicar um roteiro numa página aberta (só criador aprovado). Três passos da página /app/v2,
// escolhidos pelo endereço (?tela=): "Publicar na internet?" (protótipo V2_RoteiroPublicar), "Roteiro publicado"
// (V2_RoteiroPublicado) e "Publicar é só para criadores aprovados" (V2_PublicarSoCriador).
// O link passa a funcionar assim que a pessoa confirma; o que espera a equipe Sol é a entrada na vitrine.

const ESTADO_VITRINE = { aprovado: ["verde", "Na vitrine"], analise: ["amarelo", "Em análise"], recusado: ["vermelho", "Recusado"] } as const;
export function ChipVitrine({ estado }: { estado: string | null }) {
  const [tom, texto] = ESTADO_VITRINE[estado as keyof typeof ESTADO_VITRINE] ?? (["cinza", estado || "Fora da vitrine"] as const);
  return <Chip tom={tom}>{texto}</Chip>;
}

// ── "Publicar na internet?": o que aparece, o que nunca aparece e a confirmação ──
export function PublicarRoteiro({ titulo, destino, criadorAprovado, ocupado, aviso, aoPublicar, voltar }: {
  titulo: string; destino: string; criadorAprovado: boolean; ocupado: boolean; aviso: AvisoTela | null
  aoPublicar: (parceriaPaga: boolean) => void; voltar: string
}) {
  const navegar = useNavigate();
  const [parceria, setParceria] = useState(false);
  return (
    <div className="flex flex-col" data-tela-publicar>
      <TopBar title="Compartilhar roteiro" step={destino || undefined} back={voltar} />
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
        <H2>Publicar na internet?</H2>
        <p className="m-0 text-sm leading-[1.45] text-sol-texto2 [overflow-wrap:anywhere]">
          <strong className="text-sol-fundo">{titulo}.</strong> Quem tiver o link vê o roteiro sem instalar o app e pode usar nas próprias datas. Nada é publicado sem você confirmar.
        </p>

        <section className={`${cartao} flex flex-col gap-1 px-4 py-3.5`} aria-label="Vai aparecer" data-vai-aparecer>
          <span className={rotuloPequeno}>Vai aparecer</span>
          <ul className="m-0 p-0 list-none flex flex-col gap-1">
            <LinhaMarca aparece>Destino, número de dias e paradas de cada dia, com o horário</LinhaMarca>
            <LinhaMarca aparece>Tempo de deslocamento e custo estimado das paradas, quando houver</LinhaMarca>
            <LinhaMarca aparece>A data em que os lugares foram conferidos</LinhaMarca>
            <LinhaMarca aparece>{criadorAprovado ? "O seu nome público de criador ou o seu primeiro nome" : "O seu primeiro nome"}</LinhaMarca>
          </ul>
        </section>

        <section className={`${cartao} flex flex-col gap-1 px-4 py-3.5`} aria-label="Não vai aparecer" data-nao-vai-aparecer>
          <span className={rotuloPequeno}>Não vai aparecer</span>
          <ul className="m-0 p-0 list-none flex flex-col gap-1">
            <LinhaMarca aparece={false}>Sua hospedagem</LinhaMarca>
            <LinhaMarca aparece={false}>Seu nome completo e seu telefone</LinhaMarca>
            <LinhaMarca aparece={false}>As datas da sua viagem</LinhaMarca>
          </ul>
        </section>

        {criadorAprovado && (
          <div className={`${cartao} px-4 py-1.5`}>
            <Interruptor data-parceria-paga ligado={parceria} aoMudar={setParceria} desabilitado={ocupado} titulo="Tem parceria paga" detalhe="Mostra o aviso “Publicidade” para quem vê o roteiro" />
          </div>
        )}

        <div role="note" className={nota}>
          O link leva o seu convite: quem se cadastrar por ele fica ligado a você. O link funciona assim que você publicar e vale até você despublicar.
          {criadorAprovado && " Para aparecer na sua vitrine, o roteiro passa antes pela equipe Sol."}
        </div>

        {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

        <div className="grid grid-cols-2 gap-2 mt-1">
          <button type="button" data-agora-nao disabled={ocupado} onClick={() => navegar(voltar)} className={btnSecundario}>Agora não</button>
          <button type="button" data-publicar disabled={ocupado} onClick={() => aoPublicar(parceria)} className={`${btnPrimario} disabled:opacity-60`}>{ocupado ? "Publicando..." : "Publicar"}</button>
        </div>
      </div>
    </div>
  );
}

// ── "Roteiro publicado": link, copiar, compartilhar, vitrine e despublicar ──
export function RoteiroPublicado({ pub, titulo, destino, naVitrine, ocupado, aviso, avisar, aoDespublicar, aoMudarVitrine, voltar, caminhoPublicados }: {
  pub: Publicado; titulo: string; destino: string; naVitrine: RoteiroCriador | null; ocupado: string | null; aviso: AvisoTela | null
  avisar: (texto: string, tom?: AvisoTela["tom"]) => void
  aoDespublicar: () => void
  aoMudarVitrine: (naVitrine: boolean, parceriaPaga: boolean) => void
  voltar: string; caminhoPublicados: string
}) {
  const [confirmando, setConfirmando] = useState(false);
  const pagina = urlSegura(pub.url);
  const mudando = ocupado === "vitrine";

  async function copiar() { if (await copiarTexto(pub.url)) avisar("Link copiado.", "ok"); else avisar("Não consegui copiar. Toque e segure no link para copiar."); }
  async function compartilhar() {
    if (navigator.share) { try { await navigator.share({ title: `Roteiro: ${destino || "viagem"}`, url: pub.url }); return; } catch { /* a pessoa fechou: tenta copiar */ } }
    await copiar();
  }

  return (
    <div className="flex flex-col" data-roteiro-publicado={pub.codigo}>
      <TopBar title="Roteiro publicado" step={destino || undefined} back={voltar} />
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
        <div role="note" className="px-3.5 py-3 rounded-[14px] bg-sol-ok-claro text-sol-ok-texto text-sm leading-[1.45] [overflow-wrap:anywhere]">
          <strong>Seu roteiro está na internet.</strong> {titulo}. Você pode despublicar a qualquer momento.
        </div>

        <section className={`${cartao} flex flex-col gap-2 px-4 py-3.5`} aria-label="Link do roteiro">
          <span className={rotuloPequeno}>Link do roteiro</span>
          <span data-url className="text-[15px] font-bold [overflow-wrap:anywhere] select-all">{pub.url}</span>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" data-copiar-link onClick={copiar} className={btnSecundario}>Copiar link</button>
            <button type="button" data-compartilhar-link onClick={compartilhar} className={btnPrimario}>Compartilhar</button>
          </div>
        </section>

        {aviso && aviso.tom !== "erro" && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

        {pagina && <LinhaNav data-ver-pagina href={pagina} titulo="Ver a página pública" detalhe="Como quem visita vê" />}
        <LinhaNav data-abrir-publicados to={caminhoPublicados} titulo="Meus roteiros publicados" detalhe="Aberturas e usos de cada link" />

        {naVitrine && (
          <section className={`${cartao} flex flex-col gap-1.5 px-4 py-3.5`} aria-label="Na sua vitrine" data-vitrine-do-roteiro={naVitrine.vitrine ?? "fora"}>
            <div className="flex items-center gap-2">
              <span className={`${rotuloPequeno} flex-1 !mt-0`}>Na sua vitrine</span>
              <ChipVitrine estado={naVitrine.vitrine} />
            </div>
            <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2">
              {naVitrine.vitrine === "analise" ? "A equipe Sol confere antes de o roteiro aparecer na sua vitrine. O link acima já funciona para quem recebe."
                : naVitrine.vitrine === "aprovado" ? "Este roteiro aparece na sua vitrine pública."
                : naVitrine.vitrine === "recusado" ? "A equipe Sol não aprovou este roteiro para a vitrine."
                : "Este roteiro não está na sua vitrine. Ao pôr, a equipe Sol confere antes de ele aparecer lá."}
            </p>
            <Interruptor data-parceria-paga ligado={naVitrine.parceriaPaga} desabilitado={mudando} aoMudar={(v) => aoMudarVitrine(!!naVitrine.vitrine, v)}
              titulo="Tem parceria paga" detalhe="Mostra o aviso “Publicidade” para quem vê o roteiro" />
            <button type="button" data-vitrine-mudar disabled={mudando} onClick={() => aoMudarVitrine(!naVitrine.vitrine, naVitrine.parceriaPaga)} className={`${btnSecundario} disabled:opacity-60`}>
              {naVitrine.vitrine ? "Tirar da vitrine" : "Pôr na vitrine"}
            </button>
          </section>
        )}

        {/* Os erros ficam aqui, entre a vitrine e o "Despublicar": ao lado do botão que a pessoa acabou de tocar */}
        {aviso && aviso.tom === "erro" && <Aviso tom="erro">{aviso.texto}</Aviso>}

        <div className="flex flex-col gap-2 mt-1">
          {confirmando ? (
            <Confirmacao titulo="Despublicar este roteiro?" texto="O link sai do ar na hora." manter="Manter" confirmar={ocupado === pub.codigo ? "Despublicando..." : "Despublicar"} perigo ocupado={ocupado === pub.codigo}
              aoManter={() => setConfirmando(false)} aoConfirmar={aoDespublicar} />
          ) : (
            <button type="button" data-despublicar onClick={() => setConfirmando(true)} className={btnPerigo}>Despublicar</button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── "Publicar é só para criadores aprovados" ──
export function PublicarSoCriador({ criador, idRoteiro, voltar }: { criador: string | null; idRoteiro: string | null; voltar: string }) {
  const pedido = criador === "analise";
  const { pathname, search } = useLocation();
  return (
    <div className="flex flex-col" data-so-criador>
      <TopBar title="Publicar roteiro" step="Roteiros" back={voltar} />
      <div className="flex flex-col gap-3 px-5 pt-1 pb-4">
        <H1>Publicar é só para criadores aprovados</H1>
        <p className="m-0 text-[15px] leading-[1.45] text-sol-texto2">
          Roteiro público, com página aberta, vitrine e “Usar este roteiro”, é para criadores aprovados pela equipe Sol. Seus roteiros nascem privados.
        </p>
        {pedido && <Aviso tom="neutro">Seu pedido de criador está em análise. A resposta aparece em “Pedido de criador”.</Aviso>}
        {!idRoteiro && <p className="m-0 text-sm leading-[1.45] text-sol-texto2">Para mandar um roteiro só para quem você escolher, abra o roteiro e toque em “Enviar roteiro”: ele gera um link privado.</p>}
        <div className="grid grid-cols-2 gap-2 mt-1">
          <Link to={`/app/v2/criador?voltar=${encodeURIComponent(pathname + search)}`} data-ser-criador className={`${btnSecundario} no-underline text-center`}>{pedido ? "Ver o pedido" : "Ser criador"}</Link>
          {idRoteiro
            ? <Link to={`/app/v2/enviar/${encodeURIComponent(idRoteiro)}`} data-ir-link-privado className={`${btnPrimario} no-underline text-center`}>Link privado</Link>
            : <Link to="/app/roteiro" data-meus-roteiros className={`${btnPrimario} no-underline text-center`}>Meus roteiros</Link>}
        </div>
      </div>
    </div>
  );
}
