import { useState } from "react";
import { Link } from "react-router-dom";
import { Aviso, Chip, H2, TopBar, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import { Confirmacao, linkAcao } from "@/pages/app/AppGrupoVotos";
import { LinhaNav, Numero, btnPerigo, type AvisoTela } from "@/pages/app/AppCriadorPecas";
import type { Publicado } from "@/pages/app/AppV2";
import { urlSegura } from "@/lib/utils";

// V2 · RPU: "Roteiros publicados" (protótipo V2_MeusPublicados), passo ?tela=publicados da página /app/v2.
// Cada link com o estado, as aberturas e os usos; o que saiu do ar continua na lista, sem botões.
// Embaixo, os roteiros prontos que ainda não têm link no ar, para publicar.

export const estaNoAr = (p: Publicado) => !p.despublicadoEm && !p.apagado;

export default function MeusPublicados({ publicados, paraPublicar, tituloDe, caminhoPublicar, podePublicar, caminhoSoCriador, ocupado, aviso, falhou, aoTentar, aoDespublicar, voltar }: {
  publicados: Publicado[]
  paraPublicar: { id: string; titulo: string; detalhe?: string }[]
  tituloDe: (p: Publicado) => string
  caminhoPublicar: (itineraryId: string) => string
  podePublicar: boolean
  caminhoSoCriador: string
  ocupado: string | null
  aviso: AvisoTela | null
  falhou: boolean
  aoTentar: () => void
  aoDespublicar: (codigo: string) => Promise<boolean>
  voltar: string
}) {
  const [confirmando, setConfirmando] = useState<string | null>(null);
  // No ar primeiro; o que saiu do ar fica depois, na ordem em que veio
  const lista = [...publicados.filter(estaNoAr), ...publicados.filter((p) => !estaNoAr(p))];

  return (
    <div className="flex flex-col" data-meus-publicados>
      <TopBar title="Roteiros publicados" back={voltar} />
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
        <p className="m-0 text-sm leading-[1.45] text-sol-texto2">Veja o efeito de cada link e tire do ar quando quiser. Despublicar tira o link do ar na hora.</p>

        {aviso && !(aviso.tom === "erro" && confirmando) && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}
        {falhou && (
          <>
            <Aviso tom="atencao">Não consegui carregar os roteiros publicados agora. Confira a internet e tente de novo.</Aviso>
            <button type="button" data-tentar-de-novo onClick={aoTentar} className={btnSecundario}>Tentar de novo</button>
          </>
        )}

        {!falhou && lista.length === 0 && <p data-sem-publicados className={`${cartao} m-0 p-4 text-sm leading-[1.45] text-sol-texto2`}>Você ainda não publicou nenhum roteiro.</p>}

        {lista.map((p) => {
          const noAr = estaNoAr(p);
          const pagina = noAr ? urlSegura(p.url) : null;
          const publicadoEm = formatarData(p.publicadoEm), despublicadoEm = formatarData(p.despublicadoEm);
          return (
            <article key={p.codigo} data-publicado={p.codigo} data-estado={noAr ? "publicado" : p.apagado ? "apagado" : "despublicado"} className={`${cartao} flex flex-col gap-2 px-4 py-3.5`}>
              <div className="flex items-start gap-2">
                <span className="flex-1 min-w-0 text-base font-extrabold leading-snug [overflow-wrap:anywhere]">{tituloDe(p)}</span>
                {noAr ? <Chip tom="verde">Publicado</Chip> : p.despublicadoEm ? <Chip tom="cinza">Despublicado</Chip> : <Chip tom="cinza">Roteiro apagado</Chip>}
              </div>
              <span className="text-[13px] leading-snug text-sol-texto2">
                {noAr ? (publicadoEm ? `Publicado em ${publicadoEm}` : "Publicado")
                  : [despublicadoEm ? `Despublicado em ${despublicadoEm}` : publicadoEm ? `Publicado em ${publicadoEm}` : "", p.apagado && p.despublicadoEm ? "roteiro apagado" : ""].filter(Boolean).join(" · ")}
              </span>
              <div className="grid grid-cols-2 gap-2">
                <Numero data-aberturas valor={p.aberturas} rotulo="Aberturas" />
                <Numero data-usos valor={p.usos} rotulo="Usos" />
              </div>
              {noAr && (
                confirmando === p.codigo ? (
                  <>
                  {aviso?.tom === "erro" && <Aviso tom="erro">{aviso.texto}</Aviso>}
                  <Confirmacao titulo="Despublicar este roteiro?" texto="O link sai do ar na hora." manter="Manter" confirmar={ocupado === p.codigo ? "Despublicando..." : "Despublicar"} perigo ocupado={ocupado === p.codigo}
                    aoManter={() => setConfirmando(null)} aoConfirmar={async () => { if (await aoDespublicar(p.codigo)) setConfirmando(null); }} />
                  </>
                ) : (
                  <>
                    <div className={`grid gap-2 ${pagina ? "grid-cols-2" : "grid-cols-1"}`}>
                      {pagina && <a href={pagina} target="_blank" rel="noopener noreferrer" data-ver-pagina className={`${btnSecundario} no-underline text-center`}>Ver página</a>}
                      <button type="button" data-despublicar onClick={() => setConfirmando(p.codigo)} className={btnPerigo}>Despublicar</button>
                    </div>
                    <Link to={caminhoPublicar(p.itineraryId)} data-abrir-link className={`${linkAcao} self-start text-sol-mar`}>Link, compartilhar e vitrine</Link>
                  </>
                )
              )}
            </article>
          );
        })}

        {lista.length > 0 && <p className="m-0 text-xs leading-[1.45] text-sol-texto2">“Usos” são as pessoas que tocaram em “Usar este roteiro” na página.</p>}

        {podePublicar ? (
          <section className="flex flex-col gap-2.5 mt-1" aria-label="Publicar um roteiro" data-para-publicar>
            <H2>Publicar um roteiro</H2>
            {paraPublicar.length === 0
              ? <p className={`${cartao} m-0 p-4 text-sm leading-[1.45] text-sol-texto2`}>{publicados.some(estaNoAr) ? "Todos os seus roteiros prontos já têm link no ar." : "Você ainda não tem roteiro pronto para publicar."}</p>
              : paraPublicar.map((v) => <LinhaNav key={v.id} data-publicar-roteiro={v.id} to={caminhoPublicar(v.id)} titulo={v.titulo} detalhe={v.detalhe ? `${v.detalhe} · sem link público` : "Sem link público"} />)}
          </section>
        ) : (
          <LinhaNav data-abrir-so-criador to={caminhoSoCriador} titulo="Publicar um roteiro" detalhe="Só para criadores aprovados" />
        )}
      </div>
    </div>
  );
}
