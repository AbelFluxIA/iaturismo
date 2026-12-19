import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Plus, Search } from "lucide-react";
import { useClientAuth } from "@/contexts/ClientAuthContext";
import { useViagens } from "@/contexts/ViagensContext";
import { Carregando, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { AvisoDePrecos, CartaoOpcao, EscolherAeroporto, LinhaVooSalvo } from "@/components/app/VoosDaViagem";
import { hojeISO } from "@/lib/roteiro";
import { temV2 } from "@/lib/v2";
import {
  buscarParaViagem, carregarMeusVoos, diaCurto, guardarOrigem, lerOrigem, paraViagemGuardada, pedirVoos, rotaAdicionarVoo, sentidoDoVoo,
  type Busca, type Lugar, type MeusVoos, type ParaViagem,
} from "@/lib/voos";

// V2 · VOO: tela "Voos" (/app/v2/voos). Duas partes: buscar passagem e meus voos. Adicionar o próprio voo é
// outra tela (AppVooAdicionar, /app/v2/voo/novo) e cada voo guardado abre a tela "Voo da viagem" (AppVoo).
// Endereço: ?viagem=<id> (preenche com a viagem e já mostra as passagens dela) e opcionais de=GRU, para=JPA,
// ida=AAAA-MM-DD, volta=AAAA-MM-DD. O antigo &adicionar=1 leva para a tela "Adicionar voo".
// A Sol não vende, não cobra e não emite passagem; e não guarda localizador, bilhete nem documento.

const campo = "h-12 w-full min-w-0 box-border px-3.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-base font-normal text-sol-fundo focus:outline-none focus:border-sol-mar";
// As duas datas ficam lado a lado: letra e margem um pouco menores para a data caber inteira no iPhone
const campoData = `appearance-none max-w-full ${campo} !px-3 !text-[15px] [&::-webkit-date-and-time-value]:text-left`;
const rotuloCampo = "flex flex-col gap-1.5 min-w-0 text-sm font-bold";
const ehData = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

interface Resumo { de: Lugar; para: Lugar; ida: string; volta: string; adultos: number }

export default function AppVoos() {
  const [params] = useSearchParams();
  // Endereço antigo do formulário de voo: abre a tela nova, só com o que já vinha preenchido
  if (params.get("adicionar") === "1") {
    const n = Number(params.get("viagem"));
    const codigo = (nome: string) => { const c = (params.get(nome) ?? "").trim().toUpperCase(); return /^[A-Z]{3}$/.test(c) ? c : null; };
    return <Navigate to={rotaAdicionarVoo({ viagemId: Number.isInteger(n) && n > 0 ? n : null, de: codigo("de"), para: codigo("para") })} replace />;
  }
  return <TelaVoos />;
}

function TelaVoos() {
  const { token, profile } = useClientAuth();
  const { viagensReais } = useViagens();
  const [params] = useSearchParams();
  const v2 = temV2(profile);
  const hoje = hojeISO();

  // O que veio no endereço (lido uma vez)
  const inicio = useMemo(() => {
    const n = Number(params.get("viagem"));
    const lugar = (nome: string): Lugar | null => { const c = (params.get(nome) ?? "").trim().toUpperCase(); return /^[A-Z]{3}$/.test(c) ? { codigo: c, cidade: "" } : null; };
    const data = (nome: string) => { const d = params.get(nome) ?? ""; return ehData(d) && d >= hojeISO() ? d : ""; };
    const ida = data("ida"), volta = data("volta");
    return { viagemId: Number.isInteger(n) && n > 0 ? n : null, de: lugar("de"), para: lugar("para"), ida, volta: ida && volta >= ida ? volta : "" };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const viagemId = inicio.viagemId;

  // Voos guardados e o que a conta pode fazer
  const [dados, setDados] = useState<MeusVoos | null>(null);
  const [estado, setEstado] = useState<"carregando" | "ok" | "fora" | "negado" | "erro">("carregando");
  const [motivo, setMotivo] = useState("");

  // Buscar passagem
  const [de, setDe] = useState<Lugar | null>(() => inicio.de ?? lerOrigem());
  const [para, setPara] = useState<Lugar | null>(inicio.para);
  const [ida, setIda] = useState(inicio.ida);
  const [volta, setVolta] = useState(inicio.volta);
  const [adultos, setAdultos] = useState(1);
  const [buscando, setBuscando] = useState(false);
  const [avisoBusca, setAvisoBusca] = useState("");
  const [busca, setBusca] = useState<Busca | null>(null);
  const [resumo, setResumo] = useState<Resumo | null>(null);

  const refResultados = useRef<HTMLElement>(null);
  const rolar = (ref: { current: HTMLElement | null }) => window.setTimeout(() => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);

  const carregar = useCallback(async (deNovo = false) => {
    const r = await carregarMeusVoos(token, deNovo);
    if (r.ok && r.dados && Array.isArray(r.dados.voos)) { setDados(r.dados); setEstado("ok"); }
    else if (r.desligado) setEstado((a) => (a === "ok" ? a : "fora"));
    else if (r.status === 403) { setMotivo(r.erro ?? ""); setEstado((a) => (a === "ok" ? a : "negado")); }
    else setEstado((a) => (a === "ok" ? a : "erro"));
  }, [token]);
  useEffect(() => { if (v2 && token) void carregar(); }, [v2, token, carregar]);

  // Cidade de saída: a que a pessoa guardou no aparelho; sem ela, a que o servidor conhece
  const origemPadrao = dados?.origemPadrao ?? null;
  const preencheuOrigem = useRef(false);
  useEffect(() => {
    if (!origemPadrao || preencheuOrigem.current) return;
    preencheuOrigem.current = true;
    setDe((a) => a ?? origemPadrao);
  }, [origemPadrao]);

  // Datas da viagem do endereço, quando nada mais preencheu
  const viagem = viagemId ? viagensReais.find((v) => v.id === viagemId) ?? null : null;
  const preencheuDatas = useRef(false);
  useEffect(() => {
    if (!viagem || preencheuDatas.current) return;
    preencheuDatas.current = true;
    const chega = (viagem.chegada ?? "").slice(0, 10), sai = (viagem.saida ?? "").slice(0, 10);
    if (!ehData(chega) || chega < hojeISO()) return;
    setIda((a) => a || chega);
    if (ehData(sai) && sai >= chega) setVolta((a) => a || sai);
  }, [viagem]);

  // Aberta a partir de uma viagem: usa as passagens que a Sol já buscou para ela, sem buscar de novo.
  const podeBuscar = !!dados && dados.ligado && dados.podeBuscar;
  const pediuViagem = useRef(false);
  useEffect(() => {
    if (!podeBuscar || !viagemId || !token || pediuViagem.current) return;
    pediuViagem.current = true;
    const origem = lerOrigem()?.codigo ?? null;
    const aplicar = (p: ParaViagem) => {
      if (p.estado === "ok") {
        setDe(p.origem); setPara(p.destino); setIda(p.ida); setVolta(p.volta ?? "");
        setBusca({ consultadoEm: p.consultadoEm, fonte: p.fonte, opcoes: p.opcoes }); setResumo({ de: p.origem, para: p.destino, ida: p.ida, volta: p.volta ?? "", adultos: 1 });
      } else if (p.estado === "sem-origem" && p.destino) {
        const destino = p.destino;
        setPara((a) => a ?? destino);
      }
    };
    const guardada = paraViagemGuardada(token, viagemId, origem);
    if (guardada) { aplicar(guardada); return; }
    setBuscando(true);
    void buscarParaViagem(token, viagemId, origem).then((r) => {
      setBuscando(false);
      if (r.ok && r.dados) aplicar(r.dados);
      else if (r.desligado) setDados((d) => d && { ...d, ligado: false });
      else if (r.erro && (r.status === 403 || r.status === 429)) setAvisoBusca(r.erro);
    });
  }, [podeBuscar, viagemId, token]);

  if (profile && !v2) return <Navigate to="/app/perfil" replace />;
  if (!profile || estado === "carregando") return <Carregando />;

  if (estado !== "ok" || !dados) {
    return (
      <div className="flex flex-col">
        <TopBar title="Voos" back="/app/v2" />
        <div className="flex flex-col gap-3 px-5">
          <p role="status" className={`${cartao} m-0 p-4 text-sm [overflow-wrap:anywhere]`}>
            {estado === "fora" ? "Os voos não estão disponíveis agora. Tente mais tarde."
              : estado === "negado" ? motivo || "A sua conta ainda não pode usar os voos."
              : "Não consegui abrir os voos agora. Confira a internet e tente de novo."}
          </p>
          {estado === "erro" && <button type="button" onClick={() => { setEstado("carregando"); void carregar(true); }} className={btnSecundario}>Tentar de novo</button>}
        </div>
      </div>
    );
  }

  // ---------- buscar passagem ----------

  async function buscar(e: React.FormEvent) {
    e.preventDefault();
    if (buscando) return;
    const falta = !de ? "Escolha na lista de onde você sai."
      : !para ? "Escolha na lista para onde você vai."
      : de.codigo === para.codigo ? "A saída e o destino são o mesmo aeroporto."
      : !ehData(ida) ? "Escolha a data da ida."
      : ida < hoje ? "A data da ida já passou."
      : volta && volta < ida ? "A volta precisa ser no dia da ida ou depois."
      : "";
    if (falta || !de || !para) { setAvisoBusca(falta); return; }
    setBuscando(true); setAvisoBusca(""); setBusca(null); setResumo(null);
    const r = await pedirVoos<Busca>(token, "/buscar", { origem: de.codigo, destino: para.codigo, ida, ...(volta ? { volta } : {}), adultos });
    setBuscando(false);
    if (r.ok && r.dados && Array.isArray(r.dados.opcoes)) {
      setBusca(r.dados); setResumo({ de, para, ida, volta, adultos });
      // Primeira busca neste aparelho: a cidade de saída fica guardada para as próximas viagens
      if (de.cidade && !lerOrigem() && !origemPadrao) guardarOrigem(de);
      rolar(refResultados);
    } else if (r.desligado) setDados((d) => d && { ...d, ligado: false });
    else setAvisoBusca(r.erro ?? (r.status === 0 ? "Sem conexão." : "Não consegui buscar agora. Tente de novo."));
  }

  // ---------- meus voos ----------

  const viagemDoVoo = (id: number | null) => (id == null ? null : viagensReais.find((v) => v.id === id) ?? null);
  const casa = lerOrigem()?.codigo ?? origemPadrao?.codigo ?? null;

  return (
    <div className="flex flex-col">
      <TopBar title="Voos" back="/app/v2" />
      <div className="flex flex-col gap-4 px-5 pb-2" data-voos>

        {dados.ligado && !dados.podeBuscar && <p className={`${cartao} m-0 p-4 text-sm`}>A busca de passagens é para contas de maiores de 18 anos.</p>}

        {podeBuscar && (
          <form onSubmit={buscar} aria-label="Buscar passagem" className={`${cartao} flex flex-col gap-3 p-4`} noValidate>
            <h2 className="m-0 flex items-center gap-2 text-[15px] font-extrabold"><Search size={18} aria-hidden /> Buscar passagem</h2>
            <EscolherAeroporto lado="de" rotulo="De" valor={de} aoEscolher={setDe} />
            <EscolherAeroporto lado="para" rotulo="Para" valor={para} aoEscolher={setPara} />
            <div className="grid grid-cols-2 gap-2">
              <label className={rotuloCampo}>
                Ida
                <input type="date" data-voo-ida className={campoData} value={ida} min={hoje} onChange={(e) => { const v = e.target.value; setIda(v); if (volta && v && volta < v) setVolta(v); }} />
              </label>
              <label className={rotuloCampo}>
                Volta (opcional)
                <input type="date" data-voo-volta className={campoData} value={volta} min={ida || hoje} onChange={(e) => setVolta(e.target.value)} />
              </label>
            </div>
            <label className={rotuloCampo}>
              Adultos
              <select data-voo-adultos className={campo} value={adultos} onChange={(e) => setAdultos(Number(e.target.value) || 1)}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={n}>{n} {n === 1 ? "adulto" : "adultos"}</option>)}
              </select>
            </label>
            {avisoBusca && <p role="status" className="m-0 text-sm font-bold [overflow-wrap:anywhere]">{avisoBusca}</p>}
            <button type="submit" data-buscar-passagens disabled={buscando} className={`${btnPrimario} disabled:opacity-60`}>{buscando ? "Buscando passagens..." : "Buscar passagens"}</button>
            {buscando && <p role="status" className="m-0 text-[13px] text-sol-texto2">Buscando passagens... Pode levar alguns segundos.</p>}
          </form>
        )}

        {podeBuscar && busca && resumo && (
          <section ref={refResultados} aria-label="Passagens encontradas" data-voo-resultados className="flex flex-col gap-3 scroll-mt-4">
            <div className="flex flex-col gap-0.5">
              <h2 className="m-0 text-sm font-extrabold [overflow-wrap:anywhere]">De {resumo.de.cidade || resumo.de.codigo} para {resumo.para.cidade || resumo.para.codigo}</h2>
              <p className="m-0 text-[13px] text-sol-texto2">
                ida {diaCurto(resumo.ida)}{resumo.volta ? `, volta ${diaCurto(resumo.volta)}` : ""} · {resumo.adultos === 1 ? "1 adulto" : `preço total para ${resumo.adultos} adultos`}
              </p>
            </div>
            {busca.opcoes.length === 0
              ? <p className={`${cartao} m-0 p-4 text-sm text-sol-texto2`}>Não achei passagem para estas datas agora. Tente outras datas.</p>
              : busca.opcoes.slice(0, 5).map((o) => <CartaoOpcao key={o.id} opcao={o} consultadoEm={busca.consultadoEm} viagemId={viagemId} />)}
            <AvisoDePrecos busca={busca} completo />
          </section>
        )}

        <section aria-label="Meus voos" className="flex flex-col gap-2 scroll-mt-4">
          <h2 className="m-0 text-sm font-extrabold">Meus voos</h2>
          {dados.voos.length === 0
            ? <p className={`${cartao} m-0 p-4 text-sm text-sol-texto2`}>Você ainda não adicionou nenhum voo.</p>
            : (
              <ul className={`${cartao} m-0 p-0 list-none flex flex-col overflow-hidden`}>
                {dados.voos.map((v) => {
                  const viagemDele = viagemDoVoo(v.viagemId);
                  return <LinhaVooSalvo key={v.id} voo={v} viagem={viagemDele?.destino ?? null} sentido={sentidoDoVoo(v, viagemDele, dados.voos.filter((o) => o.viagemId === v.viagemId), casa)} />;
                })}
              </ul>
            )}
          <Link to={rotaAdicionarVoo({ viagemId })} data-abrir-adicionar-voo className={`${btnSecundario} no-underline`}><Plus size={18} aria-hidden /> Adicionar meu voo</Link>
        </section>
      </div>
    </div>
  );
}
