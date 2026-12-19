import { useState } from "react";
import { Aviso, Chip, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import type { Grupo } from "@/pages/app/AppGrupo";

// V2 · GRU: passo "Sugestões e votos" do grupo (protótipo V2_GrupoVotar). É um passo da mesma página do
// grupo (/app/v2/grupo/:codigo?tela=votos): os dados e as chamadas ao servidor vêm de AppGrupo.
type Sugestao = Grupo["sugestoes"][number];
export interface AvisoGrupo { texto: string; tom: "info" | "erro" | "ok" }

// Ação secundária em texto (Apagar, Denunciar, Remover...): 44 px de altura para o dedo
export const linkAcao = "inline-flex items-center min-h-[44px] text-[13px] font-bold underline disabled:opacity-50";

// Confirmação na própria tela, no lugar da janela do navegador: dois botões lado a lado
export function Confirmacao({ titulo, texto, manter = "Cancelar", confirmar, perigo = false, ocupado = false, aoManter, aoConfirmar }: {
  titulo: string; texto?: string; manter?: string; confirmar: string; perigo?: boolean; ocupado?: boolean; aoManter: () => void; aoConfirmar: () => void
}) {
  return (
    <div role="alertdialog" aria-label={titulo} data-confirmacao className={`${cartao} flex flex-col gap-2 px-4 py-3.5`}>
      <strong className="text-[15px] leading-snug">{titulo}</strong>
      {texto && <span className="text-sm leading-snug text-sol-texto2">{texto}</span>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={ocupado} onClick={aoManter} className={btnSecundario}>{manter}</button>
        <button type="button" data-confirmar disabled={ocupado} onClick={aoConfirmar} className={`${btnPrimario} ${perigo ? "!bg-sol-sos !text-white" : ""} disabled:opacity-60`}>{confirmar}</button>
      </div>
    </div>
  );
}

const ehPontoDePartida = (s: string) => /^[^\p{L}\d]*ponto de partida/iu.test(s);
const ESTADOS = { sugestao: ["amarelo", "Sugestão"], incluida: ["verde", "Incluída"], recusada: ["vermelho", "Recusada"] } as const;
const votoMarcado = "!border-sol-mar !bg-sol-claro !text-sol-claro-texto";

export default function GrupoVotos({ g, ocupado, aviso, chamar, avisar, voltar }: {
  g: Grupo
  ocupado: string | null
  aviso: AvisoGrupo | null
  chamar: (caminho: string, corpo: Record<string, unknown>, chave: string) => Promise<boolean>
  avisar: (texto: string, tom?: AvisoGrupo["tom"]) => void
  voltar: string
}) {
  const [nome, setNome] = useState("");
  const [incluindo, setIncluindo] = useState<number | null>(null);
  const [alvo, setAlvo] = useState("");
  const [confirmando, setConfirmando] = useState<{ tipo: "apagar" | "denunciar"; id: number } | null>(null);

  const dono = g.papel === "dono";
  const podeIncluir = dono && !g.fechado;
  const abertas = g.sugestoes.filter((s) => s.estado === "sugestao");
  const decididas = g.sugestoes.filter((s) => s.estado !== "sugestao");
  const paradasParaTrocar = g.roteiro
    .flatMap((d) => d.paradas.map((p, i) => ({ chave: `${d.numero}|${i}`, dia: d.numero - 1, indice: i, nome: p.nome, rotulo: `Dia ${d.numero}, ${p.hora}: ${p.nome}` })))
    .filter((p) => !ehPontoDePartida(p.nome));

  async function incluir(s: Sugestao) {
    const p = paradasParaTrocar.find((x) => x.chave === alvo);
    if (!p) return;
    if (await chamar("incluir", { id: s.id, dia: p.dia, indice: p.indice, parada: p.nome }, `incluir-${s.id}`)) {
      setIncluindo(null); setAlvo("");
      avisar(`“${s.nome}” entrou no roteiro. A Sol conferiu o lugar e refez os deslocamentos.`, "ok");
    }
  }

  function cartaoDaSugestao(s: Sugestao) {
    const aberta = s.estado === "sugestao";
    const [tom, rotulo] = ESTADOS[s.estado] ?? ESTADOS.sugestao;
    const confirma = confirmando?.id === s.id ? confirmando.tipo : null;
    return (
      <article key={s.id} data-sugestao={s.id} data-sugestao-estado={s.estado} className={`${cartao} flex flex-col gap-2 px-4 py-3.5`}>
        <div className="flex items-start gap-2">
          <strong className="flex-1 min-w-0 font-extrabold leading-snug [overflow-wrap:anywhere]">{s.nome}</strong>
          <Chip tom={tom}>{rotulo}</Chip>
        </div>
        <span className="text-[13px] leading-snug text-sol-texto2 [overflow-wrap:anywhere]">
          {s.minha ? "Sugerida por você" : `Sugerida por ${s.apelido}`}{s.identificado ? "" : " · a Sol não achou este lugar no mapa da cidade"}
        </span>

        {aberta && (
          <div className={`grid gap-1.5 ${podeIncluir ? "grid-cols-3" : "grid-cols-2"}`}>
            <button type="button" data-voto="quero" aria-pressed={s.meuVoto === "quero"} disabled={ocupado === `v-${s.id}`}
              onClick={() => chamar("votar", { id: s.id, voto: s.meuVoto === "quero" ? null : "quero" }, `v-${s.id}`)}
              className={`${btnSecundario} !px-1.5 max-[359px]:!text-[13px] whitespace-nowrap disabled:opacity-60 ${s.meuVoto === "quero" ? votoMarcado : ""}`}>Quero · {s.quero}</button>
            <button type="button" data-voto="outra" aria-pressed={s.meuVoto === "outra"} disabled={ocupado === `v-${s.id}`} aria-label={`Prefiro outra · ${s.outra}`}
              onClick={() => chamar("votar", { id: s.id, voto: s.meuVoto === "outra" ? null : "outra" }, `v-${s.id}`)}
              className={`${btnSecundario} !px-1.5 max-[359px]:!text-[13px] whitespace-nowrap disabled:opacity-60 ${s.meuVoto === "outra" ? votoMarcado : ""}`}>Outra · {s.outra}</button>
            {podeIncluir && (
              <button type="button" data-incluir onClick={() => { setIncluindo(s.id); setAlvo(""); setConfirmando(null); }} className={`${btnPrimario} !px-1.5 max-[359px]:!text-[13px]`}>Incluir</button>
            )}
          </div>
        )}

        {aberta && incluindo === s.id && (
          <div className="flex flex-col gap-2 p-3 rounded-xl bg-sol-painel">
            <label className="flex flex-col gap-1 text-[13px] font-bold">
              Entra no lugar de qual parada?
              <select value={alvo} onChange={(e) => setAlvo(e.target.value)} className="min-h-[48px] px-3 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] font-normal text-sol-fundo">
                <option value="">Escolha a parada</option>
                {paradasParaTrocar.map((p) => <option key={p.chave} value={p.chave}>{p.rotulo}</option>)}
              </select>
            </label>
            <span className="text-xs leading-snug text-sol-texto2">A Sol confere o lugar no mapa e refaz os deslocamentos do dia. É a mesma troca de atividade da Guia e leva até um minuto.</span>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={ocupado === `incluir-${s.id}`} onClick={() => setIncluindo(null)} className={btnSecundario}>Cancelar</button>
              <button type="button" data-confirmar-incluir disabled={!alvo || ocupado === `incluir-${s.id}`} onClick={() => incluir(s)} className={`${btnPrimario} disabled:opacity-60`}>{ocupado === `incluir-${s.id}` ? "Incluindo..." : "Incluir"}</button>
            </div>
          </div>
        )}

        {aberta && !confirma && (
          <div className="flex flex-wrap items-center gap-x-5 -my-1.5">
            {(s.minha || dono) && <button type="button" data-apagar-sugestao onClick={() => { setConfirmando({ tipo: "apagar", id: s.id }); setIncluindo(null); }} className={`${linkAcao} text-sol-sos`}>{s.minha ? "Apagar" : "Dispensar"}</button>}
            {!s.minha && <button type="button" data-denunciar-sugestao onClick={() => { setConfirmando({ tipo: "denunciar", id: s.id }); setIncluindo(null); }} className={`${linkAcao} text-sol-texto2`}>Denunciar</button>}
          </div>
        )}
        {aberta && confirma === "apagar" && (
          <Confirmacao titulo={s.minha ? "Apagar a sua sugestão?" : "Dispensar esta sugestão?"} confirmar={s.minha ? "Apagar" : "Dispensar"} perigo ocupado={ocupado === `a-${s.id}`}
            aoManter={() => setConfirmando(null)} aoConfirmar={async () => { await chamar("sugestao/apagar", { id: s.id }, `a-${s.id}`); setConfirmando(null); }} />
        )}
        {aberta && confirma === "denunciar" && (
          <Confirmacao titulo="Denunciar esta sugestão?" texto="A equipe Sol analisa em até 2 dias úteis." confirmar="Denunciar" ocupado={ocupado === `d-${s.id}`}
            aoManter={() => setConfirmando(null)} aoConfirmar={async () => { await chamar("denunciar", { id: s.id }, `d-${s.id}`); setConfirmando(null); }} />
        )}
      </article>
    );
  }

  return (
    <div className="flex flex-col">
      <TopBar title="Sugestões e votos" step={g.destino || undefined} back={voltar} />
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4" data-grupo={g.papel} data-grupo-votos>
        <p className="m-0 text-sm leading-[1.45] text-sol-texto2">O voto orienta; quem criou o grupo decide. “Incluir” põe a parada no roteiro e a Sol confere de novo.</p>

        {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

        {g.sugestoes.length === 0 && <p className={`${cartao} m-0 px-4 py-3.5 text-sm text-sol-texto2`}>{g.fechado ? "Nenhuma parada foi sugerida." : "Ninguém sugeriu parada ainda. Comece você."}</p>}
        {abertas.map(cartaoDaSugestao)}
        {decididas.map(cartaoDaSugestao)}

        {g.fechado ? (
          <p className="m-0 text-[13px] leading-snug text-sol-texto2">A versão final está fechada: não dá mais para sugerir paradas.</p>
        ) : (
          <form data-sugerir onSubmit={async (e) => { e.preventDefault(); if (await chamar("sugerir", { codigo: g.codigo, nome }, "sugerir")) setNome(""); }} className="flex flex-col gap-2 mt-1">
            <label className="flex flex-col gap-1 text-[13px] font-bold">
              Sugerir uma parada
              <input value={nome} onChange={(e) => setNome(e.target.value.slice(0, 80))} maxLength={80} placeholder="Nome do lugar. Ex.: Farol do Cabo Branco"
                className="min-h-[48px] px-3.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] font-normal text-sol-fundo" />
            </label>
            <button type="submit" disabled={ocupado === "sugerir" || nome.trim().length < 3} className={`${btnSecundario} disabled:opacity-60`}>{ocupado === "sugerir" ? "Conferindo o lugar..." : "Sugerir"}</button>
          </form>
        )}

        <p className="m-0 text-xs leading-[1.45] text-sol-texto2">Participante só apaga parada que ele mesmo sugeriu.</p>
      </div>
    </div>
  );
}
