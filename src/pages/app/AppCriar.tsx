import { useMemo, useEffect, useRef, useState } from "react";
import AvisosNoCelular from "@/components/app/AvisosNoCelular";
import { buscarPadroes, padroesGuardados } from "@/lib/padroes";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Check, ChevronRight, Info, Minus, Pencil, Plus, Sparkles } from "lucide-react";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { semCompraNoApp, textoSemCobranca } from "@/lib/loja";
import { useViagens } from "@/contexts/ViagensContext";
import { Aviso, TopBar, btnPrimario, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import { urlSegura } from "@/lib/utils";
import { useSugestoes } from "@/lib/sugestoes";
import { BuscaCidade } from "@/components/app/BuscaCidade";
import { cidadeParecida, posicaoSePermitida } from "@/lib/geo";
import { diasDaViagem, hojeISO, TIPOS_PASSEIO } from "@/lib/roteiro";
import { esquecerDestinoDoSite } from "@/lib/destinoDoSite";
import { temV2 } from "@/lib/v2";

// Criar roteiro pelo app: destino → dados → hospedagem → revisão → gerando.
// O pedido vai para o bot (/api/app/roteiros/criar), que gera em segundo plano.

type Etapa = "inicio" | "dados" | "trabalho" | "hospedagem" | "revisao" | "gerando";
type Motivo = "lazer" | "negocios";
type QuemVai = "sozinho" | "casal" | "família";
type Custos = "econômico" | "melhor custo-benefício" | "conforto";

interface Rascunho {
  destino: string;
  chegada: string;
  horaChegada: string;
  saida: string;
  horaVolta: string;
  quemVai: QuemVai;
  adultos: number;
  criancas: number;
  pet: { tipo: string; porte: string } | null;
  salvarPreferencia: boolean;
  tipos: string[];
  custos: Custos;
  temHospedagem: "sim" | "nao" | null;
  hospedagem: string;
  transporte?: Transporte | null; // como volta; sem resposta, o roteiro não supõe nada
  // Viagem a trabalho (RA-ROT-29). Opcionais: rascunho guardado antes desta versão não tem nenhum deles e vale como lazer.
  motivo?: Motivo;
  trabalhoInicio?: string; // HH:MM, o mesmo em todos os dias da viagem
  trabalhoFim?: string;
  diasLivres?: string[]; // AAAA-MM-DD: dias da viagem sem trabalho (ganham o roteiro completo)
}

// Tipos de roteiro (RA-ROT-11) e quem vai (RA-ROT-12)
const TIPOS = TIPOS_PASSEIO;
// Como a pessoa volta no último dia. A Sol não supõe: sem resposta, o roteiro vai até o horário de volta e pronto.
type Transporte = "carro" | "aviao" | "onibus" | "local";
const TRANSPORTES: [Transporte, string][] = [["carro", "De carro"], ["aviao", "De avião"], ["onibus", "De ônibus"], ["local", "Moro ou já estou na cidade"]];
const QUEM: [QuemVai, string][] = [["sozinho", "Sozinho"], ["casal", "Casal"], ["família", "Família"]];
// Motivo da viagem (RA-ROT-29): em Negócios, a pessoa diz o horário de trabalho e os dias sem trabalho
const MOTIVOS: [Motivo, string][] = [["lazer", "Lazer"], ["negocios", "Negócios"]];
const TRABALHO_INICIO = "09:00";
const TRABALHO_FIM = "18:00";
const PETS = ["Cachorro", "Gato", "Outro"];
const PORTES = ["Pequeno", "Médio", "Grande"];
const CHAVE_PREF = "sol_preferencias";

interface Preferencias { tipos: string[]; custos: Custos; quemVai: QuemVai }

// Preferências padrão (Perfil ou "Salvar como preferência" na revisão, RA-ROT-10)
export function lerPreferencias(): Preferencias | null {
  try { return JSON.parse(localStorage.getItem(CHAVE_PREF) || "null"); } catch { return null; }
}
const CUSTOS: [Custos, string][] = [["econômico", "Econômico"], ["melhor custo-benefício", "Melhor custo-benefício"], ["conforto", "Conforto"]];
const CHAVE = "sol_rascunho_roteiro";

const somarDias = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

function daquiAUmaHora() {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  return `${String(d.getHours()).padStart(2, "0")}:${d.getMinutes() < 30 ? "00" : "30"}`;
}

// Tipos de passeio já usados nos roteiros anteriores ("foco em X, Y, orçamento ...")
function tiposDoPerfil(perfil: string | null | undefined) {
  const m = perfil?.match(/foco em ([^|]+?)(?:, orçamento|\||$)/i);
  const achados = m ? TIPOS.filter((t) => m[1].toLowerCase().includes(t.toLowerCase().split(" ")[0])) : [];
  return achados.length ? achados.slice(0, 3) : ["Natureza (inclui praia)", "Gastronomia"];
}

// Roteiro rápido (RA-ROT-09): sai em 1 hora e volta hoje às 22h. Tarde da noite,
// fica para amanhã de manhã.
function padrao(destino: string, perfil?: string | null): Rascunho {
  const prefs = lerPreferencias();
  // Das 20h às 5h não dá para "começar daqui a 1 hora": o roteiro rápido fica para as 9h (de hoje, se já passou da meia-noite; senão de amanhã)
  const tarde = new Date().getHours() >= 20 || new Date().getHours() < 5;
  const dia = tarde && new Date().getHours() >= 5 ? somarDias(hojeISO(), 1) : hojeISO();
  return {
    destino,
    chegada: dia,
    horaChegada: tarde ? "09:00" : daquiAUmaHora(),
    saida: dia,
    horaVolta: "22:00",
    quemVai: padroesGuardados()?.quemVai ?? prefs?.quemVai ?? "sozinho", // "Padrões da viagem" da conta vêm antes da última escolha neste aparelho
    adultos: 2,
    criancas: 0,
    pet: null,
    tipos: prefs?.tipos?.length ? prefs.tipos : tiposDoPerfil(perfil),
    custos: prefs?.custos ?? "melhor custo-benefício",
    temHospedagem: null,
    hospedagem: "",
    salvarPreferencia: false,
    motivo: "lazer", // o roteiro rápido é sempre de lazer
  };
}

// Sair hoje e voltar amanhã é 1 dia (regra do fundador, 13/11): dias = volta − chegada, no mínimo 1
const diasEntre = (a: string, b: string) => diasDaViagem(a, b);

// "09:00" → "9h"; "13:30" → "13h30"
const horaCurta = (h: string) => { const [hh, mm] = h.split(":"); return `${Number(hh)}h${mm && mm !== "00" ? mm : ""}`; };

// Horário de trabalho do rascunho (padrão: 9h às 18h), todas as datas da viagem (chegada e volta contam)
// e, dos dias marcados como sem trabalho, só os que ainda caem dentro da viagem (as datas podem ter mudado)
function trabalhoDe(r: Rascunho) {
  const datas: string[] = [];
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  const primeira = Date.parse(`${r.chegada}T12:00:00Z`);
  const ultima = Date.parse(`${r.saida}T12:00:00Z`);
  if (iso.test(r.chegada) && iso.test(r.saida) && Number.isFinite(primeira) && Number.isFinite(ultima)) {
    for (let dia = primeira; dia <= ultima && datas.length < 16; dia += 86400000) datas.push(new Date(dia).toISOString().slice(0, 10));
  }
  return { inicio: r.trabalhoInicio || TRABALHO_INICIO, fim: r.trabalhoFim || TRABALHO_FIM, datas, livres: (r.diasLivres ?? []).filter((d) => datas.includes(d)) };
}

function resumoDoTrabalho(r: Rascunho) {
  const t = trabalhoDe(r);
  const horas = `Trabalho das ${horaCurta(t.inicio)} às ${horaCurta(t.fim)}`;
  if (!t.livres.length) return `${horas}, todos os dias`;
  if (t.livres.length >= t.datas.length) return "Todos os dias sem trabalho";
  return `${horas}, em ${t.datas.length - t.livres.length} de ${t.datas.length} dias`;
}

function textoQuemVai(r: Rascunho) {
  const base = r.quemVai === "família"
    ? `Família · ${r.adultos} ${r.adultos === 1 ? "adulto" : "adultos"}${r.criancas ? ` e ${r.criancas} ${r.criancas === 1 ? "criança" : "crianças"}` : ""}`
    : r.quemVai === "casal" ? "Casal" : "Sozinho";
  return r.pet ? `${base} · com pet (${r.pet.tipo.toLowerCase()}, ${r.pet.porte.toLowerCase()})` : base;
}

function Chip({ ativo, onClick, children }: { ativo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      onClick={onClick}
      className={`flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-full border-[1.5px] text-sm font-bold ${
        ativo ? "bg-sol-fundo text-white border-sol-fundo" : "bg-white text-sol-fundo border-sol-borda"
      }`}
    >
      {ativo && <Check size={15} strokeWidth={3} />}{children}
    </button>
  );
}

const rotuloCampo = "text-[13px] font-extrabold";
// Data e hora: no iPhone esses campos têm largura própria e um passava por cima do outro; appearance-none + min-w-0 resolvem
const campoData = "appearance-none h-12 w-full min-w-0 max-w-full box-border px-3 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] text-sol-fundo focus:outline-none focus:border-sol-mar [&::-webkit-date-and-time-value]:text-left";
const campo = "h-12 w-full box-border px-3.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] text-sol-fundo focus:outline-none focus:border-sol-mar";

export default function AppCriar() {
  const { profile, token, isDemo } = useClientAuth();
  const { recarregar } = useViagens();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [etapa, setEtapa] = useState<Etapa>("inicio");
  const etapaRef = useRef<Etapa>("inicio");
  etapaRef.current = etapa;
  // O destino trazido do site já cumpriu o papel quando esta tela abre de verdade.
  // Conta nova ainda vai ser levada ao cadastro (que usa o destino guardado), então só esquece com o cadastro concluído.
  useEffect(() => { if (isDemo || (profile && (!profile.cadastro || profile.cadastro.concluidoEm))) esquecerDestinoDoSite(); }, [isDemo, profile]);
  const [r, setR] = useState<Rascunho>(() => {
    const vindo = params.get("destino");
    const iso = /^\d{4}-\d{2}-\d{2}$/;
    const chegadaQ = params.get("chegada") ?? "";
    const saidaQ = params.get("saida") ?? "";
    // "Usar este roteiro" (V2): as datas e a hospedagem escolhidas lá valem mais do que um rascunho antigo
    const daTelaUsar = (x: Rascunho): Rascunho => {
      if (!params.get("modelo") || !iso.test(chegadaQ)) return x;
      const hosp = (params.get("hospedagem") ?? "").replace(/[\u0000-\u001f<>]/g, " ").trim().slice(0, 120);
      return { ...x, chegada: chegadaQ, saida: iso.test(saidaQ) && saidaQ >= chegadaQ ? saidaQ : chegadaQ, ...(hosp ? { temHospedagem: "sim" as const, hospedagem: hosp } : {}) };
    };
    try {
      const salvo = JSON.parse(sessionStorage.getItem(CHAVE) || "null") as Rascunho | null;
      if (salvo && "adultos" in salvo && (!vindo || salvo.destino === vindo)) return daTelaUsar(salvo);
    } catch { /* sem rascunho */ }
    // Datas vindas do onboarding ("já tem uma viagem em mente")
    const base = padrao(vindo ?? "", profile?.touristProfile);
    return daTelaUsar(iso.test(chegadaQ) ? { ...base, chegada: chegadaQ, saida: iso.test(saidaQ) && saidaQ >= chegadaQ ? saidaQ : chegadaQ } : base);
  });
  const set = (p: Partial<Rascunho>) => setR((x) => ({ ...x, ...p }));
  // "Padrões da viagem" (V2): com a viagem em outro dia, as horas que a pessoa não mexeu à mão passam a ser as do padrão dela.
  // No roteiro de hoje continua valendo "sai em 1 hora, volta às 22h".
  const horasMexidas = useRef({ chegada: false, volta: false });
  // Atualiza a cópia dos padrões neste aparelho; se a pessoa ainda está no começo, "quem vai" já entra
  useEffect(() => {
    if (!token || !temV2(profile)) return;
    let vivo = true;
    buscarPadroes(token).then((d) => { if (vivo && d?.quemVai) setR((x) => (etapaRef.current === "inicio" ? { ...x, quemVai: d.quemVai! } : x)); });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, !!profile]);
  function mudarDatas(chegada: string, saida: string) {
    const pv = padroesGuardados();
    const p: Partial<Rascunho> = { chegada, saida };
    if (pv?.horaChegada && !horasMexidas.current.chegada && chegada > hojeISO()) p.horaChegada = pv.horaChegada;
    if (pv?.horaPartida && !horasMexidas.current.volta && (saida > chegada || pv.horaPartida > (p.horaChegada ?? r.horaChegada))) p.horaVolta = pv.horaPartida;
    set(p);
  }
  useEffect(() => { try { sessionStorage.setItem(CHAVE, JSON.stringify(r)); } catch { /* ok */ } }, [r]);
  useEffect(() => { window.scrollTo(0, 0); }, [etapa]);

  const gratis = profile?.ofertas?.gratisDuranteTeste;
  const regras = profile?.regras;
  const comGuia = !!profile?.hasCompanion;
  const semCompra = semCompraNoApp(profile); // app baixado da loja: sem preço nem Pix (D-393)
  const maxDias = (comGuia ? regras?.maxDiasComGuia : regras?.maxDiasSemGuia) ?? (comGuia ? 7 : 5);
  const pernoite = r.saida > r.chegada;
  // Preço do roteiro, a mesma conta do servidor: no modo de teste e com a Guia nada é cobrado;
  // senão o 1º dia entra na cota da semana (enquanto houver) e cada dia a mais é pago.
  const diasViagem = r.chegada && r.saida && r.saida >= r.chegada ? diasEntre(r.chegada, r.saida) : 1;
  const precoDia = regras?.diaRoteiroPreco ?? 4.9;
  const gratisNaSemana = !profile?.cota || profile.cota.usados < profile.cota.limite;
  const diasPagos = gratis || comGuia ? 0 : Math.max(0, diasViagem - (gratisNaSemana ? 1 : 0));
  const reais = (v: number) => `R$ ${v.toFixed(2).replace(".", ",")}`;
  const valorTexto = reais(diasPagos * precoDia);
  const restamNaGuia = profile?.cota ? Math.max(0, profile.cota.limite - profile.cota.usados) : null;
  const cota = comGuia
    ? restamNaGuia !== null
      ? `Com a Guia: ${restamNaGuia} de ${profile!.cota!.limite} roteiros disponíveis nesta semana, de até ${maxDias} dias cada.`
      : `Com a Guia: até ${regras?.guiaRoteirosSemana ?? 30} roteiros por semana, de até ${maxDias} dias cada.`
    : gratis
      ? "" // em fase de teste não aparece frase nenhuma (pedido do fundador em 14/11)
      : semCompra
        ? `Sem a Guia: ${regras?.roteirosGratisSemana ?? 2} roteiros por semana, 1 dia cada.`
        : `Sem a Guia: ${regras?.roteirosGratisSemana ?? 2} roteiros por semana, 1 dia cada. Cada dia além da cota custa R$ ${(regras?.diaRoteiroPreco ?? 4.9).toFixed(2).replace(".", ",")}.`;

  // Viagem a trabalho (RA-ROT-29): vale quando o motivo é Negócios e sobra pelo menos um dia de trabalho
  const trab = trabalhoDe(r);
  const aTrabalho = r.motivo === "negocios" && trab.livres.length < trab.datas.length;

  // ─── Gerando ───
  const [gerando, setGerando] = useState<{ estado: "enviando" | "esperando" | "pronto" | "pagar" | "demorou" | "erro" | "sem_dados"; id?: string; texto?: string }>({ estado: "enviando" });
  const cancelado = useRef(false);
  const [tentou, setTentou] = useState(false);
  useEffect(() => () => { cancelado.current = true; }, []);

  // V2 · "Usar este roteiro": o roteiro público só serve de base enquanto o destino for o mesmo dele
  const modeloPedido = params.get("modelo") || undefined;
  const destinoDoModelo = params.get("destino") || "";
  const modeloAtivo = modeloPedido && destinoDoModelo && r.destino.trim() === destinoDoModelo.trim() ? modeloPedido : undefined;
  const avisoDoModelo = !modeloPedido ? null : modeloAtivo
    ? <Aviso>Este pedido parte de um roteiro público de {destinoDoModelo}: as paradas dele entram como sugestão, e a Sol confere tudo de novo para as suas datas.</Aviso>
    : <Aviso>Você trocou o destino, então o roteiro público de {destinoDoModelo} não será usado como base.</Aviso>;

  // V2 · Importar de vídeo ou link: os lugares que a pessoa confirmou entram no pedido enquanto o destino for o mesmo
  const importacao = useMemo(() => {
    if (params.get("importado") !== "1") return null;
    try {
      const g = JSON.parse(sessionStorage.getItem("sol_importacao") || "null") as { origem?: string; destino?: string; lugares?: string[] } | null;
      return g && Array.isArray(g.lugares) && g.lugares.length ? { origem: String(g.origem || ""), destino: String(g.destino || ""), lugares: g.lugares.map(String) } : null;
    } catch { return null; }
  }, [params]);
  const importacaoAtiva = importacao && temV2(profile) && r.destino.trim() === importacao.destino.trim() ? importacao : null;
  const avisoDaImportacao = !importacao ? null : importacaoAtiva
    ? <Aviso>A partir de {importacao.origem}: {importacao.lugares.length === 1 ? "1 lugar confirmado entra" : `${importacao.lugares.length} lugares confirmados entram`} no pedido. A Sol organiza e confere cada um para as suas datas.</Aviso>
    : <Aviso>Você trocou o destino, então os lugares importados de {importacao.origem} não entram neste roteiro.</Aviso>;

  async function gerar() {
    setEtapa("gerando");
    setGerando({ estado: "enviando" });
    if (r.salvarPreferencia) {
      try { localStorage.setItem(CHAVE_PREF, JSON.stringify({ tipos: r.tipos, custos: r.custos, quemVai: r.quemVai })); } catch { /* ok */ }
    }
    if (isDemo) {
      await new Promise((ok) => setTimeout(ok, 1800));
      setGerando({ estado: "pronto", id: "demo" });
      return;
    }
    const pedido = {
      modelo: modeloAtivo, // V2: roteiro público usado como ponto de partida (só vale para o mesmo destino)
      importacao: importacaoAtiva ? { origem: importacaoAtiva.origem, lugares: importacaoAtiva.lugares } : undefined, // V2: lugares importados e confirmados
      destino: r.destino,
      chegada: r.chegada,
      saida: r.saida,
      horaChegada: r.horaChegada,
      horaVolta: r.horaVolta,
      quemVai: r.quemVai,
      adultos: r.quemVai === "família" ? r.adultos : undefined,
      criancas: r.quemVai === "família" ? r.criancas : undefined,
      pet: r.pet ?? undefined,
      tipos: r.tipos,
      custos: r.custos,
      hospedagem: pernoite && r.temHospedagem === "sim" ? r.hospedagem : undefined,
      transporte: r.transporte ?? undefined,
      // Viagem a trabalho (RA-ROT-29): só vai em Negócios com algum dia de trabalho. Em Lazer o pedido é o de sempre.
      motivo: aTrabalho ? ("negocios" as const) : undefined,
      trabalho: aTrabalho ? { inicio: trab.inicio, fim: trab.fim, diasLivres: trab.livres } : undefined,
      // Sem hospedagem, o primeiro deslocamento do dia sai de onde a pessoa está (se ela já liberou a localização)
      partida: undefined as { lat: number; lng: number } | undefined,
    };
    if (!pedido.hospedagem) { const pos = await posicaoSePermitida().catch(() => null); if (pos) pedido.partida = { lat: pos.lat, lng: pos.lng }; }
    try {
      const res = await fetch(`${API_URL}/api/app/roteiros/criar`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(pedido),
      });
      if (res.status === 404) {
        // Bot antigo: pede pela conversa
        navigate(`/app/chat?texto=${encodeURIComponent(`Quero um roteiro para ${r.destino}, de ${formatarData(r.chegada)} a ${formatarData(r.saida)}, ${r.quemVai}, foco em ${r.tipos.join(", ")}.`)}`);
        return;
      }
      const data = await res.json().catch(() => ({}));
      // Dias além do grátis: cria a cobrança e abre o Pix; o roteiro sai quando o pagamento cai
      if (res.status === 402 && data.pagamento) {
        if (semCompra) { setGerando({ estado: "erro", texto: "Neste app, o roteiro sem a Guia tem 1 dia. Escolha voltar no mesmo dia ou no dia seguinte." }); return; }
        const pg = await fetch(`${API_URL}/api/app/pagamento`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ tipo: "roteiro", pedido }) });
        const d = await pg.json().catch(() => ({}));
        if (!pg.ok || !d.ref) { setGerando({ estado: "erro", texto: d.error }); return; }
        try { sessionStorage.removeItem(CHAVE); } catch { /* ok */ }
        navigate(`/app/pagar/${d.ref}`);
        return;
      }
      // RA-ROT-15: destino que a Sol não acha no mapa abre a tela própria, com um destino para usar no lugar
      if (res.status === 400 && data.motivo === "destino_sem_dados") { setGerando({ estado: "sem_dados" }); return; }
      if (!res.ok) { setGerando({ estado: "erro", texto: data.error }); return; }
      const reply: string = data.reply ?? "";
      const link = reply.match(/https?:\/\/\S+/)?.[0];
      if (link && /pag|abacate|R\$/i.test(reply)) { setGerando(semCompra ? { estado: "erro", texto: "Não foi possível criar este roteiro por aqui agora." } : { estado: "pagar", texto: link }); return; }
      setGerando({ estado: "esperando" });
      const antes = Number(data.roteirosAntes ?? 0);
      const inicio = Date.now();
      while (!cancelado.current && Date.now() - inicio < 4 * 60 * 1000) {
        await new Promise((ok) => setTimeout(ok, 6000));
        const lista = await recarregar();
        if (lista.length > antes) {
          try { sessionStorage.removeItem(CHAVE); } catch { /* ok */ }
          try { sessionStorage.removeItem("sol_importacao"); } catch { /* ok */ }
          setGerando({ estado: "pronto", id: lista[0].id });
          return;
        }
      }
      if (!cancelado.current) setGerando({ estado: "demorou" });
    } catch {
      setGerando({ estado: "erro" });
    }
  }

  // ─── Telas ───
  if (etapa === "gerando" && gerando.estado === "sem_dados") {
    return <DestinoSemDados destino={r.destino} outro={() => { set({ destino: "" }); setEtapa("inicio"); }} usar={(destino) => { set({ destino }); setEtapa("revisao"); }} />;
  }
  if (etapa === "gerando") {
    return (
      <div className="flex flex-col">
        <TopBar title="Gerando seu roteiro" back="/app" />
        <div className="flex flex-col items-center text-center gap-4 px-6 pt-10">
          {(gerando.estado === "enviando" || gerando.estado === "esperando") && (
            <>
              <div className="w-20 h-20 rounded-full border-[6px] border-sol-creme border-t-sol-sun animate-spin" aria-hidden />
              <h2 className="m-0 font-display font-extrabold text-2xl">Montando {r.destino}</h2>
              <p className="m-0 text-[15px] text-sol-texto2 max-w-[300px]">
                {formatarData(r.chegada)} a {formatarData(r.saida)}. A Sol consulta o clima e os lugares abertos. Leva de 1 a 2 minutos.
              </p>
              <Link to="/app" className={`${btnSecundario} w-full no-underline`}>Continuar em segundo plano</Link>
              <p className="m-0 text-xs text-sol-texto2">O roteiro aparece em Meus roteiros e no chat quando ficar pronto.</p>
            </>
          )}
          {gerando.estado === "pronto" && (
            <>
              <div className="w-20 h-20 rounded-full bg-sol-ok-claro text-sol-ok flex items-center justify-center"><Check size={40} strokeWidth={3} /></div>
              <h2 className="m-0 font-display font-extrabold text-2xl">Seu roteiro está pronto</h2>
              <button type="button" onClick={() => navigate(`/app/roteiro?id=${encodeURIComponent(gerando.id ?? "")}`)} className={`${btnPrimario} w-full`}>Abrir roteiro</button>
              {/* Roteiro pronto é a melhor hora de convidar para os avisos da viagem */}
              <div className="w-full text-left"><AvisosNoCelular ligarAqui /></div>
              {!profile?.hasCompanion && <Link to="/app/guia" className={`${btnSecundario} w-full no-underline`}>Conhecer a Guia</Link>}
              <Link to="/app" className="min-h-[44px] flex items-center text-sm font-bold text-sol-mar no-underline">Voltar ao início</Link>
            </>
          )}
          {gerando.estado === "pagar" && (
            <>
              <h2 className="m-0 font-display font-extrabold text-2xl">Falta liberar o roteiro</h2>
              <p className="m-0 text-[15px] text-sol-texto2">Seus roteiros da semana acabaram. Depois do pagamento, a Sol gera e o roteiro aparece aqui.</p>
              {urlSegura(gerando.texto) && <a href={urlSegura(gerando.texto)!} target="_blank" rel="noopener noreferrer" className={`${btnPrimario} w-full !bg-sol-sun !text-sol-fundo no-underline`}>Pagar e liberar</a>}
              <Link to="/app/roteiro" className={`${btnSecundario} w-full no-underline`}>Agora não</Link>
            </>
          )}
          {gerando.estado === "demorou" && (
            <>
              <h2 className="m-0 font-display font-extrabold text-2xl">Está demorando um pouco</h2>
              <p className="m-0 text-[15px] text-sol-texto2">A Sol continua montando. O roteiro aparece em Meus roteiros e no chat assim que ficar pronto.</p>
              <Link to="/app/roteiro" className={`${btnPrimario} w-full no-underline`}>Ir para Meus roteiros</Link>
            </>
          )}
          {gerando.estado === "erro" && (
            <>
              <h2 className="m-0 font-display font-extrabold text-2xl">Não consegui gerar agora</h2>
              <p className="m-0 text-[15px] text-sol-texto2">{gerando.texto ?? "Confira sua internet."} Nada foi cobrado.</p>
              <div className="w-full grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setEtapa("revisao")} className={btnSecundario}>Revisar o pedido</button>
                <button type="button" onClick={gerar} className={btnPrimario}>Tentar de novo</button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (etapa === "inicio") return <Inicio r={r} set={set} cota={cota} importar={!!temV2(profile)} irPara={setEtapa} rapido={() => { set({ ...padrao(r.destino, profile?.touristProfile), destino: r.destino, tipos: r.tipos, custos: r.custos, quemVai: r.quemVai }); setEtapa("revisao"); }} />;

  if (etapa === "dados") {
    const dias = r.chegada && r.saida ? diasEntre(r.chegada, r.saida) : 0;
    const faltas = [
      r.destino.trim().length < 2 ? "Escreva o destino." : "",
      !r.chegada || !r.saida ? "Escolha a data de chegada e a de volta." : "",
      r.chegada && r.saida && r.saida < r.chegada ? "A volta não pode ser antes da chegada." : "",
      r.chegada && r.chegada < new Date(Date.now() - 86400000).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }) ? "A data de chegada já passou. Escolha uma data a partir de hoje." : "",
      r.chegada && r.chegada === r.saida && r.horaChegada && r.horaVolta && r.horaVolta <= r.horaChegada ? "No mesmo dia, a hora da volta precisa ser depois da hora da chegada." : "",
      r.tipos.length === 0 ? "Marque pelo menos um tipo de roteiro." : "",
      aTrabalho && trab.fim <= trab.inicio ? "No horário de trabalho, a hora de terminar precisa ser depois da hora de começar." : "",
      dias > maxDias ? `O roteiro pode ter até ${maxDias} dias${comGuia ? "" : " sem a Guia"} (você escolheu ${dias}). Encurte as datas.` : "",
    ].filter(Boolean);
    return (
      <div className="flex flex-col">
        <TopBar title="Dados desta viagem" step="Criar roteiro" aoVoltar={() => setEtapa("inicio")} />
        <div className="flex flex-col gap-4 px-5">
          <label className="flex flex-col gap-1.5"><span className={rotuloCampo}>Destino</span>
            <BuscaCidade className={campo} value={r.destino} onChange={(destino) => set({ destino })} />
          </label>
          {avisoDoModelo}
          {avisoDaImportacao}
          <div className="grid grid-cols-[minmax(0,1fr)_104px] gap-2">
            <label className="flex flex-col gap-1.5 min-w-0"><span className={rotuloCampo}>Chegada</span>
              <input type="date" className={campoData} value={r.chegada} min={hojeISO()} onChange={(e) => mudarDatas(e.target.value, r.saida < e.target.value ? e.target.value : r.saida)} />
            </label>
            <label className="flex flex-col gap-1.5 min-w-0"><span className={rotuloCampo}>Hora</span>
              <input type="time" className={campoData} value={r.horaChegada} onChange={(e) => { horasMexidas.current.chegada = true; set({ horaChegada: e.target.value }); }} />
            </label>
            <label className="flex flex-col gap-1.5 min-w-0"><span className={rotuloCampo}>Volta</span>
              <input type="date" className={campoData} value={r.saida} min={r.chegada} onChange={(e) => mudarDatas(r.chegada, e.target.value)} />
            </label>
            <label className="flex flex-col gap-1.5 min-w-0"><span className={rotuloCampo}>Hora</span>
              <input type="time" className={campoData} value={r.horaVolta} onChange={(e) => { horasMexidas.current.volta = true; set({ horaVolta: e.target.value }); }} />
            </label>
          </div>

          {comGuia ? (
            <p className="m-0 -mt-2 text-xs text-sol-texto2" data-cota-da-guia>Com a Guia, o roteiro tem até {maxDias} dias. Esta viagem: {diasViagem} {diasViagem === 1 ? "dia" : "dias"}.</p>
          ) : gratis ? (
            <p className="m-0 -mt-2 text-xs text-sol-texto2">{textoSemCobranca(semCompra, `${reais(precoDia)} por dia além da cota`)}. Roteiro de até {maxDias} dias. Esta viagem: {diasViagem} {diasViagem === 1 ? "dia" : "dias"}.</p>
          ) : semCompra ? (
            diasPagos === 0 ? (
              <p className="m-0 -mt-2 text-xs text-sol-texto2">Roteiro de 1 dia (voltar no mesmo dia ou no dia seguinte conta 1 dia).</p>
            ) : (
              <div role="status" className="-mt-1 flex flex-col gap-2 px-3.5 py-3 rounded-[14px] border bg-sol-atencao border-sol-atencao-borda text-sm text-sol-atencao-texto">
                <span><strong>Sem a Guia, o roteiro neste app tem 1 dia.</strong> Sua viagem tem {diasViagem} dias ({formatarData(r.chegada)} a {formatarData(r.saida)}).</span>
                <button type="button" onClick={() => set({ saida: somarDias(r.chegada, 1) })} className="self-start min-h-[40px] px-3 rounded-xl bg-white border-[1.5px] border-sol-borda text-sol-fundo font-bold">
                  Fazer só 1 dia
                </button>
              </div>
            )
          ) : diasPagos === 0 ? (
            <p className="m-0 -mt-2 text-xs text-sol-texto2">
              Roteiro de 1 dia: dentro da sua cota (voltar no mesmo dia ou no dia seguinte conta 1 dia). Cada dia além da cota custa {reais(precoDia)}. Com a <Link to="/app/guia" className="font-bold text-sol-mar">Guia</Link>, até 7 dias sem pagar por dia.
            </p>
          ) : (
            <div role="status" className="-mt-1 flex flex-col gap-2 px-3.5 py-3 rounded-[14px] border bg-sol-atencao border-sol-atencao-borda text-sm text-sol-atencao-texto">
              <span>
                <strong>Este roteiro custa {valorTexto}.</strong> Sua viagem tem {diasViagem} dias ({formatarData(r.chegada)} a {formatarData(r.saida)}).{" "}
                {gratisNaSemana ? `O 1º dia entra na sua cota e ${diasPagos === 1 ? "o outro dia custa" : `os outros ${diasPagos} custam`} ${reais(precoDia)}${diasPagos === 1 ? "" : " cada"}.` : `Seus roteiros da semana já foram usados; cada dia custa ${reais(precoDia)}.`}{" "}
                Você paga por Pix no próximo passo e o roteiro sai em seguida.
              </span>
              {gratisNaSemana && (
                <button type="button" onClick={() => set({ saida: somarDias(r.chegada, 1) })} className="self-start min-h-[40px] px-3 rounded-xl bg-white border-[1.5px] border-sol-borda text-sol-fundo font-bold">
                  Fazer só 1 dia, dentro da cota
                </button>
              )}
              <Link to="/app/guia" className="self-start font-bold text-sol-mar">Com a Guia, até 7 dias sem pagar por dia</Link>
            </div>
          )}
          {/* Motivo da viagem (RA-ROT-29): em Negócios, os dias de trabalho ganham só sugestões para o horário livre */}
          <fieldset className="flex flex-col gap-2 border-0 p-0 m-0" data-motivo-da-viagem><legend className={`${rotuloCampo} mb-2`}>Motivo da viagem</legend>
            <div role="radiogroup" aria-label="Motivo da viagem" className="grid grid-cols-2 gap-2">
              {MOTIVOS.map(([v, l]) => {
                const ativo = (r.motivo ?? "lazer") === v;
                return (
                  <button key={v} type="button" role="radio" aria-checked={ativo} data-motivo={v} onClick={() => set({ motivo: v })}
                    className={`min-h-[48px] px-2 rounded-xl text-[15px] ${ativo ? "border-2 border-sol-mar bg-sol-claro text-sol-claro-texto font-extrabold" : "border-[1.5px] border-sol-borda bg-white text-sol-fundo font-semibold"}`}>
                    {l}
                  </button>
                );
              })}
            </div>
            {r.motivo === "negocios" && (
              <button type="button" data-horario-de-trabalho onClick={() => setEtapa("trabalho")} className="flex items-center justify-between gap-2.5 min-h-[48px] px-3.5 py-2 rounded-xl bg-[#F1F3F6] text-sol-fundo text-left">
                <span className="flex flex-col min-w-0">
                  <span className="text-sm font-extrabold">{resumoDoTrabalho(r)}</span>
                  <span className="text-xs text-sol-texto2">Nos dias de trabalho, a Sol sugere só o horário livre</span>
                </span>
                <span className="flex-none text-sm font-extrabold text-sol-mar">Ajustar</span>
              </button>
            )}
          </fieldset>
          <fieldset className="flex flex-col gap-2 border-0 p-0 m-0"><legend className={`${rotuloCampo} mb-2`}>Como você volta (opcional)</legend>
            <div className="flex flex-wrap gap-2">{TRANSPORTES.map(([v, l]) => <Chip key={v} ativo={r.transporte === v} onClick={() => set({ transporte: r.transporte === v ? null : v })}>{l}</Chip>)}</div>
            <span className="text-xs text-sol-texto2">{r.transporte === "aviao" ? "A Sol reserva o tempo de ir ao aeroporto antes do voo." : r.transporte === "onibus" ? "A Sol reserva o tempo de ir à rodoviária." : "A hora de volta é quando o seu passeio termina no último dia."}</span>
          </fieldset>
          <fieldset className="flex flex-col gap-2 border-0 p-0 m-0"><legend className={`${rotuloCampo} mb-2`}>Quem vai com você</legend>
            <div className="flex flex-wrap gap-2">{QUEM.map(([v, l]) => <Chip key={v} ativo={r.quemVai === v} onClick={() => set({ quemVai: v })}>{l}</Chip>)}</div>
            {r.quemVai === "família" && ([["adultos", "Adultos", 1], ["criancas", "Crianças (até 12 anos)", 0]] as const).map(([k, rot, min]) => (
              <div key={k} className="flex items-center gap-3 mt-1">
                <span className="flex-1 text-sm">{rot}</span>
                <span className="flex items-center gap-2">
                  <button type="button" aria-label={`Menos ${rot.toLowerCase()}`} onClick={() => set({ [k]: Math.max(min, r[k] - 1) } as Partial<Rascunho>)} className="w-11 h-11 rounded-full border-[1.5px] border-sol-borda bg-white flex items-center justify-center"><Minus size={18} /></button>
                  <span className="w-6 text-center font-extrabold">{r[k]}</span>
                  <button type="button" aria-label={`Mais ${rot.toLowerCase()}`} onClick={() => set({ [k]: Math.min(6, r[k] + 1) } as Partial<Rascunho>)} className="w-11 h-11 rounded-full border-[1.5px] border-sol-borda bg-white flex items-center justify-center"><Plus size={18} /></button>
                </span>
              </div>
            ))}
            <label className="flex items-center gap-3 mt-1 min-h-[44px]">
              <input type="checkbox" checked={!!r.pet} onChange={(e) => set({ pet: e.target.checked ? { tipo: PETS[0], porte: PORTES[1] } : null })} className="w-5 h-5 accent-[#0B5F8A]" />
              <span className="text-sm font-semibold">Vai levar pet</span>
            </label>
            {r.pet && (
              <div className="grid grid-cols-2 gap-2">
                <select aria-label="Tipo do pet" className={campo} value={r.pet.tipo} onChange={(e) => set({ pet: { ...r.pet!, tipo: e.target.value } })}>{PETS.map((p) => <option key={p}>{p}</option>)}</select>
                <select aria-label="Porte do pet" className={campo} value={r.pet.porte} onChange={(e) => set({ pet: { ...r.pet!, porte: e.target.value } })}>{PORTES.map((p) => <option key={p}>{p}</option>)}</select>
              </div>
            )}
          </fieldset>

          <fieldset className="flex flex-col gap-2 border-0 p-0 m-0"><legend className={`${rotuloCampo} mb-2`}>Tipo do roteiro · {r.tipos.length} de 3</legend>
            <div className="flex flex-wrap gap-2">
              {TIPOS.map((t) => {
                const ativo = r.tipos.includes(t);
                return (
                  <Chip key={t} ativo={ativo} onClick={() => set({ tipos: ativo ? r.tipos.filter((x) => x !== t) : r.tipos.length < 3 ? [...r.tipos, t] : r.tipos })}>{t}</Chip>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2 border-0 p-0 m-0"><legend className={`${rotuloCampo} mb-2`}>Perfil de custos</legend>
            <div className="flex flex-wrap gap-2">{CUSTOS.map(([v, l]) => <Chip key={v} ativo={r.custos === v} onClick={() => set({ custos: v })}>{l}</Chip>)}</div>
          </fieldset>

          {/* O botão nunca fica travado sem explicação: ao tocar, mostra exatamente o que falta */}
          {tentou && faltas.length > 0 && (
            <div role="alert" className="flex flex-col gap-1 px-3.5 py-3 rounded-[14px] border border-sol-sos/40 bg-[#FDECEA] text-sm text-sol-sos">
              <strong>Falta pouco para continuar:</strong>
              <ul className="m-0 pl-5 list-disc">{faltas.map((f) => <li key={f}>{f}</li>)}</ul>
              {dias > maxDias && !comGuia && <Link to="/app/guia" className="font-extrabold text-sol-mar">Conhecer a Guia (roteiros de até 7 dias)</Link>}
            </div>
          )}
          <button type="button" onClick={() => { if (faltas.length) { setTentou(true); return; } setEtapa(pernoite ? "hospedagem" : "revisao"); }} className={`${btnPrimario} ${faltas.length ? "opacity-60" : ""}`}>Continuar</button>
        </div>
      </div>
    );
  }

  if (etapa === "trabalho") {
    return <HorarioDeTrabalho r={r} salvar={(p) => { set(p); setEtapa("dados"); }} voltar={() => setEtapa("dados")} />;
  }

  if (etapa === "hospedagem") {
    return (
      <div className="flex flex-col">
        <TopBar title="Você já tem hospedagem?" step="Criar roteiro" aoVoltar={() => setEtapa("dados")} />
        <div className="flex flex-col gap-3 px-5">
          <div className="grid grid-cols-2 gap-2">
            <Chip ativo={r.temHospedagem === "sim"} onClick={() => set({ temHospedagem: "sim" })}>Já tenho</Chip>
            <Chip ativo={r.temHospedagem === "nao"} onClick={() => set({ temHospedagem: "nao", hospedagem: "" })}>Ainda não tenho</Chip>
          </div>
          {r.temHospedagem === "sim" && (
            <label className="flex flex-col gap-1.5"><span className={rotuloCampo}>Onde você vai ficar</span>
              <input className={campo} value={r.hospedagem} placeholder="Nome do hotel, pousada ou bairro" onChange={(e) => set({ hospedagem: e.target.value })} />
            </label>
          )}
          {r.temHospedagem === "nao" && (
            <Aviso>A Sol monta o roteiro sem ponto de partida fixo. Se quiser sugestões de hospedagem, peça no chat depois.</Aviso>
          )}
          {tentou && (!r.temHospedagem || (r.temHospedagem === "sim" && !r.hospedagem.trim())) && (
            <p role="alert" className="m-0 text-sm font-bold text-sol-sos">{!r.temHospedagem ? "Escolha se você já tem hospedagem." : "Escreva onde você vai ficar."}</p>
          )}
          <button type="button" onClick={() => { if (!r.temHospedagem || (r.temHospedagem === "sim" && !r.hospedagem.trim())) { setTentou(true); return; } setTentou(false); setEtapa("revisao"); }} className={btnPrimario}>Ir à revisão</button>
        </div>
      </div>
    );
  }

  // Revisão
  const linhas: [string, string, Etapa][] = [
    ["Destino", r.destino || "Escolha o destino", "inicio"],
    ["Chegada", `${formatarData(r.chegada, { weekday: "short", day: "2-digit", month: "2-digit" })}, ${r.horaChegada}`, "dados"],
    ["Volta", `${formatarData(r.saida, { weekday: "short", day: "2-digit", month: "2-digit" })}, ${r.horaVolta}${r.transporte ? ` · ${TRANSPORTES.find(([v]) => v === r.transporte)?.[1].toLowerCase()}` : ""}`, "dados"],
    ["Motivo", r.motivo === "negocios" ? `Negócios · ${resumoDoTrabalho(r).replace(/^T/, "t")}` : "Lazer", "dados"],
    ["Quem vai", textoQuemVai(r), "dados"],
    ["Tipos", r.tipos.join(", "), "dados"],
    ["Custos", CUSTOS.find(([v]) => v === r.custos)?.[1] ?? r.custos, "dados"],
    ["Valor", diasPagos > 0 ? `${valorTexto} (${diasViagem} dias; ${gratisNaSemana ? "o 1º entra na cota" : "cota da semana já usada"})` : semCompra ? "Sem cobrança" : "R$ 0,00 (com desconto)", "dados"],
    ...(pernoite ? [["Hospedagem", r.temHospedagem === "sim" ? r.hospedagem : "Sem hospedagem definida", "hospedagem"] as [string, string, Etapa]] : []),
  ];
  return (
    <div className="flex flex-col">
      <TopBar title="Revisão" step="Criar roteiro" aoVoltar={() => setEtapa("inicio")} />
      <div className="flex flex-col gap-3 px-5">
        <div className={`${cartao} flex flex-col overflow-hidden`}>
          {linhas.map(([rot, val, et]) => (
            <button key={rot} type="button" onClick={() => setEtapa(et)} className="flex items-center gap-3 min-h-[56px] px-4 py-2 border-b border-[#EEF1F4] last:border-b-0 text-left">
              <span className="flex-none w-24 text-[13px] font-extrabold text-sol-texto2">{rot}</span>
              <span className="flex-1 text-[15px] font-semibold">{val}</span>
              <Pencil size={16} className="flex-none text-sol-texto2" />
            </button>
          ))}
        </div>
        <label className="flex items-center gap-3 min-h-[44px]">
          <input type="checkbox" checked={r.salvarPreferencia} onChange={(e) => set({ salvarPreferencia: e.target.checked })} className="w-5 h-5 accent-[#0B5F8A]" />
          <span className="text-sm font-semibold">Salvar tipos, custos e quem vai como preferência</span>
        </label>
        {avisoDoModelo}
        {avisoDaImportacao}
        {cota && <Aviso>{cota}</Aviso>}
        <button type="button" disabled={r.destino.trim().length < 2 || r.saida < r.chegada || diasEntre(r.chegada, r.saida) > maxDias} onClick={gerar} className={btnPrimario}>
          <Sparkles size={18} /> {diasPagos > 0 ? `Pagar ${valorTexto} e gerar` : "Gerar roteiro"}
        </button>
        <button type="button" onClick={() => setEtapa("inicio")} className={btnSecundario}>Outro destino</button>
      </div>
    </div>
  );
}

// Horário de trabalho da viagem a negócios (RA-ROT-29, D-575): um horário para todos os dias e a lista dos dias da
// viagem, para desligar os que são sem trabalho (chegar ou sair com folga). Só grava ao tocar em "Salvar horário".
function HorarioDeTrabalho({ r, salvar, voltar }: { r: Rascunho; salvar: (p: Partial<Rascunho>) => void; voltar: () => void }) {
  const t = trabalhoDe(r);
  const [inicio, setInicio] = useState(t.inicio);
  const [fim, setFim] = useState(t.fim);
  const [livres, setLivres] = useState<string[]>(t.livres);
  const [tentou, setTentou] = useState(false);
  const horaOk = !!inicio && !!fim && fim > inicio;
  // "Dom 04/10 · chegada", "Seg 05/10 · volta às 23:10"
  const rotuloDoDia = (d: string, i: number) => {
    const semana = new Date(`${d}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "short", timeZone: "UTC" }).replace(".", "");
    const ponta = t.datas.length === 1 ? ` · chegada e volta às ${r.horaVolta}` : i === 0 ? " · chegada" : i === t.datas.length - 1 ? ` · volta às ${r.horaVolta}` : "";
    return `${semana.charAt(0).toUpperCase()}${semana.slice(1)} ${formatarData(d)}${ponta}`;
  };
  return (
    <div className="flex flex-col" data-tela-horario-de-trabalho>
      <TopBar title="Horário de trabalho" step="Criar roteiro" aoVoltar={voltar} />
      <div className="flex flex-col gap-3 px-5">
        <p className="m-0 text-[15px] leading-[1.45] text-sol-texto2">Vale para todos os dias da viagem. Nos dias de trabalho, a Sol sugere só o horário livre, em geral à noite e perto da hospedagem. Nos dias sem trabalho, monta o roteiro completo.</p>
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1.5 min-w-0"><span className={rotuloCampo}>Começa às</span>
            <input type="time" className={campoData} value={inicio} onChange={(e) => setInicio(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5 min-w-0"><span className={rotuloCampo}>Termina às</span>
            <input type="time" className={campoData} value={fim} onChange={(e) => setFim(e.target.value)} />
          </label>
        </div>
        {tentou && !horaOk && (
          <p role="alert" className="m-0 text-sm font-bold text-sol-sos">{!inicio || !fim ? "Escolha a hora de começar e a de terminar." : "A hora de terminar precisa ser depois da hora de começar."}</p>
        )}
        <h2 className="m-0 mt-1 font-display font-extrabold text-xl">Dias da viagem</h2>
        {t.datas.length === 0 && <p className="m-0 text-sm text-sol-texto2">Escolha as datas da viagem para marcar os dias sem trabalho.</p>}
        {t.datas.map((d, i) => {
          const trabalha = !livres.includes(d);
          return (
            <button key={d} type="button" role="switch" aria-checked={trabalha} data-dia={d} onClick={() => setLivres((l) => (l.includes(d) ? l.filter((x) => x !== d) : [...l, d]))}
              className="flex items-center gap-3 min-h-[60px] px-3.5 py-2.5 rounded-[14px] border border-sol-linha bg-white text-sol-fundo text-left">
              <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                <span className="text-[15px] font-extrabold">{rotuloDoDia(d, i)}</span>
                <span className="text-[13px] text-sol-texto2">{trabalha ? `Trabalho${horaOk ? ` ${horaCurta(inicio)} às ${horaCurta(fim)}` : ""}: só o horário livre` : "Sem trabalho: roteiro completo"}</span>
              </span>
              <span aria-hidden className={`relative flex-none w-[52px] h-[30px] rounded-full transition-colors ${trabalha ? "bg-sol-mar" : "bg-[#B6BEC6]"}`}>
                <span className={`absolute top-[3px] left-[3px] w-6 h-6 rounded-full bg-white transition-transform ${trabalha ? "translate-x-[22px]" : ""}`} />
              </span>
            </button>
          );
        })}
        <p className="m-0 text-xs leading-[1.45] text-sol-texto2">Desligue os dias em que você não trabalha, como o de chegada ou o de volta com folga.</p>
        {t.datas.length > 0 && livres.length >= t.datas.length && <Aviso>Com todos os dias sem trabalho, a Sol monta o roteiro completo em todos eles.</Aviso>}
        <button type="button" onClick={() => { if (!horaOk) { setTentou(true); return; } salvar({ trabalhoInicio: inicio, trabalhoFim: fim, diasLivres: t.datas.filter((d) => livres.includes(d)) }); }} className={`${btnPrimario} ${horaOk ? "" : "opacity-60"}`}>Salvar horário</button>
      </div>
    </div>
  );
}

// RA-ROT-15: destino que a Sol não acha no mapa. Mostra um destino para usar no lugar: a cidade de nome mais
// parecido (erro de grafia) ou, sem isso, o destino com dados mais perto de onde a pessoa está. Nada é descontado.
function DestinoSemDados({ destino, outro, usar }: { destino: string; outro: () => void; usar: (destino: string) => void }) {
  const { lista } = useSugestoes();
  const [parecida, setParecida] = useState<{ rotulo: string } | null | undefined>(undefined);
  useEffect(() => { let vivo = true; cidadeParecida(destino).then((c) => { if (vivo) setParecida(c); }); return () => { vivo = false; }; }, [destino]);
  const perto = [...(lista ?? [])].sort((a, b) => (a.km ?? 9e9) - (b.km ?? 9e9))[0] ?? null;
  const sugestao = parecida
    ? { rotulo: parecida.rotulo, linha: "Nome parecido com o que você escreveu" }
    : parecida === null && perto
      ? { rotulo: `${perto.nome} - ${perto.uf}`, linha: perto.km != null ? `${Math.round(perto.km)} km de você · destino com dados da Sol` : "Destino com dados da Sol" }
      : null;
  return (
    <div className="flex flex-col" data-destino-sem-dados>
      <TopBar title="Dados desta viagem" step="Criar roteiro" aoVoltar={outro} />
      <div className="flex flex-col gap-2.5 px-5 pt-1">
        <span className="text-[15px] font-bold">Destino</span>
        <div className="flex items-center min-h-[48px] px-3.5 rounded-[14px] border-[1.5px] border-sol-borda bg-white text-base [overflow-wrap:anywhere]">{destino}</div>
        <div role="status" className="flex items-start gap-2.5 px-3.5 py-3 rounded-[14px] bg-[#FFF1D6] border border-[#D99A1E] text-[#3D2C05] text-sm leading-[1.45]">
          <Info size={20} className="flex-none mt-px" aria-hidden />
          <span>
            Ainda não temos dados suficientes para <b className="[overflow-wrap:anywhere]">{destino}</b>.{" "}
            {sugestao ? (parecida ? "Você quis dizer esta cidade? Quer usar essa?" : "O destino com dados mais perto de você é este. Quer usar esse?") : "Confira a grafia ou escreva a cidade e o país."}
          </span>
        </div>
        {sugestao && (
          <div className={`${cartao} flex flex-col gap-1.5 px-4 py-3.5`}>
            <span className="text-base font-extrabold [overflow-wrap:anywhere]">{sugestao.rotulo}</span>
            <span className="text-[13px] text-sol-texto2">{sugestao.linha}</span>
          </div>
        )}
        <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2">Nada foi cobrado nem descontado dos seus roteiros da semana.</p>
        <div className={`grid gap-2 mt-2 ${sugestao ? "grid-cols-2" : "grid-cols-1"}`}>
          <button type="button" onClick={outro} className={btnSecundario}>Outro destino</button>
          {sugestao && <button type="button" onClick={() => usar(sugestao.rotulo)} className={btnPrimario}>Usar {sugestao.rotulo.split(" - ")[0]}</button>}
        </div>
      </div>
    </div>
  );
}

function Inicio({ r, set, cota, irPara, rapido, importar }: {
  r: Rascunho;
  set: (p: Partial<Rascunho>) => void;
  cota: string;
  /** V2: mostra o atalho "Importar de vídeo ou link" (só a equipe, por enquanto) */
  importar?: boolean;
  irPara: (e: Etapa) => void;
  rapido: () => void;
}) {
  // Sugestões pela localização da pessoa (as mesmas de "Para onde ir"), não mais uma lista fixa da Paraíba
  const { lista, recomendado } = useSugestoes();
  const perto = [...(lista ?? [])].sort((a, b) => (a.km ?? 9e9) - (b.km ?? 9e9)).slice(0, 4);
  const [tentou, setTentou] = useState(false);
  const topo = useRef<HTMLDivElement>(null);
  const montar = useRef<HTMLHeadingElement>(null);
  const escolher = (destino: string) => {
    set({ destino });
    setTentou(false);
    window.setTimeout(() => montar.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
  };
  const temDestino = r.destino.trim().length >= 2;
  // Sem destino, o toque nos modos de montar leva de volta ao campo, com o aviso
  const comDestino = (acao: () => void) => {
    if (!temDestino) {
      setTentou(true);
      topo.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      window.setTimeout(() => topo.current?.querySelector("input")?.focus({ preventScroll: true }), 350);
      return;
    }
    acao();
  };
  const apagado = temDestino ? "" : " opacity-50";

  return (
    <div className="flex flex-col">
      <TopBar title="Criar roteiro" back="/app" />
      <div ref={topo} className="flex flex-col gap-3 px-5 scroll-mt-4">
        <label className="flex flex-col gap-1.5">
          <span className="font-display font-extrabold text-xl">Para onde você vai?</span>
          <BuscaCidade className={campo} value={r.destino} placeholder="Cidade, estado ou país" onChange={(destino) => set({ destino })} />
        </label>
        {tentou && !temDestino && (
          <div role="alert" className="rounded-xl border-[1.5px] border-[#F1CFCA] bg-[#FDECEA] px-3.5 py-3 text-sm font-semibold text-sol-fundo">
            Primeiro escreva o destino aqui em cima (ou toque em uma sugestão). Depois escolha como montar.
          </div>
        )}
        {!temDestino && !tentou && <span className="-mt-1 text-xs text-sol-texto2">Digite a cidade ou toque em uma sugestão. Os modos de montar abrem depois que você escolher o destino.</span>}
        {temDestino && (
          <p className="m-0 -mt-1 flex items-center gap-1.5 text-sm font-bold text-sol-mar"><Check size={16} /> Destino: {r.destino}. Agora escolha abaixo como montar.</p>
        )}
        {perto.length > 0 && (!temDestino || perto.some((d) => r.destino === `${d.nome} - ${d.uf}`)) && (
          <div className="flex flex-wrap items-center gap-2" data-perto-de-voce>
            <span className="text-xs font-bold text-sol-texto2">{recomendado ? "Perto de você:" : "Destinos na Paraíba:"}</span>
            {perto.map((d) => (
              <Chip key={d.slug} ativo={r.destino === `${d.nome} - ${d.uf}`} onClick={() => escolher(`${d.nome} - ${d.uf}`)}>{d.nome}{d.uf !== "PB" || recomendado ? ` - ${d.uf}` : ""}</Chip>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-x-4">
          <Link to="/app/destinos" className="flex items-center gap-1 min-h-[44px] text-sm font-bold text-sol-mar no-underline">Ver destinos sugeridos <ChevronRight size={16} /></Link>
          {importar && <Link to="/app/v2/importar" data-importar className="flex items-center min-h-[44px] text-sm font-bold text-sol-mar underline">Importar de vídeo ou link</Link>}
        </div>

        <section className={`${cartao} flex flex-col gap-0.5 px-4 py-2.5`} aria-label="Suas preferências" data-preferencias>
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 text-xs font-extrabold tracking-[0.04em] uppercase text-sol-texto2">Suas preferências</h2>
            <button type="button" onClick={() => irPara("dados")} className="min-h-[44px] px-2 -mr-2 text-[13px] font-extrabold text-sol-mar underline">Editar</button>
          </div>
          <p className="m-0 text-[13px] font-bold leading-snug [overflow-wrap:anywhere]">{[r.tipos.join(", "), CUSTOS.find(([v]) => v === r.custos)?.[1] ?? r.custos, textoQuemVai(r)].filter(Boolean).join(" · ")}</p>
          <p className="m-0 mt-1 text-xs leading-[1.35] text-sol-texto2">Padrão do seu perfil. Editar muda só esta busca.</p>
        </section>

        <h2 ref={montar} className="m-0 mt-0.5 text-xs font-extrabold tracking-[0.04em] uppercase text-sol-texto2 scroll-mt-4">Como você quer montar?</h2>
        <button type="button" data-roteiro-rapido aria-disabled={!temDestino} onClick={() => comDestino(rapido)} className={`flex items-center gap-3 min-h-[64px] px-3.5 py-2 rounded-2xl bg-sol-mar text-white text-left active:scale-[.99] transition-transform${apagado}`}>
          <span className="flex-1 flex flex-col gap-0.5">
            <span className="text-base font-extrabold">Roteiro rápido</span>
            <span className="text-xs leading-[1.35] text-[#CDE6F0]">Começa em 1 hora e vai até as 22h (à noite, fica para amanhã às 9h), com as preferências acima. Você revisa antes de gerar.</span>
          </span>
          <ChevronRight size={20} className="flex-none" aria-hidden />
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" data-personalizar aria-disabled={!temDestino} onClick={() => comDestino(() => irPara("dados"))} className={`flex flex-col justify-center gap-1 min-h-[84px] px-3 py-2.5 rounded-2xl bg-white border-[1.5px] border-sol-borda text-left text-sol-fundo${apagado}`}>
            <span className="text-[15px] font-extrabold">Personalizar</span>
            <span className="text-xs leading-[1.35] text-sol-texto2">Datas, quem vai, tipos e custos</span>
          </button>
          <Link data-conversar to={`/app/chat?texto=${encodeURIComponent(temDestino ? `Quero um roteiro para ${r.destino}` : "Quero montar um roteiro")}`}
            className="flex flex-col justify-center gap-1 min-h-[84px] px-3 py-2.5 rounded-2xl bg-white border-[1.5px] border-sol-borda text-sol-fundo no-underline">
            <span className="text-[15px] font-extrabold">Conversar com a Sol</span>
            <span className="text-xs leading-[1.35] text-sol-texto2">Escreva ou mande um áudio; a Sol pergunta o que faltar</span>
          </Link>
        </div>
        {cota && <p data-cota className={`${cartao} m-0 px-3 py-2 text-[13px] leading-snug text-sol-texto2`}>{cota}</p>}
      </div>
    </div>
  );
}
