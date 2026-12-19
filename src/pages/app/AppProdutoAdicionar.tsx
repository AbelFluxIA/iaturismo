import { useState } from "react";
import { Aviso, TopBar, btnPrimario, btnSecundario } from "@/components/app/ui";
import { ajuda, campo, nomeDoCampo, nota, type AvisoTela } from "@/pages/app/AppCriadorPecas";

// V2 · CRI-05: "Adicionar produto" (protótipo V2_ProdutoAdicionar), passo ?tela=produto de /app/v2/criador.
// O criador indica um produto por um endereço de fora da Sol. A equipe confere antes de aparecer na vitrine;
// até lá só o criador vê, como "Em análise". Link com comissão ou parceria paga leva o aviso de publicidade.
export interface NovoProduto { titulo: string; descricao: string; url: string; imagem: string; publicidade: boolean }

const ehHttps = (v: string) => /^https:\/\/\S+$/i.test(v);

export default function ProdutoAdicionar({ ocupado, aviso, avisar, aoEnviar, voltar, nomePublico }: {
  ocupado: boolean; aviso: AvisoTela | null; avisar: (texto: string, tom?: AvisoTela["tom"]) => void
  aoEnviar: (novo: NovoProduto) => void; voltar: string; nomePublico?: string
}) {
  // A resposta sobre comissão é obrigatória e não vem marcada: quem indica precisa dizer "sim" ou "não" (RA-CRI-12)
  const [novo, setNovo] = useState<Omit<NovoProduto, "publicidade"> & { publicidade: boolean | null }>({ titulo: "", descricao: "", url: "", imagem: "", publicidade: null });

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    if (novo.publicidade === null) { avisar("Responda se você ganha algo com este link (sim ou não).", "erro"); return; }
    const pronto: NovoProduto = { ...novo, publicidade: novo.publicidade, titulo: novo.titulo.trim(), descricao: novo.descricao.trim(), url: novo.url.trim(), imagem: novo.imagem.trim() };
    if (!ehHttps(pronto.url)) { avisar("O endereço do produto precisa começar com https://", "erro"); return; }
    if (pronto.imagem && !ehHttps(pronto.imagem)) { avisar("O endereço da imagem precisa começar com https://", "erro"); return; }
    aoEnviar(pronto);
  }

  return (
    <div className="flex flex-col" data-produto-adicionar>
      <TopBar title="Adicionar produto" step={nomePublico || undefined} back={voltar} />
      <form onSubmit={enviar} className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
        <label className="flex flex-col gap-1 min-w-0"><span className={nomeDoCampo}>Título</span>
          <input required minLength={3} maxLength={80} value={novo.titulo} onChange={(e) => setNovo({ ...novo, titulo: e.target.value })} className={campo} /></label>
        <label className="flex flex-col gap-1 min-w-0"><span className={nomeDoCampo}>Descrição curta (opcional)</span>
          <input maxLength={200} value={novo.descricao} onChange={(e) => setNovo({ ...novo, descricao: e.target.value })} className={campo} /></label>
        <label className="flex flex-col gap-1 min-w-0"><span className={nomeDoCampo}>Endereço da imagem (opcional)</span>
          <input type="url" inputMode="url" maxLength={500} value={novo.imagem} onChange={(e) => setNovo({ ...novo, imagem: e.target.value })} placeholder="https://" autoCapitalize="none" autoCorrect="off" className={campo} />
          <span className={ajuda}>O endereço (https) de uma imagem que já está na internet.</span></label>
        <label className="flex flex-col gap-1 min-w-0"><span className={nomeDoCampo}>Endereço do produto</span>
          <input required type="url" inputMode="url" maxLength={500} value={novo.url} onChange={(e) => setNovo({ ...novo, url: e.target.value })} placeholder="https://" autoCapitalize="none" autoCorrect="off" className={campo} />
          <span className={ajuda}>Só https e sem encurtador.</span></label>

        <fieldset className="m-0 p-0 border-0 flex flex-col gap-1.5 min-w-0" data-publicidade={novo.publicidade === null ? "sem-resposta" : novo.publicidade ? "sim" : "nao"}>
          <legend className={`${nomeDoCampo} p-0 mb-1.5`}>Você ganha algo com este link (comissão ou parceria paga)?</legend>
          <div className="grid grid-cols-2 gap-2">
            {([[false, "Não"], [true, "Sim"]] as const).map(([valor, rotulo]) => (
              <button key={rotulo} type="button" data-publicidade-resposta={valor ? "sim" : "nao"} aria-pressed={novo.publicidade === valor} disabled={ocupado} onClick={() => setNovo({ ...novo, publicidade: valor })}
                className={`${btnSecundario} disabled:opacity-60 ${novo.publicidade === valor ? "!border-sol-mar !bg-sol-claro" : ""}`}>{rotulo}</button>
            ))}
          </div>
          <span className={ajuda}>Com “Sim”, quem vê o produto encontra o aviso de publicidade.</span>
        </fieldset>

        <div role="note" className={nota}>O link passa pela equipe Sol antes de aparecer. Até lá, só você vê, como “Em análise”.</div>
        {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}
        <button type="submit" data-enviar-produto disabled={ocupado} className={`${btnPrimario} mt-1 disabled:opacity-60`}>{ocupado ? "Enviando..." : "Enviar para análise"}</button>
      </form>
    </div>
  );
}
