import { useEffect, useState, lazy, Suspense } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Users,
  BookOpen, Camera, Check, ChevronLeft, ChevronRight, ClipboardCheck, Download, LocateFixed, Lock, Map as MapIcon, MessageCircle, Pencil, Plus, Route, Share2, CloudSun, Star, Trash2, X,
} from "lucide-react";
import { EstimativaDaViagem, EstimativaDoDia, type Estimativa } from "@/components/app/EstimativaGastos";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { useFeitas, useRoteiro, useViagens } from "@/contexts/ViagensContext";
import { Aviso, Carregando, Segmentos, TituloSecao, Vazio, btnPrimario, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import { ViagemFotos } from "@/components/app/ViagemFotos";
import { EnviarFotos, GradeFotos, type GrupoAlbum, useAlbum } from "@/components/app/Album";
import AlbumPorLugar from "@/components/app/AlbumPorLugar";
import { AbrirRota } from "@/components/app/AbrirRota";
import { MiniFotoParada, localDaParada, useFotosLocaisLigadas } from "@/components/app/FotoParada";
import type { PontoMapa, TrechoMapa } from "@/components/app/MapaRoteiro";
import { descreverTempo, distanciaKm, ehDeFora, ehDoBrasil, geocode, previsao, queryDoMapa, rotaPorTrechos, type Coord, type PrevisaoDia } from "@/lib/geo";
import { urlSegura } from "@/lib/utils";
import { useLarguraMinima } from "@/lib/tela";
import {
  itensChecklist, chaveAtividade, diaDaViagem, horaInicio, indiceDoDia, lerChecklist, nomeCurto, parseItinerary, rotuloDia, situacao, type Viagem, type ViagemReal,
  diasDaViagem,
  diasNoCalendario,
} from "@/lib/roteiro";
import { copiarTexto } from "@/lib/copiar";
import { temV2 } from "@/lib/v2";
import VoosDaViagem from "@/components/app/VoosDaViagem";
import { reaisBR, semCompraNoApp, textoSemCobranca } from "@/lib/loja";
import { FONTE_PREVISAO } from "@/lib/fontesOficiais";
import TelefonesUteis from "@/components/app/TelefonesUteis";

const MapaRoteiro = lazy(() => import("@/components/app/MapaRoteiro"));

// /app/roteiro            → Meus roteiros (Próximos · Já feitos · Álbuns)
// /app/roteiro?id=X       → roteiro da viagem X (Dia a dia · Mapa · Álbum · Informações)
// /app/roteiro?codigo=Y   → roteiro do link "/r/Y" que a Sol manda na conversa
export default function AppRoteiro() {
  const [params] = useSearchParams();
  if (!params.get("id") && !params.get("codigo")) return <MeusRoteiros />;
  return <RoteiroDetalhe />;
}

// Botão do meio da barra: abre a viagem de agora (ou a próxima)
export function AppHoje() {
  const { viagens, atual } = useViagens();
  if (viagens === null) return <Carregando />;
  return <Navigate to={atual ? `/app/roteiro?id=${encodeURIComponent(atual.id)}` : "/app/criar"} replace />;
}

const dataCurta = (iso: string | null) => {
  if (!iso) return { mes: "", dia: "" };
  const d = new Date(`${iso}T12:00:00Z`);
  return { mes: d.toLocaleDateString("pt-BR", { month: "short", timeZone: "UTC" }).replace(".", "").toUpperCase(), dia: String(d.getUTCDate()).padStart(2, "0") };
};

// ─── Meus roteiros ────────────────────────────────────────────────────────────

type AbaLista = "proximos" | "feitos" | "albuns";

// V2 · RPU-05.9: links privados ativos da pessoa, por roteiro (para a marca "Link privado ativo" e a contagem)
interface LinkAtivo { aberturas: number; cadastros: number }
function useLinksPrivados(): Record<string, LinkAtivo> {
  const { token, profile } = useClientAuth();
  const v2 = !!temV2(profile);
  const [links, setLinks] = useState<Record<string, LinkAtivo>>({});
  useEffect(() => {
    if (!v2 || !token) return;
    let vivo = true;
    fetch(`${API_URL}/api/app/v2/roteiros-links`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (vivo && j && j.links && typeof j.links === "object") setLinks(j.links as Record<string, LinkAtivo>); })
      .catch(() => { /* sem ligação: a lista segue sem a marca */ });
    return () => { vivo = false; };
  }, [v2, token]);
  return links;
}
const textoDoLink = (l: LinkAtivo) => `Link privado ativo · aberto ${l.aberturas} ${l.aberturas === 1 ? "vez" : "vezes"}`;

function MeusRoteiros() {
  const links = useLinksPrivados();
  const { profile } = useClientAuth();
  const { viagens, viagensReais, falhou } = useViagens();
  const [params, setParams] = useSearchParams();
  const aba: AbaLista = params.get("aba") === "feitos" ? "feitos" : params.get("aba") === "albuns" ? "albuns" : "proximos";
  // Viagens sem roteiro (RA-VIA-01): criadas em "Nova viagem" ou que ficaram depois de excluir o roteiro
  const semRoteiro = viagensReais.filter((v) => v.roteiros.length === 0);
  const sit = (v: ViagemReal) => (v.jaAconteceu ? "passada" : situacao({ arrivalDate: v.chegada, departureDate: v.saida }));
  const semRoteiroAbertas = semRoteiro.filter((v) => sit(v) !== "passada").sort((a, b) => a.chegada.localeCompare(b.chegada));
  const semRoteiroPassadas = semRoteiro.filter((v) => sit(v) === "passada");
  // Viagem com mais de um roteiro: a pessoa escolhe o principal (RA-VIA-03)
  const comVarios = viagensReais.filter((v) => v.roteiros.length > 1);
  const papel = (id: string): "principal" | "opcao" | undefined => { const v = comVarios.find((x) => x.roteiros.includes(id)); return v ? (v.principal === id ? "principal" : "opcao") : undefined; };
  const trocar = (a: AbaLista) => setParams(a === "proximos" ? {} : { aba: a }, { replace: true });

  if (viagens === null) return <Carregando />;
  const excluido = (useLocation().state as { excluido?: string; viagemFicou?: boolean } | null) ?? null;
  const agora = viagens.filter((v) => situacao(v) === "agora");
  const futuras = viagens.filter((v) => situacao(v) === "proxima").sort((a, b) => (a.arrivalDate ?? "").localeCompare(b.arrivalDate ?? ""));
  const passadas = viagens.filter((v) => situacao(v) === "passada");
  const gratis = profile?.ofertas?.gratisDuranteTeste;

  return (
    <div className="sol-grade flex flex-col gap-3 px-5 pt-7">
      <header className="flex items-center gap-2">
        <h1 className="flex-1 m-0 font-display font-extrabold text-[24px] tracking-[-0.02em]">Meus roteiros</h1>
      </header>
      <Segmentos rotulo="Meus roteiros" valor={aba} aoMudar={trocar} opcoes={[["proximos", "Próximos"], ["feitos", "Já feitos"], ["albuns", "Álbuns"]]} />
      {excluido?.excluido && <Aviso tom="ok">Roteiro de {excluido.excluido} excluído.{excluido.viagemFicou ? " A viagem e as fotos do álbum continuam aqui." : ""}</Aviso>}

      {aba === "proximos" && (
        <>
          <section className={`${cartao} flex flex-col gap-2.5 p-4`}>
            <span className="text-[15px] font-extrabold">
              {gratis ? `Roteiros: ${textoSemCobranca(semCompraNoApp(profile), `${reaisBR(profile?.regras?.diaRoteiroPreco ?? 4.9)} por dia além da cota`).replace(/^(Hoje|Sem)/, (m) => m.toLowerCase())}` : `${profile?.freeCredits ?? 0} roteiros para usar`}
            </span>
            <Link to="/app/criar" className={`${btnPrimario} no-underline`}><Plus size={18} strokeWidth={2.4} /> Criar roteiro</Link>
            <Link to="/app/viagem/nova" className="self-center min-h-[44px] flex items-center text-sm font-bold text-sol-mar underline">Nova viagem, sem roteiro</Link>
          </section>
          {comVarios.filter((v) => v.escolherPrincipal).map((v) => <EscolherPrincipal key={v.id} viagem={v} roteiros={viagens} />)}
          {agora.length > 0 && <TituloSecao>Em andamento</TituloSecao>}
          {agora.map((v) => <CartaoAndamento key={v.id} v={v} guiaAtiva={!!profile?.hasCompanion} link={links[v.id]} />)}
          {futuras.length > 0 && <TituloSecao>Futuros</TituloSecao>}
          {futuras.map((v) => <CartaoData key={v.id} v={v} papel={papel(v.id)} link={links[v.id]} />)}
          {semRoteiroAbertas.length > 0 && <TituloSecao>Viagens sem roteiro</TituloSecao>}
          {semRoteiroAbertas.map((v) => <CartaoViagemSemRoteiro key={v.id} v={v} />)}
          {agora.length + futuras.length + semRoteiroAbertas.length === 0 && (
            <p className="m-0 text-sm text-sol-texto2 text-center py-4">{falhou ? "Seus roteiros aparecem aqui assim que a ligação voltar." : "Nenhuma viagem marcada. Crie um roteiro para a próxima."}</p>
          )}
        </>
      )}

      {aba === "feitos" && (
        passadas.length + semRoteiroPassadas.length === 0 ? (
          <Vazio icone={<MapIcon size={32} />} titulo="Nenhuma viagem concluída" texto="Quando uma viagem terminar, ela aparece aqui com o roteiro e o que você marcou como feito.">
            <Link to="/app/viagem/nova?passada=1" className={`${btnSecundario} w-full mt-4 no-underline`}><Camera size={18} /> Adicionar uma viagem que já aconteceu</Link>
          </Vazio>
        ) : (
          <>
            <p className="m-0 text-sm text-sol-texto2">Viagens já concluídas. Toque para rever o roteiro e o que você marcou como feito.</p>
            {passadas.map((v) => <CartaoData key={v.id} v={v} passada papel={papel(v.id)} link={links[v.id]} />)}
            {semRoteiroPassadas.map((v) => <CartaoViagemSemRoteiro key={v.id} v={v} passada />)}
            <Link to="/app/viagem/nova?passada=1" className={`${btnSecundario} no-underline`}><Camera size={18} /> Adicionar uma viagem que já aconteceu</Link>
          </>
        )
      )}

      {aba === "albuns" && (
        <>
          <ListaAlbuns />
          <Link to="/app/viagem/nova?passada=1" className={`${btnSecundario} no-underline`}><Camera size={18} /> Álbum de uma viagem que já aconteceu</Link>
        </>
      )}
    </div>
  );
}

function CartaoAndamento({ v, guiaAtiva, link }: { v: Viagem; guiaAtiva: boolean; link?: LinkAtivo }) {
  const { dados } = useRoteiro(v.id);
  const { feitas } = useFeitas(v.id);
  const andamento = diaDaViagem(v.arrivalDate, v.departureDate);
  const dias = dados ? parseItinerary(dados.texto) : [];
  const di = indiceDoDia(v.arrivalDate, dias.length);
  const hoje = dias[di]?.activities ?? [];
  const feitasHoje = hoje.filter((_, i) => feitas[chaveAtividade(di, i)]).length;
  return (
    <Link to={`/app/roteiro?id=${encodeURIComponent(v.id)}`} className="flex flex-col gap-2.5 px-3.5 py-3 rounded-2xl bg-sol-fundo text-white no-underline">
      <span className="flex items-center gap-2">
        <span className="flex-1 font-display font-extrabold text-[26px] leading-tight truncate">{nomeCurto(v.destination) || "Roteiro"}</span>
        {andamento?.total && <span className="flex-none text-xs font-extrabold px-2.5 py-1 rounded-full bg-sol-sun text-sol-fundo">Dia {andamento.dia} de {andamento.total}</span>}
      </span>
      <span className="text-sm text-sol-azul-suave">{[formatarData(v.arrivalDate), formatarData(v.departureDate)].filter(Boolean).join(" a ")} · {diasNoCalendario(v.arrivalDate, v.departureDate, v.days)} {diasNoCalendario(v.arrivalDate, v.departureDate, v.days) === 1 ? "dia" : "dias"}</span>
      {link && <span data-link-ativo className="text-[13px] font-bold text-[#8FE0B5]">{textoDoLink(link)}</span>}
      <span className="flex items-center gap-2 pt-2.5 border-t border-white/15 text-[13px] font-bold">
        <span className="flex-1">{hoje.length ? `${feitasHoje} de ${hoje.length} atividades feitas hoje` : "Ver o roteiro"}</span>
        <span className="text-sol-azul-suave">{guiaAtiva ? "Guia ativa" : "Guia não ativa"}</span>
      </span>
    </Link>
  );
}

// Viagem sem roteiro: existe por si só (RA-VIA-01 e 04). Dá para criar um roteiro para ela, abrir o álbum ou tirar da lista.
function CartaoViagemSemRoteiro({ v, passada = false }: { v: ViagemReal; passada?: boolean }) {
  const { removerViagem } = useViagens();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState(false);
  const periodo = v.chegada === v.saida ? formatarData(v.chegada, { day: "2-digit", month: "2-digit", year: "numeric" }) : `${formatarData(v.chegada)} a ${formatarData(v.saida, { day: "2-digit", month: "2-digit", year: "numeric" })}`;
  async function remover() {
    if (!window.confirm(`Tirar a viagem para ${nomeCurto(v.destino)} da sua lista? As fotos dela continuam no álbum.`)) return;
    setOcupado(true); setErro(false);
    if (!(await removerViagem(v.id))) { setErro(true); setOcupado(false); }
  }
  return (
    <section aria-label={`Viagem para ${v.destino}`} data-viagem-sem-roteiro={v.id} className={`${cartao} flex flex-col gap-2.5 p-3.5 ${passada ? "opacity-95" : ""}`}>
      <div className="flex items-start gap-2">
        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          <span className="text-base font-extrabold break-words">{nomeCurto(v.destino)}</span>
          <span className="text-[13px] text-sol-texto2">{periodo} · {v.jaAconteceu ? "viagem que já aconteceu" : "sem roteiro"}</span>
        </span>
        <button type="button" disabled={ocupado} onClick={remover} aria-label={`Tirar a viagem para ${nomeCurto(v.destino)} da lista`} className="flex-none w-11 h-11 -mr-2 -mt-2 flex items-center justify-center text-sol-texto2"><X size={18} /></button>
      </div>
      {v.jaAconteceu ? (
        <>
          <ViagemFotos viagemId={v.id} discreto />
          <Link to="/app/mural" className="self-start min-h-[44px] flex items-center text-sm font-bold text-sol-mar underline">Abrir o álbum</Link>
        </>
      ) : passada ? (
        <Link to="/app/mural" className="self-start min-h-[44px] flex items-center text-sm font-bold text-sol-mar underline">Abrir o álbum</Link>
      ) : (
        <Link to={`/app/criar?destino=${encodeURIComponent(v.destino)}&chegada=${v.chegada}&saida=${v.saida}`} className={`${btnSecundario} !text-sm no-underline`}><Plus size={16} /> Criar roteiro para esta viagem</Link>
      )}
      {erro && <p role="status" className="m-0 text-xs text-sol-sos">Não consegui tirar da lista agora. Tente de novo.</p>}
    </section>
  );
}

// Mais de um roteiro para a mesma viagem: a pessoa diz qual é o principal (RA-VIA-03). Só organiza a exibição.
function EscolherPrincipal({ viagem, roteiros }: { viagem: ViagemReal; roteiros: Viagem[] }) {
  const { definirPrincipal } = useViagens();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState(false);
  const opcoes = viagem.roteiros.map((id) => roteiros.find((r) => r.id === id)).filter((r): r is Viagem => !!r);
  if (opcoes.length < 2) return null;
  return (
    <section aria-label="Escolher o roteiro principal" data-escolher-principal={viagem.id} className="flex flex-col gap-2 p-3.5 rounded-2xl border-[1.5px] border-sol-atencao-borda bg-sol-atencao text-sol-atencao-texto">
      <strong className="text-[15px] leading-tight">Você tem {opcoes.length} roteiros para {nomeCurto(viagem.destino)} nas mesmas datas. Qual é o principal?</strong>
      <span className="text-[13px] leading-snug">O principal é o que aparece primeiro no Início. Os outros continuam guardados, e você não precisa seguir nenhum.</span>
      {opcoes.map((r, i) => (
        <button key={r.id} type="button" disabled={!!ocupado} onClick={async () => { setOcupado(r.id); setErro(false); if (!(await definirPrincipal(viagem.id, r.id))) setErro(true); setOcupado(null); }}
          className="flex items-center gap-2 min-h-[48px] px-3 rounded-xl bg-white border border-sol-linha text-sol-fundo text-left text-sm font-bold">
          <Star size={16} className="flex-none text-sol-mar" />
          <span className="flex-1">{ocupado === r.id ? "Salvando..." : `Roteiro ${opcoes.length - i}: ${formatarData(r.arrivalDate)}${r.departureDate && r.departureDate !== r.arrivalDate ? ` a ${formatarData(r.departureDate)}` : ""} · ${diasDaViagem(r.arrivalDate, r.departureDate, r.days)} ${diasDaViagem(r.arrivalDate, r.departureDate, r.days) === 1 ? "dia" : "dias"}${r.createdAt ? ` · criado em ${formatarData(r.createdAt.slice(0, 10))}` : ""}`}</span>
        </button>
      ))}
      {erro && <span role="status" className="text-xs">Não consegui salvar agora. Tente de novo.</span>}
    </section>
  );
}

function CartaoData({ v, passada = false, papel, link }: { v: Viagem; passada?: boolean; papel?: "principal" | "opcao"; link?: LinkAtivo }) {
  const { mes, dia } = dataCurta(v.arrivalDate);
  return (
    <Link to={`/app/roteiro?id=${encodeURIComponent(v.id)}`} className={`${cartao} flex items-center gap-3 p-3.5 text-sol-fundo no-underline ${passada ? "opacity-90" : ""}`}>
      <span className={`flex-none w-14 h-14 rounded-xl flex flex-col items-center justify-center ${passada ? "bg-[#ECEFF1] text-sol-texto2" : "bg-sol-claro text-sol-claro-texto"}`}>
        <span className="text-xs font-extrabold">{mes}</span>
        <span className="font-display font-extrabold text-xl leading-none">{dia}</span>
      </span>
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className="text-base font-extrabold truncate">{nomeCurto(v.destination) || "Roteiro"}</span>
        <span className="text-[13px] text-sol-texto2">{diasNoCalendario(v.arrivalDate, v.departureDate, v.days)} {diasNoCalendario(v.arrivalDate, v.departureDate, v.days) === 1 ? "dia" : "dias"}{passada ? " · já passou" : ""}{papel === "principal" ? " · roteiro principal" : papel === "opcao" ? " · outra opção" : ""}</span>
        {link && <span data-link-ativo className="text-[13px] font-bold text-[#14533C]">{textoDoLink(link)}</span>}
      </span>
      <ChevronRight size={20} className="flex-none text-sol-texto2" />
    </Link>
  );
}

function ListaAlbuns() {
  const { album, loading } = useAlbum();
  if (loading) return <Carregando />;
  if (!album || album.total === 0) {
    return (
      <Vazio icone={<Camera size={32} />} titulo="Nenhum álbum ainda" texto="Cada viagem gera o seu álbum com as fotos que você manda para a Sol, no app ou no WhatsApp.">
        <Link to="/app/mural" className={`${btnPrimario} w-full mt-4 no-underline`}><Camera size={18} /> Mandar fotos</Link>
      </Vazio>
    );
  }
  return (
    <>
      {album.grupos.map((g) => (
        <Link key={g.inicio} to="/app/mural" className={`${cartao} flex items-center gap-3 p-2.5 text-sol-fundo no-underline`}>
          <img src={g.fotos[g.fotos.length - 1].url} alt="" className="flex-none w-16 h-16 rounded-xl object-cover bg-sol-claro" />
          <span className="flex-1 min-w-0 flex flex-col">
            <span className="text-base font-extrabold truncate">{g.titulo}</span>
            <span className="text-[13px] text-sol-texto2">{g.fotos.length} {g.fotos.length === 1 ? "foto" : "fotos"}</span>
          </span>
          <ChevronRight size={20} className="flex-none text-sol-texto2" />
        </Link>
      ))}
    </>
  );
}

// ─── Roteiro de uma viagem ────────────────────────────────────────────────────

type Aba = "dia" | "mapa" | "album" | "info";

interface GeoPoint { lat: number; lng: number; name: string; actIndex: number }

function RoteiroDetalhe() {
  const { profile, isDemo } = useClientAuth();
  const { viagens } = useViagens();
  const [params, setParams] = useSearchParams();
  const abaParam = params.get("aba");
  const aba: Aba = abaParam === "mapa" || abaParam === "album" || abaParam === "info" ? abaParam : "dia";
  // No computador (1200 px ou mais) o dia a dia e o mapa aparecem lado a lado
  const telaLarga = useLarguraMinima(1200);
  const ladoALado = telaLarga && (aba === "dia" || aba === "mapa");
  const idParam = params.get("id");
  const linksAtivos = useLinksPrivados();
  const codigo = params.get("codigo");
  const { dados, loading } = useRoteiro(idParam, codigo);
  const viagem = viagens?.find((v) => v.id === idParam) ?? null;
  const meu = !!viagem && !isDemo;
  const chave = idParam || codigo;
  const { feitas, alternar } = useFeitas(chave);
  const days = dados ? parseItinerary(dados.texto) : [];
  const [activeDay, setActiveDay] = useState<number | null>(null);
  // Trocou de viagem na mesma tela: volta para o dia de hoje dela
  useEffect(() => { setActiveDay(null); }, [chave]);

  const destino = dados?.destino || viagem?.destination || null;
  const fotosLigadas = useFotosLocaisLigadas();
  const chegada = dados?.chegada ?? viagem?.arrivalDate ?? null;
  const saida = dados?.saida ?? viagem?.departureDate ?? null;
  const di = activeDay ?? indiceDoDia(chegada, days.length);
  // O chip do dia escolhido entra na tela (no 3º dia em diante ele ficava escondido à direita)
  useEffect(() => {
    document.querySelector('[role="tab"][aria-selected="true"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [di, aba]);

  const trocarAba = (nova: Aba) => {
    const p = new URLSearchParams(params);
    if (nova === "dia") p.delete("aba"); else p.set("aba", nova);
    setParams(p, { replace: true });
  };

  if (loading) return <Carregando />;

  if (days.length === 0) {
    return (
      <div className="px-5 pt-8">
        <Link to="/app/roteiro" className="inline-flex items-center gap-1 min-h-[44px] -ml-1 text-sm font-bold text-sol-mar no-underline">
          <ChevronLeft size={20} /> Meus roteiros
        </Link>
        <Vazio icone={<MapIcon size={32} />} titulo="Roteiro não encontrado" texto="Não consegui abrir este roteiro agora. Volte para a lista ou peça à Sol para reenviar.">
          <Link to="/app/chat" className={`${btnPrimario} w-full mt-4 no-underline`}>Falar com a Sol</Link>
        </Vazio>
      </div>
    );
  }

  const dia = days[Math.min(di, days.length - 1)];
  const periodo = [formatarData(chegada), formatarData(saida)].filter(Boolean).join(" a ");
  const passou = situacao({ arrivalDate: chegada, departureDate: saida }) === "passada";

  return (
    <div className="flex flex-col">
      <header className="flex flex-col gap-1 px-4 pt-7 pb-0 bg-sol-fundo text-white">
        <div className="flex items-center gap-1">
          <Link to="/app/roteiro" aria-label="Voltar para Meus roteiros" className="flex-none flex items-center justify-center w-12 h-12 -ml-2 text-white">
            <ChevronLeft size={24} />
          </Link>
          <h1 className="flex-1 min-w-0 m-0 font-display font-extrabold text-[26px] tracking-tight truncate">{nomeCurto(destino) || "Seu roteiro"}</h1>
        </div>
        <span className="text-[13px] text-sol-azul-suave pl-1 pb-2">
          {periodo || "Datas a confirmar"} · {days.length || diasNoCalendario(chegada, saida)} {(days.length || diasNoCalendario(chegada, saida)) === 1 ? "dia" : "dias"}
          {dados?.importadoDe ? ` · A partir de ${dados.importadoDe}` : ""}
        </span>
        <nav aria-label="Seções do roteiro" className="grid grid-cols-4 -mx-4 px-1">
          {([["dia", "Dia a dia"], ["mapa", "Mapa"], ["album", "Álbum"], ["info", "Informações"]] as [Aba, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-current={aba === id ? "page" : undefined}
              onClick={() => trocarAba(id)}
              className={`min-h-[48px] min-w-0 px-0.5 text-[13px] whitespace-nowrap border-b-4 ${aba === id ? "font-extrabold text-white border-sol-sun" : "font-semibold text-sol-azul-suave border-transparent"}`}
            >
              {label}
            </button>
          ))}
        </nav>
      </header>

      <div className="flex flex-col gap-3 px-5 pt-3">
        {/* Atalhos da v2 (protótipo): enviar por link privado, montar em grupo e diário. Só no roteiro da própria pessoa. */}
        {temV2(profile) && meu && idParam && (
          <div data-atalhos-v2 className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-5 px-5">
            {([["enviar", linksAtivos[idParam] ? "Link privado ativo" : "Enviar roteiro"], ["grupo/roteiro", "Grupo"], ["diario", "Diário"]] as const).map(([caminho, rotulo]) => (
              <Link key={caminho} to={`/app/v2/${caminho}/${encodeURIComponent(idParam)}`} data-atalho={caminho}
                className={`flex-none inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full border-[1.5px] text-[13px] font-bold no-underline whitespace-nowrap ${caminho === "enviar" && linksAtivos[idParam] ? "border-[#BFE3D0] bg-[#DCEFE6] text-[#14533C]" : "border-sol-borda bg-white text-sol-fundo"}`}>{rotulo}</Link>
            ))}
          </div>
        )}
        {(aba === "dia" || aba === "mapa") && (
          <div className="flex items-center gap-2">
            <div role="tablist" aria-label="Dias" className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {days.map((d, i) => (
                <button
                  key={i}
                  type="button"
                  role="tab"
                  aria-selected={i === di}
                  onClick={() => setActiveDay(i)}
                  className={`flex-none min-w-[76px] min-h-[44px] px-3 rounded-full text-[13px] font-extrabold border-[1.5px] ${
                    i === di ? "bg-sol-fundo text-white border-sol-fundo" : "bg-white text-sol-fundo border-sol-borda"
                  }`}
                >
                  {rotuloDia(chegada, i, d.label)}
                </button>
              ))}
            </div>
            <span className="ml-auto flex-none text-[13px] font-bold text-sol-texto2">
              {dia.activities.filter((_, ai) => feitas[chaveAtividade(di, ai)]).length} de {dia.activities.length} feitas
            </span>
          </div>
        )}

        {/* Computador (1200 px ou mais): dia a dia e mapa lado a lado (RA-NAV-08e). No celular, uma aba de cada vez. */}
        <div className={ladoALado ? "grid grid-cols-2 gap-5 items-start" : "contents"}>
        <div className={ladoALado ? "flex flex-col gap-3 min-w-0" : "contents"}>
        {(aba === "dia" || ladoALado) && (
          <>
            <ol className="m-0 p-0 list-none flex flex-col gap-1.5">
              {dia.activities.map((act, ai) => {
                const feita = !!feitas[chaveAtividade(di, ai)];
                return (
                  <li key={ai} className="flex items-center gap-1 rounded-[14px] bg-white border border-sol-linha pr-2">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={feita}
                      aria-label={`Marcar como feito: ${act.name}`}
                      onClick={() => alternar(chaveAtividade(di, ai), { atividade: act.name, localBusca: act.mapUrl ? queryDoMapa(act.mapUrl) : null })}
                      className="flex-none w-12 h-[56px] flex items-center justify-center"
                    >
                      <span className={`w-6 h-6 rounded-[7px] border-2 flex items-center justify-center ${feita ? "bg-sol-ok border-sol-ok" : "bg-white border-[#6F7E83]"}`}>
                        {feita && <Check size={14} strokeWidth={3} className="text-white" />}
                      </span>
                    </button>
                    <Link
                      to={`/app/roteiro/atividade?${chave === idParam ? "id" : "codigo"}=${encodeURIComponent(chave ?? "")}&d=${di}&a=${ai}`}
                      className="flex-1 min-w-0 flex items-center gap-2.5 min-h-[56px] text-sol-fundo no-underline"
                    >
                      <span className="flex-none w-11 font-display font-extrabold text-[15px]">{horaInicio(act)}</span>
                      <span className="flex-1 min-w-0 flex flex-col gap-px">
                        <span className={`text-[15px] font-bold leading-tight ${feita ? "line-through text-sol-texto2" : ""}`}>{act.name}</span>
                        {act.travel && <span className="text-xs text-sol-texto2 truncate">{act.travel}</span>}
                        {(act.cost || act.checked === "ok") && (
                          <span className="text-xs text-sol-texto2 truncate">
                            {act.checked === "ok" && <span className="font-bold text-sol-ok">Conferido</span>}
                            {act.checked === "ok" && act.cost ? " · " : ""}
                            {act.cost ? act.cost.replace(/\s*\(estimado\)/i, "") : ""}
                          </span>
                        )}
                      </span>
                      <MiniFotoParada local={localDaParada(act)} cidade={destino ?? ""} />
                      <ChevronRight size={18} className="flex-none text-sol-texto2" />
                    </Link>
                  </li>
                );
              })}
            </ol>
            {fotosLigadas && <p className="m-0 -mt-1 text-xs text-sol-texto2">Fotos dos locais: Google Maps</p>}

            <EstimativaDoDia estimativa={dados?.estimativa} indice={di} contaEm={`/app/roteiro/custo?${idParam ? `id=${encodeURIComponent(idParam)}` : `codigo=${encodeURIComponent(codigo ?? "")}`}&d=${di}`} />

            {/* O PDF do roteiro ficava só na aba Info e ninguém achava: agora tem botão aqui também */}
            <div className={`grid gap-1.5 ${urlSegura(dados?.pdfUrl) ? "grid-cols-3" : "grid-cols-5"}`}>
              {[
                ...(urlSegura(dados?.pdfUrl) ? [{ label: "PDF", Icon: Download, href: urlSegura(dados?.pdfUrl)! }] : []),
                { label: "Checklist", Icon: ClipboardCheck, to: `/app/roteiro/checklist?id=${encodeURIComponent(chave ?? "")}${destino ? `&destino=${encodeURIComponent(destino)}` : ""}` },
                { label: "Rota", Icon: Route, onClick: () => trocarAba("mapa") },
                { label: "Foto", Icon: Camera, onClick: () => trocarAba("album") },
                { label: "Enviar", Icon: Share2, onClick: () => compartilharDia(destino, rotuloDia(chegada, di, dia.label), dia.activities.map((a) => `${horaInicio(a)} ${a.name}`), dados?.pdfUrl) },
                // Editar só com a Guia (RA-ROT-07); sem ela, mostra o que muda com a Guia
                { label: "Alterar", Icon: profile?.hasCompanion ? Pencil : Lock, to: profile?.hasCompanion ? `/app/chat?texto=${encodeURIComponent(`Quero alterar meu roteiro de ${destino ?? "viagem"}: `)}` : "/app/guia/comparar" },
              ].map(({ label, Icon, to, onClick, href }: { label: string; Icon: typeof Download; to?: string; onClick?: () => void; href?: string }) => {
                const classe = `${cartao} flex flex-col items-center justify-center gap-1 min-h-[60px] text-[12px] font-bold text-sol-fundo no-underline`;
                // O PDF abre do mesmo jeito que o link da aba Info (link comum em nova aba)
                if (href) return <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={classe}><Icon size={20} />{label}</a>;
                return to
                  ? <Link key={label} to={to} className={classe}><Icon size={20} />{label}</Link>
                  : <button key={label} type="button" onClick={onClick} className={classe}><Icon size={20} />{label}</button>;
              })}
            </div>

            {!profile?.hasCompanion && !passou && (
              <Link to="/app/guia" className="flex flex-col gap-1.5 p-4 rounded-[18px] bg-sol-sun text-sol-fundo no-underline">
                <span className="flex items-center gap-3">
                  <span className="flex-none w-11 h-11 rounded-xl bg-sol-fundo text-sol-sun flex items-center justify-center"><MessageCircle size={22} /></span>
                  <span className="flex-1 flex flex-col">
                    <span className="font-display font-extrabold text-lg leading-tight">Ative a Guia</span>
                    <span className="text-[13px] font-bold">{profile?.ofertas?.guiaPreco ?? "Acompanhamento na viagem"}</span>
                  </span>
                  <span className="flex-none px-4 py-2.5 rounded-xl bg-sol-fundo text-white text-sm font-extrabold">Ativar</span>
                </span>
                <span className="text-[13px] leading-snug">Ajuda em tempo real no caminho: o que tem por perto, o que está aberto e o dia reorganizado se chover.</span>
              </Link>
            )}
          </>
        )}

        </div>
        <div className={ladoALado ? "flex flex-col gap-3 min-w-0 px-5" : "contents"}>
        {(aba === "mapa" || ladoALado) && (
          <AbaMapa
            destino={destino}
            atividades={dia.activities}
            estado={(ai) => (feitas[chaveAtividade(di, ai)] ? "feita" : ai === dia.activities.findIndex((_, i) => !feitas[chaveAtividade(di, i)]) ? "proxima" : "depois")}
            chaveDia={`${chave}-${di}`}
          />
        )}

        </div>
        </div>
        {aba === "album" && <AbaAlbum chegada={chegada} saida={saida} roteiroId={idParam} />}

        {aba === "info" && <AbaInfo destino={destino} chegada={chegada} saida={saida} pdfUrl={dados?.pdfUrl ?? null} chave={chave} roteiroId={idParam} estimativa={dados?.estimativa} />}
      </div>
    </div>
  );
}

async function compartilharDia(destino: string | null, dia: string, itens: string[], pdf?: string | null) {
  const texto = `Meu roteiro em ${destino ?? "viagem"} · ${dia}\n${itens.join("\n")}${pdf ? `\n\nRoteiro completo: ${pdf}` : ""}\n\nMontado pela Sol ☀️`;
  try {
    if (navigator.share) { await navigator.share({ text: texto }); return; }
  } catch { return; }
  if (await copiarTexto(texto)) alert("Roteiro do dia copiado.");
}

// ─── Mapa do dia ──────────────────────────────────────────────────────────────

// Cada trecho do caminho com uma cor: bem diferentes entre si e das ruas do mapa (amarelas)
const CORES_TRECHO = ["#0B5F8A", "#C2185B", "#6A1B9A", "#00897B", "#D84315", "#5D4037"];
// Mais longe que isso dos lugares do dia, o caminho "de onde você está" não faz sentido
const PERTO_KM = 60;

type TrechoDoDia = TrechoMapa & { de: string; para: string; minutos: number | null; km: number | null };

// Posição da pessoa enquanto o mapa está aberto: só se ela já deu permissão (ou tocou
// no botão de localização do mapa). Muda só quando ela anda mais de 300 m.
function useMinhaPosicao() {
  const [pos, setPos] = useState<Coord | null>(null);
  const [permitido, setPermitido] = useState(false);
  const atualizar = (c: Coord) => setPos((ant) => (ant && distanciaKm(ant, c) < 0.3 ? ant : c));

  useEffect(() => {
    try {
      navigator.permissions?.query({ name: "geolocation" as PermissionName })
        .then((p) => { if (p.state === "granted") setPermitido(true); })
        .catch(() => { /* sem como saber: espera o botão do mapa */ });
    } catch { /* idem */ }
  }, []);

  useEffect(() => {
    if (!permitido || !navigator.geolocation) return;
    const id = navigator.geolocation.watchPosition(
      (p) => atualizar({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => { /* sem posição: o mapa fica sem o trecho de onde a pessoa está */ },
      { enableHighAccuracy: false, maximumAge: 60000, timeout: 30000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [permitido]);

  return { pos, doMapa: (c: Coord) => { atualizar(c); setPermitido(true); } };
}

function AbaMapa({ destino, atividades, estado, chaveDia }: {
  destino: string | null;
  atividades: ReturnType<typeof parseItinerary>[number]["activities"];
  estado: (ai: number) => PontoMapa["estado"];
  chaveDia: string;
}) {
  const [pontos, setPontos] = useState<GeoPoint[]>([]);
  const [trechos, setTrechos] = useState<TrechoDoDia[]>([]);
  const [centro, setCentro] = useState<Coord | null>(null);
  const [buscando, setBuscando] = useState(true);
  const minhaPosicao = useMinhaPosicao();

  useEffect(() => {
    let cancelado = false;
    setBuscando(true);
    setPontos([]);
    setTrechos([]);
    (async () => {
      // Primeiro o centro do destino: fora do Brasil, as paradas são procuradas só na região dele
      // (antes a busca era sempre no Brasil: em Praga o mapa abria em João Pessoa e não achava nada).
      const c = destino ? await geocode(destino) : null;
      if (cancelado) return;
      if (c) setCentro(c);
      const noBrasil = ehDoBrasil(destino) || (!ehDeFora(destino) && (!c || (c.lat > -34 && c.lat < 5.5 && c.lng > -74 && c.lng < -34)));
      const pts: GeoPoint[] = [];
      for (const [ai, act] of atividades.entries()) {
        const q = act.mapUrl ? queryDoMapa(act.mapUrl) : null;
        if (!q) continue;
        const pt = await geocode(q, noBrasil ? { brasil: true } : { brasil: false, perto: c });
        if (cancelado) return;
        if (pt) { pts.push({ ...pt, name: act.name, actIndex: ai }); setPontos([...pts]); }
      }
      setBuscando(false);
    })();
    return () => { cancelado = true; };
  }, [chaveDia]); // eslint-disable-line react-hooks/exhaustive-deps

  // Primeiro lugar do mapa que ainda falta; a pessoa entra no caminho antes dele
  const estados = pontos.map((p) => estado(p.actIndex));
  const iFalta = estados.findIndex((e) => e !== "feita");
  const alvo = iFalta >= 0 ? pontos[iFalta] : null;
  const voce = minhaPosicao.pos && alvo && distanciaKm(minhaPosicao.pos, alvo) <= PERTO_KM ? minhaPosicao.pos : null;

  // Caminho: lugares já feitos (cinza) → você, se estiver perto → lugares que faltam (uma cor por trecho)
  const chaveRota = JSON.stringify([buscando, pontos.map((p) => [p.lat, p.lng]), estados, voce]);
  useEffect(() => {
    if (buscando) return;
    let cancelado = false;
    const feitos = iFalta >= 0 ? pontos.slice(0, iFalta) : pontos;
    const seq = [
      ...feitos.map((p, i) => ({ c: p as Coord, rotulo: String(i + 1) })),
      ...(voce ? [{ c: voce, rotulo: "Você" }] : []),
      ...(iFalta >= 0 ? pontos.slice(iFalta) : []).map((p, i) => ({ c: p as Coord, rotulo: String(feitos.length + i + 1) })),
    ];
    rotaPorTrechos(seq.map((s) => s.c)).then((ts) => {
      if (cancelado) return;
      let cor = 0;
      const lista: TrechoDoDia[] = [];
      ts.forEach((t, i) => {
        if (voce && i === feitos.length - 1) return; // do último lugar feito até você: não interessa
        const feito = i < feitos.length - 1;
        lista.push({ ...t, de: seq[i].rotulo, para: seq[i + 1].rotulo, feito, cor: feito ? "" : CORES_TRECHO[cor++ % CORES_TRECHO.length] });
      });
      setTrechos(lista);
    });
    return () => { cancelado = true; };
  }, [chaveRota]); // eslint-disable-line react-hooks/exhaustive-deps

  const proxima = atividades.findIndex((_, ai) => estado(ai) === "proxima");
  const daqui = voce && alvo?.actIndex === proxima ? trechos.find((t) => t.de === "Você") : undefined;
  const aFazer = trechos.filter((t) => !t.feito);
  return (
    <>
      <div className="relative -mx-5 overflow-hidden bg-[#E6EEE9]" style={{ height: 400 }}>
        <Suspense fallback={<div className="h-full flex items-center justify-center text-sm text-sol-texto2">Carregando o mapa...</div>}>
          <MapaRoteiro
            pontos={pontos.map((pt, i): PontoMapa => ({ lat: pt.lat, lng: pt.lng, nome: pt.name, numero: i + 1, estado: estados[i] }))}
            trechos={trechos}
            voce={voce}
            centro={centro}
            onPosicao={minhaPosicao.doMapa}
          />
        </Suspense>
        {buscando && (
          <div className="absolute left-3 top-3 z-10 flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/95 text-xs font-bold text-sol-texto2 shadow">
            <div className="animate-spin rounded-full h-3.5 w-3.5 border-b-2 border-sol-mar" />
            Localizando os lugares do dia...
          </div>
        )}
        {!buscando && pontos.length === 0 && (
          <div className="absolute left-3 right-16 top-3 z-10 px-3 py-2 rounded-xl bg-white/95 text-xs text-sol-texto2 shadow">
            Não achei os lugares deste dia no mapa. Use "Ver rota" em cada atividade.
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-3.5 text-[13px] text-sol-texto2">
        <span className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded-full bg-sol-ok" />Feita</span>
        <span className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded-full bg-sol-sun border-2 border-sol-fundo" />Próxima</span>
        <span className="flex items-center gap-1.5"><span className="w-3.5 h-3.5 rounded-full bg-white border-2 border-sol-fundo" />Depois</span>
      </div>
      {aFazer.length > 0 && (
        <p className="m-0 -mb-1 text-[12px] font-extrabold uppercase tracking-[0.06em] text-sol-texto2">Trajeto do dia, de carro</p>
      )}
      {aFazer.length > 0 && (
        <ul aria-label="Trajeto do dia, de carro" className="m-0 p-0 list-none flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] font-bold text-sol-fundo">
          {aFazer.map((t) => (
            <li key={`${t.de}-${t.para}`} className="flex items-center gap-1.5">
              <span aria-hidden className="w-5 h-[5px] rounded-full" style={{ background: t.cor }} />
              {t.de} → {t.para}
              {t.minutos !== null && <span className="font-semibold text-sol-texto2">· {t.minutos} min</span>}
            </li>
          ))}
        </ul>
      )}
      {!buscando && alvo && !minhaPosicao.pos && (
        <p className="m-0 flex items-center gap-1.5 text-[13px] text-sol-texto2">
          <LocateFixed size={16} className="flex-none text-sol-mar" />
          Toque no botão de localização do mapa para ver o caminho de onde você está.
        </p>
      )}
      {proxima >= 0 && (
        <>
          <h2 className="m-0 text-base font-extrabold">Próxima parada</h2>
          <div className="flex gap-3 items-center p-3.5 rounded-2xl bg-white border-[1.5px] border-sol-fundo">
            <span className="flex-none w-9 h-9 rounded-full bg-sol-sun flex items-center justify-center font-extrabold">
              {(pontos.findIndex((p) => p.actIndex === proxima) + 1) || "•"}
            </span>
            <span className="flex-1 min-w-0 flex flex-col gap-0.5">
              <span className="text-base font-bold">{atividades[proxima].name}</span>
              <span className="text-sm text-sol-texto2">{atividades[proxima].time}{atividades[proxima].travel ? ` · ${atividades[proxima].travel}` : ""}</span>
              {daqui?.minutos != null && (
                <span className="text-sm font-bold text-sol-mar">Daqui: ~{daqui.minutos} min de carro ({String(daqui.km).replace(".", ",")} km)</span>
              )}
            </span>
            <MiniFotoParada local={localDaParada(atividades[proxima])} cidade={destino ?? ""} />
          </div>
          {atividades[proxima].mapUrl && <AbrirRota mapUrl={atividades[proxima].mapUrl} rotulo="Abrir rota" />}
        </>
      )}
    </>
  );
}

// ─── Álbum desta viagem ───────────────────────────────────────────────────────

function AbaAlbum({ chegada, saida, roteiroId }: { chegada: string | null; saida: string | null; roteiroId?: string | null }) {
  const { album, loading, recarregar, apagar } = useAlbum();
  if (loading) return <Carregando />;
  // Fotos tiradas entre a véspera da chegada e o dia seguinte à saída
  const ini = chegada ? new Date(`${chegada}T00:00:00-03:00`).getTime() - 86400000 : -Infinity;
  const fim = (saida || chegada) ? new Date(`${saida || chegada}T23:59:59-03:00`).getTime() + 86400000 : Infinity;
  const fotos = (album?.grupos ?? []).flatMap((g: GrupoAlbum) => g.fotos).filter((f) => {
    const t = new Date(f.data).getTime();
    return t >= ini && t <= fim;
  });
  return (
    <>
      <div className="flex items-baseline justify-between">
        <h2 className="m-0 text-base font-extrabold">Álbum desta viagem</h2>
        <span className="text-[13px] text-sol-texto2">{fotos.length} {fotos.length === 1 ? "foto" : "fotos"}</span>
      </div>
      <EnviarFotos aoTerminar={recarregar} envio={album?.envio} />
      {fotos.length > 0 ? (
        // V2: as fotos agrupadas por dia e por parada (as mesmas do diário); sem isso, a grade corrida de sempre
        <AlbumPorLugar itineraryId={roteiroId} fotos={fotos} aoApagar={apagar}>
          <GradeFotos fotos={fotos} aoApagar={apagar} />
        </AlbumPorLugar>
      ) : (
        <p className="m-0 text-sm text-sol-texto2 text-center py-3">Ainda não há fotos desta viagem. As fotos que você manda para a Sol aparecem aqui.</p>
      )}
      <Link to="/app/mural" className={`${btnSecundario} no-underline`}>Ver todas as fotos e o mural</Link>
    </>
  );
}

// ─── Informações ──────────────────────────────────────────────────────────────

// Confirmação de "Excluir este roteiro": diz o que sai e o que fica antes de a pessoa decidir
function ExcluirRoteiro({ id, destino, outros, aoFechar }: { id: string; destino: string | null; outros: number; aoFechar: () => void }) {
  const { excluirRoteiro } = useViagens();
  const navigate = useNavigate();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  async function excluir() {
    setOcupado(true); setErro(null);
    const r = await excluirRoteiro(id);
    if (r.ok) { navigate("/app/roteiro", { replace: true, state: { excluido: nomeCurto(destino) || "viagem", viagemFicou: r.viagemFicou } }); return; }
    setErro("erro" in r ? r.erro : "Não consegui excluir agora. Tente de novo."); setOcupado(false);
  }
  const nome = nomeCurto(destino) || "viagem";
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="excluir-roteiro-titulo" data-excluir-tela className="fixed inset-0 z-[90] overflow-y-auto bg-sol-areia text-sol-fundo font-corpo">
      <div className="w-full max-w-[480px] mx-auto flex flex-col">
        <div className="flex items-center gap-1 px-4 pt-[max(24px,env(safe-area-inset-top))] pb-1.5">
          <button type="button" aria-label="Voltar" disabled={ocupado} onClick={aoFechar} className="flex-none flex items-center justify-center w-12 h-12 -ml-2 text-sol-fundo"><ChevronLeft size={24} /></button>
          <div className="flex-1 min-w-0 flex flex-col">
            <span className="text-xs font-semibold text-sol-texto2">Roteiro</span>
            <span className="font-display font-extrabold text-[21px] leading-[1.15] tracking-[-0.01em]">Excluir roteiro</span>
          </div>
        </div>
        <div className="flex flex-col gap-3 px-5 pt-1 pb-[max(20px,env(safe-area-inset-bottom))]">
          <span aria-hidden className="self-start w-14 h-14 rounded-full bg-[#FDECEA] text-sol-sos flex items-center justify-center"><Trash2 size={26} /></span>
          <h2 id="excluir-roteiro-titulo" className="m-0 mt-1 font-display font-extrabold text-[24px] leading-[1.15]">Excluir o roteiro de {nome}?</h2>
          <p className="m-0 text-[15px] leading-snug text-sol-texto2">O roteiro sai de Meus roteiros, junto com o checklist, o PDF e os links dele (link privado, grupo e diário). Não dá para desfazer.</p>
          <div role="note" className="px-3.5 py-3 rounded-[14px] bg-sol-claro text-sol-claro-texto border border-[#CDE6F0] text-sm leading-snug">
            A viagem e o álbum continuam{outros > 0 ? `, e ${outros === 1 ? "o outro roteiro" : `os outros ${outros} roteiros`} desta viagem também` : ""}. O roteiro usado continua contando na cota da semana.
          </div>
          {erro && <Aviso tom="erro">{erro}</Aviso>}
          <div className="grid grid-cols-2 gap-2 mt-1">
            <button type="button" disabled={ocupado} onClick={aoFechar} className={btnSecundario}>Cancelar</button>
            <button type="button" disabled={ocupado} onClick={excluir} data-confirmar-excluir className="flex items-center justify-center min-h-[48px] px-4 rounded-[14px] bg-sol-sos text-white text-[15px] font-bold disabled:opacity-60">{ocupado ? "Excluindo..." : "Excluir"}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AbaInfo({ destino, chegada, saida, pdfUrl, chave, roteiroId, estimativa }: { destino: string | null; chegada: string | null; saida: string | null; pdfUrl: string | null; chave: string | null; roteiroId: string | null; estimativa?: Estimativa | null }) {
  const { profile, isDemo } = useClientAuth();
  const guiaAtiva = !!profile?.hasCompanion;
  const { viagens, viagensReais, definirPrincipal } = useViagens();
  const [excluindo, setExcluindo] = useState(false);
  const [principalOk, setPrincipalOk] = useState<boolean | null>(null);
  // Só o dono exclui: roteiro aberto pelo link (/r/código) não tem essa opção
  const meu = !!roteiroId && !isDemo && !!viagens?.some((v) => v.id === roteiroId);
  const viagemReal = roteiroId ? viagensReais.find((v) => v.roteiros.includes(roteiroId)) : undefined;
  const podeSerPrincipal = !!viagemReal && viagemReal.roteiros.length > 1 && viagemReal.principal !== roteiroId;
  const [tempo, setTempo] = useState<PrevisaoDia[] | null>(null);
  const [semTempo, setSemTempo] = useState(false);
  const [checklist] = useState(() => lerChecklist(chave).filter(Boolean).length);
  useEffect(() => {
    if (!destino) return;
    let cancelado = false;
    setTempo(null);
    setSemTempo(false);
    // Sem achar o lugar ou sem resposta do serviço: a tela diz que não há dados (antes ficava em "Buscando..." para sempre)
    geocode(destino).then(async (c) => {
      const p = c ? await previsao(c, 7) : null;
      if (cancelado) return;
      if (p) setTempo(p); else { setTempo([]); setSemTempo(true); }
    });
    return () => { cancelado = true; };
  }, [destino]);
  const naViagem = (tempo ?? []).filter((d) => (!chegada || d.data >= chegada) && (!saida || d.data <= saida));
  const mostrar = naViagem.length ? naViagem : (tempo ?? []).slice(0, 3);

  return (
    <>
      <EstimativaDaViagem estimativa={estimativa} />
      <TituloSecao>Previsão do tempo</TituloSecao>
      <div className={`${cartao} flex flex-col divide-y divide-[#EEF1F4]`}>
        {tempo === null ? (
          <span className="p-3.5 text-sm text-sol-texto2">Buscando a previsão...</span>
        ) : semTempo ? (
          <span className="p-3.5 text-sm text-sol-texto2" data-previsao-sem-dados>Não há dados disponíveis.</span>
        ) : mostrar.length === 0 ? (
          <span className="p-3.5 text-sm text-sol-texto2">Previsão disponível até 7 dias antes da viagem.</span>
        ) : (
          mostrar.map((d) => (
            <span key={d.data} className="flex items-center gap-3 px-3.5 py-2.5">
              <CloudSun size={20} className="flex-none text-sol-mar" />
              <span className="flex-none w-16 text-sm font-bold">{formatarData(d.data, { weekday: "short", day: "2-digit" })}</span>
              <span className="flex-1 text-sm">{descreverTempo(d)}</span>
            </span>
          ))
        )}
      </div>
      <span className="text-xs text-sol-texto2 -mt-1">Fonte: <a href={FONTE_PREVISAO.url} target="_blank" rel="noopener noreferrer" className="font-bold underline text-inherit">{FONTE_PREVISAO.nome} ({FONTE_PREVISAO.endereco})</a> · {destino}</span>

      {/* Telefones de emergência do país do DESTINO (RA-SEG-05): fora do Brasil, os números de lá, nunca 190/192/193 */}
      <TelefonesUteis destino={destino} />

      {/* Voos da viagem (V2 · VOO): os voos guardados e, quando a viagem ainda não tem voo, as opções de passagem */}
      {viagemReal && <VoosDaViagem viagemId={viagemReal.id} destino={viagemReal.destino} chegada={viagemReal.chegada} saida={viagemReal.saida} />}

      <TituloSecao>Este roteiro</TituloSecao>
      <div className={`${cartao} flex flex-col overflow-hidden`}>
        <Link to={`/app/roteiro/checklist?id=${encodeURIComponent(chave ?? "")}${destino ? `&destino=${encodeURIComponent(destino)}` : ""}`} className="flex items-center gap-3 min-h-[52px] px-4 border-b border-[#EEF1F4] text-sol-fundo no-underline">
          <ClipboardCheck size={20} /><span className="flex-1 text-[15px] font-semibold">Checklist da viagem</span>
          <span className="text-sm text-sol-texto2">{checklist}/{itensChecklist(viagens?.find((v) => v.id === chave) ?? { destination: destino }).itens.length}</span><ChevronRight size={18} className="text-sol-texto2" />
        </Link>
        {temV2(profile) && chave && (
          <Link to={`/app/v2/diario/${encodeURIComponent(chave)}`} className="flex items-center gap-3 min-h-[52px] px-4 border-b border-[#EEF1F4] text-sol-fundo no-underline">
            <BookOpen size={20} /><span className="flex-1 text-[15px] font-semibold">Diário da viagem</span><span className="text-sm text-sol-texto2">Fotos e notas</span><ChevronRight size={18} className="text-sol-texto2" />
          </Link>
        )}
        {temV2(profile) && chave && (
          <Link to={`/app/v2/grupo/roteiro/${encodeURIComponent(chave)}`} className="flex items-center gap-3 min-h-[52px] px-4 border-b border-[#EEF1F4] text-sol-fundo no-underline">
            <Users size={20} /><span className="flex-1 text-[15px] font-semibold">Montar em grupo</span><span className="text-sm text-sol-texto2">Convidar e votar</span><ChevronRight size={18} className="text-sol-texto2" />
          </Link>
        )}
        {urlSegura(pdfUrl) && (
          <a href={urlSegura(pdfUrl)!} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 min-h-[52px] px-4 border-b border-[#EEF1F4] text-sol-fundo no-underline">
            <Download size={20} /><span className="flex-1 text-[15px] font-semibold">Baixar o PDF do roteiro</span><ChevronRight size={18} className="text-sol-texto2" />
          </a>
        )}
        {guiaAtiva ? (
          <Link to={`/app/chat?texto=${encodeURIComponent(`Quero alterar meu roteiro de ${destino ?? "viagem"}: `)}`} className="flex items-center gap-3 min-h-[52px] px-4 text-sol-fundo no-underline">
            <Pencil size={20} /><span className="flex-1 text-[15px] font-semibold">Alterar o roteiro</span><ChevronRight size={18} className="text-sol-texto2" />
          </Link>
        ) : (
          <Link to="/app/guia/comparar" className="flex items-center gap-3 min-h-[52px] px-4 text-sol-fundo no-underline">
            <Lock size={20} /><span className="flex-1 flex flex-col"><span className="text-[15px] font-semibold">Alterar o roteiro</span><span className="text-xs text-sol-texto2">Só com a Guia · ver o que muda</span></span><ChevronRight size={18} className="text-sol-texto2" />
          </Link>
        )}
        {meu && viagemReal && viagemReal.roteiros.length > 1 && (
          podeSerPrincipal ? (
            <button type="button" onClick={async () => setPrincipalOk(await definirPrincipal(viagemReal.id, roteiroId!))} className="flex items-center gap-3 min-h-[52px] px-4 border-t border-[#EEF1F4] bg-white text-sol-fundo text-left">
              <Star size={20} /><span className="flex-1 flex flex-col"><span className="text-[15px] font-semibold">Tornar este o roteiro principal</span><span className="text-xs text-sol-texto2">Esta viagem tem {viagemReal.roteiros.length} roteiros{principalOk === false ? " · não consegui salvar, tente de novo" : ""}</span></span><ChevronRight size={18} className="text-sol-texto2" />
            </button>
          ) : (
            <span className="flex items-center gap-3 min-h-[52px] px-4 border-t border-[#EEF1F4] text-sol-fundo">
              <Star size={20} className="text-sol-mar" /><span className="flex-1 flex flex-col"><span className="text-[15px] font-semibold">Este é o roteiro principal</span><span className="text-xs text-sol-texto2">Esta viagem tem {viagemReal.roteiros.length} roteiros</span></span>
            </span>
          )
        )}
        {meu && (
          <button type="button" onClick={() => setExcluindo(true)} data-excluir-roteiro className="flex items-center gap-3 min-h-[52px] px-4 border-t border-[#EEF1F4] bg-white text-sol-sos text-left">
            <Trash2 size={20} /><span className="flex-1 text-[15px] font-semibold">Excluir este roteiro</span><ChevronRight size={18} className="text-sol-texto2" />
          </button>
        )}
      </div>
      {excluindo && roteiroId && <ExcluirRoteiro id={roteiroId} destino={destino} outros={viagemReal ? viagemReal.roteiros.length - 1 : 0} aoFechar={() => setExcluindo(false)} />}
    </>
  );
}
