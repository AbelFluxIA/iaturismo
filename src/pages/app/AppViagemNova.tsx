import { useRef, useState } from "react";
import { Camera, CheckCircle2, Sparkles } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { useViagens } from "@/contexts/ViagensContext";
import { BuscaCidade } from "@/components/app/BuscaCidade";
import { enviarFotosDaViagem } from "@/components/app/ViagemFotos";
import { Aviso, TopBar, btnPrimario, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import { resumoDasFotos } from "@/lib/exif";
import { cidadeDoPonto } from "@/lib/geo";
import { hojeISO } from "@/lib/roteiro";

// "Nova viagem" (RA-VIA-01): a viagem nasce com cidade e datas, sem depender de roteiro.
// Com "Essa viagem já aconteceu" (RA-VIA-06) ela serve para montar o álbum de uma viagem passada:
// a pessoa escolhe as fotos e a Sol sugere a cidade e as datas pelo que está gravado nelas (D-365).
const rotuloCampo = "text-[13px] font-extrabold";
const campo = "h-12 w-full box-border px-3.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] text-sol-fundo focus:outline-none focus:border-sol-mar";
const campoData = "appearance-none h-12 w-full min-w-0 max-w-full box-border px-3 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] text-sol-fundo focus:outline-none focus:border-sol-mar [&::-webkit-date-and-time-value]:text-left";

export default function AppViagemNova() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { token, isDemo, profile } = useClientAuth();
  const { recarregar } = useViagens();
  const [passada, setPassada] = useState(params.get("passada") === "1");
  const [destino, setDestino] = useState("");
  const [chegada, setChegada] = useState("");
  const [saida, setSaida] = useState("");
  const [fotos, setFotos] = useState<File[]>([]);
  const [sugestao, setSugestao] = useState<{ destino?: string; de?: string; ate?: string } | null>(null);
  const [lendo, setLendo] = useState(false);
  const [estado, setEstado] = useState<{ fase: "form" } | { fase: "salvando"; texto: string } | { fase: "pronta"; id: number; enviadas: number; aviso: string | null }>({ fase: "form" });
  const [erro, setErro] = useState<string | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const comGuia = !!profile?.hasCompanion;
  const hoje = hojeISO();

  // Fotos escolhidas: lê a data e o lugar gravados nelas e propõe cidade e datas (a pessoa confirma ou corrige)
  async function escolher(lista: File[]) {
    const escolhidas = lista.slice(0, 40);
    setFotos(escolhidas);
    setSugestao(null);
    if (!escolhidas.length) return;
    setLendo(true);
    try {
      const r = await resumoDasFotos(escolhidas);
      const cidade = r.ponto ? await cidadeDoPonto(r.ponto) : null;
      const nova = { destino: cidade ?? undefined, de: r.de && r.de <= hoje ? r.de : undefined, ate: r.ate && r.ate <= hoje ? r.ate : undefined };
      if (nova.destino || nova.de) {
        setSugestao(nova);
        // Campo vazio é preenchido direto; campo que a pessoa já digitou não é trocado sem ela pedir
        if (nova.destino && !destino.trim()) setDestino(nova.destino);
        if (nova.de && !chegada) setChegada(nova.de);
        if ((nova.ate ?? nova.de) && !saida) setSaida(nova.ate ?? nova.de!);
      }
    } finally { setLendo(false); }
  }
  const usarSugestao = () => {
    if (!sugestao) return;
    if (sugestao.destino) setDestino(sugestao.destino);
    if (sugestao.de) { setChegada(sugestao.de); setSaida(sugestao.ate ?? sugestao.de); }
  };
  const sugestaoDiferente = !!sugestao && ((!!sugestao.destino && sugestao.destino !== destino) || (!!sugestao.de && (sugestao.de !== chegada || (sugestao.ate ?? sugestao.de) !== saida)));

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    setErro(null);
    if (destino.trim().length < 2) { setErro("Informe a cidade da viagem."); return; }
    if (!chegada || !saida) { setErro("Informe as datas de ida e de volta."); return; }
    if (saida < chegada) { setErro("A data de volta precisa ser depois da ida."); return; }
    if (isDemo || !token) { setErro("No modo demonstração a viagem não é salva."); return; }
    setEstado({ fase: "salvando", texto: "Salvando a viagem..." });
    try {
      const r = await fetch(`${API_URL}/api/app/viagens`, {
        method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ destino: destino.trim(), chegada, saida, jaAconteceu: passada }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || typeof d.id !== "number") { setErro(typeof d.error === "string" ? d.error : "Não consegui salvar a viagem agora. Tente de novo."); setEstado({ fase: "form" }); return; }
      let enviadas = 0; let aviso: string | null = null;
      if (passada && fotos.length && comGuia) {
        const f = await enviarFotosDaViagem(token, d.id, fotos, (feitas, total) => setEstado({ fase: "salvando", texto: `Enviando foto ${Math.min(feitas + 1, total)} de ${total}...` }));
        enviadas = f.enviadas;
        aviso = f.bloqueio ?? (f.erros ? `${f.erros} ${f.erros === 1 ? "foto não foi enviada" : "fotos não foram enviadas"}. Você pode mandar de novo pelo Álbum.` : null);
      }
      await recarregar();
      setEstado({ fase: "pronta", id: d.id, enviadas, aviso });
    } catch {
      setErro("Sem conexão. Confira a internet e tente de novo.");
      setEstado({ fase: "form" });
    }
  }

  if (estado.fase === "pronta") {
    return (
      <div className="flex flex-col">
        <TopBar title="Viagem salva" back="/app/roteiro" />
        <div className="flex flex-col gap-3 px-5">
          <div className="flex flex-col items-center gap-2 py-5 text-center">
            <CheckCircle2 size={44} className="text-sol-ok" aria-hidden />
            <p className="m-0 font-display font-extrabold text-xl">{destino.trim()}</p>
            <p className="m-0 text-sm text-sol-texto2">{chegada === saida ? formatarData(chegada, { day: "2-digit", month: "2-digit", year: "numeric" }) : `${formatarData(chegada, { day: "2-digit", month: "2-digit", year: "numeric" })} a ${formatarData(saida, { day: "2-digit", month: "2-digit", year: "numeric" })}`}</p>
            {passada && estado.enviadas > 0 && <p className="m-0 text-sm">{estado.enviadas} {estado.enviadas === 1 ? "foto guardada" : "fotos guardadas"} no álbum desta viagem.</p>}
          </div>
          {estado.aviso && <Aviso tom="atencao">{estado.aviso}</Aviso>}
          {passada ? (
            <>
              <Link to="/app/mural" className={`${btnPrimario} no-underline`}><Camera size={18} /> Abrir o álbum</Link>
              {!comGuia && <Aviso tom="info">A viagem ficou salva. Guardar fotos no álbum é um recurso da Guia Sol. <Link to="/app/guia" className="font-bold underline">Conhecer a Guia Sol</Link></Aviso>}
            </>
          ) : (
            <>
              <Link to={`/app/criar?destino=${encodeURIComponent(destino.trim())}&chegada=${chegada}&saida=${saida}`} className={`${btnPrimario} no-underline`}><Sparkles size={18} /> Criar um roteiro para esta viagem</Link>
              <p className="m-0 text-[13px] text-center text-sol-texto2">O roteiro é opcional: a viagem já está salva e o álbum dela funciona mesmo sem roteiro.</p>
            </>
          )}
          <button type="button" onClick={() => navigate("/app/roteiro")} className={btnSecundario}>Voltar para meus roteiros</button>
        </div>
      </div>
    );
  }

  const salvando = estado.fase === "salvando";
  return (
    <div className="flex flex-col">
      <TopBar title="Nova viagem" back="/app/roteiro" />
      <form onSubmit={salvar} className="flex flex-col gap-4 px-5">
        <p className="m-0 text-sm leading-snug text-sol-texto2">
          Uma viagem é a cidade e as datas. Ela não depende de roteiro: você pode criar um depois, vários, ou nenhum.
        </p>

        <label className={`${cartao} flex items-start gap-3 p-3.5`}>
          <input type="checkbox" checked={passada} onChange={(e) => { setPassada(e.target.checked); setErro(null); }} className="mt-0.5 w-5 h-5 accent-[#0B5F8A]" />
          <span className="flex flex-col gap-0.5">
            <span className="text-[15px] font-extrabold">Essa viagem já aconteceu</span>
            <span className="text-[13px] leading-snug text-sol-texto2">Para guardar as fotos de uma viagem que você já fez, mesmo sem roteiro da Sol.</span>
          </span>
        </label>

        {passada && (
          <div className="flex flex-col gap-1.5">
            <input ref={entrada} type="file" accept="image/*" multiple className="hidden" data-fotos-viagem-nova
              onChange={(e) => { const lista = Array.from(e.target.files ?? []); e.target.value = ""; escolher(lista); }} />
            <button type="button" disabled={salvando || lendo} onClick={() => entrada.current?.click()} className={btnSecundario}>
              <Camera size={18} /> {lendo ? "Lendo as fotos..." : fotos.length ? `${fotos.length} ${fotos.length === 1 ? "foto escolhida" : "fotos escolhidas"} · trocar` : "Escolher as fotos da viagem"}
            </button>
            <p className="m-0 text-xs leading-snug text-sol-texto2">
              Opcional. Pelas fotos, a Sol sugere a cidade e as datas (lidas no seu aparelho; nem toda foto traz essa informação). Você confere antes de salvar.
              {!comGuia && " As fotos só são guardadas com a Guia Sol ativa."}
            </p>
            {sugestao && (
              <div role="status" className="flex flex-col gap-1.5 p-3 rounded-[14px] border border-[#CDE6F0] bg-sol-claro text-sol-claro-texto text-sm leading-snug" data-sugestao-fotos>
                <span>
                  <strong>Pelas fotos:</strong>{" "}
                  {[sugestao.destino, sugestao.de ? (sugestao.de === (sugestao.ate ?? sugestao.de) ? formatarData(sugestao.de, { day: "2-digit", month: "2-digit", year: "numeric" }) : `${formatarData(sugestao.de, { day: "2-digit", month: "2-digit", year: "numeric" })} a ${formatarData(sugestao.ate!, { day: "2-digit", month: "2-digit", year: "numeric" })}`) : null].filter(Boolean).join(" · ")}
                </span>
                {sugestaoDiferente && <button type="button" onClick={usarSugestao} className="self-start min-h-[36px] font-bold underline">Usar esta sugestão</button>}
              </div>
            )}
            {fotos.length > 0 && !lendo && !sugestao && <p role="status" className="m-0 text-xs text-sol-texto2">Essas fotos não trazem data nem lugar. Preencha a cidade e as datas abaixo.</p>}
          </div>
        )}

        <label className="flex flex-col gap-1.5"><span className={rotuloCampo}>{passada ? "Para onde foi" : "Para onde vai"}</span>
          <BuscaCidade className={campo} value={destino} placeholder="Cidade, estado ou país" onChange={setDestino} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1.5 min-w-0"><span className={rotuloCampo}>Ida</span>
            <input type="date" className={campoData} value={chegada} min={passada ? "1990-01-01" : hoje} max={passada ? hoje : undefined} onChange={(e) => { setChegada(e.target.value); if (!saida || saida < e.target.value) setSaida(e.target.value); }} />
          </label>
          <label className="flex flex-col gap-1.5 min-w-0"><span className={rotuloCampo}>Volta</span>
            <input type="date" className={campoData} value={saida} min={chegada || (passada ? "1990-01-01" : hoje)} onChange={(e) => setSaida(e.target.value)} />
          </label>
        </div>

        {erro && <Aviso tom="erro">{erro}</Aviso>}
        <button type="submit" disabled={salvando} className={btnPrimario}>{salvando ? estado.texto : passada && fotos.length && comGuia ? `Salvar a viagem e guardar ${fotos.length} ${fotos.length === 1 ? "foto" : "fotos"}` : "Salvar a viagem"}</button>
        {!passada && <p className="m-0 text-[13px] text-center text-sol-texto2">Quer o dia a dia montado pela Sol? <Link to="/app/criar" className="font-bold text-sol-mar underline">Criar roteiro</Link></p>}
      </form>
    </div>
  );
}
