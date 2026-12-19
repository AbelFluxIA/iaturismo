import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BadgeCheck, Check, Lock, MapPin, RefreshCw, Route, ThumbsDown, ThumbsUp, TriangleAlert } from "lucide-react";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { AbrirRota } from "@/components/app/AbrirRota";
import { FotoParada, localDaParada } from "@/components/app/FotoParada";
import DicasDoLugar from "@/components/app/DicasDoLugar";
import VideosDoLugar from "@/components/app/VideosDoLugar";
import { atualizarRoteiroGuardado, useFeitas, useRoteiro, useViagens } from "@/contexts/ViagensContext";
import { Carregando, Chip, TopBar, Vazio, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { queryDoMapa } from "@/lib/geo";
import { chaveAtividade, horaInicio, parseItinerary, rotuloDia } from "@/lib/roteiro";

// "11:00–00:00", "11:30–15:00, 18:00–23:00", "Fechado", "Aberto 24 horas" (horário de HOJE no Google Maps):
// o lugar está aberto no minuto pedido? Devolve também a que horas abre depois dele. null = não deu para saber.
function abertoNoHorario(horarioHoje: string, minuto: number): { aberto: boolean; abre: string | null } | null {
  if (/24\s*h/i.test(horarioHoje)) return { aberto: true, abre: null };
  const faixas = [...horarioHoje.matchAll(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/g)].map((m) => {
    const de = Number(m[1]) * 60 + Number(m[2]); let ate = Number(m[3]) * 60 + Number(m[4]);
    if (ate <= de) ate += 1440; // vira a meia-noite
    return { de, ate, rotulo: `${m[1].padStart(2, "0")}:${m[2]}` };
  });
  if (!faixas.length) return /fechad/i.test(horarioHoje) ? { aberto: false, abre: null } : null;
  if (faixas.some((f) => minuto >= f.de && minuto < f.ate)) return { aberto: true, abre: null };
  return { aberto: false, abre: faixas.filter((f) => f.de > minuto).sort((x, y) => x.de - y.de)[0]?.rotulo ?? null };
}

// Detalhe de uma atividade do roteiro: horário, local, deslocamento e o que a
// Sol escreveu sobre ela. /app/roteiro/atividade?id=VIAGEM&d=DIA&a=ATIVIDADE
export default function AppAtividade() {
  const [params] = useSearchParams();
  const id = params.get("id");
  const codigo = params.get("codigo");
  const d = Number(params.get("d") ?? 0);
  const a = Number(params.get("a") ?? 0);
  const { dados, loading } = useRoteiro(id, codigo);
  const { viagens } = useViagens();
  const { feitas, alternar } = useFeitas(id || codigo);
  const { profile, token } = useClientAuth();
  // Troca desta atividade por outra (Guia) e "gostei / não gostei"
  const [trocando, setTrocando] = useState<"fechado" | "motivo" | "enviando">("fechado");
  const [aviso, setAviso] = useState<{ tom: "ok" | "erro"; texto: string } | null>(null);
  const [motivoDaTroca, setMotivoDaTroca] = useState("");
  // Aberto agora, horário de hoje e nota: direto do Google Maps, na hora (não fica guardado)
  const [aoVivo, setAoVivo] = useState<{ fechadoDeVez: boolean; abertoAgora: boolean | null; horarioHoje: string | null; nota: number | null; avaliacoes: number | null; mapsUrl: string | null } | null>(null);
  const nomeDaAtividade = dados ? parseItinerary(dados.texto)[d]?.activities[a]?.name ?? "" : "";
  const localBusca = dados ? (() => { const x = parseItinerary(dados.texto)[d]?.activities[a]; return x?.mapUrl ? queryDoMapa(x.mapUrl) : null; })() : null;
  const cidadeDoRoteiro = dados?.destino ?? "";
  useEffect(() => {
    setAoVivo(null);
    if (!token || !id || !localBusca) return;
    let cancelado = false;
    fetch(`${API_URL}/api/app/local-info?local=${encodeURIComponent(localBusca)}&cidade=${encodeURIComponent(cidadeDoRoteiro)}`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.status === 200 ? r.json() : null))
      // Resposta incompleta não pode quebrar a tela: cada campo é conferido antes de usar
      .then((j) => {
        if (cancelado || !j || typeof j !== "object") return;
        setAoVivo({
          fechadoDeVez: j.fechadoDeVez === true,
          abertoAgora: typeof j.abertoAgora === "boolean" ? j.abertoAgora : null,
          horarioHoje: typeof j.horarioHoje === "string" && j.horarioHoje ? j.horarioHoje : null,
          nota: typeof j.nota === "number" ? j.nota : null,
          avaliacoes: typeof j.avaliacoes === "number" ? j.avaliacoes : null,
          mapsUrl: typeof j.mapsUrl === "string" && /^https:\/\//.test(j.mapsUrl) ? j.mapsUrl : null,
        });
      })
      .catch(() => { /* sem informação ao vivo: a tela segue igual */ });
    return () => { cancelado = true; };
  }, [token, id, localBusca, cidadeDoRoteiro]);
  // Outra atividade aberta: limpa o aviso. (Depois de uma troca a tela é a mesma, e o aviso "Trocado por…" fica.)
  useEffect(() => { setAviso(null); setTrocando("fechado"); }, [d, a]);

  if (loading) return <Carregando />;
  const dias = dados ? parseItinerary(dados.texto) : [];
  const atv = dias[d]?.activities[a];
  const voltar = `/app/roteiro?${id ? "id" : "codigo"}=${encodeURIComponent(id || codigo || "")}`;

  if (!atv) {
    return (
      <div className="flex flex-col">
        <TopBar title="Atividade" back={voltar} />
        <div className="px-5"><Vazio icone={<MapPin size={32} />} titulo="Atividade não encontrada" texto="Volte ao roteiro e escolha outra." /></div>
      </div>
    );
  }

  const destino = dados?.destino || viagens?.find((v) => v.id === id)?.destination || "";
  const chegada = dados?.chegada ?? viagens?.find((v) => v.id === id)?.arrivalDate ?? null;
  const local = atv.mapUrl ? queryDoMapa(atv.mapUrl) : null;
  const feita = !!feitas[chaveAtividade(d, a)];
  const nota = dados?.avaliacoes?.[atv.name] ?? 0;
  const cab = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };

  async function avaliar(nova: 1 | -1) {
    if (!id || !dados) return;
    const valor = nota === nova ? 0 : nova; // tocar de novo tira a avaliação
    const antes = dados.avaliacoes ?? {};
    atualizarRoteiroGuardado(id, { avaliacoes: { ...antes, [atv.name]: valor } });
    try {
      const r = await fetch(`${API_URL}/api/app/roteiro/avaliar`, { method: "POST", headers: cab, body: JSON.stringify({ id, atividade: atv.name, nota: valor }) });
      if (!r.ok) throw new Error();
      setAviso(valor ? { tom: "ok", texto: valor > 0 ? "Anotado. A Sol vai buscar mais lugares assim nos próximos roteiros." : "Anotado. A Sol evita lugares assim nos próximos roteiros." } : null);
    } catch {
      atualizarRoteiroGuardado(id, { avaliacoes: antes });
      setAviso({ tom: "erro", texto: "Não consegui salvar sua avaliação. Tente de novo." });
    }
  }
  // A parada é HOJE e, pelo horário de hoje no Google Maps, o lugar não está aberto na hora marcada?
  const hora = horaInicio(atv);
  const mHora = hora.match(/^(\d{1,2}):(\d{2})/);
  const minutoDaParada = mHora ? Number(mHora[1]) * 60 + Number(mHora[2]) : null;
  const hojeISO = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const ehHoje = !!chegada && new Date(Date.parse(`${chegada}T12:00:00Z`) + d * 86400000).toISOString().slice(0, 10) === hojeISO;
  const hojeNoGoogle = ehHoje && minutoDaParada !== null && aoVivo?.horarioHoje ? abertoNoHorario(aoVivo.horarioHoje, minutoDaParada) : null;
  const achouNoGoogle = !!aoVivo && (aoVivo.abertoAgora !== null || !!aoVivo.horarioHoje || aoVivo.nota !== null || aoVivo.fechadoDeVez);
  // Fechado: de vez no Google; ou hoje fora do horário; ou o roteiro (ou o aviso da Guia) já dizia e o Google de agora não desmente
  const fechadoNaHora = !!aoVivo?.fechadoDeVez || hojeNoGoogle?.aberto === false
    || ((atv.checked === "fechado" || params.get("fechado") === "1") && hojeNoGoogle?.aberto !== true);
  const avisoDeFechado = aoVivo?.fechadoDeVez ? "Este lugar consta como fechado no Google Maps."
    : hojeNoGoogle?.aberto === false ? `Pelo Google Maps, este lugar não está aberto hoje às ${hora}${hojeNoGoogle.abre ? ` (abre às ${hojeNoGoogle.abre})` : ""}.`
    : `Na conferência, este lugar constava como fechado às ${hora}.`;

  async function trocar(motivo: string) {
    if (!id) return;
    setTrocando("enviando"); setAviso(null); setMotivoDaTroca(motivo);
    try {
      const r = await fetch(`${API_URL}/api/app/roteiro/trocar`, { method: "POST", headers: cab, body: JSON.stringify({ id, dia: d, indice: a, nome: atv.name, motivo }) });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.rawItinerary) { setAviso({ tom: "erro", texto: j?.error ?? "Não consegui trocar agora. Tente de novo." }); setTrocando("fechado"); return; }
      atualizarRoteiroGuardado(id, { texto: j.rawItinerary });
      setTrocando("fechado");
      setAviso({ tom: "ok", texto: `Trocado por ${j.nova || "outra opção"}. O PDF do roteiro é refeito em uns 2 minutos.` });
      window.scrollTo(0, 0);
    } catch {
      setAviso({ tom: "erro", texto: "Sem conexão. Tente de novo." }); setTrocando("fechado");
    }
  }

  const linha = "grid grid-cols-[96px_minmax(0,1fr)] gap-2.5";
  const rotuloSecao = "m-0 text-xs font-extrabold tracking-[0.04em] uppercase";
  const alerta = "m-0 flex items-start gap-2 px-3.5 py-2.5 rounded-[14px] text-[13px] font-semibold";
  const ehLugar = !/^[^\p{L}\d]*ponto de partida/iu.test(atv.name);

  return (
    <div className="flex flex-col">
      <TopBar title={atv.name} step={`${rotuloDia(chegada, d, dias[d].label)}${destino ? ` · ${destino}` : ""}`} back={voltar} />
      <div className="flex flex-col gap-2 px-5 pt-1 pb-3">
        <FotoParada local={localDaParada(atv)} cidade={destino} />
        {(atv.time || atv.period) && (
          <div className="flex flex-wrap gap-1.5">
            {atv.time && <span className="text-xs font-extrabold px-[9px] py-1 rounded-full bg-sol-creme text-sol-creme-texto">{atv.time}</span>}
            {atv.period && <span className="text-xs font-extrabold px-[9px] py-1 rounded-full bg-sol-claro text-sol-claro-texto">{atv.period}</span>}
          </div>
        )}

        <dl className={`${cartao} m-0 flex flex-col gap-2 px-3.5 py-2.5 text-sm leading-[1.4]`}>
          {local && (
            <div className={linha}><dt className="font-bold">Local</dt><dd className="m-0 min-w-0 break-words">{local}</dd></div>
          )}
          <div className={linha}><dt className="font-bold">Horário</dt><dd className="m-0 min-w-0">{atv.time || "Livre"}</dd></div>
          {atv.hours && (
            <div className={linha}><dt className="font-bold">Funciona</dt><dd className="m-0 min-w-0 break-words">{atv.hours}</dd></div>
          )}
          {atv.travel && (
            <div className={linha}><dt className="font-bold">Deslocamento</dt><dd className="m-0 min-w-0 break-words">{atv.travel}</dd></div>
          )}
          {atv.cost && (
            <div className={linha}><dt className="font-bold">Custo</dt><dd className="m-0 min-w-0 break-words">{atv.cost}</dd></div>
          )}
          {atv.rain && (
            <div className={linha}><dt className="font-bold">Se chover</dt><dd className="m-0 min-w-0 break-words">{atv.rain}</dd></div>
          )}
        </dl>

        {fechadoNaHora && (
          <p role="alert" className={`${alerta} bg-sol-atencao border border-sol-atencao-borda text-sol-atencao-texto`}>
            <TriangleAlert size={18} className="flex-none mt-px" />
            <span>{avisoDeFechado} {id && profile?.hasCompanion ? "Toque em Pedir outra opção: a Sol põe no lugar uma opção aberta nesse horário." : "Confirme antes de ir."}</span>
          </p>
        )}
        {atv.checked === "ok" && !fechadoNaHora && (
          <p className={`${alerta} bg-sol-ok-claro text-sol-ok-texto`}>
            <BadgeCheck size={18} className="flex-none mt-px" /> Conferido no Google Maps quando o roteiro foi gerado: o lugar existe e abre neste dia e horário.
          </p>
        )}
        {/* "Não consegui conferir" só quando o Google de agora também não tem o lugar (antes aparecia junto com a nota e o horário do próprio Google) */}
        {atv.checked === "aviso" && !fechadoNaHora && !achouNoGoogle && (
          <p className={`${alerta} bg-sol-atencao border border-sol-atencao-borda text-sol-atencao-texto`}>
            <TriangleAlert size={18} className="flex-none mt-px" /> Não consegui conferir este lugar no Google Maps. Confirme o funcionamento antes de ir.
          </p>
        )}
        {atv.alert && (
          <p className={`${alerta} bg-sol-atencao border border-sol-atencao-borda text-sol-atencao-texto`}>
            <TriangleAlert size={18} className="flex-none mt-px" /> {atv.alert}
          </p>
        )}
        {aoVivo && (aoVivo.abertoAgora !== null || aoVivo.horarioHoje || aoVivo.nota || aoVivo.fechadoDeVez) && (
          <section className={`${cartao} flex flex-col gap-2 px-4 py-3.5`} aria-label="Agora no Google Maps">
            {(aoVivo.fechadoDeVez || aoVivo.abertoAgora !== null || aoVivo.horarioHoje) && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                {aoVivo.fechadoDeVez ? <Chip tom="vermelho">Consta como fechado</Chip>
                  : aoVivo.abertoAgora === true ? <Chip tom="verde">Aberto agora</Chip>
                  : aoVivo.abertoAgora === false ? <Chip tom="vermelho">Fechado agora</Chip> : null}
                {aoVivo.horarioHoje && <span className="min-w-0 break-words">Hoje: {aoVivo.horarioHoje}</span>}
              </div>
            )}
            {aoVivo.nota !== null && <span className="text-sm"><strong>Nota {String(aoVivo.nota.toFixed(1)).replace(".", ",")}</strong>{aoVivo.avaliacoes ? ` (${aoVivo.avaliacoes.toLocaleString("pt-BR")} avaliações)` : ""}</span>}
            <span className="text-xs leading-[1.4] text-sol-texto2">Informação de agora do <strong>Google Maps</strong>.</span>
            {aoVivo.mapsUrl && <a href={aoVivo.mapsUrl} target="_blank" rel="noopener noreferrer" className="self-start flex items-center min-h-[44px] -my-2 text-sm font-bold text-sol-mar">Ver no Google Maps</a>}
          </section>
        )}
        {atv.event && (
          <section className={`${cartao} flex flex-col gap-1.5 px-4 py-3.5`}>
            <h2 className={`${rotuloSecao} text-sol-texto2`}>Evento</h2>
            <p className="m-0 text-sm leading-[1.45] break-words">{atv.event.replace(/\s*Fonte:\s*https?:\/\/\S+/i, "")}</p>
            {atv.event.match(/https?:\/\/\S+/) && <a href={atv.event.match(/https?:\/\/\S+/)![0]} target="_blank" rel="noopener noreferrer" className="self-start flex items-center min-h-[44px] -my-2 text-sm font-bold text-sol-mar [overflow-wrap:anywhere]">Ver a fonte e confirmar a data</a>}
          </section>
        )}

        {atv.description && (
          <section className="flex flex-col gap-1.5 px-3.5 py-3 rounded-[14px] bg-sol-creme">
            <h2 className={`${rotuloSecao} text-sol-creme-texto`}>Dica da Sol</h2>
            <p className="m-0 text-sm leading-[1.45] text-sol-fundo">{atv.description}</p>
          </section>
        )}
        {atv.tip && (
          <section className={`${cartao} flex flex-col gap-1.5 px-4 py-3.5`}>
            <h2 className={`${rotuloSecao} text-sol-texto2`}>Curiosidade local</h2>
            <p className="m-0 text-sm leading-[1.45] text-sol-texto2">{atv.tip}</p>
          </section>
        )}
        {aviso && <p role="status" className={`m-0 px-3.5 py-2.5 rounded-[14px] text-sm font-semibold ${aviso.tom === "ok" ? "bg-sol-ok-claro text-sol-ok-texto" : "bg-sol-sos-claro text-sol-sos"}`}>{aviso.texto}</p>}

        {atv.mapUrl ? (
          <AbrirRota mapUrl={atv.mapUrl} />
        ) : (
          <Link to={`${voltar}&aba=mapa`} className={`${btnPrimario} no-underline`}><Route size={18} /> Ver no mapa</Link>
        )}
        {/* Pedir outra opção é da Guia (RA-ROT-07): com a Guia, troca na hora, sem gerar tudo de novo */}
        {!id ? null : profile?.hasCompanion ? (
          <button type="button" disabled={trocando === "enviando"} aria-expanded={fechadoNaHora ? undefined : trocando === "motivo"} onClick={() => (fechadoNaHora ? trocar("fechado") : setTrocando(trocando === "motivo" ? "fechado" : "motivo"))} className={btnSecundario}>
            <RefreshCw size={18} className={trocando === "enviando" ? "animate-spin" : ""} /> {trocando === "enviando" ? "Trocando…" : "Pedir outra opção"}
          </button>
        ) : (
          <Link to="/app/guia/comparar" aria-label="Pedir outra opção, com a Guia" className={`${btnSecundario} no-underline`}>
            <Lock size={18} /> Pedir outra opção
          </Link>
        )}

        {trocando === "motivo" && (
          <section className={`${cartao} flex flex-col gap-2 px-4 py-3.5`} aria-label="Por que pedir outra opção">
            <h2 className="m-0 text-[15px] font-bold">Por que você quer outra opção?</h2>
            <div className="flex flex-wrap gap-1.5">
              {([["fechado", "Vai estar fechado"], ["ja-conheco", "Já conheço"], ["caro", "Achei caro"], ["nao-gosto", "Não é meu estilo"], ["longe", "Fica longe"], ["coberto", "Quero lugar coberto"], ["outro", "Só quero outra opção"]] as const).map(([v, rot]) => (
                <button key={v} type="button" onClick={() => trocar(v)} className="min-h-[44px] px-3 rounded-full border-[1.5px] border-sol-borda bg-white text-[13px] font-bold text-sol-fundo">{rot}</button>
              ))}
            </div>
            <span className="text-xs leading-[1.4] text-sol-texto2">A Sol põe outro lugar no mesmo horário e confere no Google Maps. Leva uns 20 segundos.</span>
          </section>
        )}
        {trocando === "enviando" && <p role="status" className="m-0 text-sm text-sol-texto2">{motivoDaTroca === "fechado" ? "Trocando porque o lugar vai estar fechado nesse horário. Procurando uma opção aberta e conferindo no Google Maps…" : "Procurando outra opção e conferindo no Google Maps…"}</p>}

        {id && (
          <section className={`${cartao} flex flex-col gap-2 px-4 py-3.5`}>
            <h2 className="m-0 text-[15px] font-bold">O que achou desta sugestão?</h2>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" aria-pressed={nota === -1} onClick={() => avaliar(-1)} className={`${btnSecundario} ${nota === -1 ? "!bg-sol-sos !border-sol-sos !text-white" : ""}`}><ThumbsDown size={18} aria-hidden /> Não gostei</button>
              <button type="button" aria-pressed={nota === 1} onClick={() => avaliar(1)} className={`${btnSecundario} ${nota === 1 ? "!bg-sol-ok !border-sol-ok !text-white" : ""}`}><ThumbsUp size={18} aria-hidden /> Gostei</button>
            </div>
            <span className="text-xs leading-[1.4] text-sol-texto2">Sua resposta ajuda a Sol a acertar nos próximos roteiros.</span>
          </section>
        )}

        {/* V2 · DIC: dicas de quem esteve no lugar (a linha "Ponto de partida do dia" não é um lugar) */}
        {id && destino && ehLugar && <VideosDoLugar lugar={atv.name} cidade={destino} />}
        {id && destino && ehLugar && <DicasDoLugar lugar={atv.name} cidade={destino} />}

        <button
          type="button"
          role="checkbox"
          aria-checked={feita}
          onClick={() => alternar(chaveAtividade(d, a), { atividade: atv.name, localBusca: local })}
          className="flex items-center gap-3 min-h-[48px] px-3.5 rounded-[14px] bg-white border border-sol-linha text-left"
        >
          <span className={`flex-none w-6 h-6 rounded-[7px] border-2 flex items-center justify-center ${feita ? "bg-sol-ok border-sol-ok" : "bg-white border-[#6F7E83]"}`}>
            {feita && <Check size={15} strokeWidth={3} className="text-white" />}
          </span>
          <span className="text-[15px]">{feita ? "Feita" : "Marcar como feita"}</span>
        </button>
      </div>
    </div>
  );
}
