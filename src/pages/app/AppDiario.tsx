import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Aviso, Carregando, Chip, H2, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { AvisosDaSituacao, EtiquetaEstado, diaPorExtenso, foiEnviado, type AvisoDiario, type Diario, type Parada, type TelaDiario } from "@/pages/app/AppDiarioComum";
import DiarioParada, { LIMITE_DA_NOTA } from "@/pages/app/AppDiarioParada";
import DiarioPublicar, { DiarioLink } from "@/pages/app/AppDiarioPublicar";
import { temV2 } from "@/lib/v2";
import { urlSegura } from "@/lib/utils";

// V2 · Diário da viagem (DIA-01 e DIA-02): junta o roteiro com as fotos do álbum e uma nota curta por parada.
// Nasce privado; publicar é escolha do dono e a equipe aprova antes de o link funcionar.
// Quatro telas do protótipo na mesma página (/app/v2/diario/:id):
//   sem ?tela          → lista de dias e paradas (V2_DiarioMontar)
//   ?tela=parada&p=... → uma parada: nota e fotos (V2_DiarioParada, em AppDiarioParada.tsx)
//   ?tela=publicar     → revisão antes de pedir a publicação (V2_DiarioPublicar, em AppDiarioPublicar.tsx)
//   ?tela=link         → depois do pedido: situação, link, compartilhar e tirar do ar
// As notas e as fotos ocultas ficam aqui, para não se perderem ao trocar de tela antes de salvar.

// O endereço do PDF vale 10 minutos no servidor; aqui ele é reaproveitado por 9
const VALIDADE_DO_PDF_MS = 9 * 60_000;

// Linha de baixo de cada parada na lista: "3 fotos · sem nota", "3 fotos · “Céu laranja”", "Nenhuma foto ainda"
function resumoDaParada(p: Parada, nota: string, ocultas: Set<string>) {
  const total = p.fotos.length;
  const fora = p.fotos.filter((f) => ocultas.has(f.url)).length;
  const fotos = total === 0 ? "Nenhuma foto ainda" : `${total} ${total === 1 ? "foto" : "fotos"}${fora ? ` (${fora} ${fora === 1 ? "oculta" : "ocultas"})` : ""}`;
  const texto = nota.trim();
  if (!texto) return total === 0 ? fotos : `${fotos} · sem nota`;
  return `${fotos} · “${texto.length > 60 ? `${texto.slice(0, 60).trimEnd()}…` : texto}”`;
}

export default function AppDiario() {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const local = useLocation();
  const navegar = useNavigate();
  const { profile, token } = useClientAuth();
  const [d, setD] = useState<Diario | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState<AvisoDiario | null>(null);
  const [notas, setNotas] = useState<Record<string, string>>({});
  const [ocultas, setOcultas] = useState<Set<string>>(new Set());
  const [mudou, setMudou] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  // "Baixar PDF": o servidor monta o arquivo com o que está salvo e devolve um endereço temporário
  const [preparandoPdf, setPreparandoPdf] = useState(false);
  const [pdfErro, setPdfErro] = useState("");
  const [pdf, setPdf] = useState<{ url: string; ate: number } | null>(null);
  // Mudou o diário ou o endereço venceu: o PDF pronto deixa de valer
  useEffect(() => { if (mudou) setPdf(null); }, [mudou]);
  useEffect(() => {
    if (!pdf) return;
    const fim = window.setTimeout(() => setPdf(null), Math.max(0, pdf.ate - Date.now()));
    return () => window.clearTimeout(fim);
  }, [pdf]);

  const carregar = useCallback(async () => {
    try {
      const r = await fetch(`${API_URL}/api/app/v2/diario?id=${encodeURIComponent(id ?? "")}`, { headers: { Authorization: `Bearer ${token}` } });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j) { setErro(j?.error ?? "Não consegui montar o diário."); return; }
      const dia = j as Diario;
      setD(dia);
      setNotas(Object.fromEntries(dia.dias.flatMap((x) => x.paradas.filter((p) => p.nota).map((p) => [p.chave, p.nota]))));
      setOcultas(new Set(dia.dias.flatMap((x) => x.paradas.flatMap((p) => p.fotos.filter((f) => f.oculta).map((f) => f.url)))));
      setMudou(false);
    } catch { setErro("Sem conexão."); }
  }, [id, token]);
  useEffect(() => { if (temV2(profile)) void carregar(); }, [temV2(profile), carregar]);

  const doRoteiro = `/app/roteiro?id=${encodeURIComponent(id ?? "")}`;
  if (profile && !temV2(profile)) return <Navigate to="/app/perfil" replace />;
  if (erro) {
    return (
      <div className="flex flex-col">
        <TopBar title="Diário da viagem" back={doRoteiro} />
        <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4" data-diario-erro>
          <Aviso tom="erro">{erro}</Aviso>
          <button type="button" data-tentar-de-novo onClick={() => { setErro(""); void carregar(); }} className={btnSecundario}>Tentar de novo</button>
        </div>
      </div>
    );
  }
  if (!d) return <Carregando />;

  // Qual tela está aberta. Endereço que não vale (parada que não existe, link de diário privado) cai na lista.
  const base = `/app/v2/diario/${encodeURIComponent(id ?? "")}`;
  const pedida = params.get("tela");
  const enviado = foiEnviado(d);
  const precisaEnviarDeNovo = enviado && (!!d.desatualizado || mudou);
  const diaAberto = pedida === "parada" ? d.dias.find((x) => x.paradas.some((p) => p.chave === params.get("p"))) : undefined;
  const paradaAberta = diaAberto?.paradas.find((p) => p.chave === params.get("p"));
  const tela: TelaDiario = paradaAberta ? "parada"
    : pedida === "publicar" && (!enviado || precisaEnviarDeNovo) ? "publicar"
    : (pedida === "link" || pedida === "publicar") && enviado ? "link"
    : "lista";
  const avisoDaqui = aviso && (!aviso.tela || aviso.tela === tela) ? aviso : null;
  const avisar = (texto: string, tom: AvisoDiario["tom"] = "info") => setAviso({ texto, tom, tela });

  // As telas de dentro ficam sempre uma só "página" acima da lista, para o voltar do aparelho funcionar
  const veioDaLista = !!(local.state as { daLista?: boolean } | null)?.daLista;
  function abrir(consulta: string) { setAviso(null); navegar(`${base}?${consulta}`, { state: { daLista: true } }); }
  function trocar(consulta: string, novo?: AvisoDiario) { setAviso(novo ?? null); navegar(`${base}?${consulta}`, { replace: true, state: local.state }); }
  function paraLista(novo?: AvisoDiario) {
    setAviso(novo ?? null);
    if (veioDaLista) navegar(-1); else navegar(base, { replace: true });
  }

  async function chamar(caminho: string, corpo: Record<string, unknown>) {
    setOcupado(true); setAviso(null);
    try {
      const r = await fetch(`${API_URL}/api/app/v2/diario/${caminho}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ itineraryId: d!.itineraryId, ...corpo }) });
      const j = await r.json().catch(() => null);
      if (!r.ok) { avisar(j?.error ?? "Não consegui agora. Tente de novo.", "erro"); setOcupado(false); return false; }
    } catch { avisar("Sem conexão.", "erro"); setOcupado(false); return false; }
    await carregar(); setOcupado(false); return true;
  }
  const salvar = () => chamar("salvar", { notas, ocultas: [...ocultas] });
  async function salvarDaLista() { if (await salvar()) avisar("Diário salvo.", "ok"); }
  async function salvarParada() {
    if (!mudou) { paraLista(); return; }
    if (await salvar()) paraLista({ texto: "Diário salvo.", tom: "ok" });
  }
  async function publicar() {
    const jaNoAr = !!d?.noAr;
    if (mudou && !(await salvar())) return;
    if (await chamar("publicar", {})) trocar("tela=link", { texto: jaNoAr ? "Nova versão enviada. A versão anterior segue no ar até a equipe aprovar a nova." : "Pedido enviado. O link passa a funcionar quando a equipe aprovar.", tom: "ok" });
  }
  // Abre como o PDF do roteiro: em outra aba no navegador, fora do app nos aparelhos
  const abrirPdf = (url: string) => { try { window.open(url, "_blank", "noopener"); } catch { /* o link "Abrir o PDF" continua na tela */ } };
  async function baixarPdf() {
    if (preparandoPdf || ocupado) return;
    setPdfErro("");
    if (pdf && !mudou && Date.now() < pdf.ate) { abrirPdf(pdf.url); return; }
    setPdf(null); setPreparandoPdf(true);
    try {
      // O PDF sai do que está salvo: mudanças pendentes são salvas antes
      if (mudou && !(await salvar())) { setPdfErro("Não consegui salvar as mudanças, por isso o PDF não foi preparado. Tente de novo."); return; }
      const r = await fetch(`${API_URL}/api/app/v2/diario/pdf`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ id: d!.itineraryId }) });
      const j = await r.json().catch(() => null);
      const recebido = r.ok && j?.ok && typeof j.url === "string" ? j.url.trim() : "";
      const url = urlSegura(recebido) ?? (/^\/(?!\/)/.test(recebido) ? `${API_URL}${recebido}` : null);
      if (!url) { setPdfErro((typeof j?.error === "string" && j.error) || "Não consegui preparar o PDF agora. Tente de novo."); return; }
      setPdf({ url, ate: Date.now() + VALIDADE_DO_PDF_MS });
      abrirPdf(url);
    } catch { setPdfErro("Sem conexão. Tente de novo."); }
    finally { setPreparandoPdf(false); }
  }
  async function tirarDoAr() { if (await chamar("despublicar", {})) paraLista({ texto: "O link do diário saiu do ar.", tom: "ok" }); }
  const alternar = (url: string) => { setOcultas((s) => { const n = new Set(s); if (n.has(url)) n.delete(url); else n.add(url); return n; }); setMudou(true); };
  const mudarNota = (chave: string, texto: string) => { setNotas((n) => ({ ...n, [chave]: texto.slice(0, LIMITE_DA_NOTA) })); setMudou(true); };

  if (tela === "parada" && paradaAberta && diaAberto) {
    const quando = [diaPorExtenso(diaAberto.data) ?? `Dia ${diaAberto.numero}`, paradaAberta.hora].filter(Boolean).join(" · ");
    return (
      <DiarioParada d={d} parada={paradaAberta} quando={quando} nota={notas[paradaAberta.chave] ?? ""} ocultas={ocultas} mudou={mudou} ocupado={ocupado} aviso={avisoDaqui}
        aoMudarNota={(texto) => mudarNota(paradaAberta.chave, texto)} aoAlternarFoto={alternar} aoSalvar={salvarParada} voltar={() => paraLista()} />
    );
  }
  if (tela === "publicar") return <DiarioPublicar d={d} notas={notas} ocultas={ocultas} ocupado={ocupado} aviso={avisoDaqui} avisar={avisar} aoPublicar={publicar} voltar={() => paraLista()} />;
  if (tela === "link") return <DiarioLink d={d} mudou={mudou} ocupado={ocupado} aviso={avisoDaqui} avisar={avisar} aoNovaVersao={() => trocar("tela=publicar")} aoTirarDoAr={tirarDoAr} voltar={() => paraLista()} />;

  // ── Lista de dias e paradas ──
  const botaoPdf = (
    <button type="button" data-baixar-pdf disabled={ocupado || preparandoPdf} aria-busy={preparandoPdf} onClick={baixarPdf} className={`${btnSecundario} !px-2 text-center disabled:opacity-60`}>
      {preparandoPdf ? "Preparando o PDF…" : "Baixar PDF"}
    </button>
  );
  return (
    <div className="flex flex-col">
      <TopBar title="Diário da viagem" step={d.destino ?? undefined} back={doRoteiro} />
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4" data-diario-tela="lista" data-diario-estado={d.estado}>
        <p className="m-0 text-sm leading-[1.45] text-sol-texto2">A Sol organizou as fotos do álbum por dia e por parada, na ordem do roteiro. Toque numa parada para escrever uma nota e escolher as fotos.</p>
        <div className="flex flex-wrap gap-2">
          <EtiquetaEstado d={d} />
          <span data-total-fotos className="flex-none flex"><Chip tom="azul">{d.totalFotos} {d.totalFotos === 1 ? "foto" : "fotos"}</Chip></span>
        </div>

        <AvisosDaSituacao d={d} mudou={mudou} />
        {avisoDaqui && <Aviso tom={avisoDaqui.tom}>{avisoDaqui.texto}</Aviso>}
        {d.totalFotos === 0 && <Aviso tom="neutro">Ainda não há fotos desta viagem no álbum. O diário funciona só com as paradas e as suas notas, e as fotos entram sozinhas quando você enviar.</Aviso>}

        {mudou && (
          <div data-nao-salvo className={`${cartao} flex flex-col gap-2 px-4 py-3.5`}>
            <strong className="text-[15px] leading-snug">Há mudanças que ainda não foram salvas</strong>
            <button type="button" data-salvar disabled={ocupado} onClick={salvarDaLista} className={btnPrimario}>{ocupado ? "Salvando..." : "Salvar diário"}</button>
          </div>
        )}

        {d.dias.map((dia) => {
          const rotulo = diaPorExtenso(dia.data) ?? `Dia ${dia.numero}`;
          return (
            <section key={dia.numero} aria-label={rotulo} data-dia={dia.numero} className="flex flex-col gap-2.5">
              <H2>{rotulo}</H2>
              {dia.paradas.map((p) => (
                <Link key={p.chave} data-parada={p.chave} to={`${base}?tela=parada&p=${encodeURIComponent(p.chave)}`} state={{ daLista: true }} onClick={() => setAviso(null)}
                  className="flex items-center gap-3 min-h-[56px] px-3.5 py-2 rounded-[14px] border border-sol-linha bg-white text-sol-fundo no-underline">
                  <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <span className="text-[15px] font-bold leading-snug [overflow-wrap:anywhere]">{p.nome}</span>
                    <span data-parada-resumo className="text-[13px] leading-snug text-sol-texto2 [overflow-wrap:anywhere]">{resumoDaParada(p, notas[p.chave] ?? "", ocultas)}</span>
                  </span>
                </Link>
              ))}
            </section>
          );
        })}

        <p className="m-0 text-xs leading-[1.45] text-sol-texto2">Sem notas, o diário funciona só com fotos e nomes das paradas. Quando o álbum expira, o diário continua, sem as fotos.</p>

        <div className="flex flex-col gap-2 mt-1">
          {!enviado ? (
            <div className="grid grid-cols-2 gap-2">
              {botaoPdf}
              <button type="button" data-abrir-publicar disabled={ocupado || preparandoPdf} onClick={() => abrir("tela=publicar")} className={`${btnPrimario} !px-2 text-center`}>Publicar diário</button>
            </div>
          ) : precisaEnviarDeNovo ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" data-abrir-link disabled={ocupado} onClick={() => abrir("tela=link")} className={`${btnSecundario} !px-2 text-center`}>Link do diário</button>
                <button type="button" data-nova-versao disabled={ocupado} onClick={() => abrir("tela=publicar")} className={`${btnPrimario} !px-2 text-center`}>Enviar nova versão</button>
              </div>
              {botaoPdf}
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {botaoPdf}
              <button type="button" data-abrir-link disabled={ocupado || preparandoPdf} onClick={() => abrir("tela=link")} className={`${btnPrimario} !px-2 text-center`}>Link do diário</button>
            </div>
          )}
          {pdfErro && <div data-pdf-erro><Aviso tom="erro">{pdfErro}</Aviso></div>}
          {pdf && !pdfErro && (
            <div data-pdf-pronto className="flex flex-col">
              <p role="status" className="m-0 text-[13px] leading-[1.45] text-sol-texto2">O PDF está pronto. Se ele não abriu sozinho, toque em “Abrir o PDF”. O endereço vale por alguns minutos.</p>
              <a data-abrir-pdf href={pdf.url} target="_blank" rel="noopener noreferrer" className="self-start inline-flex items-center min-h-[44px] text-sm font-bold text-sol-mar underline">Abrir o PDF</a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
