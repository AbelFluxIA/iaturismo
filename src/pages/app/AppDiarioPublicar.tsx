import { useState } from "react";
import { Check, X } from "lucide-react";
import { Aviso, LinhaValor, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { Confirmacao, linkAcao } from "@/pages/app/AppGrupoVotos";
import { AvisosDaSituacao, EtiquetaEstado, contarDiario, foiEnviado, rotuloPequeno, type AvisoDiario, type Diario } from "@/pages/app/AppDiarioComum";
import { copiarTexto } from "@/lib/copiar";
import { nomeCurto } from "@/lib/roteiro";

// V2 · Diário: as duas telas de publicar, passos da mesma página (/app/v2/diario/:id):
// ?tela=publicar → revisão antes de pedir (protótipo V2_DiarioPublicar): o que aparece, o que fica de fora e o pedido;
// ?tela=link     → depois do pedido: situação, link para copiar e compartilhar, e tirar do ar.
// As chamadas ao servidor ficam em AppDiario.

const NAO_COPIOU = "Não consegui copiar. Toque e segure no link para copiar.";

function Linha({ aparece, children }: { aparece: boolean; children: string }) {
  return (
    <li data-aparece={aparece ? "sim" : "nao"} className="flex items-start gap-2.5 min-h-[36px] text-sm leading-[1.45]">
      <span aria-hidden className={`flex-none flex items-center justify-center w-[22px] h-[22px] mt-px rounded-full ${aparece ? "bg-sol-ok-claro text-sol-ok-texto" : "bg-sol-sos-claro text-sol-sos ring-1 ring-sol-sos/25"}`}>
        {aparece ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}
      </span>
      <span className="flex-1 min-w-0 [overflow-wrap:anywhere]"><span className="sr-only">{aparece ? "Aparece: " : "Não aparece: "}</span>{children}</span>
    </li>
  );
}

export default function DiarioPublicar({ d, notas, ocultas, ocupado, aviso, avisar, aoPublicar, voltar }: {
  d: Diario
  notas: Record<string, string>
  ocultas: Set<string>
  ocupado: boolean
  aviso: AvisoDiario | null
  avisar: (texto: string, tom?: AvisoDiario["tom"]) => void
  aoPublicar: () => void
  voltar: () => void
}) {
  const n = contarDiario(d, notas, ocultas);
  const reenvio = foiEnviado(d);
  const comLink = !!d.url && d.estado !== "privado";

  return (
    <div className="flex flex-col">
      <TopBar title="Publicar diário" step={d.destino ? `Diário · ${d.destino}` : "Diário"} aoVoltar={voltar} />
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4" data-diario-tela="publicar" data-diario-estado={d.estado}>
        <p className="m-0 text-sm leading-[1.45] text-sol-texto2">Confira o que aparece no link do diário. É um link diferente do link de fotos de 30 dias.</p>

        <ul className={`${cartao} m-0 list-none flex flex-col gap-1 px-4 py-3.5`} aria-label="O que aparece e o que fica de fora">
          <Linha aparece>Destino, dias e as paradas com foto ou nota</Linha>
          <Linha aparece>As fotos que você deixou visíveis e as suas notas</Linha>
          <Linha aparece>O seu primeiro nome</Linha>
          <Linha aparece={false}>Localização exata</Linha>
          <Linha aparece={false}>Hospedagem, nome completo e telefone</Linha>
          <Linha aparece={false}>As fotos ocultas</Linha>
        </ul>

        <section className={`${cartao} flex flex-col px-4 py-1.5`} aria-label="O que está no diário agora" data-diario-numeros>
          <LinhaValor rotulo="Paradas com foto visível ou nota">{n.paradasQueAparecem} de {n.paradas}</LinhaValor>
          <LinhaValor rotulo="Fotos visíveis">{n.fotosVisiveis} de {n.fotos}</LinhaValor>
          <LinhaValor rotulo="Paradas com nota">{n.notas}</LinhaValor>
        </section>
        {n.paradasQueAparecem === 0 && <Aviso tom="atencao">Nenhuma parada tem foto visível ou nota. Só as paradas com foto ou nota aparecem no diário.</Aviso>}

        <div role="note" className="px-3.5 py-3 rounded-[14px] bg-sol-atencao text-sol-atencao-texto text-sm leading-[1.45]">
          {d.noAr ? "A equipe Sol confere antes: até lá a versão anterior segue no ar." : "A equipe Sol confere antes de o link funcionar. Até lá, o link mostra “Em análise”."}
        </div>

        <section className={`${cartao} flex flex-col gap-2 px-4 py-3.5`} aria-label="Situação">
          <div className="flex items-center gap-2">
            <span className="flex-1 min-w-0 font-extrabold">Situação</span>
            <EtiquetaEstado d={d} />
          </div>
          {d.estado === "privado" && <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2">Só você vê.</p>}
          {d.estado === "recusado" && <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2 [overflow-wrap:anywhere]">A equipe não aprovou.{d.motivo ? ` Motivo: ${d.motivo}` : ""}</p>}
          {d.estado === "analise" && <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2">{d.noAr ? "Nova versão em análise. A anterior segue no ar." : "Em análise pela equipe."}</p>}
          {d.estado === "publico" && d.motivo && <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2 [overflow-wrap:anywhere]">A última atualização não foi aprovada: {d.motivo}. A versão anterior segue no ar.</p>}
          {comLink && (
            <>
              <span data-url className="font-mono text-sm [overflow-wrap:anywhere] select-all">{d.url}</span>
              <button type="button" data-copiar-link onClick={async () => { const ok = await copiarTexto(d.url!); avisar(ok ? "Link copiado." : NAO_COPIOU, ok ? "ok" : "info"); }} className={`${linkAcao} self-start -my-1.5 text-sol-mar`}>Copiar link</button>
            </>
          )}
        </section>

        <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2">Vai a público exatamente o que está aqui agora. O que você mudar depois só aparece quando enviar de novo. Quando o álbum expira, o diário continua, sem as fotos.</p>

        {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

        <div className="grid grid-cols-2 gap-2 mt-1">
          <button type="button" data-voltar-ao-diario disabled={ocupado} onClick={voltar} className={`${btnSecundario} !px-2 text-center`}>Voltar ao diário</button>
          <button type="button" data-publicar disabled={ocupado} onClick={aoPublicar} className={`${btnPrimario} !px-2 text-center`}>{ocupado ? "Enviando..." : reenvio ? "Enviar nova versão" : "Publicar assim"}</button>
        </div>
      </div>
    </div>
  );
}

export function DiarioLink({ d, mudou, ocupado, aviso, avisar, aoNovaVersao, aoTirarDoAr, voltar }: {
  d: Diario
  mudou: boolean
  ocupado: boolean
  aviso: AvisoDiario | null
  avisar: (texto: string, tom?: AvisoDiario["tom"]) => void
  aoNovaVersao: () => void
  aoTirarDoAr: () => Promise<void>
  voltar: () => void
}) {
  const [tirando, setTirando] = useState(false);
  const destino = nomeCurto(d.destino);
  const url = d.url;

  async function copiar(texto: string, deuCerto: string) { const ok = await copiarTexto(texto); avisar(ok ? deuCerto : NAO_COPIOU, ok ? "ok" : "info"); }
  async function compartilhar() {
    if (!url) return;
    const texto = `Meu diário de viagem${destino ? ` de ${destino}` : ""} na Sol: ${url}`;
    if (navigator.share) {
      try { await navigator.share({ text: texto }); return; } catch (e) { if ((e as Error)?.name === "AbortError") return; /* não abriu: copia o texto */ }
    }
    await copiar(texto, "Texto copiado. Cole na conversa com quem vai receber.");
  }

  return (
    <div className="flex flex-col">
      <TopBar title="Link do diário" step={d.destino ? `Diário · ${d.destino}` : "Diário"} aoVoltar={voltar} />
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4" data-diario-tela="link" data-diario-estado={d.estado}>
        <EtiquetaEstado d={d} />
        {d.estado === "publico" && <p className="m-0 text-sm leading-[1.45] text-sol-texto2">Quem recebe o link abre o diário no navegador, sem instalar nada.</p>}
        <AvisosDaSituacao d={d} mudou={mudou} />

        {url && (
          <section className={`${cartao} flex flex-col gap-2 px-4 py-3.5`} aria-label="Link do diário">
            <span className={rotuloPequeno}>Link do diário</span>
            <span data-url className="font-mono text-sm [overflow-wrap:anywhere] select-all">{url}</span>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" data-copiar-link onClick={() => copiar(url, "Link copiado.")} className={btnSecundario}>Copiar link</button>
              <button type="button" data-compartilhar onClick={compartilhar} className={btnPrimario}>Compartilhar</button>
            </div>
          </section>
        )}

        {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

        <div className="flex flex-col gap-2 mt-1">
          {(d.desatualizado || mudou) && <button type="button" data-nova-versao disabled={ocupado} onClick={aoNovaVersao} className={btnPrimario}>Enviar nova versão</button>}
          {url && <a data-ver-no-navegador href={url} target="_blank" rel="noopener noreferrer" className={`${btnSecundario} no-underline`}>Ver como fica no navegador</a>}
          {tirando ? (
            <Confirmacao titulo="Tirar o diário do ar?" texto="O link sai do ar na hora." manter="Manter" confirmar={ocupado ? "Tirando..." : "Tirar do ar"} perigo ocupado={ocupado}
              aoManter={() => setTirando(false)} aoConfirmar={async () => { await aoTirarDoAr(); setTirando(false); }} />
          ) : (
            <button type="button" data-tirar-do-ar disabled={ocupado} onClick={() => setTirando(true)} className="flex items-center justify-center min-h-[48px] px-4 rounded-[14px] bg-white border-[1.5px] border-sol-sos text-sol-sos text-[15px] font-bold">Tirar do ar</button>
          )}
        </div>
        <p className="m-0 text-xs leading-[1.45] text-sol-texto2">Quando o álbum expira, o diário continua, sem as fotos.</p>
      </div>
    </div>
  );
}
