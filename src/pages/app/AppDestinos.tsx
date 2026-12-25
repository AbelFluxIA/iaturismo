import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { ChevronRight, CloudSun, MapPin, MessageCircle, Plus, Star } from "lucide-react";
import { Carregando, TopBar, Vazio, btnPrimario, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import { descreverTempo, geocode, previsao, type Coord, type PrevisaoDia } from "@/lib/geo";
import { useSugestoes, type SugestaoComDistancia } from "@/lib/sugestoes";
import { ImagemLugar } from "@/components/app/ImagemLugar";

// Lista "Destinos sugeridos" (o "Ver todos" de "Para onde ir", no Início): destinos recomendados pela Sol para a pessoa
const filtroBase = "flex-none inline-flex items-center min-h-[44px] px-3 rounded-full text-[13px] whitespace-nowrap";
const filtroSolto = `${filtroBase} border-[1.5px] border-sol-borda bg-white text-sol-fundo font-semibold`;
const filtroMarcado = `${filtroBase} border-2 border-sol-mar bg-sol-claro text-sol-claro-texto font-extrabold`;

export function AppDestinos() {
  const { base, lista, recomendado } = useSugestoes();
  const tipos = ["Todos", ...new Set((lista ?? []).map((d) => d.tipo))];
  const [filtro, setFiltro] = useState("Todos");

  return (
    <div className="flex flex-col">
      <TopBar title="Destinos sugeridos" step={recomendado ? "Para a sua próxima viagem" : "Sugestões gerais"} back="/app" />
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-3">
        {lista === null ? (
          <Carregando />
        ) : (
          <>
            {tipos.length > 2 && (
              <div role="group" aria-label="Filtrar por tipo" className="flex gap-1.5 overflow-x-auto no-scrollbar -mx-5 px-5">
                {tipos.map((f) => (
                  <button key={f} type="button" aria-pressed={filtro === f} onClick={() => setFiltro(f)} className={filtro === f ? filtroMarcado : filtroSolto}>
                    {f}
                  </button>
                ))}
              </div>
            )}
            {lista.filter((d) => filtro === "Todos" || d.tipo === filtro).map((d) => (
              <Link key={d.slug} to={`/app/destinos/${d.slug}`} state={{ destino: d }} className={`${cartao} flex items-center gap-2.5 min-h-[72px] py-2 pl-2 pr-1.5 text-sol-fundo no-underline`}>
                <ImagemLugar nome={d.nome} uf={d.uf} tipo={d.tipo} className="flex-none w-14 h-14 rounded-[10px]" />
                <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <span className="text-[15px] font-extrabold leading-tight [overflow-wrap:anywhere]">{d.nome}{d.uf ? ` · ${d.uf}` : ""}</span>
                  <span className="text-xs text-sol-texto2">{d.tipo}{d.km !== null ? ` · ${d.km} km` : ""}</span>
                  {d.motivo && <span className="text-xs text-sol-texto2 leading-snug line-clamp-2">{d.motivo}</span>}
                </span>
                <ChevronRight size={20} aria-hidden className="flex-none text-sol-texto2" />
              </Link>
            ))}
            <p className="m-0 text-xs leading-[1.4] text-sol-texto2">
              {recomendado
                ? `Por que estes? A Sol escolhe pelo seu perfil e pelas viagens que você já fez${base ? `, perto de ${base}` : ""}, e confere na internet que cada lugar existe. Distâncias em linha reta.`
                : "Sem conexão com a Sol agora: mostrando destinos gerais da Paraíba."}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function destinoGuardado(slug: string | undefined): SugestaoComDistancia | null {
  if (!slug) return null;
  try { const g = JSON.parse(sessionStorage.getItem(`sol_destino_${slug}`) || "null"); return g && g.slug === slug && typeof g.nome === "string" ? (g as SugestaoComDistancia) : null; } catch { return null; }
}

// Detalhe de um destino sugerido
export function AppDestino() {
  const { slug } = useParams();
  const { base, lista } = useSugestoes();
  // O cartão tocado manda o destino junto. A lista desta tela pode não ser a mesma do cartão (as sugestões mudam
  // a cada dia e o Início mostra a última lista guardada): sem isso, o cartão abria "Destino não encontrado".
  const passado = (useLocation().state as { destino?: SugestaoComDistancia } | null)?.destino;
  const d = lista?.find((x) => x.slug === slug) ?? (passado && passado.slug === slug ? passado : null) ?? destinoGuardado(slug);
  useEffect(() => { if (d && slug) { try { sessionStorage.setItem(`sol_destino_${slug}`, JSON.stringify(d)); } catch { /* ok */ } } }, [d, slug]);
  const [tempo, setTempo] = useState<PrevisaoDia[] | null>(null);
  // Destino vindo do cartão guardado não traz o ponto no mapa: procura aqui, para a previsão do tempo
  const [coordAchada, setCoordAchada] = useState<Coord | null>(null);
  const semPonto = d && !d.coord ? `${d.nome}${d.uf ? ` - ${d.uf}` : ""}` : null;
  useEffect(() => { setCoordAchada(null); if (semPonto) geocode(semPonto).then(setCoordAchada); }, [semPonto]);
  const coord = d?.coord ?? coordAchada;
  useEffect(() => { if (coord) previsao(coord, 3).then(setTempo); }, [coord?.lat, coord?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!d && lista === null) return <Carregando />;
  if (!d) {
    return (
      <div className="flex flex-col">
        <TopBar title="Destino" back="/app/destinos" />
        <div className="px-5"><Vazio icone={<MapPin size={32} />} titulo="Este destino saiu das sugestões" texto="As sugestões mudam a cada dia." />
          <Link to="/app/destinos" className={`${btnPrimario} no-underline mt-3`}>Ver os destinos de hoje</Link>
        </div>
      </div>
    );
  }
  const nomeCompleto = `${d.nome}${d.uf ? ` - ${d.uf}` : ""}`;
  return (
    <div className="flex flex-col">
      <TopBar title={d.nome} step={`Destino sugerido${d.uf ? ` · ${d.uf}` : ""}`} back="/app/destinos" />
      <div className="flex flex-col gap-3 px-5">
        <ImagemLugar nome={d.nome} uf={d.uf} tipo={d.tipo} className="h-48 rounded-2xl" icone={36} credito />
        <span className="self-start text-[13px] font-extrabold px-2.5 py-1 rounded-full bg-sol-claro text-sol-claro-texto">{d.tipo}</span>
        {d.motivo && (
          <section className={`${cartao} flex flex-col gap-1 p-4`}>
            <h2 className="m-0 text-xs font-extrabold tracking-[0.06em] uppercase text-sol-texto2">Por que a Sol sugeriu</h2>
            <p className="m-0 text-[15px] leading-snug">{d.motivo}</p>
          </section>
        )}

        <dl className={`${cartao} m-0 flex flex-col gap-2.5 p-4 text-[15px]`}>
          {d.km != null && (
            <div className="flex gap-3"><dt className="flex-none w-24 font-extrabold">Distância</dt><dd className="m-0">{d.km} km de {base ?? "você"}, em linha reta</dd></div>
          )}
          <div className="flex gap-3">
            <dt className="flex-none w-24 font-extrabold">Clima</dt>
            <dd className="m-0 flex flex-col gap-1">
              {!coord ? <span className="text-sol-texto2">Não há dados disponíveis.</span> : tempo === null ? <span className="text-sol-texto2">Buscando...</span> : tempo.map((p) => (
                <span key={p.data} className="flex items-center gap-1.5"><CloudSun size={16} className="text-sol-mar" />{formatarData(p.data, { weekday: "short", day: "2-digit" })}: {descreverTempo(p)}</span>
              ))}
              {coord && <span className="text-xs text-sol-texto2">Fonte: <a href="https://open-meteo.com" target="_blank" rel="noopener noreferrer" className="font-bold underline text-inherit">Open-Meteo (open-meteo.com)</a></span>}
            </dd>
          </div>
        </dl>

        {(d.destaques ?? []).length > 0 && (
          <>
            <h2 className="m-0 text-base font-extrabold">Destaques</h2>
            <ul className={`${cartao} m-0 p-0 list-none flex flex-col overflow-hidden`}>
              {(d.destaques ?? []).map((x) => (
                <li key={x} className="flex items-center gap-3 min-h-[48px] px-4 py-2 border-b border-[#EEF1F4] last:border-b-0 text-[15px]">
                  <Star size={16} className="flex-none text-sol-sun" fill="currentColor" />{x}
                </li>
              ))}
            </ul>
          </>
        )}

        <Link to={`/app/criar?destino=${encodeURIComponent(nomeCompleto)}`} className={`${btnPrimario} no-underline`}><Plus size={18} strokeWidth={2.4} /> Criar roteiro aqui</Link>
        <Link to={`/app/chat?texto=${encodeURIComponent(`Me conta mais sobre ${nomeCompleto}: vale a visita?`)}`} className={`${btnSecundario} no-underline`}>
          <MessageCircle size={18} /> Perguntar à Sol
        </Link>
      </div>
    </div>
  );
}
