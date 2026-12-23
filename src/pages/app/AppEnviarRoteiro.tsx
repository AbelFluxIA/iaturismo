import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { useRoteiro, useViagens } from "@/contexts/ViagensContext";
import { Aviso, Carregando, Chip, H1, LinhaValor, TopBar, btnPrimario, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import { copiarTexto } from "@/lib/copiar";
import { nomeCurto } from "@/lib/roteiro";
import { urlSegura } from "@/lib/utils";
import { temV2 } from "@/lib/v2";

// V2 · RPU-05 (D-488): enviar o roteiro por link privado. Duas telas do protótipo numa rota:
// "Enviar roteiro" (o que a pessoa vê e o que fica de fora, "Gerar link") e "Link privado"
// (copiar, compartilhar, números e "Desativar link"). Publicar para qualquer pessoa é só de criador aprovado.
// D-556 (RA-RPU-06): o link vence 3 dias depois do fim da viagem; "ultimoDia" é o último dia em que ainda abre
// (AAAA-MM-DD). Servidor antigo não manda os campos novos: a tela segue como antes.
interface LinkPrivado { codigo: string; url: string; criadoEm: string; aberturas: number; cadastros: number; ultimoDia?: string | null }
interface Previa { destino: string; dias: number; paradas: number; link: LinkPrivado | null; ultimoDia?: string | null; viagemAcabou?: boolean }
const diaBR = (iso?: string | null) => (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split("-").reverse().join("/") : "");

export default function AppEnviarRoteiro() {
  const { id } = useParams<{ id: string }>();
  const { token, profile } = useClientAuth();
  const { viagens } = useViagens();
  const { dados } = useRoteiro(id ?? null, null);
  const navegar = useNavigate();
  const [p, setP] = useState<Previa | null>(null);
  const [estado, setEstado] = useState<"carregando" | "ok" | "nao" | "erro">("carregando");
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const [desativando, setDesativando] = useState(false);
  const voltar = `/app/roteiro?id=${encodeURIComponent(id ?? "")}`;

  const carregar = useCallback(async () => {
    try {
      const r = await fetch(`${API_URL}/api/app/v2/roteiro/link-privado?id=${encodeURIComponent(id ?? "")}`, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) { setEstado(r.status === 404 ? "nao" : "erro"); return; }
      setP((await r.json()) as Previa); setEstado("ok");
    } catch { setEstado("erro"); }
  }, [id, token]);
  useEffect(() => { void carregar(); }, [carregar]);

  // Perfil ainda carregando (tela aberta direto pelo endereço): espera, em vez de mandar para "Meus roteiros"
  if (profile && !temV2(profile)) return <Navigate to="/app/roteiro" replace />;
  if (!profile || estado === "carregando") return <Carregando />;

  const viagem = viagens?.find((v) => v.id === id);
  const datas = [formatarData(viagem?.arrivalDate ?? dados?.chegada), formatarData(viagem?.departureDate ?? dados?.saida, { day: "2-digit", month: "2-digit", year: "numeric" })].filter(Boolean);
  const pdf = urlSegura(dados?.pdfUrl ?? null);

  async function pedir(caminho: string, corpo: object) {
    setOcupado(true); setErro(""); setAviso("");
    try {
      const r = await fetch(`${API_URL}${caminho}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErro(j.error ?? "Não consegui agora. Tente de novo."); return false; }
      await carregar();
      return true;
    } catch { setErro("Sem internet. Tente de novo."); return false; } finally { setOcupado(false); }
  }

  if (estado !== "ok" || !p) {
    return (
      <div className="flex flex-col">
        <TopBar title="Enviar roteiro" step="Roteiros" back={voltar} />
        <div className="flex flex-col gap-3 px-5 pt-1 pb-4">
          <Aviso tom="atencao">{estado === "nao" ? "Este roteiro não foi encontrado ou ainda não está pronto." : "Não consegui abrir agora. Confira a internet e tente de novo."}</Aviso>
          <Link to="/app/roteiro" className={`${btnSecundario} no-underline`}>Voltar para Meus roteiros</Link>
        </div>
      </div>
    );
  }

  const destino = nomeCurto(p.destino) || "viagem";
  const texto = p.link ? `Meu roteiro de ${destino} na Sol: ${p.link.url}` : "";

  // ── Link privado (já gerado) ──
  if (p.link) {
    const link = p.link;
    async function compartilhar() {
      setAviso("");
      if (navigator.share) { try { await navigator.share({ text: texto }); return; } catch { /* a pessoa fechou: tenta copiar */ } }
      setAviso((await copiarTexto(texto)) ? "Texto copiado. Cole na conversa com quem vai receber." : "Não consegui copiar. Toque e segure no link para copiar.");
    }
    return (
      <div className="flex flex-col" data-link-privado>
        <TopBar title="Link privado" step="Roteiros" back={voltar} />
        <div className="flex flex-col gap-3 px-5 pt-1 pb-4">
          <Chip tom="verde">Link privado ativo</Chip>
          <div className={`${cartao} flex flex-col gap-2 px-4 py-3.5`}>
            <span className="text-[13px] text-sol-texto2">Link do roteiro</span>
            <span data-url className="font-mono text-sm [overflow-wrap:anywhere] select-all">{link.url}</span>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={btnSecundario} onClick={async () => setAviso((await copiarTexto(link.url)) ? "Link copiado." : "Não consegui copiar. Toque e segure no link para copiar.")}>Copiar link</button>
              <button type="button" className={btnPrimario} onClick={compartilhar}>Compartilhar</button>
            </div>
          </div>
          {aviso && <Aviso tom="ok">{aviso}</Aviso>}
          <div className={`${cartao} flex flex-col px-4 py-1.5`}>
            <LinhaValor rotulo="Aberto">{link.aberturas} {link.aberturas === 1 ? "vez" : "vezes"}</LinhaValor>
            <LinhaValor rotulo="Cadastros pelo link">{link.cadastros}</LinhaValor>
            <LinhaValor rotulo="Criado em">{new Date(link.criadoEm).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</LinhaValor>
            {diaBR(link.ultimoDia) && <LinhaValor rotulo="Abre até">{diaBR(link.ultimoDia)}</LinhaValor>}
          </div>
          <p className="m-0 text-[13px] leading-snug text-sol-texto2">Texto que vai junto: “Meu roteiro de {destino} na Sol: [link]”.</p>
          {erro && <Aviso tom="erro">{erro}</Aviso>}
          <div className="flex flex-col gap-2 mt-1">
            <a href={link.url} target="_blank" rel="noopener noreferrer" className={`${btnSecundario} no-underline`}>Ver como fica no navegador</a>
            {desativando ? (
              <div className={`${cartao} flex flex-col gap-2 px-4 py-3.5`} role="alertdialog" aria-label="Desativar link">
                <strong className="text-[15px]">Desativar este link?</strong>
                <span className="text-sm text-sol-texto2">Quem já recebeu não consegue mais abrir.</span>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" className={btnSecundario} disabled={ocupado} onClick={() => setDesativando(false)}>Manter</button>
                  <button type="button" data-confirmar-desativar disabled={ocupado} className="flex items-center justify-center min-h-[48px] px-4 rounded-[14px] bg-sol-sos text-white text-[15px] font-bold disabled:opacity-60"
                    onClick={async () => { if (await pedir("/api/app/v2/roteiro/link-privado/desativar", { codigo: link.codigo })) { setDesativando(false); setAviso(""); } }}>{ocupado ? "Desativando..." : "Desativar"}</button>
                </div>
              </div>
            ) : (
              <button type="button" data-desativar onClick={() => setDesativando(true)} className="flex items-center justify-center min-h-[48px] px-4 rounded-[14px] bg-white border-[1.5px] border-[#F1CFCA] text-sol-sos text-[15px] font-bold">Desativar link</button>
            )}
          </div>
          <p className="m-0 text-[13px] leading-snug text-sol-texto2">Desativado, o link para de abrir na hora. Você pode gerar outro depois, diferente deste.{diaBR(link.ultimoDia) ? " Sem desativar, ele para sozinho 3 dias depois do fim da viagem." : ""}</p>
        </div>
      </div>
    );
  }

  // ── Enviar roteiro (antes de gerar) ──
  return (
    <div className="flex flex-col" data-enviar-roteiro>
      <TopBar title="Enviar roteiro" step="Roteiros" back={voltar} />
      <div className="flex flex-col gap-3 px-5 pt-1 pb-4">
        <H1>Enviar roteiro</H1>
        <p className="m-0 text-[15px] leading-snug text-sol-texto2">{destino} em {p.dias} {p.dias === 1 ? "dia" : "dias"}{datas.length ? ` · ${datas.join(" a ")}` : ""}</p>
        <div className={`${cartao} flex flex-col gap-2 px-4 py-3.5`}>
          <strong className="text-[15px]">Quem recebe o link vê</strong>
          <span className="text-sm">Destino, dias, paradas, tempo entre elas, “conferido em” e você pelo apelido.</span>
          <strong className="text-[15px] mt-1">Fica de fora</strong>
          <span className="text-sm">Hospedagem, seu nome completo e seu contato.</span>
        </div>
        <div role="status" className="px-3.5 py-3 rounded-[14px] bg-sol-claro text-sol-claro-texto border border-[#CDE6F0] text-sm leading-snug">
          <strong>Link privado:</strong> só quem recebe o link consegue abrir. Não aparece em vitrine, na busca da Sol nem em buscadores, e não tem “Usar este roteiro”.
        </div>
        {p.viagemAcabou ? (
          <Aviso tom="atencao">Esta viagem terminou há mais de 3 dias. O link de envio vale até 3 dias depois do fim da viagem.{pdf ? " Para mandar o roteiro agora, use o PDF." : ""}</Aviso>
        ) : diaBR(p.ultimoDia) ? (
          <p className="m-0 text-[13px] leading-snug text-sol-texto2">O link abre até {diaBR(p.ultimoDia)}, 3 dias depois do fim da viagem. Depois disso ele para sozinho.</p>
        ) : null}
        {p.paradas === 0 && <Aviso tom="atencao">Este roteiro só tem a hospedagem e deslocamentos, que não aparecem para quem recebe. Não há o que enviar.</Aviso>}
        {erro && <Aviso tom="erro">{erro}</Aviso>}
        <div className="flex flex-col gap-2 mt-1">
          {pdf && (
            <>
              <a href={pdf} target="_blank" rel="noopener noreferrer" className={`${btnSecundario} no-underline`}>Baixar o PDF do roteiro</a>
              <span className="text-xs leading-snug text-sol-texto2">O PDF abre sem internet. Ele é o seu roteiro completo: confira antes de mandar para alguém.</span>
            </>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={btnSecundario} onClick={() => navegar(voltar)}>Cancelar</button>
            <button type="button" data-gerar-link className={btnPrimario} disabled={ocupado || p.paradas === 0 || !!p.viagemAcabou} onClick={() => void pedir("/api/app/v2/roteiro/link-privado", { itineraryId: id })}>{ocupado ? "Gerando..." : "Gerar link"}</button>
          </div>
        </div>
        <p className="m-0 text-[13px] leading-snug text-sol-texto2">Publicar para qualquer pessoa é só para criadores aprovados. <Link to={`/app/v2?tela=so-criador&id=${encodeURIComponent(id ?? "")}&voltar=${encodeURIComponent(`/app/v2/enviar/${id ?? ""}`)}`} className="inline-flex items-center min-h-[44px] font-bold text-sol-mar underline">Saiba mais</Link></p>
      </div>
    </div>
  );
}
