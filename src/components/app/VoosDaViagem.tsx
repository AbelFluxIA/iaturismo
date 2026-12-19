import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, ExternalLink, MapPin, Plane } from "lucide-react";
import { useClientAuth } from "@/contexts/ClientAuthContext";
import { useViagens } from "@/contexts/ViagensContext";
import { btnSecundario, cartao, formatarData } from "@/components/app/ui";
import VooSaindo from "@/components/app/VooSaindo";
import { hojeISO } from "@/lib/roteiro";
import { urlSegura } from "@/lib/utils";
import { temV2 } from "@/lib/v2";
import {
  buscarAeroportos, buscarParaViagem, carregarMeusVoos, chegaOutroDia, conexoes, consultadoTexto, diaCurto, diaDaSemana, duracao, escalasTexto,
  guardarOrigem, hora, lerOrigem, numeroDoVoo, pedirVoos, preco, rotaAdicionarVoo, rotaDoVoo, rotuloDoSentido, rotuloLugar, sentidoDoVoo,
  type Aeroporto, type Busca, type LinkDeCompra, type Lugar, type MeusVoos, type Opcao, type ParaViagem, type Trecho, type Voo,
} from "@/lib/voos";

// V2 · VOO: cartão "Voos da viagem". Mostra os voos que a pessoa adicionou nesta viagem. Se ainda não há
// voo e a viagem é futura, a Sol já traz sozinha opções de passagem. A Sol não vende, não cobra e não emite:
// a compra é sempre no site da companhia ou da agência.
// As peças de baixo (campo de aeroporto, "Ver no site", cartão de opção, linha de voo) são usadas também
// pelas telas "Voos" (AppVoos) e "Adicionar voo" (AppVooAdicionar). No fim do arquivo, a linha do voo para o Início.

const campo = "h-12 w-full min-w-0 box-border px-3.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-base font-normal text-sol-fundo focus:outline-none focus:border-sol-mar";
// Botão dentro de um cartão de passagem (protótipo: 44 px, raio 12, contorno azul)
const btnSite = "w-full flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-xl border-[1.5px] border-sol-mar bg-white text-sol-mar text-sm font-bold active:scale-[.98] transition-transform disabled:opacity-60";
const linkTexto = "inline-flex items-center min-h-[44px] text-[13px] font-bold text-sol-mar underline";
const dataCompleta: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" };
// Link de compra: só endereço seguro (https)
const linkSeguro = (url: string | null | undefined): string | null => { const u = urlSegura(url); return u && /^https:\/\//i.test(u) ? u : null; };

// ---------- campo de aeroporto ----------

// A pessoa digita a cidade ou o aeroporto e escolhe na lista. Cada busca custa: só depois de 3 letras,
// com uma pausa de 400 ms, e nunca para o texto da opção que ela acabou de escolher.
export function EscolherAeroporto({ lado, rotulo, valor, aoEscolher, placeholder = "Cidade ou aeroporto", autoFocus }: {
  lado: "de" | "para";
  rotulo: string;
  valor: Lugar | null;
  aoEscolher: (lugar: Lugar | null) => void;
  placeholder?: string;
  autoFocus?: boolean;
}) {
  const { token } = useClientAuth();
  const [texto, setTexto] = useState(valor ? rotuloLugar(valor) : "");
  const [lista, setLista] = useState<Aeroporto[]>([]);
  const [aberto, setAberto] = useState(false);
  const [nota, setNota] = useState("");
  const escolhido = useRef<string | null>(valor ? rotuloLugar(valor) : null);
  const caixa = useRef<HTMLDivElement>(null);
  const id = useId();
  const idLista = `${id}-lista`;

  // Valor preenchido de fora (viagem, cidade guardada): o campo mostra, sem buscar
  const codigo = valor?.codigo ?? "", cidade = valor?.cidade ?? "";
  useEffect(() => {
    if (!codigo) return;
    const r = rotuloLugar({ codigo, cidade });
    escolhido.current = r;
    setTexto(r);
  }, [codigo, cidade]);

  useEffect(() => {
    const q = texto.trim();
    if (!aberto || q.length < 3 || texto === escolhido.current) { setLista([]); setNota(""); return; }
    let cancelado = false;
    const t = window.setTimeout(async () => {
      setNota("Procurando...");
      const r = await buscarAeroportos(token, q);
      if (cancelado) return;
      if (r.ok && r.dados) { setLista(r.dados); setNota(r.dados.length ? "" : "Não achei aeroporto com esse nome. Tente o nome da cidade."); }
      else { setLista([]); setNota(r.erro ?? (r.desligado ? "" : r.status === 0 ? "Sem conexão." : "Não consegui procurar agora.")); }
    }, 400);
    return () => { cancelado = true; window.clearTimeout(t); };
  }, [texto, aberto, token]);

  function escolher(a: Aeroporto) {
    const lugar = { codigo: a.codigo, cidade: a.cidade || a.nome || "" };
    const r = rotuloLugar(lugar);
    escolhido.current = r;
    setTexto(r); setLista([]); setNota(""); setAberto(false);
    aoEscolher(lugar);
  }

  return (
    <div className="flex flex-col gap-1.5 min-w-0">
      <label htmlFor={id} className="text-sm font-bold">{rotulo}</label>
      <div ref={caixa} className="relative">
        <input
          id={id}
          data-aeroporto={lado}
          className={campo}
          value={texto}
          placeholder={placeholder}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          autoFocus={autoFocus}
          role="combobox"
          aria-expanded={aberto && lista.length > 0}
          aria-controls={idLista}
          aria-autocomplete="list"
          onFocus={() => setAberto(true)}
          onBlur={(e) => { if (!caixa.current?.contains(e.relatedTarget as Node | null)) window.setTimeout(() => setAberto(false), 150); }}
          onChange={(e) => { escolhido.current = null; setTexto(e.target.value.slice(0, 60)); if (valor) aoEscolher(null); }}
        />
        {aberto && lista.length > 0 && (
          <ul id={idLista} role="listbox" aria-label="Aeroportos encontrados" className="absolute left-0 right-0 top-full z-20 m-0 mt-1 p-1 max-h-72 overflow-y-auto list-none rounded-xl bg-white border border-sol-borda shadow-lg">
            {lista.map((a) => (
              <li key={a.codigo} role="none">
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  data-aeroporto-opcao={a.codigo}
                  onMouseDown={(e) => e.preventDefault()}
                  onBlur={(e) => { if (!caixa.current?.contains(e.relatedTarget as Node | null)) setAberto(false); }}
                  onClick={() => escolher(a)}
                  className="w-full flex items-start gap-2 min-h-[44px] px-3 py-2 rounded-lg text-left text-sm text-sol-fundo hover:bg-sol-painel"
                >
                  <MapPin size={16} className="flex-none mt-0.5 text-sol-mar" aria-hidden />
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    <strong>{a.cidade || a.nome} ({a.codigo})</strong>{a.nome && a.cidade ? ` · ${a.nome}` : ""}{a.pais && a.pais !== "BR" ? ` · ${a.pais}` : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {aberto && nota && lista.length === 0 && <p role="status" className="m-0 text-xs text-sol-texto2 [overflow-wrap:anywhere]">{nota}</p>}
    </div>
  );
}

// ---------- "Ver no site" ----------

// O link de compra só é pedido quando a pessoa toca no botão. Antes de abrir o site do parceiro, a tela
// "Você vai sair da Sol" explica com quem é a compra; o site só abre no "Continuar". Nenhuma janela abre sozinha.
export function VerNoSite({ opcao, consultadoEm, viagemId }: { opcao: Opcao; consultadoEm?: string | null; viagemId?: number | null }) {
  const { token } = useClientAuth();
  const [links, setLinks] = useState<LinkDeCompra[] | null>(null);
  const [saindo, setSaindo] = useState<LinkDeCompra | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [aviso, setAviso] = useState("");
  const temVolta = !!opcao.volta;

  async function abrir() {
    if (carregando) return;
    setCarregando(true); setAviso("");
    const r = await pedirVoos<{ links: LinkDeCompra[] }>(token, "/link", { id: opcao.id });
    setCarregando(false);
    if (r.ok && r.dados && Array.isArray(r.dados.links)) {
      const bons = r.dados.links.filter((l) => l && linkSeguro(l.url));
      if (bons.length > 0) {
        setLinks(bons);
        // Um parceiro só: a explicação aparece direto. Vários: a pessoa escolhe primeiro.
        if (bons.length === 1) setSaindo(bons[0]);
      } else setAviso("Não achei o link desta passagem. Faça a busca de novo.");
    } else setAviso(r.erro ?? (r.status === 0 ? "Sem conexão." : "Não consegui pegar o link agora. Tente de novo."));
  }

  if (!links) {
    return (
      <div className="flex flex-col gap-1.5">
        <button type="button" data-ver-no-site disabled={carregando} onClick={abrir} className={btnSite}>
          <ExternalLink size={16} aria-hidden /> {carregando ? "Buscando o link..." : "Ver no site"}
        </button>
        {aviso && <p role="status" className="m-0 text-[13px] font-bold [overflow-wrap:anywhere]">{aviso}</p>}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1.5" data-links-de-compra>
      {links.length > 1 && <span className="text-xs font-extrabold text-sol-texto2">Onde comprar</span>}
      <ul className="m-0 p-0 list-none flex flex-col gap-1.5">
        {links.map((l, i) => {
          const nome = (l.parceiro ?? "").trim();
          const detalhe = [
            l.tipo === "companhia" ? "site da companhia" : l.tipo === "agencia" ? "agência" : null,
            l.tarifa,
            temVolta && Array.isArray(l.trechos) && l.trechos.length === 1 ? `só a ${l.trechos[0]}` : null,
          ].filter(Boolean).join(" · ");
          const sozinho = links.length === 1 && !detalhe;
          return (
            <li key={`${i}-${l.url}`}>
              <button type="button" data-sair-para-parceiro={nome} onClick={() => setSaindo(l)}
                aria-label={`Ver e comprar no site${nome ? ` de ${nome}` : ""} (abre fora do app)`} className={`${btnSite} ${sozinho ? "" : "!justify-start text-left"}`}>
                <span className={`min-w-0 flex flex-col ${sozinho ? "" : "flex-1"}`}>
                  <span className="[overflow-wrap:anywhere]">{nome ? `Ver no site de ${nome}` : "Ver no site"}</span>
                  {detalhe && <span className="text-xs font-normal text-sol-texto2 [overflow-wrap:anywhere]">{detalhe}</span>}
                </span>
                {!sozinho && typeof l.preco === "number" && <strong className="flex-none text-sm text-sol-fundo whitespace-nowrap">{preco(l.preco, l.moeda ?? opcao.moeda)}</strong>}
              </button>
            </li>
          );
        })}
      </ul>
      {saindo && <VooSaindo link={saindo} opcao={opcao} consultadoEm={consultadoEm} viagemId={viagemId} aoFechar={() => setSaindo(null)} />}
    </div>
  );
}

// ---------- opção de passagem ----------

function MaisUmDia({ trecho }: { trecho: { partida: string | null; chegada: string | null } }) {
  const dias = chegaOutroDia(trecho);
  if (dias <= 0) return null;
  return <span className="ml-1 text-xs font-bold text-sol-texto2 whitespace-nowrap">+{dias} {dias === 1 ? "dia" : "dias"}</span>;
}

// Linha de horários do protótipo: saída e aeroporto | duração, traço, paradas | chegada e aeroporto
function LinhaDoTrecho({ nome, rotulo, t }: { nome: "ida" | "volta"; rotulo?: string; t: Trecho }) {
  const onde = conexoes(t);
  const numeros = (t.segmentos ?? []).map(numeroDoVoo).filter(Boolean) as string[];
  const operadoras = [...new Set((t.segmentos ?? []).filter((s) => s.operadora && s.operadora !== s.companhia).map((s) => s.operadora as string))];
  const tempo = duracao(t.duracaoMin);
  return (
    <div className="flex flex-col gap-1" data-voo-trecho={nome}>
      {rotulo && (
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs">
          <span className="font-extrabold">{rotulo} · {diaDaSemana(t.partida) || diaCurto(t.partida)}</span>
          {t.companhia && <span className="min-w-0 text-sol-texto2 [overflow-wrap:anywhere]">{t.companhia}</span>}
        </div>
      )}
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
        <span className="flex flex-col">
          <strong className="text-base leading-tight">{hora(t.partida)}</strong>
          <span className="text-xs text-sol-texto2">{t.origem}</span>
        </span>
        <span className="min-w-0 flex flex-col items-center text-center text-xs text-sol-texto2">
          <span>{tempo || "\u00A0"}</span>
          <span aria-hidden className="w-full h-0.5 my-[3px] bg-sol-borda" />
          <span className="[overflow-wrap:anywhere]">{escalasTexto(t.escalas)}{t.escalas > 0 && onde.length > 0 ? ` · ${onde.join(", ")}` : ""}</span>
        </span>
        <span className="flex flex-col items-end text-right">
          <strong className="text-base leading-tight">{hora(t.chegada)}<MaisUmDia trecho={t} /></strong>
          <span className="text-xs text-sol-texto2">{t.destino}</span>
        </span>
      </div>
      {numeros.length > 0 && (
        <p className="m-0 text-xs text-sol-texto2 [overflow-wrap:anywhere]">
          {numeros.length === 1 ? "Voo" : "Voos"} {numeros.join(", ")}{operadoras.length > 0 ? ` · operado por ${operadoras.join(", ")}` : ""}
        </p>
      )}
    </div>
  );
}

/** Cartão completo de uma opção de passagem (tela "Voos"), no desenho do protótipo: companhia e preço, horários, botão do site. */
export function CartaoOpcao({ opcao, consultadoEm, viagemId }: { opcao: Opcao; consultadoEm?: string | null; viagemId?: number | null }) {
  const { ida, volta } = opcao;
  const nome = opcao.mista ? "Companhias diferentes" : ida.companhia ?? "Companhia não informada";
  return (
    <article data-voo-opcao={opcao.id} className={`${cartao} flex flex-col gap-3 p-4`}>
      <div className="flex items-start gap-2.5">
        <strong className="flex-1 min-w-0 text-[15px] leading-snug [overflow-wrap:anywhere]">{nome}</strong>
        <p className="m-0 flex-none flex flex-col items-end text-right leading-tight">
          <strong className="font-display text-[18px] font-extrabold whitespace-nowrap"><span className="text-xs font-semibold">a partir de</span> {preco(opcao.preco, opcao.moeda)}</strong>
          <span className="text-xs text-sol-texto2">{volta ? "ida e volta" : "só ida"}</span>
        </p>
      </div>
      <LinhaDoTrecho nome="ida" rotulo={volta ? "Ida" : undefined} t={ida} />
      {volta && <div className="pt-3 border-t border-sol-linha"><LinhaDoTrecho nome="volta" rotulo="Volta" t={volta} /></div>}
      {opcao.mista && <p className="m-0 text-xs text-sol-texto2">Esta opção junta companhias diferentes.</p>}
      <VerNoSite opcao={opcao} consultadoEm={consultadoEm} viagemId={viagemId} />
    </article>
  );
}

// Linha curta de uma opção, para o cartão da viagem
function LinhaOpcao({ opcao, consultadoEm, viagemId }: { opcao: Opcao; consultadoEm?: string | null; viagemId?: number | null }) {
  const { ida, volta } = opcao;
  const tempo = duracao(ida.duracaoMin);
  return (
    <li data-voo-opcao={opcao.id} className="flex flex-col gap-2 pt-3 border-t border-sol-linha first:border-t-0 first:pt-0">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          <strong className="text-[15px] leading-snug">{hora(ida.partida)} → {hora(ida.chegada)}<MaisUmDia trecho={ida} /></strong>
          <span className="text-xs text-sol-texto2 [overflow-wrap:anywhere]">
            {opcao.mista ? "Companhias diferentes" : ida.companhia ?? "Companhia não informada"} · {escalasTexto(ida.escalas)}{tempo ? ` · ${tempo}` : ""}
          </span>
          {volta && <span className="text-xs text-sol-texto2 [overflow-wrap:anywhere]">Volta {hora(volta.partida)} → {hora(volta.chegada)} · {escalasTexto(volta.escalas)}</span>}
        </div>
        <p className="m-0 flex-none flex flex-col items-end text-right leading-tight">
          <span className="text-xs text-sol-texto2">a partir de </span>
          <strong className="text-[15px] whitespace-nowrap">{preco(opcao.preco, opcao.moeda)}</strong>
          {volta && <span className="text-xs text-sol-texto2">ida e volta</span>}
        </p>
      </div>
      <VerNoSite opcao={opcao} consultadoEm={consultadoEm} viagemId={viagemId} />
    </li>
  );
}

/** As duas linhas que acompanham qualquer lista de preços. `completo` = com a frase de onde a compra é feita. */
export function AvisoDePrecos({ busca, completo = false }: { busca: Pick<Busca, "consultadoEm" | "fonte">; completo?: boolean }) {
  return (
    <div className="flex flex-col gap-1 text-xs leading-snug text-sol-texto2" data-voo-aviso-precos>
      <p className="m-0 [overflow-wrap:anywhere]">{consultadoTexto(busca.consultadoEm)} · preços da {busca.fonte || "fonte de voos"}. Podem mudar; o valor final aparece no site da companhia.</p>
      <p className="m-0">A Sol não vende, não cobra e não emite passagem.{completo ? " A compra é feita no site da companhia ou da agência." : ""}</p>
    </div>
  );
}

// ---------- voo guardado ----------

/** Linha de um voo guardado. Abre a tela "Voo da viagem", onde ficam os horários e o "Remover voo". */
export function LinhaVooSalvo({ voo, viagem, sentido = null }: { voo: Voo; viagem?: string | null; sentido?: "ida" | "volta" | null }) {
  const sai = hora(voo.partida), chega = hora(voo.chegada);
  return (
    <li data-voo-salvo={voo.id} className="border-t border-sol-linha first:border-t-0">
      <Link to={rotaDoVoo(voo.id)} data-abrir-voo={voo.id} className="flex items-start gap-3 px-4 py-3 text-sol-fundo no-underline">
        <Plane size={18} className="flex-none mt-0.5 text-sol-mar" aria-hidden />
        <span className="flex-1 min-w-0 flex flex-col gap-0.5">
          {sentido && <span className="text-xs font-extrabold text-sol-texto2">{rotuloDoSentido(sentido)}</span>}
          <strong className="text-[15px] leading-snug [overflow-wrap:anywhere]">{voo.companhiaNome ? `${voo.companhiaNome} · ` : ""}{voo.companhia} {voo.numero}</strong>
          <span className="text-sm [overflow-wrap:anywhere]">{formatarData(voo.data, dataCompleta) ?? voo.data} · {voo.origem} → {voo.destino}</span>
          {(sai || chega) && (
            <span className="text-sm">
              {sai ? `Sai ${sai}` : ""}{sai && chega ? " · " : ""}{chega ? `${sai ? "chega" : "Chega"} ${chega}` : ""}{sai && chega && <MaisUmDia trecho={voo} />}
            </span>
          )}
          <span className="text-xs text-sol-texto2">{voo.fonte === "ignav" ? "horário conferido na Ignav" : sai || chega ? "horário informado por você" : "horário não informado"}</span>
          {viagem && <span className="text-xs text-sol-texto2 [overflow-wrap:anywhere]">Viagem: {viagem}</span>}
        </span>
        <ChevronRight size={18} className="flex-none self-center text-sol-texto2" aria-hidden />
      </Link>
    </li>
  );
}

// ---------- cartão da viagem ----------

export default function VoosDaViagem({ viagemId, destino, chegada, saida }: { viagemId: number; destino: string; chegada: string; saida: string }) {
  const { token, profile } = useClientAuth();
  const v2 = temV2(profile);
  const [meus, setMeus] = useState<MeusVoos | null>(null);
  const [origem, setOrigem] = useState<Lugar | null>(() => lerOrigem());
  const [sugestao, setSugestao] = useState<ParaViagem | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [avisoBusca, setAvisoBusca] = useState("");
  const [trocando, setTrocando] = useState(false);

  // Voos guardados: uma vez por conta. O pedido repetido pelo React em desenvolvimento vira um só (lib/voos).
  useEffect(() => {
    setMeus(null);
    if (!v2 || !token) return;
    let cancelado = false;
    void carregarMeusVoos(token).then((r) => { if (!cancelado && r.ok && r.dados && Array.isArray(r.dados.voos)) setMeus(r.dados); });
    return () => { cancelado = true; };
  }, [v2, token]);

  const hoje = hojeISO();
  const diaIda = (chegada ?? "").slice(0, 10), diaVolta = (saida ?? "").slice(0, 10);
  const daViagem = meus ? meus.voos.filter((v) => v.viagemId === viagemId) : [];
  const futura = !!diaIda && diaIda >= hoje;
  const encerrada = !!(diaVolta || diaIda) && (diaVolta || diaIda) < hoje;
  // Regra do produto: viagem futura sem voo → a Sol já traz passagens sozinha
  const podeSugerir = !!meus && meus.ligado && meus.podeBuscar && daViagem.length === 0 && futura;
  const codigoOrigem = origem?.codigo ?? "";

  useEffect(() => {
    setSugestao(null); setAvisoBusca("");
    if (!podeSugerir || !token) { setBuscando(false); return; }
    let cancelado = false;
    setBuscando(true);
    void buscarParaViagem(token, viagemId, codigoOrigem || null).then((r) => {
      if (cancelado) return;
      setBuscando(false);
      if (r.ok && r.dados) setSugestao(r.dados);
      // Conta que não pode buscar ou buscas demais: o servidor explica. Qualquer outra falha: nada aparece.
      else if (r.erro && (r.status === 403 || r.status === 429)) setAvisoBusca(r.erro);
    });
    return () => { cancelado = true; };
  }, [podeSugerir, token, viagemId, codigoOrigem]);

  if (!v2 || !meus) return null;
  if (daViagem.length === 0 && encerrada) return null;

  function escolherOrigem(lugar: Lugar | null) {
    if (!lugar) return;
    guardarOrigem(lugar);
    setOrigem(lugar); setTrocando(false);
  }

  const telaVoos = `/app/v2/voos?viagem=${viagemId}`;
  const viagem = { chegada, saida };
  const casa = origem?.codigo ?? meus.origemPadrao?.codigo ?? null;
  const s = podeSugerir ? sugestao : null;
  const podeTrocar = !!s && (s.estado === "ok" || s.estado === "mesma-cidade");

  return (
    <section data-voos-da-viagem aria-label="Voos da viagem" className={`${cartao} flex flex-col gap-3 p-4`}>
      <h2 className="m-0 flex items-center gap-2 text-[15px] font-extrabold"><Plane size={18} aria-hidden /> Voos da viagem</h2>

      {daViagem.length > 0 && (
        <ul className="m-0 -mx-4 p-0 list-none flex flex-col">
          {daViagem.map((v) => <LinhaVooSalvo key={v.id} voo={v} sentido={sentidoDoVoo(v, viagem, daViagem, casa)} />)}
        </ul>
      )}

      {podeSugerir && buscando && (
        <p role="status" className="m-0 flex items-center gap-2 text-sm text-sol-texto2">
          <span className="flex-none inline-block h-4 w-4 animate-spin rounded-full border-b-2 border-sol-mar" aria-hidden /> Buscando passagens para esta viagem...
        </p>
      )}
      {podeSugerir && !buscando && avisoBusca && <p role="status" className="m-0 text-[13px] text-sol-texto2 [overflow-wrap:anywhere]">{avisoBusca}</p>}

      {s?.estado === "ok" && (
        <div className="flex flex-col gap-3" data-voos-sugestoes>
          <div className="flex flex-col gap-0.5">
            <h3 className="m-0 text-sm font-extrabold">Passagens para esta viagem</h3>
            <p className="m-0 text-[13px] text-sol-texto2 [overflow-wrap:anywhere]">
              De {s.origem?.cidade || s.origem?.codigo} para {s.destino?.cidade || s.destino?.codigo} · ida {diaCurto(s.ida)}{s.volta ? `, volta ${diaCurto(s.volta)}` : ""}
            </p>
          </div>
          {s.opcoes.length === 0 ? (
            <p className="m-0 text-sm text-sol-texto2">Não achei passagem para estas datas agora.</p>
          ) : (
            <>
              <ul className="m-0 p-0 list-none flex flex-col gap-3">
                {s.opcoes.slice(0, 3).map((o) => <LinhaOpcao key={o.id} opcao={o} consultadoEm={s.consultadoEm} viagemId={viagemId} />)}
              </ul>
              <AvisoDePrecos busca={s} />
            </>
          )}
          <Link to={telaVoos} data-ver-todas className={`${btnSecundario} !text-sm no-underline`}>{s.opcoes.length === 0 ? "Buscar com outras datas" : "Ver todas as opções"}</Link>
        </div>
      )}

      {s?.estado === "sem-origem" && (
        <div className="flex flex-col gap-2" data-voos-sem-origem>
          <h3 className="m-0 text-sm font-extrabold">De onde você sai?</h3>
          <p className="m-0 text-[13px] text-sol-texto2 [overflow-wrap:anywhere]">Diga a cidade de saída e eu busco passagens para {s.destino?.cidade || destino || "esta viagem"}.</p>
          <EscolherAeroporto lado="de" rotulo="Cidade de saída" valor={null} aoEscolher={escolherOrigem} />
        </div>
      )}

      {s?.estado === "sem-aeroporto" && (
        <div className="flex flex-col gap-1" data-voos-sem-aeroporto>
          <p className="m-0 text-sm text-sol-texto2">Não achei aeroporto para este destino.</p>
          <Link to={telaVoos} className={`${linkTexto} self-start`}>Buscar passagem</Link>
        </div>
      )}

      {s?.estado === "mesma-cidade" && !trocando && <p className="m-0 text-[13px] text-sol-texto2">A sua cidade de saída é a mesma do destino.</p>}

      {daViagem.length === 0 && !podeSugerir && <p className="m-0 text-sm text-sol-texto2">Você ainda não adicionou voo nesta viagem.</p>}

      {podeTrocar && trocando && (
        <div className="flex flex-col gap-1" data-voos-trocar-origem>
          <EscolherAeroporto lado="de" rotulo="Nova cidade de saída" valor={null} aoEscolher={escolherOrigem} autoFocus />
          <button type="button" onClick={() => setTrocando(false)} className={`${linkTexto} self-start !text-sol-texto2`}>Cancelar</button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-0">
        <Link to={rotaAdicionarVoo({ viagemId })} data-link-adicionar-voo className={linkTexto}>Adicionar meu voo</Link>
        {podeTrocar && !trocando && <button type="button" data-trocar-origem onClick={() => setTrocando(true)} className={linkTexto}>Trocar a cidade de saída</button>}
      </div>
    </section>
  );
}

// ---------- linha do voo no Início ----------

/**
 * Linha para o cartão escuro da viagem no Início: "Voo de volta · seg 05/10, 23:10 · JPA → GRU".
 * Mostra o próximo voo guardado da viagem (ou o último, se todos já passaram) e abre a tela "Voo da viagem".
 * Não aparece enquanto carrega nem quando a viagem não tem voo. Usa a lista de voos já pedida (lib/voos).
 */
export function VooNoInicio({ viagemId }: { viagemId: number | null | undefined }) {
  const { token, profile } = useClientAuth();
  const { viagensReais } = useViagens();
  const v2 = temV2(profile);
  const [meus, setMeus] = useState<MeusVoos | null>(null);

  useEffect(() => {
    setMeus(null);
    if (!v2 || !token || !viagemId) return;
    let cancelado = false;
    void carregarMeusVoos(token).then((r) => { if (!cancelado && r.ok && r.dados && Array.isArray(r.dados.voos)) setMeus(r.dados); });
    return () => { cancelado = true; };
  }, [v2, token, viagemId]);

  if (!v2 || !meus || !viagemId) return null;
  const daViagem = meus.voos.filter((v) => v.viagemId === viagemId);
  if (daViagem.length === 0) return null;
  const hoje = hojeISO();
  const voo = daViagem.find((v) => v.data >= hoje) ?? daViagem[daViagem.length - 1];
  const viagem = viagensReais.find((v) => v.id === viagemId) ?? null;
  const rotulo = rotuloDoSentido(sentidoDoVoo(voo, viagem, daViagem, lerOrigem()?.codigo ?? meus.origemPadrao?.codigo ?? null));
  const sai = hora(voo.partida);
  const quando = `${diaDaSemana(voo.data) || voo.data}${sai ? `, ${sai}` : ""}`;
  return (
    <Link to={rotaDoVoo(voo.id)} data-voo-no-inicio={voo.id} aria-label={`${rotulo}, ${quando}, de ${voo.origem} para ${voo.destino}. Abrir o voo`}
      className="flex items-center gap-2 h-11 px-3 rounded-xl bg-sol-fundo-2 text-white text-[13px] no-underline">
      <Plane size={16} className="flex-none" aria-hidden />
      <span className="flex-1 min-w-0 truncate"><strong>{rotulo}</strong> · {quando} · {voo.origem} → {voo.destino}</span>
      <ChevronRight size={16} className="flex-none" aria-hidden />
    </Link>
  );
}
