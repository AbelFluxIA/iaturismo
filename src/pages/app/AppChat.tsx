import { useState, useEffect, useRef, useCallback, useMemo, createContext, useContext } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { vozPossivel } from "@/lib/voz";
import { ArrowRight, AudioLines, Camera, CreditCard, ExternalLink, FileText, Gift, Image as ImageIcon, Map as MapIcon, MapPin, Mic, Share2, Trash2 } from "lucide-react";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { semCompraNoApp } from "@/lib/loja";
import { Carregando, formatarData } from "@/components/app/ui";
import { AceiteDeIA } from "@/components/app/AceiteDeIA";
import { AVISO_DE_IA, Reportar } from "@/components/app/Reportar";
import { aquecerPosicao, posicaoAtual, posicaoParaMensagem, queryDoMapa } from "@/lib/geo";
import { CartaoDeLugar, useFotosLocaisLigadas } from "@/components/app/FotoParada";
import { DEMO_RESPOSTA_CHAT } from "@/lib/demo";
import { copiarTexto } from "@/lib/copiar";
import { situacaoDaGuia } from "@/lib/guia";
import { prepararSomDaSol, tocarSomDaSol } from "@/lib/somDaSol";

interface Message {
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
  fotoLocal?: string; // prévia da foto enquanto ela é enviada
  local?: boolean; // só nesta tela (ainda não salvo na conversa): a atualização automática não apaga
}

// Escapa o HTML antes de aplicar *negrito* e quebras de linha,
// para que nenhum texto da conversa seja interpretado como código.
function formatar(texto: string) {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    // Mensagens antigas vieram em Markdown ("**nome**", "*   item"): vira negrito e marcador, sem asterisco sobrando
    .replace(/^[ \t]*[*-][ \t]+(?=\S)/gm, "• ")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<strong>$1</strong>")
    .replace(/\n/g, "<br/>");
}

// ─── Links viram botões ───────────────────────────────────────────────────────
// A Sol manda links longos (roteiro interativo, PDF, Google Maps, pagamento).
// No app eles aparecem como botões; roteiro, mural e conta abrem dentro do app.

type Icone = "pdf" | "mapa" | "link" | "pagar" | "roteiro" | "mural" | "conta" | "indicar";
type Botao =
  | { tipo: "interno"; para: string; rotulo: string; icone: Icone }
  | { tipo: "externo"; url: string; rotulo: string; icone: Icone; lugar?: string; consulta?: string }
  | { tipo: "compartilhar"; url: string; rotulo: string; icone: Icone }
  | { tipo: "viagem"; url: string; codigo: string; rotulo: string; icone: Icone };

const URL_RE = /https?:\/\/[^\s<>"]+/g;

// Tira pontuação colada no fim do link e o ")" que fecha o texto, mas mantém
// parênteses que fazem parte do link (ex.: "(ref:ABC123)" no link de indicação).
function limparUrl(bruta: string) {
  let url = bruta.replace(/[.,;:!?]+$/, "");
  while (url.endsWith(")") && (url.match(/\(/g)?.length ?? 0) < (url.match(/\)/g)?.length ?? 0)) {
    url = url.slice(0, -1).replace(/[.,;:!?]+$/, "");
  }
  return url;
}

function classificar(url: string, lugar?: string): Botao {
  const roteiro = url.match(/\/r\/([0-9a-f-]{8,})/i);
  if (roteiro) return { tipo: "interno", para: `/app/roteiro?codigo=${roteiro[1]}`, rotulo: "Abrir o roteiro no app", icone: "roteiro" };
  // Link de UMA viagem (o que a pessoa compartilha) e o álbum dela dentro do app
  const viagem = url.match(/\/viagem\/([\w-]{16,40})/);
  if (viagem) return { tipo: "viagem", url, codigo: viagem[1], rotulo: "Compartilhar minha viagem", icone: "indicar" };
  if (/\/app\/guia\b/.test(url)) return { tipo: "interno", para: "/app/guia?renovar=1", rotulo: "Ver as opções da Guia", icone: "conta" };
  if (/\/app\/mural\b/.test(url)) return { tipo: "interno", para: "/app/mural", rotulo: "Ver meu álbum", icone: "mural" };
  if (/\/mural\/[\w-]+/.test(url)) return { tipo: "interno", para: "/app/mural", rotulo: "Ver meu álbum", icone: "mural" };
  if (/\/stats\/[\w-]+/.test(url)) return { tipo: "interno", para: "/app/creditos", rotulo: "Ver minha conta", icone: "conta" };
  if (/\.pdf(\?|$)/i.test(url) || /travel-pdfs/.test(url)) return { tipo: "externo", url, rotulo: "Baixar o PDF do roteiro", icone: "pdf" };
  if (/google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps/.test(url)) return { tipo: "externo", url, rotulo: lugar ? `Mapa: ${lugar}` : "Abrir no mapa", icone: "mapa", lugar, consulta: queryDoMapa(url)?.trim() || undefined };
  if (/abacatepay\.com/.test(url)) return { tipo: "externo", url, rotulo: "Pagar e liberar", icone: "pagar" };
  if (/wa\.me\/.*ref(%3A|:)/i.test(url)) return { tipo: "compartilhar", url, rotulo: "Compartilhar meu link de indicação", icone: "indicar" };
  let host = "link";
  try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { /* fica "link" */ }
  return { tipo: "externo", url, rotulo: `Abrir ${host}`, icone: "link" };
}

// Devolve true quando o link foi copiado (o botão avisa no próprio rótulo, sem janela de alerta)
async function compartilhar(url: string): Promise<boolean> {
  try {
    if (navigator.share) { await navigator.share({ text: "Monte seu roteiro com a Sol ☀️", url }); return false; }
  } catch { /* cancelou ou não suportado: copia */ }
  if (await copiarTexto(url)) return true;
  window.open(url, "_blank", "noopener");
  return false;
}

// "Link copiado" no rótulo do botão por alguns segundos
function useCopiado(): [boolean, () => void] {
  const [copiado, setCopiado] = useState(false);
  useEffect(() => {
    if (!copiado) return;
    const t = window.setTimeout(() => setCopiado(false), 2500);
    return () => window.clearTimeout(t);
  }, [copiado]);
  return [copiado, () => setCopiado(true)];
}

function BotaoCompartilhar({ url, rotulo, classe }: { url: string; rotulo: string; classe: string }) {
  const [copiado, avisar] = useCopiado();
  return (
    <button type="button" onClick={async () => { if (await compartilhar(url)) avisar(); }} className={`${classe} bg-white border-[1.5px] border-sol-borda text-sol-fundo`}>
      <Share2 size={18} /> <span aria-live="polite">{copiado ? "Link copiado" : rotulo}</span>
    </button>
  );
}

// Compartilhar a viagem: manda a imagem personalizada junto com o link quando o celular
// aceita arquivo; senão, só o link. A imagem é buscada antes do toque (o celular só abre
// a tela de compartilhar se for logo depois do toque). Link vencido ou desligado: o botão
// leva ao Álbum, onde a pessoa cria outro.
function BotaoViagem({ url, codigo, rotulo, classe }: { url: string; codigo: string; rotulo: string; classe: string }) {
  const navigate = useNavigate();
  const [encerrado, setEncerrado] = useState(false);
  const [copiado, avisarCopiado] = useCopiado();
  const dados = useRef<{ titulo?: string; imagem?: File }>({});

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const r = await fetch(`${API_URL}/api/app/publico/viagem/${codigo}`);
        if (!vivo) return;
        if (r.status === 410 || r.status === 404) { setEncerrado(true); return; }
        const d = r.ok ? await r.json().catch(() => null) : null;
        if (!vivo || !d) return;
        dados.current.titulo = typeof d.titulo === "string" ? d.titulo : undefined;
        if (typeof d.capa === "string" && /^https:\/\//.test(d.capa)) {
          const b = await (await fetch(d.capa)).blob();
          if (vivo && b.type.startsWith("image/")) dados.current.imagem = new File([b], "minha-viagem.jpg", { type: b.type });
        }
      } catch { /* sem internet: compartilha só o link */ }
    })();
    return () => { vivo = false; };
  }, [codigo]);

  async function tocar() {
    if (encerrado) { navigate("/app/mural"); return; }
    const { titulo, imagem } = dados.current;
    const texto = titulo ? `${titulo} ☀️` : "Minha viagem com a Sol ☀️";
    try {
      if (imagem && navigator.canShare?.({ files: [imagem] })) { await navigator.share({ files: [imagem], text: `${texto} ${url}` }); return; }
      if (navigator.share) { await navigator.share({ text: texto, url }); return; }
    } catch (e) { if ((e as Error)?.name === "AbortError") return; /* não suportado: copia */ }
    if (await copiarTexto(url)) avisarCopiado(); else window.open(url, "_blank", "noopener");
  }

  return (
    <button type="button" onClick={tocar} className={`${classe} bg-white border-[1.5px] border-sol-borda text-sol-fundo`}>
      <Share2 size={18} /> <span aria-live="polite">{copiado ? "Link da viagem copiado" : encerrado ? "Link vencido: criar outro no Álbum" : rotulo}</span>
    </button>
  );
}

// Fotos (do cliente, imagem para stories) aparecem como imagem na conversa
const IMAGEM_RE = /\.(jpe?g|png|webp|gif)(\?|$)/i;

// Nome do lugar de um link do mapa: o último nome em negrito escrito antes do link, na mesma linha
// ("*Restaurante X*: ... localização aqui: LINK"); sem isso, o que está na busca do próprio link.
// Com vários links na mesma resposta, cada botão diz de que lugar é (antes eram três "Abrir no mapa" iguais).
function nomeDoLugar(antes: string, url: string): string | undefined {
  const linha = antes.slice(antes.lastIndexOf("\n") + 1);
  const negritos = [...linha.matchAll(/\*{1,2}(\S[^*\n]{1,59}?)\*{1,2}/g)].map((m) => m[1].trim()).filter((n) => !/:$/.test(n));
  let nome = negritos.pop();
  if (!nome) {
    try { nome = new URL(url).searchParams.get("query")?.replace(/\+/g, " ").trim() || undefined; } catch { /* link curto: sem nome */ }
  }
  return nome ? (nome.length > 38 ? `${nome.slice(0, 37).trim()}…` : nome) : undefined;
}

// Frase que só apontava para o link ("Você pode ver a localização aqui:") perde o sentido quando o link vira botão
const APONTA_PARA_O_LINK = /[ \t]*(?:(?:Você pode|Voce pode|Veja|Confira|Acesse|Abra|Olha|Segue|Aqui está)[^.!?\n:]{0,60}:|(?:Localização|Mapa|Link|Como chegar)[^.!?\n:]{0,20}:)[ \t]*$/i;

function separar(conteudo: string) {
  const imagens: string[] = [];
  const botoes: Botao[] = [];
  let semLinks = "";
  let fim = 0;
  for (const m of conteudo.matchAll(URL_RE)) {
    const url = limparUrl(m[0]);
    let antes = conteudo.slice(fim, m.index);
    // Só vira <img> se for foto nossa (armazenamento do Supabase); link de fora fica como link
    if (IMAGEM_RE.test(url) && /^https:\/\/[^/]+\.supabase\.co\//i.test(url)) imagens.push(url);
    else {
      const ehMapa = /google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps/.test(url);
      botoes.push(classificar(url, ehMapa ? nomeDoLugar(semLinks + antes, url) : undefined));
      antes = antes.replace(APONTA_PARA_O_LINK, "");
    }
    semLinks += antes + m[0].slice(url.length); // devolve só a pontuação que não era do link
    fim = (m.index ?? 0) + m[0].length;
  }
  semLinks += conteudo.slice(fim);
  let texto = semLinks.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (imagens.length > 0 && texto === "📷 Foto") texto = "";
  // Dois botões de mapa sem nome ficam numerados
  const semNome = botoes.filter((b) => b.rotulo === "Abrir no mapa");
  if (semNome.length > 1) semNome.forEach((b, i) => { b.rotulo = `Abrir no mapa (${i + 1})`; });
  return { texto, imagens, botoes };
}

// Quando a imagem termina de carregar a conversa cresce: rola de novo até o fim
const RolarAoCarregar = createContext<() => void>(() => {});
// Foto de cartão de lugar: só acompanha quem já está no fim da conversa (não puxa quem subiu para reler)
const RolarSePerto = createContext<() => void>(() => {});

const ICONES = { pdf: FileText, mapa: MapPin, link: ExternalLink, pagar: CreditCard, roteiro: MapIcon, mural: ImageIcon, conta: Gift, indicar: Share2 };

// Lugares citados na resposta viram cartões (RA-SOL-12); foto em no máximo 3 por resposta (TODO-698)
const FOTOS_POR_RESPOSTA = 3;

function Botoes({ botoes: todos, cartoes = false, comFoto = false }: { botoes: Botao[]; cartoes?: boolean; comFoto?: boolean }) {
  const navigate = useNavigate();
  const { profile } = useClientAuth();
  const fotosLigadas = useFotosLocaisLigadas();
  const rolarSePerto = useContext(RolarSePerto);
  let fotos = 0;
  // App baixado da loja (D-393): sem botão de pagamento, e o link da Guia abre a Guia, não a compra
  const botoes = semCompraNoApp(profile)
    ? todos.filter((b) => b.icone !== "pagar").map((b) => (b.tipo === "interno" && b.para.startsWith("/app/guia?renovar") ? { ...b, para: "/app/guia", rotulo: "Abrir a Guia" } : b))
    : todos;
  if (botoes.length === 0) return null;
  return (
    <div className="flex flex-col gap-2 mt-2.5">
      {botoes.map((b, i) => {
        const classe = "flex items-center justify-center gap-2 min-h-[44px] px-3 rounded-xl text-sm font-bold no-underline";
        const Icone = ICONES[b.icone];
        if (b.tipo === "interno") {
          return (
            <button key={i} type="button" onClick={() => navigate(b.para)} className={`${classe} bg-sol-mar text-white`}>
              <Icone size={18} /> {b.rotulo}
            </button>
          );
        }
        if (b.tipo === "viagem") return <BotaoViagem key={i} url={b.url} codigo={b.codigo} rotulo={b.rotulo} classe={classe} />;
        if (b.tipo === "compartilhar") return <BotaoCompartilhar key={i} url={b.url} rotulo={b.rotulo} classe={classe} />;
        if (cartoes && b.icone === "mapa" && b.lugar && b.consulta) {
          const foto = comFoto && fotosLigadas && fotos < FOTOS_POR_RESPOSTA;
          if (foto) fotos++;
          return <CartaoDeLugar key={i} nome={b.lugar} consulta={b.consulta} mapa={b.url} comFoto={foto} aoCarregar={rolarSePerto} />;
        }
        const destaque = b.icone === "pagar" ? "bg-sol-sun text-sol-fundo" : "bg-white border-[1.5px] border-sol-borda text-sol-fundo";
        return (
          <a key={i} href={b.url} target="_blank" rel="noopener noreferrer" className={`${classe} ${destaque}`}>
            <Icone size={18} /> {b.rotulo}
          </a>
        );
      })}
    </div>
  );
}

function Digitando() {
  return (
    <div aria-live="polite" className="self-start flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white border border-sol-linha text-sm text-sol-texto2">
      <span className="flex gap-1">
        {[0, 150, 300].map((d) => (
          <span key={d} className="w-1.5 h-1.5 rounded-full bg-sol-sun animate-bounce" style={{ animationDelay: `${d}ms` }} />
        ))}
      </span>
      A Sol está respondendo
    </div>
  );
}


function Imagens({ urls, local }: { urls: string[]; local?: string }) {
  const rolar = useContext(RolarAoCarregar);
  const classe = "block w-[220px] max-w-full max-h-[260px] object-cover rounded-xl bg-black/5";
  if (local) {
    return <img src={local} alt="Foto enviada" onLoad={rolar} className={`${classe} opacity-80`} />;
  }
  if (urls.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      {urls.map((u) => (
        <a key={u} href={u} target="_blank" rel="noopener noreferrer" className="block">
          <img src={u} alt="Foto da conversa" onLoad={rolar} className={classe} />
        </a>
      ))}
    </div>
  );
}

// Listas longas (RA-SOL-12b): aparecem 5 itens e o resto fica atrás de "Ver mais"
const ITEM_DE_LISTA = /^[ \t]*(?:[•*-][ \t]+|\d{1,2}[.)][ \t]+)\S/;
const ITENS_VISIVEIS = 5;

function dividirLista(texto: string) {
  const linhas = texto.split("\n");
  const itens = linhas.map((l, i) => (ITEM_DE_LISTA.test(l) ? i : -1)).filter((i) => i >= 0);
  if (itens.length <= ITENS_VISIVEIS) return null;
  const corte = itens[ITENS_VISIVEIS];
  // O último item pode continuar na linha de baixo: vai até a próxima linha em branco
  let fim = itens[itens.length - 1] + 1;
  while (fim < linhas.length && linhas[fim].trim()) fim++;
  return {
    antes: linhas.slice(0, corte).join("\n").trimEnd(),
    resto: linhas.slice(corte, fim).join("\n").trim(),
    depois: linhas.slice(fim).join("\n").trim(),
    quantos: itens.length - ITENS_VISIVEIS,
  };
}

function Texto({ texto, classe = "" }: { texto: string; classe?: string }) {
  const [aberto, setAberto] = useState(false);
  const partes = useMemo(() => dividirLista(texto), [texto]);
  if (!partes) return <div className={classe} dangerouslySetInnerHTML={{ __html: formatar(texto) }} />;
  return (
    <div className={classe}>
      <div dangerouslySetInnerHTML={{ __html: formatar(partes.antes) }} />
      {aberto ? (
        <div dangerouslySetInnerHTML={{ __html: formatar(partes.resto) }} />
      ) : (
        <button type="button" onClick={() => setAberto(true)} aria-expanded={false} className="block min-h-[44px] mt-1 px-0 text-sm font-extrabold text-sol-mar underline">
          Ver mais ({partes.quantos})
        </button>
      )}
      {partes.depois && <div className="mt-2" dangerouslySetInnerHTML={{ __html: formatar(partes.depois) }} />}
    </div>
  );
}

// Foto nos cartões só nas respostas recentes: rolar a conversa antiga não gasta foto
const RECENTE_MS = 12 * 60 * 60 * 1000;

function Balao({ msg, aoReportar }: { msg: Message; aoReportar?: (texto: string) => void }) {
  const conteudo = msg.content.replace(/\[LOCALIZAÇÃO:[^\]]*\]\n?/g, "📍 Minha localização\n");
  const { texto, imagens, botoes } = separar(conteudo);
  const temImagem = imagens.length > 0 || !!msg.fotoLocal;
  if (msg.role === "user") {
    return (
      <div className={`self-end max-w-[78%] rounded-[18px_18px_4px_18px] bg-sol-mar text-white text-[15px] leading-snug [overflow-wrap:anywhere] ${temImagem && !texto ? "p-1.5" : "px-3.5 py-3"}`}>
        <Imagens urls={imagens} local={msg.fotoLocal} />
        {msg.fotoLocal && <span className="block px-2 pt-1 text-xs text-white/80">Enviando...</span>}
        {texto && <div className={temImagem ? "mt-2" : ""} dangerouslySetInnerHTML={{ __html: formatar(texto) }} />}
        {botoes.length > 0 && <Botoes botoes={botoes} />}
      </div>
    );
  }
  return (
    <div className="self-start max-w-[86%] min-w-0 px-3.5 py-3 rounded-[18px_18px_18px_4px] bg-white border border-sol-linha text-[15px] leading-snug [overflow-wrap:anywhere]">
      {texto && <Texto texto={texto} classe={temImagem ? "mb-2" : ""} />}
      <Imagens urls={imagens} />
      <Botoes botoes={botoes} cartoes comFoto={!msg.createdAt || Date.now() - new Date(msg.createdAt).getTime() < RECENTE_MS} />
      {aoReportar && texto && (
        <p className="m-0 mt-2.5 text-xs leading-snug text-sol-texto2">
          {AVISO_DE_IA}{" "}
          <button type="button" onClick={() => aoReportar(texto)} className="inline-block pt-2.5 -mt-2.5 pb-[18px] -mb-[18px] font-bold text-sol-mar underline">Reportar</button>
        </p>
      )}
    </div>
  );
}

// Resposta da Sol fora da tela da conversa (aba Guia): o mesmo balão, com os mesmos cartões de lugar
export function RespostaDaSol({ texto }: { texto: string }) {
  return <div className="flex flex-col"><Balao msg={{ role: "assistant", content: texto }} /></div>;
}

// Foto do celular reduzida antes de enviar (lado maior até 1600 px, JPEG):
// fica leve para subir pela internet móvel e continua boa no mural.
async function reduzirFoto(arquivo: File): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(arquivo);
    const escala = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * escala);
    canvas.height = Math.round(bmp.height * escala);
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
    return blob ?? arquivo;
  } catch {
    return arquivo;
  }
}

const TIPOS_AUDIO = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg;codecs=opus"];
const AUDIO_MAX_S = 120;

function tempo(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// Respostas rápidas para perguntas de sim/não da Sol (ex.: ativar a Sol Guia).
// "guia" vai direto para o bot (mesmo efeito dos botões do WhatsApp).
type Rapida = { texto: string; guia?: boolean };
function respostasRapidas(ultima?: Message): Rapida[] {
  if (!ultima || ultima.role !== "assistant") return [];
  if (/ativar a sol guia\s*\?/i.test(ultima.content)) {
    return [{ texto: "Sim, quero ativar", guia: true }, { texto: "Agora não", guia: false }];
  }
  return [];
}

// Botões prontos (RA-SOL-10): de entrada (pelo momento da pessoa) e de continuação (ligados à última resposta).
// "tela" abre uma tela do app; "local" manda a posição junto; os outros enviam o texto como mensagem.
interface BotaoPronto { texto: string; tela?: string; local?: boolean }
// Reserva para quando o servidor não manda os botões de entrada
const ENTRADA_PADRAO: BotaoPronto[] = [
  { texto: "Criar um roteiro", tela: "/app/criar" },
  { texto: "O que tem perto de mim?", local: true },
  { texto: "Está aberto agora?" },
  { texto: "Como está o tempo?", local: true },
];
const TELAS_DE_BOTAO = /^\/app\/(criar|roteiro|destinos|mural|guia|tradutor|seguranca|v2\/voos)?(\?[\w=&-]*)?$/; // v2/voos: "Abrir a tela de voos", da busca de passagens na conversa
// Nenhum botão executa pagamento, compra, cancelamento ou SOS (RA-SOL-04): o servidor já filtra; aqui é a segunda barreira
const BOTAO_PROIBIDO = /\bpag(ar|o|ue|amento)|compr(ar|a|e)\b|assin(ar|atura)|cancel|\bsos\b|\bpix\b|R\$/i;
export function botoesValidos(lista: unknown, max: number): BotaoPronto[] {
  if (!Array.isArray(lista)) return [];
  return lista
    .filter((b): b is BotaoPronto => !!b && typeof b.texto === "string" && b.texto.trim().length > 1 && b.texto.length <= 28 && !BOTAO_PROIBIDO.test(b.texto))
    .filter((b) => b.tela === undefined || (typeof b.tela === "string" && TELAS_DE_BOTAO.test(b.tela)))
    .slice(0, max);
}

const BOAS_VINDAS: Message = {
  role: "assistant",
  content: "Oi! Sou a Sol, sua assistente de viagens. ☀️\n\nPosso montar seu roteiro personalizado, tirar dúvidas sobre o destino ou te ajudar com o que precisar. Como posso ajudar?",
};

const INTERVALO_ATUALIZACAO = 5000;

// A conversa com a Sol é uma só, a mesma do WhatsApp (aba Sol). Os atalhos da aba Guia abrem esta conversa com
// a frase já no campo ("?texto="); a pessoa completa e envia.
export default function AppChat() {
  const { token, profile, isDemo } = useClientAuth();
  const [busca, setBusca] = useSearchParams();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState(() => busca.get("texto") ?? "");
  // Frase que veio pronta de outra tela e só começa o pedido ("Já visitei: "): sem completar, não é enviada
  const fraseAoAbrir = useRef((busca.get("texto") ?? "").trim());
  const navegar = useNavigate();
  // Ao abrir a conversa, o app já começa a ler a posição (só se a pessoa liberou antes; não abre pedido):
  // quando ela enviar a mensagem, a posição de agora vai junto sem esperar o GPS
  useEffect(() => { if (!isDemo) aquecerPosicao(); }, [isDemo]);
  // Aceite de IA de terceiros: sem ele, a conversa fica desligada e esta tela mostra o pedido de aceite
  const iaAceita = !!profile?.consentimentos?.ia_terceiros?.aceito;
  const precisaAceite = !!profile && !isDemo && !iaAceita;
  const [reportando, setReportando] = useState<string | null>(null);
  // Botões prontos: os de entrada valem até a primeira mensagem desta visita; os de continuação, só para a última resposta
  const [entrada, setEntrada] = useState<BotaoPronto[]>(ENTRADA_PADRAO);
  const [continuacao, setContinuacao] = useState<{ botoes: BotaoPronto[]; resposta: string } | null>(null);
  const [conversou, setConversou] = useState(false);
  const [faltaCompletar, setFaltaCompletar] = useState(false);
  useEffect(() => {
    if (busca.has("texto")) setBusca({}, { replace: true }); // texto já foi para o campo
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const logRef = useRef<HTMLDivElement>(null);
  const enviando = useRef(false);
  const fotoRef = useRef<HTMLInputElement>(null);
  const [gravando, setGravando] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const gravador = useRef<MediaRecorder | null>(null);
  const pedacos = useRef<Blob[]>([]);
  const descartar = useRef(false);

  // Rola só a área das mensagens (rolar a página inteira empurrava o campo de texto)
  const scrollToBottom = useCallback(() => {
    const el = logRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, []);

  const rolarSePerto = useCallback(() => {
    const el = logRef.current;
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 700) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, []);

  const carregarHistorico = useCallback(async () => {
    const r = await fetch(`${API_URL}/api/app/chat/historico`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) return null;
    const data = await r.json();
    const daEntrada = botoesValidos(data.entrada, 4);
    if (daEntrada.length >= 3) setEntrada((atual) => (JSON.stringify(atual) === JSON.stringify(daEntrada) ? atual : daEntrada));
    return ((data.messages ?? []) as Message[]).filter((m) => m.role === "user" || m.role === "assistant");
  }, [token]);

  useEffect(() => {
    if (!token) { setLoadingHistory(false); return; }
    if (isDemo) { setMessages([BOAS_VINDAS]); setLoadingHistory(false); return; }
    carregarHistorico()
      .then((msgs) => setMessages(msgs && msgs.length > 0 ? msgs : [BOAS_VINDAS]))
      .catch(() => setMessages([BOAS_VINDAS]))
      .finally(() => setLoadingHistory(false));
  }, [token, isDemo, carregarHistorico]);

  // Mensagens que chegam depois (links do roteiro, avisos, conversa pelo WhatsApp)
  // aparecem sozinhas: a conversa é a mesma do WhatsApp, guardada no banco.
  useEffect(() => {
    if (!token || isDemo) return;
    const id = setInterval(async () => {
      if (enviando.current || document.visibilityState !== "visible") return;
      try {
        const msgs = await carregarHistorico();
        if (!msgs || msgs.length === 0) return;
        setMessages((atual) => {
          const reais = atual.filter((m) => m !== BOAS_VINDAS && !m.local);
          // Mensagem local que já chegou ao histórico sai da lista (senão aparece em dobro)
          const jaSalva = (m: Message) => msgs.slice(-12).some((r) => r.role === m.role && r.content.slice(0, 40) === m.content.slice(0, 40));
          const locais = atual.filter((m) => m.local && !jaSalva(m));
          const igual = reais.length === msgs.length && reais[reais.length - 1]?.content === msgs[msgs.length - 1]?.content;
          return igual && locais.length === atual.filter((m) => m.local).length ? atual : [...msgs, ...locais];
        });
      } catch { /* tenta de novo no próximo ciclo */ }
    }, INTERVALO_ATUALIZACAO);
    return () => clearInterval(id);
  }, [token, isDemo, carregarHistorico]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, sending, continuacao, scrollToBottom]);

  // Som da Sol (RA-SOL-14): toca uma vez quando aparece na conversa uma mensagem da Sol que não estava nela
  // (resposta ao que a pessoa enviou ou mensagem trazida pela atualização automática). A conversa carregada ao
  // abrir a tela só marca o ponto de partida; mensagem da própria pessoa e o "A Sol está respondendo" não contam.
  const jaVistas = useRef<Map<string, number> | null>(null);
  useEffect(() => {
    if (loadingHistory) return;
    prepararSomDaSol(profile?.somDaSol);
    const agora = new Map<string, number>();
    for (const m of messages) {
      if (m.role !== "assistant" || m === BOAS_VINDAS) continue;
      const comeco = (m.content ?? "").slice(0, 40); // o mesmo "começo" que já junta a resposta local com a salva
      agora.set(comeco, (agora.get(comeco) ?? 0) + 1);
    }
    const antes = jaVistas.current;
    jaVistas.current = agora;
    // Nada da Sol antes e a pessoa ainda não enviou nada: é a conversa antiga chegando com atraso, não mensagem nova
    if (!antes || (antes.size === 0 && !conversou)) return;
    const chegou = [...agora].some(([comeco, vezes]) => vezes > (antes.get(comeco) ?? 0));
    // Gravando áudio, fica em silêncio (o som entraria na gravação)
    if (chegou && !gravador.current) tocarSomDaSol(profile?.somDaSol);
  }, [messages, loadingHistory, conversou, profile?.somDaSol]);

  // Depois de enviar: a conversa salva no banco é a fonte (tem o texto do áudio,
  // a foto já salva e todas as mensagens da Sol). Sem ela, mostra a resposta.
  async function mostrarResposta(res: Response, reply: string | null) {
    const historico = res.ok ? await carregarHistorico().catch(() => null) : null;
    const salvo = !reply || historico?.slice(-8).some((m) => m.role === "assistant" && reply.startsWith(m.content.slice(0, 40)));
    if (historico && salvo) setMessages(historico);
    else if (reply) setMessages((prev) => [...prev.filter((m) => !m.fotoLocal), { role: "assistant", content: reply, local: true }]);
  }

  function avisoNoChat(texto: string) {
    setMessages((prev) => [...prev.filter((m) => !m.fotoLocal), { role: "assistant", content: texto, local: true }]);
  }

  async function enviarFoto(arquivo: File) {
    if (sending) return;
    const foto = await reduzirFoto(arquivo);
    const previa = URL.createObjectURL(foto);
    setConversou(true);
    setContinuacao(null);
    setMessages((prev) => [...prev.filter((m) => m !== BOAS_VINDAS), { role: "user", content: "", fotoLocal: previa, local: true }]);
    setSending(true);
    enviando.current = true;
    try {
      if (isDemo) {
        await new Promise((ok) => setTimeout(ok, 700));
        setMessages((prev) => [
          ...prev.map((m) => (m.fotoLocal === previa ? { ...m, content: "📷 Foto", fotoLocal: undefined } : m)),
          { role: "assistant", content: "Foto salva 📸 Na viagem de verdade, com a Sol Guia ativa, ela entra no seu mural com um comentário meu." },
        ]);
        return;
      }
      const res = await fetch(`${API_URL}/api/app/chat/foto`, {
        method: "POST",
        headers: { "Content-Type": foto.type || "image/jpeg", Authorization: `Bearer ${token}`, "X-Sol-IA": "1" },
        body: foto,
      });
      if (res.status === 404) { avisoNoChat("O envio de fotos pelo app ainda não foi ligado. Por enquanto, mande a foto pelo WhatsApp da Sol."); return; }
      if (!res.ok) { avisoNoChat("Não consegui enviar a foto. Confira sua internet e tente de novo."); return; }
      await mostrarResposta(res, null);
    } catch {
      avisoNoChat("Não consegui enviar a foto. Confira sua internet e tente de novo.");
    } finally {
      URL.revokeObjectURL(previa);
      setSending(false);
      enviando.current = false;
    }
  }

  async function enviarAudio(audio: Blob) {
    if (audio.size < 1000) {
      avisoNoChat("O áudio saiu vazio. Toque no microfone, fale e depois toque na seta para enviar.");
      return;
    }
    setConversou(true);
    setContinuacao(null);
    setMessages((prev) => [...prev.filter((m) => m !== BOAS_VINDAS), { role: "user", content: "🎤 Áudio", local: true }]);
    setSending(true);
    enviando.current = true;
    try {
      if (isDemo) {
        await new Promise((ok) => setTimeout(ok, 700));
        setMessages((prev) => [...prev, { role: "assistant", content: DEMO_RESPOSTA_CHAT }]);
        return;
      }
      // A posição de agora vai junto (cabeçalho), como na mensagem escrita: "estou aqui na rodoviária" dito em
      // áudio era respondido com a posição da última mensagem escrita, de antes de a pessoa chegar (23/12)
      const posicao = await posicaoParaMensagem();
      const res = await fetch(`${API_URL}/api/app/chat/audio`, {
        method: "POST",
        headers: { "Content-Type": audio.type || "audio/webm", Authorization: `Bearer ${token}`, "X-Sol-IA": "1", ...(posicao ? { "X-Sol-Posicao": `${posicao.lat.toFixed(6)},${posicao.lng.toFixed(6)}` } : {}) },
        body: audio,
      });
      if (res.status === 404) { avisoNoChat("O envio de áudio pelo app ainda não foi ligado. Por enquanto, escreva a mensagem ou mande o áudio pelo WhatsApp da Sol."); return; }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { avisoNoChat("Não consegui entender o áudio. Pode gravar de novo?"); return; }
      await mostrarResposta(res, data.reply ?? null);
      const prontos = typeof data.reply === "string" ? botoesValidos(data.botoes, 3) : [];
      if (prontos.length) setContinuacao({ botoes: prontos, resposta: data.reply.slice(0, 40) });
    } catch {
      avisoNoChat("Não consegui enviar o áudio. Confira sua internet e tente de novo.");
    } finally {
      setSending(false);
      enviando.current = false;
    }
  }

  async function comecarGravacao() {
    if (sending || gravando) return;
    aquecerPosicao(); // enquanto a pessoa grava, a posição de agora fica pronta para ir junto com o áudio
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      avisoNoChat("Este celular não deixa gravar áudio pelo app. Escreva a mensagem ou mande o áudio pelo WhatsApp da Sol.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      avisoNoChat("Preciso da permissão do microfone para gravar. Libere nas configurações do celular e tente de novo.");
      return;
    }
    const tipo = TIPOS_AUDIO.find((t) => MediaRecorder.isTypeSupported?.(t));
    const rec = new MediaRecorder(stream, tipo ? { mimeType: tipo } : undefined);
    pedacos.current = [];
    descartar.current = false;
    rec.ondataavailable = (e) => { if (e.data.size > 0) pedacos.current.push(e.data); };
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      gravador.current = null;
      setGravando(false);
      if (descartar.current) return;
      // Alguns celulares (iPhone) entregam o último pedaço do áudio logo depois do "stop"
      window.setTimeout(() => {
        enviarAudio(new Blob(pedacos.current, { type: (rec.mimeType || tipo || "audio/webm").split(";")[0] }));
      }, 400);
    };
    rec.onerror = () => {
      descartar.current = true;
      stream.getTracks().forEach((t) => t.stop());
      gravador.current = null;
      setGravando(false);
      avisoNoChat("A gravação falhou neste celular. Tente de novo ou escreva a mensagem.");
    };
    rec.start(250);
    gravador.current = rec;
    setSegundos(0);
    setGravando(true);
  }

  function pararGravacao(enviar: boolean) {
    descartar.current = !enviar;
    const rec = gravador.current;
    if (rec?.state === "recording") {
      try { rec.requestData(); } catch { /* nem todo celular aceita */ }
      rec.stop();
    }
  }

  // Contador da gravação; para sozinho no limite
  useEffect(() => {
    if (!gravando) return;
    const id = setInterval(() => setSegundos((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [gravando]);
  useEffect(() => {
    if (gravando && segundos >= AUDIO_MAX_S) pararGravacao(true);
  }, [gravando, segundos]);
  // Saiu da tela gravando: descarta
  useEffect(() => () => {
    descartar.current = true;
    if (gravador.current?.state === "recording") gravador.current.stop();
  }, []);

  async function sendMessage(textoDireto?: string, guia?: boolean) {
    const text = (textoDireto ?? input).trim();
    if (!text || sending) return;
    // Atalho que só começa a frase ("Já visitei: "): sem o nome do lugar não vira mensagem
    if (!textoDireto && text.endsWith(":") && text === fraseAoAbrir.current) {
      setFaltaCompletar(true);
      document.getElementById("msg")?.focus();
      return;
    }

    if (!textoDireto) setInput("");
    setConversou(true);
    setContinuacao(null);
    setMessages((prev) => [...prev.filter((m) => m !== BOAS_VINDAS), { role: "user", content: text, local: true }]);
    setSending(true);
    enviando.current = true;

    if (isDemo) {
      setTimeout(() => {
        setMessages((prev) => [...prev, { role: "assistant", content: DEMO_RESPOSTA_CHAT }]);
        setSending(false);
        enviando.current = false;
      }, 700);
      return;
    }

    try {
      const headers = { "Content-Type": "application/json", Authorization: `Bearer ${token}` };
      let res: Response | null = null;
      if (guia !== undefined) {
        res = await fetch(`${API_URL}/api/app/guia`, { method: "POST", headers, body: JSON.stringify({ aceitar: guia }) });
        if (res.status === 404) res = null; // bot antigo: manda como mensagem comum
      }
      if (!res) {
        // A posição do celular vai junto (sem aparecer na conversa), só se a pessoa já liberou a localização:
        // a Sol responde sobre onde a pessoa ESTÁ, não sobre a cidade do último roteiro
        const posicao = /^\[LOCALIZAÇÃO:/.test(text) ? null : await posicaoParaMensagem();
        res = await fetch(`${API_URL}/api/app/chat`, { method: "POST", headers: { ...headers, "X-Sol-IA": "1" }, body: JSON.stringify({ message: text, ...(posicao ? { posicao } : {}) }) });
      }
      const data = await res.json();
      await mostrarResposta(res, data.reply ?? "Tive um problema. Tenta de novo?");
      const prontos = res.ok && typeof data.reply === "string" ? botoesValidos(data.botoes, 3) : [];
      if (prontos.length) setContinuacao({ botoes: prontos, resposta: data.reply.slice(0, 40) });
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: "Sem conexão agora. Confira sua internet e tente de novo. Em emergência, use o SOS ou ligue para o número de emergência do país onde você está.", local: true },
      ]);
    } finally {
      setSending(false);
      enviando.current = false;
    }
  }

  if (loadingHistory) return <Carregando />;

  const limiteDia = profile?.regras?.chatMensagensDia;
  // Com a Guia já ativa, os botões "ativar / agora não" não fazem sentido
  const rapidas = sending ? [] : respostasRapidas(messages[messages.length - 1]).filter((r) => r.guia === undefined || !profile?.hasCompanion);

  // Botões prontos na tela: somem enquanto a pessoa digita ou envia (RA-SOL-10d). Os de continuação só valem
  // enquanto a resposta deles é a última da conversa (outra mensagem pode chegar pelo WhatsApp).
  const ultima = messages[messages.length - 1];
  const daResposta = continuacao && ultima?.role === "assistant" && ultima.content.startsWith(continuacao.resposta) ? continuacao.botoes : [];
  const prontos: BotaoPronto[] = sending || gravando || input.trim() || rapidas.length > 0 || precisaAceite
    ? []
    : daResposta.length > 0 ? daResposta : !conversou ? entrada : [];

  async function usarPronto(b: BotaoPronto) {
    if (b.tela) { navegar(b.tela); return; }
    if (!b.local) { sendMessage(b.texto); return; }
    const c = await posicaoAtual(8000, { ligar: true });
    sendMessage(c ? `[LOCALIZAÇÃO: lat=${c.lat.toFixed(6)}, lng=${c.lng.toFixed(6)}]\n${b.texto}` : b.texto);
  }

  // Com a Guia ativa, o cabeçalho mostra até quando ela vale (o mesmo texto da aba Guia) e o caminho para estender
  const guia = profile?.guia;
  const guiaAtiva = !!profile?.hasCompanion;
  // "Guia liberada até 31/12", "Guia ativa até 20/01" ou "Guia ativa na sua viagem" (data ilegível: só "Guia ativa")
  const situacao = `Guia ${situacaoDaGuia(guia, (d) => formatarData(d) ?? "").replace(/^./, (l) => l.toLowerCase()).replace(/ até $/, "")}`;
  const liberada = !!guia?.liberadaAte && !(guia.ate && guia.ate > guia.liberadaAte);
  const podeEstender = guiaAtiva && !liberada && !semCompraNoApp(profile);

  // Pílula neutra dos atalhos e dos botões prontos
  const pilula = "min-h-[44px] px-3 rounded-full border-[1.5px] border-sol-borda bg-white text-sol-fundo text-[13px] font-bold whitespace-nowrap";
  const atalhos = (
    <nav aria-label="Atalhos da conversa" className="flex-none flex flex-wrap gap-1.5">
      {[["Para onde ir?", "/app/destinos"], ["No WhatsApp", "/app/whatsapp"]].map(([rot, para]) => (
        <button key={rot} type="button" onClick={() => navegar(para)} className={pilula}>{rot}</button>
      ))}
    </nav>
  );

  return (
    <div className="flex flex-col h-[calc(100dvh-var(--sol-topo,0px)-var(--sol-nav,88px))]">
      <header className="flex-none flex items-center gap-2.5 px-5 pt-[30px] pb-3 bg-white border-b border-sol-linha">
        <img src="/sol-mark.png" alt="" className="flex-none w-10 h-10 object-contain" />
        <div className="flex-1 min-w-0 flex flex-col">
          <h1 className="m-0 font-display font-extrabold text-[22px]">Sol</h1>
          {guiaAtiva ? (
            <span className="flex items-center gap-1.5 text-[13px] font-bold text-sol-ok">
              <span aria-hidden className="flex-none w-2 h-2 rounded-full bg-sol-ok" />{situacao}
            </span>
          ) : (
            <span className="text-[13px] font-semibold text-sol-texto2">
              Conversa no app · <Link to="/app/whatsapp" className="inline-block pt-[25px] -mt-[25px] font-semibold text-sol-mar underline">também no WhatsApp</Link>
            </span>
          )}
          {iaAceita && <button type="button" onClick={() => navegar("/app/ia")} className="self-start pt-1.5 pb-[22px] -mb-3 text-xs font-bold text-sol-mar underline">IA de terceiros: aceita · ver ou mudar</button>}
        </div>
        {guiaAtiva && podeEstender && <Link to="/app/guia?renovar=1" className="flex-none self-start flex items-center min-h-[44px] text-[13px] font-bold text-sol-mar no-underline">Estender a Guia</Link>}
      </header>

      {precisaAceite ? <><div className="flex-none px-4 pt-3.5">{atalhos}</div><AceiteDeIA aoRecusar={() => navegar("/app")} /></> : <>
      <div ref={logRef} role="log" aria-label="Conversa com a Sol" className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-2.5 px-4 py-3.5">
        {atalhos}
        <RolarAoCarregar.Provider value={scrollToBottom}>
          <RolarSePerto.Provider value={rolarSePerto}>
            {messages.map((msg, i) => <Balao key={i} msg={msg} aoReportar={msg === BOAS_VINDAS ? undefined : setReportando} />)}
          </RolarSePerto.Provider>
        </RolarAoCarregar.Provider>
        {sending && <Digitando />}
        {prontos.length > 0 && (
          <div role="group" aria-label="Sugestões para continuar a conversa" className="self-stretch flex flex-wrap gap-1.5">
            {prontos.map((b) => (
              <button
                key={b.texto}
                type="button"
                onClick={() => usarPronto(b)}
                className={`${pilula} max-w-full overflow-hidden text-ellipsis`}
              >
                {b.texto}
              </button>
            ))}
          </div>
        )}
        {rapidas.length > 0 && (
          <div className="self-start flex flex-wrap gap-1.5">
            {rapidas.map((r) => (
              <button
                key={r.texto}
                type="button"
                onClick={() => sendMessage(r.texto, r.guia)}
                className={pilula}
              >
                {r.texto}
              </button>
            ))}
          </div>
        )}
      </div>

      <input
        ref={fotoRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const arquivo = e.target.files?.[0];
          e.target.value = "";
          if (arquivo) enviarFoto(arquivo);
        }}
      />

      {gravando ? (
        <div className="flex-none flex items-center gap-2 px-3 pt-2.5 pb-6 bg-white border-t border-sol-linha">
          <button
            type="button"
            aria-label="Apagar áudio"
            onClick={() => pararGravacao(false)}
            className="flex-none w-12 h-12 rounded-full flex items-center justify-center text-sol-sos"
          >
            <Trash2 size={22} />
          </button>
          <div role="status" className="flex-1 min-w-0 flex items-center gap-2.5 min-h-[48px] px-4 rounded-3xl bg-sol-sos-claro text-sol-fundo">
            <span className="w-2.5 h-2.5 rounded-full bg-sol-sos animate-pulse" aria-hidden />
            <span className="font-extrabold tabular-nums">{tempo(segundos)}</span>
            <span className="text-sm text-sol-texto2 truncate">Gravando...</span>
          </div>
          <button
            type="button"
            aria-label="Enviar áudio"
            onClick={() => pararGravacao(true)}
            className="flex-none w-12 h-12 rounded-full bg-sol-mar text-white flex items-center justify-center active:scale-90 transition-transform"
          >
            <ArrowRight size={20} strokeWidth={2.2} />
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => { e.preventDefault(); sendMessage(); }}
          className="flex-none flex flex-wrap items-end gap-1.5 px-3 pt-2.5 pb-6 bg-white border-t border-sol-linha"
        >
          {faltaCompletar && <span role="status" className="basis-full px-1 pb-1 text-[13px] font-bold text-sol-atencao-texto">Escreva o nome do lugar depois dos dois-pontos e envie.</span>}
          {!profile?.hasCompanion && limiteDia ? (
            <span className="basis-full px-1 pb-1 text-[12px] text-sol-texto2">Texto, áudio ou foto · {limiteDia} mensagens por dia, somando app e WhatsApp.</span>
          ) : null}
          <button
            type="button"
            aria-label="Enviar foto"
            onClick={() => fotoRef.current?.click()}
            disabled={sending}
            className="flex-none w-11 h-12 rounded-full flex items-center justify-center text-sol-mar disabled:opacity-40"
          >
            <Camera size={24} />
          </button>
          <label htmlFor="msg" className="sr-only">Mensagem para a Sol</label>
          <textarea
            id="msg"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setFaltaCompletar(false);
              e.target.style.height = "auto";
              e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
            }}
            onFocus={() => aquecerPosicao()}
            placeholder="Pergunte à Sol"

            rows={1}
            disabled={sending}
            className="flex-1 min-w-0 min-h-[48px] max-h-28 resize-none px-4 py-3 rounded-3xl border-[1.5px] border-sol-borda bg-white text-[15px] text-sol-fundo placeholder-sol-texto2 focus:outline-none focus:border-sol-mar"
          />
          {input.trim() ? (
            <button
              type="submit"
              aria-label="Enviar"
              disabled={sending}
              className="flex-none w-12 h-12 rounded-full bg-sol-mar text-white flex items-center justify-center disabled:opacity-40 active:scale-90 transition-transform"
            >
              <ArrowRight size={20} strokeWidth={2.2} />
            </button>
          ) : (
            <>
            {profile?.voz && vozPossivel() && (
              <button
                type="button"
                aria-label="Conversar por voz"
                onClick={() => navegar("/app/voz?de=sol")}
                disabled={sending}
                className="flex-none w-12 h-12 rounded-full bg-sol-claro border-[1.5px] border-sol-mar text-sol-mar flex items-center justify-center disabled:opacity-40 active:scale-90 transition-transform"
              >
                <AudioLines size={22} />
              </button>
            )}
            <button
              type="button"
              aria-label="Gravar áudio"
              onClick={comecarGravacao}
              disabled={sending}
              className="flex-none w-12 h-12 rounded-full bg-sol-mar text-white flex items-center justify-center disabled:opacity-40 active:scale-90 transition-transform"
            >
              <Mic size={22} />
            </button>
            </>
          )}
        </form>
      )}
      </>}
      {reportando !== null && <Reportar alvo="resposta" referencia={{ texto: reportando, onde: "conversa com a Sol" }} fechar={() => setReportando(null)} rotuloVoltar="Voltar para a conversa" />}
    </div>
  );
}
