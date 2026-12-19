import { useState } from "react";
import { Link } from "react-router-dom";
import { ImageOff } from "lucide-react";
import { Aviso, Chip, H2, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { Confirmacao, linkAcao } from "@/pages/app/AppGrupoVotos";
import { Interruptor, LinhaNav, soHttps, type AvisoTela } from "@/pages/app/AppCriadorPecas";
import { ChipVitrine } from "@/pages/app/AppPublicar";
import type { Produto, RoteiroDaVitrine } from "@/pages/app/AppCriador";
import { nomeCurto } from "@/lib/roteiro";
import { urlSegura } from "@/lib/utils";

// V2 · CRI: "Minha vitrine" (protótipo V2_Vitrine), passo ?tela=vitrine de /app/v2/criador.
// Roteiros publicados, com o estado de cada um na vitrine, e produtos indicados. A vitrine pública
// mostra só o que a equipe Sol aprovou; aqui o criador vê tudo, com o estado ao lado.

const ESTADO_PRODUTO = { aprovado: ["verde", "No ar"], analise: ["amarelo", "Em análise"], recusado: ["vermelho", "Não aprovado"] } as const;

// Imagem do produto (56 px). Sem imagem, ou se ela não carregar, fica o quadro cinza.
function ImagemDoProduto({ url }: { url: string | null }) {
  const [falhou, setFalhou] = useState(false);
  return (
    <span aria-hidden className="flex-none flex items-center justify-center w-14 h-14 rounded-[10px] bg-sol-painel text-sol-texto2 overflow-hidden">
      {url && !falhou ? <img src={url} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFalhou(true)} className="w-full h-full object-cover" /> : <ImageOff size={20} />}
    </span>
  );
}

export default function MinhaVitrine({ nomePublico, vitrine, roteiros, produtos, ocupado, aviso, aoCompartilhar, aoMudarRoteiro, aoRetirarProduto, voltar, caminhoProduto, caminhoPublicados }: {
  nomePublico?: string
  vitrine: string | null
  roteiros: RoteiroDaVitrine[]
  produtos: Produto[]
  ocupado: boolean
  aviso: AvisoTela | null
  aoCompartilhar: () => void
  aoMudarRoteiro: (r: RoteiroDaVitrine, naVitrine: boolean, parceriaPaga: boolean) => void
  aoRetirarProduto: (id: number) => Promise<boolean>
  voltar: string; caminhoProduto: string; caminhoPublicados: string
}) {
  const [retirando, setRetirando] = useState<number | null>(null);
  // Cartão em que a pessoa mexeu por último: o erro aparece nele, e não lá no alto da tela
  const [ultimo, setUltimo] = useState<string | null>(null);
  const erroDe = (chave: string) => (aviso?.tom === "erro" && ultimo === chave ? <Aviso tom="erro">{aviso.texto}</Aviso> : null);

  return (
    <div className="flex flex-col" data-criador-vitrine>
      <TopBar title="Minha vitrine" step={nomePublico || undefined} back={voltar} />
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
        <p className="m-0 text-sm leading-[1.45] text-sol-texto2">Escolha o que aparece. A vitrine pública mostra só o que foi aprovado pela equipe Sol.</p>
        {vitrine && (
          <div className="grid grid-cols-2 gap-2">
            <a href={vitrine} target="_blank" rel="noopener noreferrer" data-ver-vitrine className={`${btnSecundario} !px-2 no-underline text-center`}>Ver como visitante</a>
            <button type="button" data-compartilhar-vitrine onClick={() => { setUltimo(null); aoCompartilhar(); }} className={`${btnPrimario} !px-2`}>Compartilhar vitrine</button>
          </div>
        )}
        {aviso && !(aviso.tom === "erro" && ultimo) && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

        <section className="flex flex-col gap-2.5" aria-label="Roteiros" data-vitrine-roteiros>
          <div className="mt-1.5"><H2>Roteiros</H2></div>
          {roteiros.length === 0 && <p className={`${cartao} m-0 p-4 text-sm leading-[1.45] text-sol-texto2`}>Nenhum roteiro publicado. Publique um roteiro e ele aparece aqui, para você pôr na vitrine.</p>}
          {roteiros.map((r) => {
            const pagina = urlSegura(r.url);
            return (
              <article key={r.codigo} data-roteiro-vitrine={r.codigo} data-estado={r.vitrine ?? "fora"} className={`${cartao} flex flex-col gap-1.5 px-4 py-3.5`}>
                <div className="flex items-start gap-2">
                  <span className="flex-1 min-w-0 text-[15px] font-bold leading-snug [overflow-wrap:anywhere]">{nomeCurto(r.destino) || "Roteiro"}</span>
                  <ChipVitrine estado={r.vitrine} />
                </div>
                <span className="text-[13px] leading-snug text-sol-texto2">
                  {r.aberturas} {r.aberturas === 1 ? "abertura" : "aberturas"} · {r.usos} {r.usos === 1 ? "uso" : "usos"}
                  {r.vitrine === "analise" ? " · a equipe Sol confere antes de aparecer" : ""}
                </span>
                <Interruptor data-parceria-paga ligado={r.parceriaPaga} desabilitado={ocupado} aoMudar={(v) => { setUltimo(`r-${r.codigo}`); aoMudarRoteiro(r, !!r.vitrine, v); }}
                  titulo="Tem parceria paga" detalhe="Mostra o aviso “Publicidade” para quem vê o roteiro" />
                <div className={`grid gap-2 ${pagina ? "grid-cols-2" : "grid-cols-1"}`}>
                  {pagina && <a href={pagina} target="_blank" rel="noopener noreferrer" data-ver-pagina className={`${btnSecundario} no-underline text-center`}>Ver página</a>}
                  <button type="button" data-vitrine-mudar disabled={ocupado} onClick={() => { setUltimo(`r-${r.codigo}`); aoMudarRoteiro(r, !r.vitrine, r.parceriaPaga); }} className={`${btnSecundario} disabled:opacity-60`}>{r.vitrine ? "Tirar da vitrine" : "Pôr na vitrine"}</button>
                </div>
                {erroDe(`r-${r.codigo}`)}
              </article>
            );
          })}
          <LinhaNav data-abrir-publicados to={caminhoPublicados} titulo="Roteiros publicados" detalhe="Publicar outro roteiro ou tirar um link do ar" />
        </section>

        <section className="flex flex-col gap-2.5" aria-label="Produtos" data-vitrine-produtos>
          <div className="mt-1.5"><H2>Produtos</H2></div>
          <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2">Links para fora da Sol. A Sol não vende nem recebe pagamento dos produtos indicados.</p>
          {produtos.length === 0 && <p className={`${cartao} m-0 p-4 text-sm leading-[1.45] text-sol-texto2`}>Você ainda não indicou nenhum produto.</p>}
          {produtos.map((x) => {
            const [tom, estado] = ESTADO_PRODUTO[x.estado as keyof typeof ESTADO_PRODUTO] ?? (["cinza", x.estado] as const);
            return (
              <article key={x.id} data-produto={x.id} data-estado={x.estado} className="flex flex-col gap-1 p-2 rounded-[14px] border border-sol-linha bg-white">
                <div className="flex items-center gap-2.5 min-h-[56px]">
                  <ImagemDoProduto url={soHttps(x.imagem)} />
                  <span className="flex-1 min-w-0 flex flex-col gap-[3px]">
                    <span className="text-sm font-bold leading-snug [overflow-wrap:anywhere]">{x.titulo}</span>
                    <span className="text-xs leading-snug text-sol-texto2 [overflow-wrap:anywhere]">{x.site} · {x.cliques} {x.cliques === 1 ? "clique" : "cliques"}</span>
                    <span className="flex flex-wrap gap-1">
                      <Chip tom={tom}>{estado}</Chip>
                      {x.publicidade && <Chip tom="amarelo">Com aviso de publicidade</Chip>}
                    </span>
                  </span>
                </div>
                {x.estado === "recusado" && x.motivo && <span data-motivo className="px-1.5 text-xs leading-[1.45] text-sol-sos [overflow-wrap:anywhere]">Motivo: {x.motivo}</span>}
                {erroDe(`p-${x.id}`)}
                {retirando === x.id ? (
                  <Confirmacao titulo="Retirar este produto?" texto="Ele sai do ar na hora." manter="Manter" confirmar={ocupado ? "Retirando..." : "Retirar"} perigo ocupado={ocupado}
                    aoManter={() => setRetirando(null)} aoConfirmar={async () => { setUltimo(`p-${x.id}`); if (await aoRetirarProduto(x.id)) { setRetirando(null); setUltimo(null); } }} />
                ) : (
                  <button type="button" data-retirar-produto disabled={ocupado} onClick={() => setRetirando(x.id)} className={`${linkAcao} self-start px-1.5 text-sol-sos`}>Retirar produto</button>
                )}
              </article>
            );
          })}
          <Link to={caminhoProduto} data-adicionar-produto className={`${btnSecundario} no-underline`}>Adicionar produto</Link>
        </section>
      </div>
    </div>
  );
}
