import { useState, type FormEvent } from "react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { CORES_NIVEL, Estado, Secao, dataHora, useAdmin } from "./comum";

// V2 · COD: códigos promocionais de parceiro (RA-COD-01 a 04).
// O parceiro compra um pacote de cupons da Guia; cada cupom é um resgate do código e dá 1 mês da Guia a quem digitar.
// A compra pelo TripBusiness ainda não existe: por enquanto a equipe cria o código aqui, depois de o pagamento estar confirmado.
// Cada conta resgata uma vez só o cupom de cada parceiro; o código vale 12 meses.
interface Codigo {
  id: number; codigo: string; parceiro: string; quantidade: number; usados: number; dias: number; expiraEm: string; criadoEm: string
  estado: "ativo" | "vencido" | "esgotado" | "desligado";
  anuncio: { titulo: string | null; imagem: string | null; video: string | null; link: string | null };
}
interface Resposta { codigos: Codigo[]; regras: { dias: number; validadeMeses: number; maxQuantidade: number; tamanhoMin: number } }

const ESTADO: Record<Codigo["estado"], { tom: "ok" | "aviso" | "erro" | "info"; texto: string }> = {
  ativo: { tom: "ok", texto: "Ativo" },
  esgotado: { tom: "info", texto: "Sem resgates" },
  vencido: { tom: "aviso", texto: "Vencido" },
  desligado: { tom: "erro", texto: "Desligado" },
};
const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
const campo = "h-12 w-full min-w-0 box-border px-3.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-base text-sol-fundo focus:outline-none focus:border-sol-mar";
const rotulo = "flex flex-col gap-1.5 text-sm font-bold min-w-0";
const VAZIO = { parceiro: "", quantidade: "", codigo: "", anuncioTitulo: "", anuncioImagem: "", anuncioVideo: "", anuncioLink: "" };

export default function Codigos() {
  const { token } = useClientAuth();
  const { dados, erro, carregando, recarregar } = useAdmin<Resposta>("/codigos", (x) => Array.isArray(x.codigos) && !!x.regras);
  const [f, setF] = useState(VAZIO);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ tom: "ok" | "erro"; texto: string } | null>(null);
  const mudar = (k: keyof typeof VAZIO) => (e: { target: { value: string } }) => setF((a) => ({ ...a, [k]: e.target.value }));

  async function chamar(caminho: string, corpo: Record<string, unknown>, chave: string): Promise<any> { // eslint-disable-line @typescript-eslint/no-explicit-any
    setOcupado(chave); setAviso(null);
    let d = null;
    try {
      const r = await fetch(`${API_URL}/api/app/admin/codigos${caminho}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) });
      d = await r.json().catch(() => null);
      if (!r.ok) { setAviso({ tom: "erro", texto: d?.error ?? "Não consegui agora. Tente de novo." }); d = null; }
    } catch { setAviso({ tom: "erro", texto: "Sem conexão." }); d = null; }
    setOcupado(null);
    return d;
  }
  async function criar(e: FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    const d = await chamar("", { ...f, quantidade: Number(f.quantidade) }, "criar");
    if (!d?.codigo) return;
    setF(VAZIO);
    setAviso({ tom: "ok", texto: `Código ${d.codigo.codigo} criado para ${d.codigo.parceiro}: ${d.codigo.quantidade} resgates, vale até ${dia(d.codigo.expiraEm)}.` });
    recarregar();
  }
  async function ligar(c: Codigo) {
    const ativo = c.estado === "desligado";
    if (!ativo && !window.confirm(`Desligar o código de ${c.parceiro}? Quem digitar vai ver "Não encontramos este código". Quem já resgatou não perde nada.`)) return;
    if (await chamar("/ligar", { id: c.id, ativo }, `ligar-${c.id}`)) recarregar();
  }
  async function copiar(c: Codigo) {
    try { await navigator.clipboard.writeText(c.codigo); setAviso({ tom: "ok", texto: `Código de ${c.parceiro} copiado.` }); } catch { setAviso({ tom: "erro", texto: "Não consegui copiar. Selecione o código e copie à mão." }); }
  }

  if (!dados) return <Estado carregando={carregando} erro={erro} aoTentar={recarregar} />;
  const { regras } = dados;
  return (
    <div className="flex flex-col gap-3">
      <Secao titulo="Novo código de parceiro">
        <p className="m-0 text-sm leading-snug text-sol-texto2">
          Crie o código só depois de confirmar o pagamento do pacote. Cada resgate dá {regras.dias} dias da Guia a uma conta. O código vale {regras.validadeMeses} meses, e cada conta usa um código por parceiro.
        </p>
        <form onSubmit={criar} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className={rotulo}>Parceiro
              <input value={f.parceiro} onChange={mudar("parceiro")} required maxLength={80} placeholder="Nome como a pessoa vai ver" className={campo} />
            </label>
            <label className={rotulo}>Quantidade de resgates
              <input value={f.quantidade} onChange={mudar("quantidade")} required type="number" inputMode="numeric" min={1} max={regras.maxQuantidade} placeholder={`De 1 a ${regras.maxQuantidade}`} className={campo} />
            </label>
          </div>
          <label className={rotulo}>Código (opcional)
            <input value={f.codigo} onChange={(e) => setF((a) => ({ ...a, codigo: e.target.value.toUpperCase() }))} maxLength={40} autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} placeholder="Em branco, a Sol gera um" className={`${campo} font-mono`} />
            <span className="text-xs font-normal text-sol-texto2">Só letras e números, no mínimo {regras.tamanhoMin}. Evite palavra fácil de adivinhar.</span>
          </label>
          <details className="text-sm">
            <summary className="cursor-pointer min-h-[44px] flex items-center font-bold text-sol-mar">Propaganda do parceiro (aparece no Início de quem resgatar)</summary>
            <div className="flex flex-col gap-3 pt-1">
              <label className={rotulo}>Frase da oferta
                <input value={f.anuncioTitulo} onChange={mudar("anuncioTitulo")} maxLength={80} placeholder="Uma linha" className={campo} />
              </label>
              <label className={rotulo}>Endereço da imagem
                <input value={f.anuncioImagem} onChange={mudar("anuncioImagem")} type="url" maxLength={500} placeholder="https://" className={campo} />
              </label>
              <label className={rotulo}>Endereço do vídeo curto
                <input value={f.anuncioVideo} onChange={mudar("anuncioVideo")} type="url" maxLength={500} placeholder="https://" className={campo} />
              </label>
              <label className={rotulo}>Página do parceiro
                <input value={f.anuncioLink} onChange={mudar("anuncioLink")} type="url" maxLength={500} placeholder="https://" className={campo} />
              </label>
            </div>
          </details>
          <button type="submit" disabled={ocupado === "criar"} className="self-start min-h-[48px] px-4 rounded-[14px] bg-sol-mar text-white text-[15px] font-bold disabled:opacity-50">{ocupado === "criar" ? "Criando..." : "Criar código"}</button>
        </form>
      </Secao>

      {aviso && <p role={aviso.tom === "erro" ? "alert" : "status"} className={`m-0 text-sm font-bold [overflow-wrap:anywhere] ${aviso.tom === "erro" ? "text-sol-sos" : "text-[#14533C]"}`}>{aviso.texto}</p>}

      {dados.codigos.length === 0 && <p className="m-0 p-3 rounded-xl bg-white border border-sol-linha text-sm text-sol-texto2">Nenhum código criado ainda.</p>}
      {dados.codigos.map((c) => (
        <Secao key={c.id} titulo={c.parceiro} acao={<span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-xs font-extrabold whitespace-nowrap ${CORES_NIVEL[ESTADO[c.estado].tom]}`}>{ESTADO[c.estado].texto}</span>}>
          <div className="flex flex-col gap-2 text-sm min-w-0">
            <p className="m-0 p-2.5 rounded-xl bg-sol-painel font-mono text-base font-bold tracking-wide select-all [overflow-wrap:anywhere]">{c.codigo}</p>
            <span><strong>{c.usados}</strong> de {c.quantidade} resgates usados · {c.dias} dias de Guia cada</span>
            <span className="text-xs text-sol-texto2">Criado em {dataHora(c.criadoEm)} · {c.estado === "vencido" ? "venceu" : "vale até"} {dia(c.expiraEm)}</span>
            {(c.anuncio.titulo || c.anuncio.imagem || c.anuncio.video || c.anuncio.link) && (
              <span className="text-xs text-sol-texto2 [overflow-wrap:anywhere]">
                Propaganda: {[c.anuncio.titulo && `"${c.anuncio.titulo}"`, c.anuncio.imagem && "imagem", c.anuncio.video && "vídeo", c.anuncio.link && "página do parceiro"].filter(Boolean).join(" · ")}
              </span>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" onClick={() => copiar(c)} className="min-h-[44px] px-3.5 rounded-xl bg-sol-mar text-white text-sm font-bold">Copiar código</button>
              <button type="button" disabled={ocupado === `ligar-${c.id}`} onClick={() => ligar(c)} className="min-h-[44px] px-3.5 rounded-xl bg-white border-[1.5px] border-sol-borda text-sm font-bold disabled:opacity-50">{c.estado === "desligado" ? "Religar" : "Desligar"}</button>
            </div>
          </div>
        </Secao>
      ))}
    </div>
  );
}
