import { useState } from "react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { MiniaturaDoVideo } from "@/components/app/VideosDoLugar";
import { verNoYouTube } from "@/lib/videos";
import { Estado, Secao, dataHora, fone, useAdmin } from "./comum";

// V2 · VID: vídeos do YouTube nos lugares (RA-VID-02, RA-VID-06, RA-VID-07, VID-03).
// Três partes: escolher um vídeo para um lugar (curadoria), a fila de aprovação (vídeos de criadores e
// vídeos denunciados, que saem do ar até a análise) e os vídeos no ar (ordem, conferência e retirada).
// Conferir antes de aprovar: o vídeo é do lugar, o título e o canal batem com o YouTube, não tem restrição
// de idade (menor só vê vídeo sem restrição) e a parceria paga está marcada quando existe.
interface NaFila { id: number; phone: string | null; origem: string; youtubeId: string; lugar: string; cidade: string; titulo: string; canal: string; idioma: string | null; parceriaPaga: boolean; restricaoIdade: boolean; criadoEm: string; denunciadoEm: string | null; denuncias: number; noArNoLugar: number }
interface NoAr { id: number; origem: string; youtubeId: string; lugar: string; cidade: string; titulo: string; canal: string; idioma: string | null; parceriaPaga: boolean; restricaoIdade: boolean; ordem: number; toques: number; indisponivel: boolean; conferidoEm: string | null; aprovadoEm: string | null; conferir: boolean }
interface Dados { fila: NaFila[]; noAr: NoAr[]; idiomas: [string, string][]; maximoPorLugar: number; conferirACadaDias: number }
interface Escolha { idioma: string; restricaoIdade: boolean; parceriaPaga: boolean }

const campo = "min-h-[44px] w-full min-w-0 box-border px-3 rounded-xl border-[1.5px] border-sol-borda bg-white text-sm text-sol-fundo focus:outline-none focus:border-sol-mar";
const rotulo = "flex flex-col gap-1 min-w-0 text-[13px] font-bold";
const botao = "min-h-[44px] px-3.5 rounded-xl bg-white border-[1.5px] border-sol-borda text-sm font-bold disabled:opacity-50";
const botaoForte = "min-h-[44px] px-3.5 rounded-xl bg-sol-mar text-white text-sm font-bold disabled:opacity-50";
const marca = "flex-none text-xs font-extrabold px-2 py-0.5 rounded-full whitespace-nowrap";
const caixa = "flex items-center gap-2.5 min-h-[44px] text-sm";
const NOVO = { url: "", lugar: "", cidade: "", titulo: "", canal: "", idioma: "", restricaoIdade: false };

function Cabecalho({ v, detalhe }: { v: { youtubeId: string; titulo: string; canal: string }; detalhe: string }) {
  return (
    <div className="flex gap-2.5 items-center min-w-0">
      <MiniaturaDoVideo youtubeId={v.youtubeId} />
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className="text-sm font-bold [overflow-wrap:anywhere]">{v.titulo}</span>
        <span className="text-xs text-sol-texto2 [overflow-wrap:anywhere]">{v.canal} · {detalhe}</span>
        <a href={verNoYouTube(v.youtubeId)} target="_blank" rel="noopener noreferrer" className="self-start inline-flex items-center min-h-[44px] text-[13px] font-bold text-sol-mar underline">Abrir no YouTube para conferir</a>
      </span>
    </div>
  );
}

export default function Videos() {
  const { token } = useClientAuth();
  const { dados, erro, carregando, recarregar } = useAdmin<Dados>("/videos", (x) => Array.isArray(x.fila) && Array.isArray(x.noAr) && Array.isArray(x.idiomas));
  const [ocupado, setOcupado] = useState<number | "novo" | null>(null);
  const [falha, setFalha] = useState("");
  const [feito, setFeito] = useState("");
  const [novo, setNovo] = useState(NOVO);
  const [escolhas, setEscolhas] = useState<Record<number, Escolha>>({});
  const [ordens, setOrdens] = useState<Record<number, string>>({});

  async function chamar(caminho: string, corpo: Record<string, unknown>, de: number | "novo"): Promise<boolean> {
    setOcupado(de); setFalha(""); setFeito("");
    let ok = false;
    try {
      const r = await fetch(`${API_URL}/api/app/admin/videos/${caminho}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) });
      ok = r.ok;
      if (!r.ok) setFalha((await r.json().catch(() => null))?.error ?? "Não consegui registrar agora.");
    } catch { setFalha("Sem conexão."); }
    setOcupado(null); recarregar();
    return ok;
  }
  const escolhaDe = (v: NaFila): Escolha => escolhas[v.id] ?? { idioma: v.idioma ?? "", restricaoIdade: v.restricaoIdade, parceriaPaga: v.parceriaPaga };
  const mudar = (v: NaFila, parte: Partial<Escolha>) => setEscolhas((e) => ({ ...e, [v.id]: { ...escolhaDe(v), ...parte } }));

  async function adicionar(e: React.FormEvent) {
    e.preventDefault();
    if (await chamar("adicionar", { ...novo, idioma: novo.idioma || null }, "novo")) { setNovo(NOVO); setFeito("Vídeo no ar."); }
  }
  async function recusar(v: NaFila) {
    const motivo = window.prompt("Por que não foi aprovado? (o criador vê este texto)", "");
    if (motivo === null) return;
    if (!motivo.trim()) { setFalha("Para recusar, escreva o motivo: a pessoa vai ver."); return; }
    await chamar("decidir", { id: v.id, aprovar: false, motivo }, v.id);
  }
  async function retirar(v: { id: number; titulo: string }) {
    const motivo = window.prompt(`Tirar do ar "${v.titulo}"? Escreva o motivo (o criador vê este texto).`, "");
    if (motivo === null) return;
    await chamar("retirar", { id: v.id, motivo }, v.id);
  }
  async function salvarOrdem(v: NoAr) {
    const n = Number(ordens[v.id]);
    if (!Number.isInteger(n) || n < 0 || n > 999) { setFalha("A ordem é um número de 0 a 999. O menor aparece primeiro."); return; }
    await chamar("ordem", { id: v.id, ordem: n }, v.id);
  }

  if (!dados) return <Estado carregando={carregando} erro={erro} aoTentar={recarregar} />;
  const idiomaDe = (codigo: string | null) => dados.idiomas.find(([c]) => c === codigo)?.[1] ?? null;
  const seletorDeIdioma = (valor: string, aoMudar: (v: string) => void) => (
    <select value={valor} onChange={(e) => aoMudar(e.target.value)} className={campo}>
      <option value="">Não informar</option>
      {dados.idiomas.map(([c, nome]) => <option key={c} value={c}>{nome}</option>)}
    </select>
  );

  return (
    <div className="flex flex-col gap-3" data-admin-videos>
      {falha && <p role="alert" className="m-0 text-sm font-bold text-sol-sos [overflow-wrap:anywhere]">{falha}</p>}
      {feito && <p role="status" className="m-0 text-sm font-bold">{feito}</p>}

      <Secao titulo="Escolher um vídeo para um lugar">
        <form onSubmit={adicionar} className="flex flex-col gap-2.5">
          <p className="m-0 text-xs leading-snug text-sol-texto2">Vídeo escolhido pela equipe já entra no ar. Use o nome do lugar e da cidade como aparecem no roteiro. Cada lugar tem no máximo {dados.maximoPorLugar} vídeos no ar.</p>
          <label className={rotulo}>Endereço do vídeo do YouTube<input value={novo.url} onChange={(e) => setNovo({ ...novo, url: e.target.value.slice(0, 300) })} placeholder="https://youtube.com/watch?v=..." autoCapitalize="off" spellCheck={false} className={`${campo} font-normal`} /></label>
          <div className="grid grid-cols-1 min-[560px]:grid-cols-2 gap-2.5">
            <label className={rotulo}>Lugar<input value={novo.lugar} onChange={(e) => setNovo({ ...novo, lugar: e.target.value.slice(0, 120) })} className={`${campo} font-normal`} /></label>
            <label className={rotulo}>Cidade<input value={novo.cidade} onChange={(e) => setNovo({ ...novo, cidade: e.target.value.slice(0, 80) })} className={`${campo} font-normal`} /></label>
            <label className={rotulo}>Título do vídeo<input value={novo.titulo} onChange={(e) => setNovo({ ...novo, titulo: e.target.value.slice(0, 120) })} className={`${campo} font-normal`} /></label>
            <label className={rotulo}>Nome do canal<input value={novo.canal} onChange={(e) => setNovo({ ...novo, canal: e.target.value.slice(0, 60) })} className={`${campo} font-normal`} /></label>
            <label className={rotulo}>Idioma do vídeo{seletorDeIdioma(novo.idioma, (idioma) => setNovo({ ...novo, idioma }))}</label>
          </div>
          <label className={caixa}><input type="checkbox" checked={novo.restricaoIdade} onChange={(e) => setNovo({ ...novo, restricaoIdade: e.target.checked })} className="w-5 h-5" /> Tem restrição de idade no YouTube (menor de 18 não vê)</label>
          <button type="submit" disabled={ocupado === "novo" || !novo.url.trim() || !novo.lugar.trim() || !novo.cidade.trim() || !novo.titulo.trim() || !novo.canal.trim()} className={`${botaoForte} self-start`}>{ocupado === "novo" ? "Enviando..." : "Pôr no ar"}</button>
        </form>
      </Secao>

      <h2 className="m-0 mt-1 text-[15px] font-extrabold">Esperando a equipe ({dados.fila.length})</h2>
      {dados.fila.length === 0 && <p className="m-0 p-3 rounded-xl bg-white border border-sol-linha text-sm text-sol-texto2">Nenhum vídeo esperando aprovação.</p>}
      {dados.fila.map((v) => {
        const e = escolhaDe(v);
        const denunciado = !!v.denunciadoEm;
        return (
          <Secao key={v.id} titulo={`${v.lugar} · ${v.cidade}`}>
            <div className="flex flex-col gap-2 text-sm" data-admin-video={v.id}>
              {denunciado && <span className={`${marca} self-start bg-sol-sos-claro text-sol-sos`}>Denunciado em {dataHora(v.denunciadoEm)} · {v.denuncias} {v.denuncias === 1 ? "denúncia" : "denúncias"} · fora do ar até a análise</span>}
              <Cabecalho v={v} detalhe={`${v.origem === "equipe" ? "escolhido pela equipe" : fone(v.phone)} · enviado em ${dataHora(v.criadoEm)}`} />
              <span className="text-xs text-sol-texto2">Este lugar tem {v.noArNoLugar} de {dados.maximoPorLugar} vídeos no ar.</span>
              <label className={rotulo}>Idioma do vídeo{seletorDeIdioma(e.idioma, (idioma) => mudar(v, { idioma }))}</label>
              <label className={caixa}><input type="checkbox" checked={e.restricaoIdade} onChange={(x) => mudar(v, { restricaoIdade: x.target.checked })} className="w-5 h-5" /> Tem restrição de idade no YouTube (menor de 18 não vê)</label>
              <label className={caixa}><input type="checkbox" checked={e.parceriaPaga} onChange={(x) => mudar(v, { parceriaPaga: x.target.checked })} className="w-5 h-5" /> Tem parceria paga (mostra o aviso "Publicidade")</label>
              <div className="flex flex-wrap gap-2 pt-1">
                <button type="button" disabled={ocupado === v.id} onClick={() => chamar("decidir", { id: v.id, aprovar: true, idioma: e.idioma || null, restricaoIdade: e.restricaoIdade, parceriaPaga: e.parceriaPaga }, v.id)} className={botaoForte}>{denunciado ? "Voltar ao ar" : "Aprovar"}</button>
                {denunciado
                  ? <button type="button" disabled={ocupado === v.id} onClick={() => retirar(v)} className={botao}>Tirar do ar de vez</button>
                  : <button type="button" disabled={ocupado === v.id} onClick={() => recusar(v)} className={botao}>Recusar</button>}
              </div>
            </div>
          </Secao>
        );
      })}

      <h2 className="m-0 mt-1 text-[15px] font-extrabold">No ar ({dados.noAr.length})</h2>
      <p className="m-0 text-xs leading-snug text-sol-texto2">A Sol não consulta o YouTube sozinha. A cada {dados.conferirACadaDias} dias o vídeo pede uma conferência: abra no YouTube e diga se continua no ar. Vídeo fora do ar aparece no app como "Vídeo indisponível" até ser retirado.</p>
      {dados.noAr.length === 0 && <p className="m-0 p-3 rounded-xl bg-white border border-sol-linha text-sm text-sol-texto2">Nenhum vídeo no ar.</p>}
      {dados.noAr.map((v) => (
        <Secao key={v.id} titulo={`${v.lugar} · ${v.cidade}`}>
          <div className="flex flex-col gap-2 text-sm" data-admin-video={v.id}>
            <div className="flex flex-wrap gap-1.5">
              {v.indisponivel && <span className={`${marca} bg-sol-sos-claro text-sol-sos`}>Indisponível: marcado para retirada</span>}
              {v.conferir && !v.indisponivel && <span className={`${marca} bg-[#FFF1D6] text-[#7A4B00]`}>Hora de conferir</span>}
              {v.restricaoIdade && <span className={`${marca} bg-[#EEF1F4] text-sol-texto2`}>Restrição de idade</span>}
              {v.parceriaPaga && <span className={`${marca} bg-[#EEF1F4] text-sol-texto2`}>Publicidade</span>}
            </div>
            <Cabecalho v={v} detalhe={[v.origem === "equipe" ? "escolhido pela equipe" : "de criador", idiomaDe(v.idioma), `${v.toques} ${v.toques === 1 ? "toque" : "toques"} em "Assistir"`, `conferido em ${dataHora(v.conferidoEm)}`].filter(Boolean).join(" · ")} />
            <div className="flex flex-wrap items-end gap-2">
              <label className={`${rotulo} w-24`}>Ordem<input type="number" inputMode="numeric" min={0} max={999} value={ordens[v.id] ?? String(v.ordem)} onChange={(e) => setOrdens((o) => ({ ...o, [v.id]: e.target.value }))} className={`${campo} font-normal`} /></label>
              <button type="button" disabled={ocupado === v.id || ordens[v.id] === undefined || ordens[v.id] === String(v.ordem)} onClick={() => salvarOrdem(v)} className={botao}>Salvar ordem</button>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" disabled={ocupado === v.id} onClick={() => chamar("conferir", { id: v.id, disponivel: true }, v.id)} className={botao}>Continua no YouTube</button>
              {!v.indisponivel && <button type="button" disabled={ocupado === v.id} onClick={() => chamar("conferir", { id: v.id, disponivel: false }, v.id)} className={botao}>Marcar indisponível</button>}
              <button type="button" disabled={ocupado === v.id} onClick={() => retirar(v)} className={`${botao} text-sol-sos`}>Tirar do ar</button>
            </div>
          </div>
        </Secao>
      ))}
    </div>
  );
}
