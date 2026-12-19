import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { guardarConvite } from "@/lib/convite";
import { hojeISO } from "@/lib/roteiro";
import { temV2 } from "@/lib/v2";
import { Aviso, Carregando, Chip, TituloSecao, TopBar, btnPrimario, cartao } from "@/components/app/ui";

// V2 · "Usar este roteiro" (protótipo UsarRoteiro): quem já tem a Sol escolhe as próprias datas para um
// roteiro público, vê o que a Sol conferiu de cada parada nessas datas e segue para a criação do roteiro.
// A conferência só mostra o que o servidor respondeu: se ela falhar, a pessoa continua do mesmo jeito,
// porque a Sol confere tudo de novo ao montar o roteiro.
const rotuloCampo = "text-[13px] font-extrabold";
const rotuloMenor = "text-xs font-semibold text-sol-texto2";
const campo = "h-12 w-full box-border px-3.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] text-sol-fundo placeholder:text-sm placeholder:text-sol-texto2 focus:outline-none focus:border-sol-mar";
const campoData = "appearance-none h-12 w-full min-w-0 max-w-full box-border px-3 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] text-sol-fundo focus:outline-none focus:border-sol-mar [&::-webkit-date-and-time-value]:text-left";
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const ESPERA_MS = 600; // a pessoa ainda pode estar mexendo nas datas

interface Modelo { codigo: string; destino: string; dias: number; autor: string | null; convite: string | null }
type EstadoParada = "aberto" | "fechado" | "sem-dados";
interface ParadaConferida { dia: number; nome: string; estado: EstadoParada; texto: string }
type Conferencia =
  | { fase: "parada" }
  | { fase: "conferindo" }
  | { fase: "ok"; chegada: string; saida: string; paradas: ParadaConferida[]; aviso: string | null }
  | { fase: "erro"; texto: string };

// Do roteiro público, esta tela só precisa do destino, do tamanho, de quem fez e do convite
function lerModelo(d: unknown, codigo: string): Modelo | null {
  const x = (d ?? {}) as Record<string, unknown>;
  if (typeof x.codigo !== "string" || x.codigo !== codigo || typeof x.destino !== "string" || !x.destino.trim()) return null;
  const criador = (x.criador ?? null) as { nomePublico?: unknown } | null;
  const autor = typeof criador?.nomePublico === "string" && criador.nomePublico.trim() ? criador.nomePublico.trim()
    : typeof x.apelido === "string" && x.apelido.trim() ? x.apelido.trim() : null;
  const dias = Number(x.dias);
  return { codigo: x.codigo, destino: x.destino, dias: Number.isFinite(dias) && dias >= 1 ? Math.round(dias) : 1, autor, convite: typeof x.convite === "string" && x.convite ? x.convite : null };
}

function lerParadas(lista: unknown[]): ParadaConferida[] {
  return lista.flatMap((p) => {
    const x = (p ?? {}) as Record<string, unknown>;
    const nome = typeof x.nome === "string" ? x.nome.trim() : "";
    if (!nome) return [];
    const estado: EstadoParada = x.estado === "aberto" || x.estado === "fechado" ? x.estado : "sem-dados";
    const dia = Number(x.dia);
    return [{ dia: Number.isFinite(dia) && dia >= 1 ? Math.round(dia) : 1, nome, estado, texto: typeof x.texto === "string" ? x.texto.trim() : "" }];
  });
}

const somarDias = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const diaMes = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
// "sáb", "dom"... (dia da semana da data, sem depender do fuso do aparelho)
const semana = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "short", timeZone: "UTC" }).replace(".", "");
const comMaiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
// "sáb 24/10", "24 e 25/10" ou "24/10 a 27/10"
function rotuloDatas(a: string, b: string) {
  if (a === b) return `${semana(a)} ${diaMes(a)}`;
  if (somarDias(a, 1) === b && a.slice(0, 7) === b.slice(0, 7)) return `${a.slice(8, 10)} e ${diaMes(b)}`;
  return `${diaMes(a)} a ${diaMes(b)}`;
}

export default function AppUsarRoteiro() {
  const { codigo = "" } = useParams<{ codigo: string }>();
  const navigate = useNavigate();
  const { token, profile } = useClientAuth();
  const estadoRota = useLocation().state as { roteiro?: unknown } | null;
  // Vindo da página pública, o roteiro já chega junto; abrindo direto (ou depois de entrar), a tela busca
  const [modelo, setModelo] = useState<Modelo | null>(() => lerModelo(estadoRota?.roteiro, codigo));
  const [carga, setCarga] = useState<"carregando" | "ok" | "fora" | "nao" | "erro">(() => (lerModelo(estadoRota?.roteiro, codigo) ? "ok" : "carregando"));
  const [tentativaCarga, setTentativaCarga] = useState(0);
  const [chegada, setChegada] = useState("");
  const [saida, setSaida] = useState("");
  const [hospedagem, setHospedagem] = useState("");
  const [conf, setConf] = useState<Conferencia>({ fase: "parada" });
  const [tentativa, setTentativa] = useState(0);
  const [erro, setErro] = useState<string | null>(null);
  const hoje = hojeISO();

  useEffect(() => {
    if (modelo?.codigo === codigo) return;
    let vivo = true;
    setCarga("carregando");
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/app/publico/roteiro/${encodeURIComponent(codigo)}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
        if (!vivo) return;
        if (res.status === 410) { setCarga("fora"); return; }
        if (!res.ok) { setCarga(res.status === 404 ? "nao" : "erro"); return; }
        const m = lerModelo(await res.json().catch(() => null), codigo);
        if (!vivo) return;
        if (m) { setModelo(m); setCarga("ok"); } else setCarga("erro");
      } catch { if (vivo) setCarga("erro"); }
    })();
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codigo, tentativaCarga]);

  // Conta o uso e leva para a criação do roteiro, com este roteiro público como ponto de partida
  function seguir(m: Modelo, extras = "", trocar = false) {
    if (m.convite) guardarConvite(m.convite);
    void fetch(`${API_URL}/api/app/publico/roteiro/${encodeURIComponent(m.codigo)}/usar`, { method: "POST", headers: token ? { Authorization: `Bearer ${token}` } : {} }).catch(() => {});
    navigate(`/app/criar?destino=${encodeURIComponent(m.destino)}&modelo=${encodeURIComponent(m.codigo)}${extras}`, { replace: trocar });
  }

  // Conta sem os recursos da V2: segue direto para a criação do roteiro, como sempre foi
  const semV2 = !!profile && !temV2(profile);
  const jaSeguiu = useRef(false);
  useEffect(() => {
    if (!semV2 || !modelo || jaSeguiu.current) return;
    jaSeguiu.current = true;
    seguir(modelo, "", true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semV2, modelo]);

  const datasValidas = ISO.test(chegada) && ISO.test(saida) && saida >= chegada && chegada >= hoje;
  const codigoDoModelo = modelo?.codigo;

  // Conferência das paradas para as datas escolhidas: espera a pessoa parar de mexer e descarta resposta antiga
  useEffect(() => {
    if (!codigoDoModelo || !datasValidas || !token || semV2) { setConf({ fase: "parada" }); return; }
    setConf({ fase: "conferindo" });
    const ctrl = new AbortController();
    const t = window.setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/api/app/v2/roteiro-publico/${encodeURIComponent(codigoDoModelo)}/conferir`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ chegada, saida }),
          signal: ctrl.signal,
        });
        const d = await res.json().catch(() => null);
        if (ctrl.signal.aborted) return;
        if (!res.ok || !d?.ok || !Array.isArray(d.paradas)) {
          setConf({ fase: "erro", texto: typeof d?.error === "string" && d.error.trim() ? d.error.trim() : "Não consegui conferir as paradas agora." });
          return;
        }
        setConf({ fase: "ok", chegada, saida, paradas: lerParadas(d.paradas), aviso: typeof d.aviso === "string" && d.aviso.trim() ? d.aviso.trim() : null });
      } catch {
        if (!ctrl.signal.aborted) setConf({ fase: "erro", texto: "Sem conexão. Não consegui conferir as paradas agora." });
      }
    }, ESPERA_MS);
    return () => { window.clearTimeout(t); ctrl.abort(); };
  }, [codigoDoModelo, chegada, saida, datasValidas, token, semV2, tentativa]);

  function montar() {
    if (!modelo) return;
    if (!chegada || !saida) { setErro("Escolha as datas de ida e de volta."); return; }
    if (!datasValidas) { setErro(saida < chegada ? "A data de volta precisa ser depois da ida." : "Escolha datas a partir de hoje."); return; }
    const lugar = hospedagem.trim();
    seguir(modelo, `&chegada=${chegada}&saida=${saida}${lugar ? `&hospedagem=${encodeURIComponent(lugar)}` : ""}`);
  }

  const voltarPara = `/roteiro/${encodeURIComponent(codigo)}`;
  if (carga === "carregando" || (semV2 && carga === "ok")) {
    return (
      <div data-tela="usar-roteiro" data-carga="carregando" className="flex flex-col">
        <TopBar title="Usar este roteiro" back={voltarPara} />
        <Carregando />
      </div>
    );
  }
  if (carga !== "ok" || !modelo) {
    return (
      <div data-tela="usar-roteiro" data-carga={carga} className="flex flex-col pb-6">
        <TopBar title="Usar este roteiro" back="/app/roteiro" />
        <div className="flex flex-col gap-3 px-5 pt-1">
          <p role="status" className="m-0 text-[17px] font-extrabold leading-snug">
            {carga === "fora" ? "Este roteiro não está mais disponível" : carga === "nao" ? "Roteiro não encontrado" : "Não consegui abrir o roteiro"}
          </p>
          <p className="m-0 text-[15px] leading-snug text-sol-texto2">
            {carga === "erro" ? "Confira a internet e tente de novo." : "Quem compartilhou pode ter tirado o link do ar. Que tal montar o seu?"}
          </p>
          {carga === "erro"
            ? <button type="button" onClick={() => setTentativaCarga((n) => n + 1)} className={btnPrimario}>Tentar de novo</button>
            : <Link to="/app/criar" className={`${btnPrimario} no-underline`}>Criar o meu roteiro</Link>}
        </div>
      </div>
    );
  }

  // Frase da cota, com as mesmas palavras da tela de criar roteiro (sem valor: o total aparece lá, antes de qualquer pagamento)
  const regras = profile?.regras;
  const cota = profile?.ofertas?.gratisDuranteTeste
    ? ""
    : profile?.hasCompanion
      ? `Com a Guia: até ${regras?.guiaRoteirosSemana ?? 30} roteiros por semana, sem cobrança por dia.`
      : `Sem a Guia: ${regras?.roteirosGratisSemana ?? 2} roteiros por semana, 1 dia cada.`;

  // Dia da semana de cada parada, enquanto o dia dela couber nas datas escolhidas
  const rotuloDoDia = (dia: number, de: string, ate: string) => {
    const data = somarDias(de, dia - 1);
    return data <= ate ? comMaiuscula(semana(data)) : `Dia ${dia}`;
  };

  return (
    <div data-tela="usar-roteiro" data-carga="ok" className="flex flex-col pb-6">
      <TopBar title="Usar este roteiro" back={voltarPara} />
      <div className="flex flex-col gap-4 px-5 pt-1">
        <p data-usar-intro className="m-0 text-[15px] leading-[1.45] text-sol-texto2 [overflow-wrap:anywhere]">
          {modelo.destino} em {modelo.dias} {modelo.dias === 1 ? "dia" : "dias"}{modelo.autor ? `, de ${modelo.autor}` : ""}. Escolha as suas datas e a Sol monta e confere tudo de novo.
        </p>

        <div className="flex flex-col gap-1.5">
          <span id="usar-datas" className={rotuloCampo}>Datas</span>
          <div role="group" aria-labelledby="usar-datas" className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 min-w-0"><span className={rotuloMenor}>Ida</span>
              <input type="date" data-usar-ida className={campoData} value={chegada} min={hoje}
                onChange={(e) => {
                  const v = e.target.value;
                  setErro(null);
                  setChegada(v);
                  // Volta vazia (ou antes da ida): já propõe o mesmo número de dias do roteiro
                  if (ISO.test(v) && (!saida || saida < v)) setSaida(somarDias(v, modelo.dias - 1));
                }} />
            </label>
            <label className="flex flex-col gap-1 min-w-0"><span className={rotuloMenor}>Volta</span>
              <input type="date" data-usar-volta className={campoData} value={saida} min={chegada || hoje} onChange={(e) => { setErro(null); setSaida(e.target.value); }} />
            </label>
          </div>
        </div>

        <label className="flex flex-col gap-1.5"><span className={rotuloCampo}>Hospedagem</span>
          <input type="text" data-usar-hospedagem className={campo} value={hospedagem} maxLength={120} autoComplete="off" placeholder="Endereço ou nome da hospedagem (opcional)" onChange={(e) => setHospedagem(e.target.value)} />
        </label>

        <section data-conferencia data-fase={conf.fase} aria-live="polite" className={`${cartao} flex flex-col gap-3 px-4 py-3.5`}>
          {conf.fase === "ok" ? (
            <>
              <TituloSecao>Conferido para {rotuloDatas(conf.chegada, conf.saida)}</TituloSecao>
              {conf.paradas.length === 0 && <p className="m-0 text-sm leading-snug text-sol-texto2">A Sol não recebeu nenhuma parada para conferir nestas datas.</p>}
              {conf.paradas.map((p, i) => {
                const repetido = i > 0 && conf.paradas[i - 1].dia === p.dia;
                const rotulo = rotuloDoDia(p.dia, conf.chegada, conf.saida);
                return (
                  <div key={`${p.dia}-${i}`} data-parada-conferida data-estado={p.estado} data-dia={p.dia} className="grid grid-cols-[48px_minmax(0,1fr)] gap-2.5 text-sm leading-[1.4]">
                    <strong className={repetido ? "sr-only" : ""}>{rotulo}</strong>
                    <span className={`${repetido ? "col-start-2 " : ""}flex flex-col gap-0.5 min-w-0`}>
                      <span className="font-bold [overflow-wrap:anywhere]">{p.nome}</span>
                      {p.texto && <span data-parada-texto className={`[overflow-wrap:anywhere] ${p.estado === "sem-dados" ? "text-sol-texto2" : "text-sol-fundo"}`}>{p.texto}</span>}
                      {p.estado === "fechado" && <span className="flex mt-1"><Chip tom="vermelho">Fechado</Chip></span>}
                    </span>
                  </div>
                );
              })}
              {conf.aviso && <p data-conferencia-aviso className="m-0 text-[13px] leading-snug text-sol-texto2">{conf.aviso}</p>}
            </>
          ) : conf.fase === "conferindo" ? (
            <p className="m-0 text-sm text-sol-texto2">Conferindo…</p>
          ) : conf.fase === "erro" ? (
            <>
              <TituloSecao>Conferência das paradas</TituloSecao>
              <p data-conferencia-erro className="m-0 text-sm leading-snug text-[#7A1A12]">{conf.texto}</p>
              <p className="m-0 text-[13px] leading-snug text-sol-texto2">Você pode continuar: a Sol confere tudo de novo ao montar o roteiro.</p>
              <button type="button" data-conferir-de-novo onClick={() => setTentativa((n) => n + 1)} className="self-start min-h-[44px] text-sm font-bold text-sol-mar underline">Conferir de novo</button>
            </>
          ) : (
            <>
              <TituloSecao>Conferência das paradas</TituloSecao>
              <p className="m-0 text-sm leading-snug text-sol-texto2">Escolha as datas para a Sol conferir cada parada.</p>
            </>
          )}
        </section>

        {cota && <div data-cota><Aviso>{cota}</Aviso></div>}
        {erro && <Aviso tom="erro">{erro}</Aviso>}
        <button type="button" data-montar onClick={montar} className={btnPrimario}>Montar meu roteiro</button>
      </div>
    </div>
  );
}
