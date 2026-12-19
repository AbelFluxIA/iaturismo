import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowUpDown } from "lucide-react";
import { useClientAuth } from "@/contexts/ClientAuthContext";
import { useViagens } from "@/contexts/ViagensContext";
import { Aviso, Carregando, Chip, H1, LinhaValor, TopBar, btnPrimario, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import { EscolherAeroporto } from "@/components/app/VoosDaViagem";
import { nomeCurto } from "@/lib/roteiro";
import { temV2 } from "@/lib/v2";
import {
  FONTE_DE_VOOS, carregarMeusVoos, chegaOutroDia, datasDaViagem, diaDaSemana, duracao, esquecerParaViagem, hora, horaAgora, lerOrigem, paraViagemGuardada, pedirVoos, rotaDoVoo,
  type Conferencia, type Lugar, type VooConferido,
} from "@/lib/voos";

// V2 · VOO: "Adicionar voo" (/app/v2/voo/novo), em três telas no mesmo endereço:
//   1. dados do voo → "Procurar o voo"
//   2. "É este o seu voo?" → "É este" guarda o voo com o horário conferido
//   3. "Não achei esse voo nessa data." → "Só salvar" guarda o que a pessoa escreveu, ou "Corrigir"
// Endereço: ?viagem=<id> e, opcionais, companhia=LA, numero=4726, data=AAAA-MM-DD, de=GRU, para=JPA.
// O endereço só preenche os campos: nada é procurado nem salvo sem a pessoa tocar no botão.
// A consulta leva só companhia, número, data e trajeto. A Sol não guarda localizador, bilhete nem documento.

const campo = "h-12 w-full min-w-0 box-border px-3.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-base font-normal text-sol-fundo focus:outline-none focus:border-sol-mar";
const campoData = `appearance-none max-w-full ${campo} [&::-webkit-date-and-time-value]:text-left`;
const rotuloCampo = "flex flex-col gap-1.5 min-w-0 text-sm font-bold";
const linkTexto = "inline-flex items-center gap-1.5 min-h-[44px] text-[13px] font-bold text-sol-mar underline";
const ehData = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

type Passo = "dados" | "confirmar" | "nao-achou";

export default function AppVooAdicionar() {
  const { token, profile } = useClientAuth();
  const { viagensReais } = useViagens();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const v2 = temV2(profile);

  // O que veio no endereço (lido uma vez). Só preenche.
  const inicio = useMemo(() => {
    const texto = (nome: string) => (params.get(nome) ?? "").trim().toUpperCase();
    const n = Number(params.get("viagem"));
    const lugar = (nome: string): Lugar | null => (/^[A-Z]{3}$/.test(texto(nome)) ? { codigo: texto(nome), cidade: "" } : null);
    const data = params.get("data") ?? "";
    return {
      viagemId: Number.isInteger(n) && n > 0 ? n : null,
      companhia: /^[A-Z0-9]{2}$/.test(texto("companhia")) && !/^\d{2}$/.test(texto("companhia")) ? texto("companhia") : "",
      numero: /^\d{1,4}$/.test(texto("numero")) ? texto("numero") : "",
      data: ehData(data) ? data : "",
      de: lugar("de"),
      para: lugar("para"),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [estado, setEstado] = useState<"carregando" | "ok" | "negado">("carregando");
  const [motivo, setMotivo] = useState("");
  const [passo, setPasso] = useState<Passo>("dados");

  const [companhia, setCompanhia] = useState(inicio.companhia);
  const [numero, setNumero] = useState(inicio.numero);
  const [dataVoo, setDataVoo] = useState(inicio.data);
  // Saída: a do endereço; sem ela, a cidade guardada no aparelho (se não for o próprio destino)
  const [de, setDe] = useState<Lugar | null>(() => { const guardada = lerOrigem(); return inicio.de ?? (guardada && guardada.codigo !== inicio.para?.codigo ? guardada : null); });
  const [para, setPara] = useState<Lugar | null>(inicio.para);
  const [viagemDoVoo, setViagemDoVoo] = useState<number | null>(inicio.viagemId);

  const [achado, setAchado] = useState<VooConferido | null>(null);
  const [consultadoAs, setConsultadoAs] = useState("");
  const [semConferir, setSemConferir] = useState(false);
  const [partida, setPartida] = useState("");
  const [chegada, setChegada] = useState("");
  const [ocupado, setOcupado] = useState<"conferir" | "salvar" | null>(null);
  const [aviso, setAviso] = useState("");

  // O que a conta pode fazer e a cidade de saída que o servidor conhece (a lista de voos já pedida serve)
  useEffect(() => {
    if (!v2 || !token) return;
    let cancelado = false;
    void carregarMeusVoos(token).then((r) => {
      if (cancelado) return;
      if (r.status === 403) { setMotivo(r.erro ?? ""); setEstado("negado"); return; }
      const origem = r.ok && r.dados ? r.dados.origemPadrao ?? null : null;
      if (origem && !inicio.de && origem.codigo !== inicio.para?.codigo) setDe((a) => a ?? origem);
      setEstado("ok");
    });
    return () => { cancelado = true; };
  }, [v2, token, inicio]);

  // Aeroportos da viagem: só os que a Sol já achou ao buscar passagens para ela. Nenhuma busca nova é feita aqui.
  const preencheuTrajeto = useRef(false);
  useEffect(() => {
    if (!token || !inicio.viagemId || inicio.de || inicio.para || preencheuTrajeto.current) return;
    preencheuTrajeto.current = true;
    const p = paraViagemGuardada(token, inicio.viagemId, lerOrigem()?.codigo ?? null);
    if (p?.estado === "ok") { const origem = p.origem, destino = p.destino; setDe((a) => a ?? origem); setPara((a) => a ?? destino); }
    else if (p?.estado === "sem-origem" && p.destino) { const destino = p.destino; setPara((a) => a ?? destino); }
  }, [token, inicio]);

  // Data: o dia de chegada da viagem do endereço, quando nada mais preencheu
  const viagemDoEndereco = inicio.viagemId ? viagensReais.find((v) => v.id === inicio.viagemId) ?? null : null;
  const preencheuData = useRef(false);
  useEffect(() => {
    if (!viagemDoEndereco || preencheuData.current) return;
    preencheuData.current = true;
    const chega = (viagemDoEndereco.chegada ?? "").slice(0, 10);
    if (ehData(chega)) setDataVoo((a) => a || chega);
  }, [viagemDoEndereco]);

  // Cada tela começa do alto
  useEffect(() => { window.scrollTo(0, 0); }, [passo]);

  if (profile && !v2) return <Navigate to="/app/perfil" replace />;
  if (!profile || estado === "carregando") return <Carregando />;

  const sair = () => ((window.history.state as { idx?: number } | null)?.idx ? navigate(-1) : navigate(inicio.viagemId ? `/app/v2/voos?viagem=${inicio.viagemId}` : "/app/v2/voos"));

  if (estado === "negado") {
    return (
      <div className="flex flex-col">
        <TopBar title="Adicionar voo" step="Viagem" aoVoltar={sair} />
        <div className="flex flex-col gap-3 px-5">
          <p role="status" className={`${cartao} m-0 p-4 text-sm [overflow-wrap:anywhere]`}>{motivo || "A sua conta ainda não pode usar os voos."}</p>
        </div>
      </div>
    );
  }

  const viagem = viagemDoVoo ? viagensReais.find((v) => v.id === viagemDoVoo) ?? null : null;
  const viagensParaEscolher = viagensReais.filter((v) => !v.jaAconteceu || v.id === viagemDoVoo);
  const viagemForaDaLista = viagemDoVoo != null && !viagensParaEscolher.some((v) => v.id === viagemDoVoo);
  // A viagem que veio no endereço não se troca aqui; sem ela, a pessoa escolhe
  const escolheViagem = !viagemDoEndereco && (viagensParaEscolher.length > 0 || viagemForaDaLista);

  // Mudou um campo: o que foi conferido antes deixa de valer
  function mudou() { setAchado(null); setSemConferir(false); setAviso(""); }
  const falta = () => (companhia.length !== 2 ? "Escreva o código da companhia, com 2 letras. Ex.: LA."
    : !/^\d{1,4}$/.test(numero) ? "Escreva o número do voo, só os números. Ex.: 4726."
    : !ehData(dataVoo) ? "Escolha a data do voo."
    : !de ? "Escolha na lista de onde o voo sai."
    : !para ? "Escolha na lista para onde o voo vai."
    : de.codigo === para.codigo ? "A saída e o destino são o mesmo aeroporto."
    : "");

  async function procurar(e: React.FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    const f = falta();
    if (f || !de || !para) { setAviso(f); return; }
    setOcupado("conferir"); setAviso(""); setAchado(null); setSemConferir(false);
    const r = await pedirVoos<Conferencia>(token, "/conferir", { companhia, numero, data: dataVoo, origem: de.codigo, destino: para.codigo });
    setOcupado(null);
    if (r.ok && r.dados && r.dados.achou === true && r.dados.voo) { setAchado(r.dados.voo); setConsultadoAs(horaAgora()); setPasso("confirmar"); }
    else if (r.ok && r.dados) setPasso("nao-achou");
    else if (r.erro && r.status >= 400 && r.status < 500) setAviso(r.erro);
    // Sem resposta da fonte de voos: a pessoa ainda pode guardar o voo com o que ela sabe
    else { setSemConferir(true); setPasso("nao-achou"); }
  }

  async function salvar(comHoras: boolean) {
    if (ocupado) return;
    const f = falta();
    if (f || !de || !para) { setAviso(f); setPasso("dados"); return; }
    setOcupado("salvar"); setAviso("");
    const r = await pedirVoos<{ ok: true; id: number }>(token, "/salvar", {
      ...(viagemDoVoo ? { viagemId: viagemDoVoo } : {}),
      companhia, numero, data: dataVoo, origem: de.codigo, destino: para.codigo,
      ...(comHoras && partida ? { partida } : {}),
      ...(comHoras && chegada ? { chegada } : {}),
    });
    if (r.ok) {
      esquecerParaViagem();
      const id = Number(r.dados?.id);
      // O voo guardado abre na tela dele; "voltar" de lá cai onde a pessoa estava antes de adicionar
      navigate(Number.isInteger(id) && id > 0 ? rotaDoVoo(id) : "/app/v2/voos", { replace: true });
      return;
    }
    setAviso(r.erro ?? (r.status === 0 ? "Sem conexão." : "Não consegui guardar agora. Tente de novo."));
    setOcupado(null);
  }

  function corrigir(recado = "") { setPasso("dados"); setAchado(null); setSemConferir(false); setAviso(recado); }
  const lugar = (l: Lugar | null) => (l ? `${l.codigo}${l.cidade ? ` · ${l.cidade}` : ""}` : "");
  const diasDepois = achado ? chegaOutroDia(achado) : 0;

  return (
    <div className="flex flex-col">
      <TopBar title="Adicionar voo" step="Viagem" aoVoltar={passo === "dados" ? sair : () => corrigir()} />

      {passo === "dados" && (
        <form onSubmit={procurar} data-adicionar-voo noValidate className="flex flex-col gap-3 px-5 pt-1 pb-4">
          <p className="m-0 text-[15px] leading-[1.45] text-sol-texto2 [overflow-wrap:anywhere]" data-voo-viagem-texto>
            {viagem
              ? `O voo fica na viagem ${nomeCurto(viagem.destino) || viagem.destino}${datasDaViagem(viagem.chegada, viagem.saida) ? `, ${datasDaViagem(viagem.chegada, viagem.saida)},` : ""} e aparece em todos os roteiros dela.`
              : "Escreva os dados que estão na sua passagem. A Sol procura o horário do voo."}
          </p>

          {escolheViagem && (
            <label className={rotuloCampo}>
              Viagem (opcional)
              <select data-voo-viagem className={campo} value={viagemDoVoo ?? ""}
                onChange={(e) => {
                  const id = e.target.value ? Number(e.target.value) : null;
                  setViagemDoVoo(id);
                  const chega = (viagensReais.find((v) => v.id === id)?.chegada ?? "").slice(0, 10);
                  if (!dataVoo && ehData(chega)) setDataVoo(chega);
                }}>
                <option value="">Nenhuma viagem</option>
                {viagemForaDaLista && viagemDoVoo != null && <option value={viagemDoVoo}>Viagem escolhida</option>}
                {viagensParaEscolher.map((v) => <option key={v.id} value={v.id}>{v.destino}{formatarData(v.chegada) ? ` · ${formatarData(v.chegada)}` : ""}</option>)}
              </select>
            </label>
          )}

          <div className="flex flex-col gap-1.5 min-w-0">
            <label className={rotuloCampo}>
              Companhia
              <input data-voo-companhia className={`${campo} uppercase placeholder:normal-case`} value={companhia} maxLength={2} placeholder="Ex.: LA" autoComplete="off" autoCorrect="off" autoCapitalize="characters" spellCheck={false}
                aria-describedby="voo-companhia-dica"
                onChange={(e) => { setCompanhia(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 2)); mudou(); }} />
            </label>
            <span id="voo-companhia-dica" className="text-xs text-sol-texto2">O código de 2 letras que vem antes do número. Ex.: no voo LA 4726, é "LA".</span>
          </div>
          <label className={rotuloCampo}>
            Número do voo
            <input data-voo-numero className={campo} value={numero} maxLength={4} placeholder="Ex.: 4726" inputMode="numeric" autoComplete="off"
              onChange={(e) => { setNumero(e.target.value.replace(/\D/g, "").slice(0, 4)); mudou(); }} />
          </label>
          <label className={rotuloCampo}>
            Data
            <input type="date" data-voo-data className={campoData} value={dataVoo} onChange={(e) => { setDataVoo(e.target.value); mudou(); }} />
          </label>
          <EscolherAeroporto lado="de" rotulo="De" valor={de} aoEscolher={(l) => { setDe(l); mudou(); }} />
          <EscolherAeroporto lado="para" rotulo="Para" valor={para} aoEscolher={(l) => { setPara(l); mudou(); }} />
          {de && para && (
            <button type="button" data-voo-inverter onClick={() => { setDe(para); setPara(de); mudou(); }} className={`${linkTexto} self-start -my-1.5`}>
              <ArrowUpDown size={16} aria-hidden /> Inverter saída e chegada
            </button>
          )}

          {aviso && <p role="status" className="m-0 text-sm font-bold [overflow-wrap:anywhere]">{aviso}</p>}
          <button type="submit" data-conferir-voo disabled={ocupado !== null} className={`${btnPrimario} mt-1`}>{ocupado === "conferir" ? "Procurando..." : "Procurar o voo"}</button>
          <Aviso>A consulta leva só companhia, número, data e trajeto, nunca seu nome, documento ou localizador.</Aviso>
        </form>
      )}

      {passo === "confirmar" && achado && de && para && (
        <div className="flex flex-col gap-3 px-5 pt-1 pb-4">
          <H1>É este o seu voo?</H1>
          <div data-voo-conferido className={`${cartao} flex flex-col gap-2 px-4 py-3.5`}>
            <div className="flex items-center justify-between gap-2">
              <strong className="min-w-0 text-base leading-snug [overflow-wrap:anywhere]">{achado.companhiaNome ? `${achado.companhiaNome} · ` : ""}{companhia} {numero}</strong>
              <Chip tom="azul">{diaDaSemana(dataVoo) || dataVoo}</Chip>
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
              <span className="min-w-0 flex flex-col">
                <strong className="font-display text-[26px] leading-tight">{hora(achado.partida)}</strong>
                <span className="text-[13px] text-sol-texto2 [overflow-wrap:anywhere]">{lugar(de)}</span>
              </span>
              <span className="text-xs text-sol-texto2 text-center">{duracao(achado.duracaoMin)}{duracao(achado.duracaoMin) && <br />}direto</span>
              <span className="min-w-0 flex flex-col items-end text-right">
                <strong className="font-display text-[26px] leading-tight">{hora(achado.chegada)}</strong>
                <span className="text-[13px] text-sol-texto2 [overflow-wrap:anywhere]">{lugar(para)}{diasDepois > 0 && <><br />{diaDaSemana(achado.chegada)}</>}</span>
              </span>
            </div>
            <span className="text-xs text-sol-texto2">Fonte: {FONTE_DE_VOOS}{consultadoAs ? ` · consultado às ${consultadoAs}` : ""}</span>
          </div>
          {aviso && <p role="status" className="m-0 text-sm font-bold [overflow-wrap:anywhere]">{aviso}</p>}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" data-voo-nao-e-este disabled={ocupado !== null} onClick={() => corrigir("Confira a companhia, o número e a data.")} className={btnSecundario}>Não é</button>
            <button type="button" data-voo-e-este disabled={ocupado !== null} onClick={() => salvar(false)} className={btnPrimario}>{ocupado === "salvar" ? "Guardando..." : "É este"}</button>
          </div>
        </div>
      )}

      {passo === "nao-achou" && (
        <div data-voo-nao-achou className="flex flex-col gap-3 px-5 pt-1 pb-4">
          <Aviso tom="atencao">
            {semConferir
              ? <><strong>Não consegui conferir esse voo agora.</strong> Tente de novo daqui a pouco, ou salve só com o que você digitou.</>
              : <><strong>Não achei esse voo nessa data.</strong> Confira o número e a data, ou salve só com o que você digitou.</>}
          </Aviso>
          <div className={`${cartao} flex flex-col px-4 py-1.5`}>
            <LinhaValor rotulo="Companhia">{companhia}</LinhaValor>
            <LinhaValor rotulo="Número">{numero}</LinhaValor>
            <LinhaValor rotulo="Data">{diaDaSemana(dataVoo, true) || dataVoo}</LinhaValor>
            <LinhaValor rotulo="Trajeto">{de?.codigo} → {para?.codigo}</LinhaValor>
          </div>
          <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2">Se quiser, escreva os horários que estão na sua passagem.</p>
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
          {aviso && <p role="status" className="m-0 text-sm font-bold [overflow-wrap:anywhere]">{aviso}</p>}
          <div className="grid grid-cols-2 gap-2 mt-1">
            <button type="button" data-voo-salvar disabled={ocupado !== null} onClick={() => salvar(true)} className={btnSecundario}>{ocupado === "salvar" ? "Guardando..." : "Só salvar"}</button>
            <button type="button" data-voo-corrigir disabled={ocupado !== null} onClick={() => corrigir()} className={btnPrimario}>Corrigir</button>
          </div>
          <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2">Voo salvo sem acompanhamento aparece na viagem, mas a Sol não avisa atraso, portão nem cancelamento.</p>
        </div>
      )}
    </div>
  );
}
