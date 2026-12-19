import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Camera, ChevronRight, Landmark, ClipboardCheck, Compass, Gift, UserPlus, Languages, Lock, MapPin, Navigation, Plus, Route, X } from "lucide-react";
import { useClientAuth } from "@/contexts/ClientAuthContext";
import { useFeitas, useRoteiro, useViagens } from "@/contexts/ViagensContext";
import { BotaoSOS, Carregando, btnSecundario, cartao, formatarData, Aviso, FotoOuInicial } from "@/components/app/ui";
import { IconeTempo } from "@/components/app/IconeTempo";
import { useAlbum } from "@/components/app/Album";
import { VooNoInicio } from "@/components/app/VoosDaViagem";
import { useCidade } from "@/lib/cidade";
import { explicarSemPosicao } from "@/lib/gps";
import AvisosDaSol from "@/components/app/AvisosDaSol";
import { reaisBR, semCompraNoApp, textoSemCobranca } from "@/lib/loja";
import AvisoAppPrivado from "@/components/app/AvisoAppPrivado";
import PrazoDaGuia from "@/components/app/PrazoDaGuia";
import PertoDeVoce from "@/components/app/PertoDeVoce";
import AvisosNoCelular, { SinoDosAvisos } from "@/components/app/AvisosNoCelular";
import PropagandaDoParceiro from "@/components/app/PropagandaDoParceiro";
import { useLocalizacaoEmUso } from "@/lib/localizacao";
import { geocode, previsao, tempoAgora, type PrevisaoDia, type TempoAgora } from "@/lib/geo";
import { useSugestoes } from "@/lib/sugestoes";
import { ImagemLugar } from "@/components/app/ImagemLugar";
import {
  itensChecklist, chaveAtividade, diaDaViagem, horaInicio, hojeISO, indiceDoDia, lerChecklist, nomeCurto, parseItinerary, situacao, type Viagem,
} from "@/lib/roteiro";

// "Faltam 5 dias" até a chegada (cartão da próxima viagem, RA-NAV-05)
function faltam(chegada: string) {
  const um = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
  const n = Math.round((um(chegada) - um(hojeISO())) / 86400000);
  return n <= 1 ? "Amanhã" : `Faltam ${n} dias`;
}

// Alerta de chuva forte na viagem (previsão Open-Meteo), que a pessoa pode fechar
function AlertaChuva({ viagem }: { viagem: Viagem }) {
  const chave = `sol_alerta_fechado_${viagem.id}_${hojeISO()}`;
  const [fechado, setFechado] = useState(() => { try { return sessionStorage.getItem(chave) === "1"; } catch { return false; } });
  const [dia, setDia] = useState<PrevisaoDia | null>(null);

  useEffect(() => {
    if (fechado || !viagem.destination) return;
    let cancelado = false;
    geocode(viagem.destination).then(async (c) => {
      if (!c) return;
      const p = await previsao(c, 3);
      const fim = viagem.departureDate ?? viagem.arrivalDate ?? "";
      const forte = p?.find((d) => d.chuva >= 70 && d.data >= hojeISO() && (!fim || d.data <= fim));
      if (!cancelado && forte) setDia(forte);
    });
    return () => { cancelado = true; };
  }, [viagem.destination, viagem.departureDate, viagem.arrivalDate, fechado]);

  if (fechado || !dia) return null;
  const quando = dia.data === hojeISO() ? "hoje" : `em ${formatarData(dia.data)}`;
  return (
    <div role="status" className="flex items-start gap-2.5 px-3.5 py-3 rounded-2xl bg-sol-atencao border-[1.5px] border-sol-atencao-borda text-sol-atencao-texto">
      <AlertTriangle size={20} className="flex-none mt-0.5" />
      <span className="flex-1 text-sm leading-snug">
        <strong>Previsão · chuva</strong> {dia.chuva}% de chance de chuva {quando} em {nomeCurto(viagem.destination)}.
        <span className="block text-xs">Previsão do tempo, não é alerta oficial. Fonte: <a href="https://open-meteo.com" target="_blank" rel="noopener noreferrer" className="font-bold underline text-inherit">Open-Meteo (open-meteo.com)</a></span>
      </span>
      <button
        type="button"
        aria-label="Fechar aviso"
        onClick={() => { setFechado(true); try { sessionStorage.setItem(chave, "1"); } catch { /* ok */ } }}
        className="flex-none w-11 h-11 -mt-2 -mr-2 flex items-center justify-center"
      >
        <X size={18} />
      </button>
    </div>
  );
}

function CartaoViagem({ viagem }: { viagem: Viagem }) {
  const { dados, loading } = useRoteiro(viagem.id);
  const { feitas } = useFeitas(viagem.id);
  const [checklist] = useState(() => lerChecklist(viagem.id).filter(Boolean).length);
  const sit = situacao(viagem);
  const andamento = diaDaViagem(viagem.arrivalDate, viagem.departureDate);
  const dias = dados ? parseItinerary(dados.texto) : [];
  const di = indiceDoDia(viagem.arrivalDate, dias.length);
  const dia = dias[di];
  const ai = dia ? dia.activities.findIndex((_, i) => !feitas[chaveAtividade(di, i)]) : -1;
  const proxima = dia && ai >= 0 ? dia.activities[ai] : null;
  const base = `/app/roteiro?id=${encodeURIComponent(viagem.id)}`;
  const { viagensReais } = useViagens();

  return (
    <section aria-label="Sua viagem" className="flex flex-col gap-3 px-3.5 py-3 rounded-2xl bg-sol-fundo text-white">
      <Link to={base} className="flex items-center gap-2 text-white no-underline">
        <span className="text-xs font-bold tracking-[0.08em] uppercase text-sol-azul-suave">{sit === "agora" ? "Viagem atual" : "Próxima viagem"}</span>
        <span className="flex-1 min-w-0 font-display font-extrabold text-[18px] leading-tight truncate">{nomeCurto(viagem.destination) || "Sua viagem"}</span>
        {andamento?.total ? (
          <span className="flex-none text-xs font-extrabold px-2.5 py-1 rounded-full bg-sol-sun text-sol-fundo">Dia {andamento.dia} de {andamento.total}</span>
        ) : sit === "proxima" && viagem.arrivalDate ? (
          <span className="flex-none text-xs font-extrabold px-2.5 py-1 rounded-full bg-white/15">{faltam(viagem.arrivalDate)}</span>
        ) : null}
      </Link>

      {loading ? (
        <div className="h-10 rounded-xl bg-white/10 animate-pulse" />
      ) : proxima ? (
        <Link to={`/app/roteiro/atividade?id=${encodeURIComponent(viagem.id)}&d=${di}&a=${ai}`} className="flex items-center gap-3 text-white no-underline">
          <span className="flex-none font-display font-extrabold text-lg text-sol-sun">{horaInicio(proxima)}</span>
          <span className="flex-1 min-w-0 flex flex-col">
            <span className="text-[15px] font-bold leading-tight">{proxima.name}</span>
            <span className="text-[13px] text-sol-azul-suave truncate">{proxima.travel ? `Próximo passo · ${proxima.travel}` : sit === "agora" ? "Próximo passo" : "Primeira parada"}</span>
          </span>
          <ChevronRight size={20} className="flex-none" />
        </Link>
      ) : (
        <Link to={base} className="flex items-center gap-2 text-white no-underline text-sm font-bold">
          <span className="flex-1">{dia ? "Tudo feito por hoje. Veja o roteiro completo" : "Ver o roteiro dia a dia"}</span>
          <ChevronRight size={20} />
        </Link>
      )}

      {/* V2 · VOO: o voo salvo desta viagem aparece aqui (protótipo: linha do voo no cartão escuro) */}
      <VooNoInicio viagemId={viagensReais.find((v) => v.roteiros.includes(viagem.id))?.id} />

      <div className="grid grid-cols-3 gap-1.5">
        {[
          { to: `${base}&aba=mapa`, label: "Mapa", Icon: Route },
          { to: "/app/mural", label: "Foto", Icon: Camera },
          { to: `/app/roteiro/checklist?id=${encodeURIComponent(viagem.id)}`, label: "Checklist", Icon: ClipboardCheck, extra: `${checklist}/${itensChecklist(viagem).itens.length}` },
        ].map(({ to, label, Icon, extra }) => (
          <Link key={label} to={to} className="flex items-center justify-center gap-1 min-h-[44px] px-1 rounded-xl bg-sol-fundo-2 text-white text-[13px] font-bold no-underline whitespace-nowrap">
            <Icon size={18} className="flex-none text-sol-sun" />
            {label}
            {extra && <span className="text-xs font-semibold text-sol-azul-suave">{extra}</span>}
          </Link>
        ))}
      </div>
    </section>
  );
}

function ParaOndeIr() {
  const { base, lista, recomendado } = useSugestoes();
  return (
    <section aria-label="Para onde ir" className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between">
        <h2 className="m-0 font-display font-bold text-[20px]">Para onde ir</h2>
        <Link to="/app/destinos" className="inline-flex items-center min-h-[44px] text-sm font-bold text-sol-mar underline">Ver todos</Link>
      </div>
      <div className="flex gap-2.5 overflow-x-auto no-scrollbar -mx-5 px-5 pb-1">
        {lista === null
          ? [0, 1, 2].map((i) => <span key={i} className={`${cartao} flex-none w-[132px] h-[132px] animate-pulse`} />)
          : lista.map((d) => (
              <Link key={d.slug} to={`/app/destinos/${d.slug}`} className={`${cartao} flex-none w-[132px] px-1.5 pt-1.5 pb-2 flex flex-col gap-1 text-sol-fundo no-underline`}>
                <ImagemLugar nome={d.nome} uf={d.uf} tipo={d.tipo} className="h-[64px] rounded-[10px]" />
                <span className="px-0.5 text-sm font-extrabold leading-tight truncate">{d.nome}</span>
                <span className="px-1 text-xs text-sol-texto2">{d.km === null ? d.tipo : d.km < 2 ? `aqui · ${d.tipo.toLowerCase()}` : `${d.km} km · ${d.tipo.toLowerCase()}`}</span>
                {d.motivo && <span className="self-start mx-1 mb-1 text-xs font-extrabold px-2 py-0.5 rounded-full bg-sol-claro text-sol-claro-texto">Pra você</span>}
              </Link>
            ))}
      </div>
      {lista !== null && (
        <p className="m-0 text-xs text-sol-texto2">
          {recomendado ? `Escolhidos pela Sol para você, perto de ${base}.` : "Sugestões gerais da Paraíba."}
        </p>
      )}
    </section>
  );
}

export default function AppDashboard() {
  const { profile, profileLoading, name } = useClientAuth();
  const { viagens, atual, viagensReais } = useViagens();
  const localizacaoEmUso = useLocalizacaoEmUso();
  const [temAvisoDeClima, setTemAvisoDeClima] = useState(false);
  // Entrar durante a espera cancela o pedido de exclusão: avisa uma vez
  const [exclusaoCancelada] = useState(() => {
    try { const v = sessionStorage.getItem("sol_exclusao_cancelada") === "1"; if (v) sessionStorage.removeItem("sol_exclusao_cancelada"); return v; } catch { return false; }
  });

  if ((profileLoading && !profile) || viagens === null) return <Carregando />;

  const primeiroNome = (name || profile?.name || "viajante").split(" ")[0];
  const guiaAtiva = !!profile?.hasCompanion;
  const gratis = profile?.ofertas?.gratisDuranteTeste;
  const regras = profile?.regras;
  // Sem a palavra "grátis" dentro do app (D-326): o preço que vai valer aparece com "desconto" (RA-CLU-18)
  const semCobranca = textoSemCobranca(semCompraNoApp(profile), `Guia por ${reaisBR(regras?.guiaPrecoDia ?? 9.9)}/dia`);
  const passada = !atual ? (viagens ?? []).find((v) => situacao(v) === "passada") ?? null : null;
  // Viagem marcada sem roteiro (RA-VIA-01): aparece no Início enquanto não houver roteiro em andamento
  const semRoteiro = !atual
    ? [...viagensReais].filter((v) => !v.roteiros.length && !v.jaAconteceu && v.saida >= hojeISO()).sort((a, b) => a.chegada.localeCompare(b.chegada))[0] ?? null
    : null;

  return (
    <div className="flex flex-col gap-3 px-5 pt-7">
      <header className="flex flex-col gap-1.5">
        <div className="flex items-center gap-0.5">
          <h1 className="flex-1 min-w-0 m-0 font-display font-extrabold text-[18px] leading-[1.15] tracking-[-0.01em] truncate">Olá, {primeiroNome}</h1>
          <Link to="/app/creditos" aria-label="Convidar amigos" className="flex-none flex items-center justify-center w-11 h-11 text-sol-fundo no-underline"><UserPlus size={20} strokeWidth={2} aria-hidden /></Link>
          <BotaoSOS />
          <SinoDosAvisos />
          <Link to="/app/perfil" aria-label="Perfil e configurações" className="flex-none flex items-center justify-center w-11 h-11 -mr-1.5 no-underline">
            <span className="w-8 h-8 rounded-full bg-sol-sun flex items-center justify-center font-display font-extrabold text-sm text-sol-fundo"><FotoOuInicial foto={profile?.cadastro?.fotoUrl} nome={primeiroNome} className="w-8 h-8" /></span>
          </Link>
        </div>
        <CidadeETempo />
        {localizacaoEmUso && (
          <Link to="/app/localizacao" className="self-start flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-sol-ok-claro text-sol-ok-texto text-xs font-bold no-underline">
            <Navigation size={12} className="fill-current" /> Localização da viagem ligada
          </Link>
        )}
      </header>

      {/* Computador (1200 px ou mais): duas colunas, RA-NAV-08e. No celular estas divisões não existem (display: contents). */}
      <div className="sol-duas">
      <div className="sol-col">

      {/* Com aviso de tempo da Guia (INMET, tempestade), o cartão de previsão de chuva não repete o assunto */}
      {atual && !temAvisoDeClima && <AlertaChuva viagem={atual} />}
      {/* Comunicados da equipe e avisos da Guia (alerta de tempo, evento hoje, parada fechada) */}
      {exclusaoCancelada && <Aviso tom="ok">Seu pedido de exclusão da conta foi <strong>cancelado</strong>, porque você entrou de novo. Sua conta continua como estava.</Aviso>}
      <PrazoDaGuia />
      <AvisosDaSol aoCarregar={setTemAvisoDeClima} />
      <AvisosNoCelular />
      {/* Propaganda do parceiro que deu a Guia por código (V2 · COD): marcada "Patrocinado", com "×" para fechar */}
      <PropagandaDoParceiro />
      {/* App privado, com as fontes oficiais a um toque, já no alto do Início (RA-PRI-13a; recusa do Google de 17/12) */}
      <Link to="/app/fontes" data-inicio-app-privado className="flex items-center gap-2 min-h-[44px] px-3 rounded-xl bg-white border border-sol-linha text-[13px] leading-tight text-sol-fundo no-underline">
        <Landmark size={16} className="flex-none text-sol-mar" aria-hidden />
        <span className="flex-1 min-w-0">App privado, <strong>não é órgão do governo</strong>. <span className="font-bold text-sol-mar underline">Ver fontes oficiais</span></span>
      </Link>

      <nav aria-label="Atalhos" className="grid grid-cols-3 gap-2">
        {[
          { to: "/app/tradutor", label: "Tradutor", Icon: Languages, cadeado: !guiaAtiva },
          { to: "/app/mural", label: "Álbum", Icon: Camera, cadeado: false },
          { to: "/app/creditos", label: "Convide e ganhe", Icon: Gift, cadeado: false },
        ].map(({ to, label, Icon, cadeado }) => (
          <Link key={to} to={to} className={`${cartao} relative flex flex-col items-center justify-center gap-1 min-h-[64px] p-2 text-sol-fundo no-underline text-center`}>
            {cadeado && <span className="absolute top-1.5 right-1.5 w-[22px] h-[22px] rounded-full bg-sol-sun flex items-center justify-center" aria-label="Só com a Guia"><Lock size={12} strokeWidth={2.6} /></span>}
            <Icon size={22} />
            <span className="text-xs font-extrabold leading-tight">{label}</span>
          </Link>
        ))}
      </nav>

      {atual ? (
        <CartaoViagem viagem={atual} />
      ) : semRoteiro ? (
        <section data-inicio-viagem-sem-roteiro className={`${cartao} flex flex-col gap-2.5 p-[18px]`}>
          <span className="text-xs font-bold tracking-[0.08em] uppercase text-sol-texto2">{semRoteiro.chegada <= hojeISO() ? "Viagem em andamento" : "Próxima viagem"} · sem roteiro</span>
          <span className="font-display font-extrabold text-[22px] leading-tight">{nomeCurto(semRoteiro.destino) || "Sua viagem"}</span>
          <span className="text-[13px] text-sol-texto2">{semRoteiro.chegada === semRoteiro.saida ? formatarData(semRoteiro.chegada) : `${formatarData(semRoteiro.chegada)} a ${formatarData(semRoteiro.saida)}`}</span>
          <div className="grid grid-cols-2 gap-2">
            <Link to={`/app/criar?destino=${encodeURIComponent(semRoteiro.destino)}&chegada=${semRoteiro.chegada}&saida=${semRoteiro.saida}`} className={`${btnSecundario} !min-h-[44px] !text-sm no-underline`}>Criar roteiro</Link>
            <Link to="/app/mural" className={`${btnSecundario} !min-h-[44px] !text-sm no-underline`}>Ver fotos</Link>
          </div>
        </section>
      ) : passada ? (
        <section className={`${cartao} flex flex-col gap-2.5 p-[18px]`}>
          <span className="text-xs font-bold tracking-[0.08em] uppercase text-sol-texto2">Última viagem</span>
          <span className="font-display font-extrabold text-[22px] leading-tight">{nomeCurto(passada.destination) || "Sua viagem"}</span>
          <div className="grid grid-cols-2 gap-2">
            <Link to={`/app/roteiro?id=${encodeURIComponent(passada.id)}`} className={`${btnSecundario} !min-h-[44px] !text-sm no-underline`}>Rever roteiro</Link>
            <Link to="/app/mural" className={`${btnSecundario} !min-h-[44px] !text-sm no-underline`}>Ver fotos</Link>
          </div>
        </section>
      ) : (
        <section className={`${cartao} flex flex-col gap-2 p-[18px]`}>
          <span className="font-display font-extrabold text-[22px] leading-tight">Para onde vamos?</span>
          <p className="m-0 text-sm leading-snug text-sol-texto2">Você ainda não tem viagem marcada. Monte um roteiro em menos de 1 minuto.</p>
        </section>
      )}

      {/* Roteiros e Guia (protótipo 18/12): com a Guia ativa, cartão verde com o uso da semana e "Roteiro";
          sem ela, a cota em uma linha, a barra e "Contratar Guia" numa linha só */}
      {(() => {
        const cota = profile?.cota;
        const restam = cota ? Math.max(0, cota.limite - cota.usados) : 0;
        const parte = cota && cota.limite > 0 ? Math.round((restam / cota.limite) * 100) : 0;
        const g = profile?.guia;
        const prazoDaGuia = g?.liberadaAte && !(g.ate && g.ate > g.liberadaAte) ? `liberada até ${formatarData(g.liberadaAte)}` : g?.ate ? `ativa até ${formatarData(g.ate)}` : "ativa";
        if (guiaAtiva) return (
          <section aria-label="Guia ativa" data-cartao-guia="ativa" className="flex items-center gap-2.5 px-4 py-3.5 rounded-2xl bg-sol-ok-claro border border-[#B9DCCB] text-sol-ok-texto">
            <Link to="/app/guia" aria-label={`Guia ${prazoDaGuia}. Abrir a Guia`} className="flex-1 min-w-0 flex items-center gap-2.5 min-h-[44px] text-inherit no-underline">
              <span aria-hidden className="flex-none w-8 h-8 rounded-full bg-sol-ok text-white flex items-center justify-center"><Compass size={18} strokeWidth={2.2} /></span>
              <span className="flex-1 min-w-0 flex flex-col gap-1.5">
                <span className="text-xs truncate"><b className="text-sm font-extrabold">Guia</b>{cota ? <> · <b className="font-extrabold">{restam} de {cota.limite}</b> roteiros</> : <> · {prazoDaGuia}</>}</span>
                {cota && <span role="progressbar" aria-label="Roteiros disponíveis na semana" aria-valuemin={0} aria-valuemax={cota.limite} aria-valuenow={restam} className="block h-1.5 rounded-full bg-[#B9DCCB] overflow-hidden"><span className="block h-full rounded-full bg-sol-ok" style={{ width: `${parte}%` }} /></span>}
                {cota && <span className="-mt-0.5 text-xs leading-snug">renova domingo, 21h · {prazoDaGuia}</span>}
              </span>
            </Link>
            <Link to="/app/criar" className="flex-none flex items-center gap-1 min-h-[44px] px-3 rounded-[10px] bg-sol-mar text-white text-[13px] font-bold no-underline"><Plus size={16} strokeWidth={2.4} aria-hidden /> Roteiro</Link>
          </section>
        );
        return (
          <section aria-label="Roteiros e Guia" data-cartao-guia="oferta" className={`${cartao} flex flex-col gap-2 px-3 py-2.5`}>
            <div className="flex items-center gap-2.5">
              <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                <span className="text-[13px] leading-[1.3] font-extrabold">
                  {cota
                    ? <>{restam} de {cota.limite} roteiros disponíveis <span className="font-semibold text-sol-texto2">· renova domingo, 21h</span>{gratis ? <span className="block text-xs font-semibold text-sol-texto2">{semCobranca}</span> : null}</>
                    : gratis
                      ? semCobranca
                      : regras
                        ? <>{regras.roteirosGratisSemana} roteiros por semana <span className="font-semibold text-sol-texto2">· renova domingo, 21h</span></>
                        : "Monte seu próximo roteiro"}
                </span>
                {cota && <span role="progressbar" aria-label="Roteiros disponíveis na semana" aria-valuemin={0} aria-valuemax={cota.limite} aria-valuenow={restam} className="block h-1 rounded-full bg-sol-linha overflow-hidden"><span className="block h-full rounded-full bg-sol-sun" style={{ width: `${parte}%` }} /></span>}
              </div>
              <Link to="/app/criar" className="flex-none flex items-center gap-1 min-h-[44px] px-3 rounded-[10px] border-[1.5px] border-sol-mar text-sol-mar text-[13px] font-extrabold no-underline"><Plus size={16} strokeWidth={2.4} aria-hidden /> Criar</Link>
            </div>
            <Link to="/app/guia" className="flex items-center gap-2.5 min-h-[48px] pl-3.5 pr-3 rounded-xl bg-sol-sun text-sol-fundo no-underline shadow-[0_3px_10px_rgba(245,180,15,0.35)]">
              <Compass size={20} strokeWidth={2.2} aria-hidden className="flex-none" />
              <span className="flex-1 min-w-0 flex flex-col">
                <span className="text-[15px] font-extrabold leading-tight">Contratar Guia</span>
                {g?.terminouEm && <span className="text-xs font-semibold">Terminou em {formatarData(g.terminouEm)} · Assinar de novo</span>}
              </span>
              <ChevronRight size={20} aria-hidden className="flex-none" />
            </Link>
          </section>
        );
      })()}
      </div>
      <div className="sol-col">

      <MuralDeViagens />

      <ParaOndeIr />

      {/* Lugares perto de onde a pessoa está: no fim do Início (pedido de quem testou) */}
      <PertoDeVoce />

      <AvisoAppPrivado curto />
      </div>
      </div>
    </div>
  );
}

// Cidade do cabeçalho e o tempo de agora (abre a previsão)
function CidadeETempo() {
  const cidade = useCidade();
  const [agora, setAgora] = useState<TempoAgora | null>(null);
  const [pedindo, setPedindo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  useEffect(() => { if (cidade.coord) tempoAgora(cidade.coord).then(setAgora); }, [cidade.coord?.lat, cidade.coord?.lng]); // eslint-disable-line react-hooks/exhaustive-deps
  // Sem a posição, a cidade vem do roteiro/cadastro: um toque pede a localização de verdade
  async function usarMinhaLocalizacao() {
    setPedindo(true); setAviso(null);
    const ok = await cidade.atualizar();
    setPedindo(false);
    if (!ok) setAviso(explicarSemPosicao());
  }
  return (
    <div className="flex flex-col gap-1">
    <div className="flex items-center gap-2">
      {cidade.origem === "posicao" ? (
        <span className="flex-1 min-w-0 flex items-center gap-1.5 text-[14px] font-semibold text-sol-texto2 truncate">
          <Navigation size={13} strokeWidth={2.4} className="flex-none fill-current" />
          {cidade.nome ? nomeCurto(cidade.nome) : "…"}
        </span>
      ) : (
        <button
          type="button"
          onClick={usarMinhaLocalizacao}
          disabled={pedindo || cidade.carregando}
          aria-label="Usar minha localização"
          className="flex-1 min-w-0 flex items-center gap-1.5 min-h-[44px] -ml-1 pl-1 text-left text-[14px] font-semibold text-sol-texto2"
        >
          <MapPin size={14} strokeWidth={2.2} className="flex-none" />
          <span className="truncate">{cidade.carregando ? "…" : pedindo ? "Localizando…" : cidade.nome ? nomeCurto(cidade.nome) : "Escolher cidade"}</span>
          {!cidade.carregando && !pedindo && <span className="flex-none text-[12px] font-bold text-sol-mar underline">usar minha localização</span>}
        </button>
      )}
      {agora && (
        <Link to="/app/tempo" aria-label={`Tempo agora: ${agora.temp} graus. Ver a previsão`} className="flex-none flex items-center gap-1.5 h-11 px-3 rounded-full bg-white border border-sol-linha text-sol-fundo text-[15px] font-extrabold no-underline">
          <IconeTempo codigo={agora.codigo} size={18} className="text-sol-mar" />{agora.temp}°
        </Link>
      )}
    </div>
    {aviso && <p role="status" className="m-0 text-[12px] text-sol-sos">{aviso}</p>}
    </div>
  );
}

// Faixa com as últimas fotos do álbum
function MuralDeViagens() {
  const { album } = useAlbum();
  const fotos = (album?.grupos ?? []).flatMap((g) => g.fotos).slice(-3).reverse();
  if (!fotos.length) return null;
  return (
    <section aria-label="Mural de viagens" className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between">
        <h2 className="m-0 font-display font-bold text-[20px]">Mural de viagens</h2>
        <Link to="/app/mural" className="inline-flex items-center min-h-[44px] text-sm font-bold text-sol-mar underline">Ver mural</Link>
      </div>
      <Link to="/app/mural" className="grid grid-cols-3 gap-1.5 no-underline">
        {fotos.map((f) => <img key={f.url} src={f.url} alt="" className="w-full aspect-square object-cover rounded-xl bg-sol-claro" />)}
      </Link>
      <span className="text-[13px] text-sol-texto2">{album?.total} {album?.total === 1 ? "foto" : "fotos"} das suas viagens</span>
    </section>
  );
}
