import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { Plus, Search } from "lucide-react";
import { useClientAuth } from "@/contexts/ClientAuthContext";
import { useViagens } from "@/contexts/ViagensContext";
import { Carregando, TopBar, btnPrimario, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import { AvisoDePrecos, CartaoOpcao, EscolherAeroporto, LinhaVooSalvo } from "@/components/app/VoosDaViagem";
import { hojeISO } from "@/lib/roteiro";
import { temV2 } from "@/lib/v2";
import {
  buscarParaViagem, carregarMeusVoos, chegaOutroDia, diaCurto, duracao, esquecerParaViagem, guardarOrigem, hora, lerOrigem, paraViagemGuardada, pedirVoos,
  type Busca, type Conferencia, type Lugar, type MeusVoos, type ParaViagem, type Voo,
} from "@/lib/voos";

// V2 · VOO: tela "Voos" (/app/v2/voos). Três partes: buscar passagem, meus voos e adicionar meu voo.
// Endereço: ?viagem=<id> (preenche com a viagem e já mostra as passagens dela), &adicionar=1 (abre o
// formulário de voo), e opcionais de=GRU, para=JPA, ida=AAAA-MM-DD, volta=AAAA-MM-DD.
// A Sol não vende, não cobra e não emite passagem; e não guarda localizador, bilhete nem documento.

const campo = "h-12 w-full min-w-0 box-border px-3 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] font-normal text-sol-fundo focus:outline-none focus:border-sol-mar";
const campoData = `appearance-none max-w-full ${campo} [&::-webkit-date-and-time-value]:text-left`;
const rotuloCampo = "flex flex-col gap-1.5 min-w-0 text-[13px] font-extrabold";
const linkTexto = "inline-flex items-center min-h-[44px] text-[13px] font-bold text-sol-mar underline";
const dataCompleta: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" };
const ehData = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

interface Resumo { de: Lugar; para: Lugar; ida: string; volta: string; adultos: number }

export default function AppVoos() {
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
    return { viagemId: Number.isInteger(n) && n > 0 ? n : null, adicionar: params.get("adicionar") === "1", de: lugar("de"), para: lugar("para"), ida, volta: ida && volta >= ida ? volta : "" };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const viagemId = inicio.viagemId;

  // Voos guardados e o que a conta pode fazer
  const [dados, setDados] = useState<MeusVoos | null>(null);
  const [estado, setEstado] = useState<"carregando" | "ok" | "fora" | "negado" | "erro">("carregando");
  const [motivo, setMotivo] = useState("");
  const [avisoMeus, setAvisoMeus] = useState("");
  const [apagando, setApagando] = useState<number | null>(null);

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

  // Adicionar meu voo
  const [adicionando, setAdicionando] = useState(inicio.adicionar);
  const [companhia, setCompanhia] = useState("");
  const [numero, setNumero] = useState("");
  const [dataVoo, setDataVoo] = useState("");
  const [deVoo, setDeVoo] = useState<Lugar | null>(() => lerOrigem());
  const [paraVoo, setParaVoo] = useState<Lugar | null>(null);
  const [viagemDoVoo, setViagemDoVoo] = useState<number | null>(viagemId);
  const [conferencia, setConferencia] = useState<Conferencia | "sem-conferir" | null>(null);
  const [manual, setManual] = useState(false);
  const [partida, setPartida] = useState("");
  const [chegada, setChegada] = useState("");
  const [ocupado, setOcupado] = useState<"conferir" | "salvar" | null>(null);
  const [avisoVoo, setAvisoVoo] = useState("");

  const refResultados = useRef<HTMLElement>(null);
  const refMeus = useRef<HTMLElement>(null);
  const refAdicionar = useRef<HTMLElement>(null);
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
    setDeVoo((a) => a ?? origemPadrao);
  }, [origemPadrao]);

  // Datas da viagem do endereço, quando nada mais preencheu
  const viagem = viagemId ? viagensReais.find((v) => v.id === viagemId) ?? null : null;
  const preencheuDatas = useRef(false);
  useEffect(() => {
    if (!viagem || preencheuDatas.current) return;
    preencheuDatas.current = true;
    const chega = (viagem.chegada ?? "").slice(0, 10), sai = (viagem.saida ?? "").slice(0, 10);
    if (!ehData(chega)) return;
    setDataVoo((a) => a || chega);
    if (chega < hojeISO()) return;
    setIda((a) => a || chega);
    if (ehData(sai) && sai >= chega) setVolta((a) => a || sai);
  }, [viagem]);

  // Aberta a partir de uma viagem: usa as passagens que a Sol já buscou para ela, sem buscar de novo.
  // Quem veio só para adicionar o próprio voo não dispara busca nenhuma.
  const podeBuscar = !!dados && dados.ligado && dados.podeBuscar;
  const pediuViagem = useRef(false);
  useEffect(() => {
    if (!podeBuscar || !viagemId || !token || pediuViagem.current) return;
    pediuViagem.current = true;
    const origem = lerOrigem()?.codigo ?? null;
    const aplicar = (p: ParaViagem) => {
      if (p.estado === "ok") {
        setDe(p.origem); setPara(p.destino); setIda(p.ida); setVolta(p.volta ?? "");
        setDeVoo((a) => a ?? p.origem); setParaVoo((a) => a ?? p.destino); setDataVoo((a) => a || p.ida);
        if (!inicio.adicionar) { setBusca({ consultadoEm: p.consultadoEm, fonte: p.fonte, opcoes: p.opcoes }); setResumo({ de: p.origem, para: p.destino, ida: p.ida, volta: p.volta ?? "", adultos: 1 }); }
      } else if (p.estado === "sem-origem" && p.destino) {
        const destino = p.destino;
        setPara((a) => a ?? destino); setParaVoo((a) => a ?? destino);
      }
    };
    const guardada = paraViagemGuardada(token, viagemId, origem);
    if (guardada) { aplicar(guardada); return; }
    if (inicio.adicionar) return;
    setBuscando(true);
    void buscarParaViagem(token, viagemId, origem).then((r) => {
      setBuscando(false);
      if (r.ok && r.dados) aplicar(r.dados);
      else if (r.desligado) setDados((d) => d && { ...d, ligado: false });
      else if (r.erro && (r.status === 403 || r.status === 429)) setAvisoBusca(r.erro);
    });
  }, [podeBuscar, viagemId, token, inicio.adicionar]);

  // Veio para adicionar o voo: a tela desce até o formulário
  const rolouParaAdicionar = useRef(false);
  useEffect(() => {
    if (estado !== "ok" || !inicio.adicionar || rolouParaAdicionar.current) return;
    rolouParaAdicionar.current = true;
    rolar(refAdicionar);
  }, [estado, inicio.adicionar]);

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

  const nomeDaViagem = (id: number | null) => (id == null ? null : viagensReais.find((v) => v.id === id)?.destino ?? null);

  async function apagar(voo: Voo) {
    if (!window.confirm(`Apagar o voo ${voo.companhia} ${voo.numero}?`)) return;
    setApagando(voo.id); setAvisoMeus("");
    const r = await pedirVoos<{ ok: true }>(token, "/apagar", { id: voo.id });
    if (r.ok) { esquecerParaViagem(); await carregar(true); setAvisoMeus("Voo apagado."); }
    else setAvisoMeus(r.erro ?? (r.status === 0 ? "Sem conexão." : "Não consegui apagar agora. Tente de novo."));
    setApagando(null);
  }

  // ---------- adicionar meu voo ----------

  // Mudou um campo: a conferência anterior deixa de valer
  function mudou() { setConferencia(null); setManual(false); setAvisoVoo(""); }
  const faltaNoVoo = () => (companhia.length !== 2 ? "Escreva o código da companhia, com 2 letras. Ex.: LA."
    : !/^\d{1,4}$/.test(numero) ? "Escreva o número do voo, só os números. Ex.: 4726."
    : !ehData(dataVoo) ? "Escolha a data do voo."
    : !deVoo ? "Escolha na lista de onde o voo sai."
    : !paraVoo ? "Escolha na lista para onde o voo vai."
    : deVoo.codigo === paraVoo.codigo ? "A saída e o destino são o mesmo aeroporto."
    : "");

  async function conferir(e: React.FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    const falta = faltaNoVoo();
    if (falta || !deVoo || !paraVoo) { setAvisoVoo(falta); return; }
    setOcupado("conferir"); setAvisoVoo(""); setConferencia(null); setManual(false);
    const r = await pedirVoos<Conferencia>(token, "/conferir", { companhia, numero, data: dataVoo, origem: deVoo.codigo, destino: paraVoo.codigo });
    setOcupado(null);
    if (r.ok && r.dados && r.dados.achou === true && r.dados.voo) setConferencia(r.dados);
    else if (r.ok && r.dados) setConferencia({ achou: false });
    else if (r.erro && r.status >= 400 && r.status < 500) setAvisoVoo(r.erro);
    // Sem conexão com a fonte de voos: a pessoa ainda pode guardar o voo com o que ela sabe
    else setConferencia("sem-conferir");
  }

  async function salvar(comHoras: boolean) {
    if (ocupado) return;
    const falta = faltaNoVoo();
    if (falta || !deVoo || !paraVoo) { setAvisoVoo(falta); return; }
    setOcupado("salvar"); setAvisoVoo("");
    const r = await pedirVoos<{ ok: true; id: number }>(token, "/salvar", {
      ...(viagemDoVoo ? { viagemId: viagemDoVoo } : {}),
      companhia, numero, data: dataVoo, origem: deVoo.codigo, destino: paraVoo.codigo,
      ...(comHoras && partida ? { partida } : {}),
      ...(comHoras && chegada ? { chegada } : {}),
    });
    if (r.ok) {
      esquecerParaViagem();
      await carregar(true);
      setNumero(""); setConferencia(null); setManual(false); setPartida(""); setChegada(""); setAdicionando(false);
      setAvisoMeus("Voo adicionado.");
      rolar(refMeus);
    } else setAvisoVoo(r.erro ?? (r.status === 0 ? "Sem conexão." : "Não consegui guardar agora. Tente de novo."));
    setOcupado(null);
  }

  const viagensParaEscolher = viagensReais.filter((v) => !v.jaAconteceu || v.id === viagemDoVoo);
  const viagemForaDaLista = viagemDoVoo != null && !viagensParaEscolher.some((v) => v.id === viagemDoVoo);
  const achado = conferencia && conferencia !== "sem-conferir" && conferencia.achou === true ? conferencia.voo : null;
  const naoAchou = conferencia === "sem-conferir" || (!!conferencia && conferencia.achou === false);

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
              : busca.opcoes.slice(0, 5).map((o) => <CartaoOpcao key={o.id} opcao={o} />)}
            <AvisoDePrecos busca={busca} completo />
          </section>
        )}

        <section ref={refMeus} aria-label="Meus voos" className="flex flex-col gap-2 scroll-mt-4">
          <h2 className="m-0 text-sm font-extrabold">Meus voos</h2>
          {avisoMeus && <p role="status" className="m-0 text-sm font-bold [overflow-wrap:anywhere]">{avisoMeus}</p>}
          {dados.voos.length === 0
            ? <p className={`${cartao} m-0 p-4 text-sm text-sol-texto2`}>Você ainda não adicionou nenhum voo.</p>
            : (
              <ul className={`${cartao} m-0 p-0 list-none flex flex-col`}>
                {dados.voos.map((v) => <LinhaVooSalvo key={v.id} voo={v} viagem={nomeDaViagem(v.viagemId)} aoApagar={apagar} apagando={apagando === v.id} />)}
              </ul>
            )}
        </section>

        <section ref={refAdicionar} aria-label="Adicionar meu voo" className="flex flex-col gap-2 scroll-mt-4">
          {!adicionando ? (
            <button type="button" data-abrir-adicionar-voo onClick={() => { setAdicionando(true); setAvisoMeus(""); }} className={btnSecundario}><Plus size={18} aria-hidden /> Adicionar meu voo</button>
          ) : (
            <form onSubmit={conferir} data-adicionar-voo className={`${cartao} flex flex-col gap-3 p-4`} noValidate>
              <h2 className="m-0 flex items-center gap-2 text-[15px] font-extrabold"><Plus size={18} aria-hidden /> Adicionar meu voo</h2>
              <div className="grid grid-cols-2 gap-2">
                <label className={rotuloCampo}>
                  Companhia
                  <input data-voo-companhia className={`${campo} uppercase`} value={companhia} maxLength={2} placeholder="LA" autoComplete="off" autoCorrect="off" autoCapitalize="characters" spellCheck={false}
                    onChange={(e) => { setCompanhia(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 2)); mudou(); }} />
                </label>
                <label className={rotuloCampo}>
                  Número do voo
                  <input data-voo-numero className={campo} value={numero} maxLength={4} placeholder="4726" inputMode="numeric" autoComplete="off"
                    onChange={(e) => { setNumero(e.target.value.replace(/\D/g, "").slice(0, 4)); mudou(); }} />
                </label>
              </div>
              <span className="text-xs text-sol-texto2">O código vem antes do número do voo. Ex.: LA 4726 → "LA"</span>
              <label className={rotuloCampo}>
                Data
                <input type="date" data-voo-data className={campoData} value={dataVoo} onChange={(e) => { setDataVoo(e.target.value); mudou(); }} />
              </label>
              <EscolherAeroporto lado="de" rotulo="De" valor={deVoo} aoEscolher={(l) => { setDeVoo(l); mudou(); }} />
              <EscolherAeroporto lado="para" rotulo="Para" valor={paraVoo} aoEscolher={(l) => { setParaVoo(l); mudou(); }} />
              {(viagensParaEscolher.length > 0 || viagemForaDaLista) && (
                <label className={rotuloCampo}>
                  Viagem (opcional)
                  <select data-voo-viagem className={campo} value={viagemDoVoo ?? ""} onChange={(e) => setViagemDoVoo(e.target.value ? Number(e.target.value) : null)}>
                    <option value="">Nenhuma viagem</option>
                    {viagemForaDaLista && viagemDoVoo != null && <option value={viagemDoVoo}>Viagem escolhida</option>}
                    {viagensParaEscolher.map((v) => <option key={v.id} value={v.id}>{v.destino}{formatarData(v.chegada) ? ` · ${formatarData(v.chegada)}` : ""}</option>)}
                  </select>
                </label>
              )}

              {avisoVoo && <p role="status" className="m-0 text-sm font-bold [overflow-wrap:anywhere]">{avisoVoo}</p>}

              {achado && deVoo && paraVoo ? (
                <div data-voo-conferido className="flex flex-col gap-2 p-3 rounded-xl bg-sol-painel">
                  <span className="text-xs font-extrabold text-sol-texto2">Achei este voo. É o seu?</span>
                  <div className="flex flex-col gap-0.5">
                    <strong className="text-[15px] leading-snug [overflow-wrap:anywhere]">{achado.companhiaNome ? `${achado.companhiaNome} · ` : ""}{companhia} {numero}</strong>
                    <span className="text-sm [overflow-wrap:anywhere]">{deVoo.codigo} → {paraVoo.codigo} · {formatarData(dataVoo, dataCompleta) ?? dataVoo}</span>
                    <span className="text-sm">
                      Sai {hora(achado.partida)} · chega {hora(achado.chegada)}
                      {chegaOutroDia(achado) > 0 && <span className="ml-1 text-xs font-bold text-sol-texto2">+{chegaOutroDia(achado)} {chegaOutroDia(achado) === 1 ? "dia" : "dias"}</span>}
                      {duracao(achado.duracaoMin) ? ` · ${duracao(achado.duracaoMin)}` : ""}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" data-voo-nao-e-este disabled={ocupado === "salvar"} onClick={() => { setConferencia(null); setAvisoVoo("Confira a companhia, o número e a data."); }} className={`${btnSecundario} !text-sm`}>Não é este</button>
                    <button type="button" data-voo-e-este disabled={ocupado === "salvar"} onClick={() => salvar(false)} className={`${btnPrimario} !text-sm disabled:opacity-60`}>{ocupado === "salvar" ? "Guardando..." : "É este"}</button>
                  </div>
                </div>
              ) : (
                <button type="submit" data-conferir-voo disabled={ocupado !== null} className={`${btnPrimario} disabled:opacity-60`}>{ocupado === "conferir" ? "Conferindo..." : "Conferir voo"}</button>
              )}

              {naoAchou && (
                <div data-voo-nao-achou className="flex flex-col gap-2 p-3 rounded-xl bg-sol-painel">
                  <p role="status" className="m-0 text-sm font-bold">
                    {conferencia === "sem-conferir" ? "Não consegui conferir esse voo agora." : "Não achei esse voo nessa data. Confira a companhia, o número e a data."}
                  </p>
                  {!manual ? (
                    <button type="button" data-voo-mesmo-assim onClick={() => setManual(true)} className={`${linkTexto} self-start`}>Adicionar mesmo assim</button>
                  ) : (
                    <>
                      <span className="text-xs text-sol-texto2">Se quiser, escreva os horários que estão na sua passagem.</span>
                      <div className="grid grid-cols-2 gap-2">
                        <label className={rotuloCampo}>
                          Saída (opcional)
                          <input type="time" data-voo-partida className={campoData} value={partida} onChange={(e) => setPartida(e.target.value)} />
                        </label>
                        <label className={rotuloCampo}>
                          Chegada (opcional)
                          <input type="time" data-voo-chegada className={campoData} value={chegada} onChange={(e) => setChegada(e.target.value)} />
                        </label>
                      </div>
                      <button type="button" data-voo-salvar disabled={ocupado !== null} onClick={() => salvar(true)} className={`${btnSecundario} !text-sm disabled:opacity-60`}>{ocupado === "salvar" ? "Guardando..." : "Salvar"}</button>
                    </>
                  )}
                </div>
              )}

              <p className="m-0 text-xs leading-snug text-sol-texto2">A Sol guarda só a companhia, o número, a data e o trajeto. Não guarda localizador, bilhete nem documento.</p>
              <button type="button" onClick={() => { setAdicionando(false); mudou(); }} className={`${linkTexto} self-start !text-sol-texto2`}>Cancelar</button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
