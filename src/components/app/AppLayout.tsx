import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Navigate, Outlet, Link, useLocation, useNavigate } from "react-router-dom";
import { useClientAuth } from "@/contexts/ClientAuthContext";
import LembretesDaViagem from "@/components/app/LembretesDaViagem";
import { WidgetDaSol } from "@/pages/app/AppWidget";
import { ViagensProvider, useViagens } from "@/contexts/ViagensContext";
import { RastreioViagem } from "@/lib/localizacao";
import CentralBugs from "@/components/app/CentralBugs";
import { aquecerPaisAtual } from "@/lib/paisAtual";
import { Calendar, Check, Compass, Home, Map, Plus, X, type LucideIcon } from "lucide-react";

// A pergunta de localização na entrada só aparece uma vez por aparelho
function jaPediuLocalizacao() {
  try {
    if (localStorage.getItem("sol_pediu_localizacao") === "1") return true;
    localStorage.setItem("sol_pediu_localizacao", "1");
  } catch { return true; }
  return false;
}

// Barra (RA-NAV-01): Início · Roteiros · [Hoje ou Criar roteiro] · Guia · Sol.
// O Tradutor abre pelo Início e pela conversa da Guia; o SOS fica no cabeçalho
// do Início; o Perfil abre pelo avatar.

interface Aba {
  to: string;
  label: string;
  Icon?: LucideIcon;
  imagem?: string;
  ativa: (caminho: string, busca: URLSearchParams) => boolean;
}

const temViagemAberta = (busca: URLSearchParams) => busca.has("id") || busca.has("codigo");

// Layout por largura de tela (RA-NAV-08): celular até 480 px, centralizado em janela mais larga; de 720 a 1023 px,
// coluna de até 680 px; a partir de 1024 px, menu lateral fixo e conteúdo de até 760 px; telas de painel em 2 colunas
// a partir de 1200 px, com até 1120 px. Nada estica de borda a borda; o fundo areia aparece em volta.
const LARGURA_COLUNA = "max-w-[480px] min-[720px]:max-w-[680px]";
const TELAS_DE_PAINEL = /^\/app(\/(perfil|roteiro|seguranca|mural|creditos))?$/;

const ESQUERDA: Aba[] = [
  { to: "/app", label: "Início", Icon: Home, ativa: (c) => c === "/app" || c.startsWith("/app/destinos") || c.startsWith("/app/v2/voo") || c.startsWith("/app/perfil") || c.startsWith("/app/seguranca") || c === "/app/tradutor" || c.startsWith("/app/v2/codigo") || c.startsWith("/app/v2/criador") || c.startsWith("/app/v2/padroes") || c.startsWith("/app/v2/widget") },
  {
    to: "/app/roteiro",
    label: "Roteiros",
    Icon: Map,
    ativa: (c, b) => (c === "/app/roteiro" && !temViagemAberta(b)) || c === "/app/mural"
      || /^\/app\/v2\/(diario|grupo|dicas|publico|video|enviar)/.test(c)
      || c === "/app/v2" || c === "/app/v2/", // índice da V2, "Roteiros publicados" e "Publicar roteiro" (?tela=)
  },
];
const GUIA: Aba = { to: "/app/guia", label: "Guia", Icon: Compass, ativa: (c) => c.startsWith("/app/guia") };
// A aba Sol é a conversa com a Sol, a mesma do WhatsApp; a aba Guia tem os atalhos, os números e as funcionalidades da viagem
const SOL: Aba = { to: "/app/chat", label: "Sol", imagem: "/sol-mark.png", ativa: (c) => c === "/app/chat" || c === "/app/whatsapp" };

function ItemAba({ aba, ativo, marcador, rotulo }: { aba: Aba; ativo: boolean; marcador?: "sim" | "nao"; rotulo?: string }) {
  return (
    <Link
      to={aba.to}
      aria-current={ativo ? "page" : undefined}
      aria-label={rotulo}
      className={`flex flex-col items-center justify-center gap-1 min-h-[52px] text-xs no-underline ${
        ativo ? "text-sol-fundo font-extrabold" : "text-[#44565D] font-semibold"
      }`}
    >
      <span className={`relative flex px-3 py-[3px] rounded-full ${ativo ? "bg-sol-sun" : "bg-transparent"}`}>
        {aba.imagem ? <img src={aba.imagem} alt="" className="w-[22px] h-[22px] object-contain" /> : aba.Icon && <aba.Icon size={22} strokeWidth={1.9} />}
        {marcador && (
          <span className={`absolute -top-[3px] right-1 w-[15px] h-[15px] rounded-full flex items-center justify-center text-white border-[1.5px] border-white ${marcador === "sim" ? "bg-sol-ok" : "bg-[#8A9599]"}`}>
            {marcador === "sim" ? <Check size={9} strokeWidth={4} /> : <X size={8} strokeWidth={4} />}
          </span>
        )}
      </span>
      {aba.label}
    </Link>
  );
}

function BarraAbas({ navRef }: { navRef: React.RefObject<HTMLElement> }) {
  const { pathname, search } = useLocation();
  const caminho = pathname.replace(/\/+$/, "") || "/app";
  const busca = new URLSearchParams(search);
  const { viagens, atual } = useViagens();
  const { profile } = useClientAuth();
  const guiaAtiva = !!profile?.hasCompanion;
  // Sem viagem em andamento ou próxima, o botão do meio cria um roteiro
  const criar = viagens !== null && !atual;
  const centroAtivo = caminho.startsWith("/app/criar") || caminho.startsWith("/app/v2/importar") || caminho.startsWith("/app/hoje")
    || (caminho.startsWith("/app/roteiro") && (temViagemAberta(busca) || caminho !== "/app/roteiro"));

  return (
    <nav
      ref={navRef}
      aria-label="Navegação principal"
      className={`fixed bottom-0 left-1/2 -translate-x-1/2 w-full ${LARGURA_COLUNA} z-50 grid grid-cols-5 items-end bg-white border-t border-sol-linha min-[481px]:border-x rounded-t-[20px] shadow-[0_-6px_20px_rgba(14,47,69,0.10)] px-1 pt-[5px] pb-[max(20px,env(safe-area-inset-bottom))] min-[1024px]:hidden`}
    >
      {ESQUERDA.map((a) => <ItemAba key={a.to} aba={a} ativo={a.ativa(caminho, busca)} rotulo={a.to === "/app/roteiro" ? "Meus roteiros" : undefined} />)}
      <Link
        to={criar ? "/app/criar" : "/app/hoje"}
        aria-label={criar ? "Criar roteiro" : "Abrir o roteiro de hoje"}
        aria-current={centroAtivo ? "page" : undefined}
        className="flex flex-col items-center justify-end gap-[3px] min-h-[52px] text-xs font-extrabold text-sol-fundo no-underline whitespace-nowrap"
      >
        <span
          className={`-mt-[22px] w-[58px] h-[58px] rounded-full bg-sol-fundo text-sol-sun flex items-center justify-center shadow-[0_4px_14px_rgba(14,47,69,0.35)] border-[3px] ${
            centroAtivo ? "border-sol-sun" : "border-white"
          }`}
        >
          {criar ? (
            <Plus size={28} strokeWidth={2.6} />
          ) : (
            <span className="relative flex">
              <Calendar size={28} strokeWidth={2} />
              <span className="absolute inset-x-0 bottom-[3px] text-center text-[8px] font-extrabold leading-none">{String(new Date().getDate()).padStart(2, "0")}</span>
            </span>
          )}
        </span>
        {criar ? "Criar roteiro" : "Hoje"}
      </Link>
      <ItemAba aba={GUIA} ativo={GUIA.ativa(caminho, busca)} marcador={guiaAtiva ? "sim" : "nao"} rotulo={guiaAtiva ? "Guia ao vivo: ativa" : "Guia: não ativa"} />
      <ItemAba aba={SOL} ativo={SOL.ativa(caminho, busca)} rotulo="Sol: conversa com a Sol" />
    </nav>
  );
}

// Menu lateral fixo do computador (RA-NAV-08): logo, botão principal (Hoje ou Criar roteiro), Início, Roteiros, Guia e Sol.
// Só existe a partir de 1024 px de largura; abaixo disso vale a barra de abas.
function MenuLateral() {
  const { pathname, search } = useLocation();
  const caminho = pathname.replace(/\/+$/, "") || "/app";
  const busca = new URLSearchParams(search);
  const { viagens, atual } = useViagens();
  const { profile } = useClientAuth();
  const guiaAtiva = !!profile?.hasCompanion;
  const criar = viagens !== null && !atual;
  const centroAtivo = caminho.startsWith("/app/criar") || caminho.startsWith("/app/v2/importar") || caminho.startsWith("/app/hoje")
    || (caminho.startsWith("/app/roteiro") && (temViagemAberta(busca) || caminho !== "/app/roteiro"));
  const itens: { aba: Aba; rotulo?: string; nota?: string }[] = [
    ...ESQUERDA.map((aba) => ({ aba })),
    { aba: GUIA, rotulo: guiaAtiva ? "Guia ao vivo: ativa" : "Guia: não ativa", nota: guiaAtiva ? "ativa" : undefined },
    { aba: SOL, rotulo: "Sol: conversa com a Sol" },
  ];
  return (
    <nav
      data-menu-lateral
      aria-label="Menu principal"
      className="hidden min-[1024px]:flex fixed left-0 top-0 bottom-0 z-50 w-[248px] flex-col gap-1.5 px-4 py-6 bg-white border-r border-sol-linha overflow-y-auto"
    >
      <Link to="/app" aria-label="Sol, início" className="flex items-center gap-2.5 px-2 pb-4 no-underline text-sol-fundo">
        <img src="/sol-mark.png" alt="" className="w-10 h-10 object-contain" />
        <span className="font-display font-extrabold text-[24px] leading-none">Sol</span>
      </Link>
      <Link
        to={criar ? "/app/criar" : "/app/hoje"}
        aria-label={criar ? "Criar roteiro" : "Abrir o roteiro de hoje"}
        aria-current={centroAtivo ? "page" : undefined}
        className={`flex items-center justify-center gap-2 min-h-[52px] mb-3 px-4 rounded-2xl bg-sol-fundo text-white text-[15px] font-extrabold no-underline border-[3px] ${centroAtivo ? "border-sol-sun" : "border-sol-fundo"}`}
      >
        {criar ? <Plus size={20} strokeWidth={2.4} className="text-sol-sun" /> : <Calendar size={20} strokeWidth={2} className="text-sol-sun" />}
        {criar ? "Criar roteiro" : "Hoje"}
      </Link>
      {itens.map(({ aba, rotulo, nota }) => {
        const ativo = aba.ativa(caminho, busca);
        return (
          <Link
            key={aba.to}
            to={aba.to}
            aria-current={ativo ? "page" : undefined}
            aria-label={rotulo}
            className={`flex items-center gap-3 min-h-[48px] px-3 rounded-xl text-[15px] no-underline ${ativo ? "bg-sol-sun text-sol-fundo font-extrabold" : "text-[#44565D] font-semibold hover:bg-sol-areia"}`}
          >
            {aba.imagem ? <img src={aba.imagem} alt="" className="w-[22px] h-[22px] object-contain" /> : aba.Icon && <aba.Icon size={22} strokeWidth={1.9} />}
            <span className="flex-1">{aba.label}</span>
            {nota && <span className="px-2 py-0.5 rounded-full bg-sol-ok text-white text-xs font-bold">{nota}</span>}
          </Link>
        );
      })}
    </nav>
  );
}

// O servidor ou a internet falharam ao carregar os roteiros: avisa e deixa tentar de novo (a lista vazia parecia "sumiu tudo")
function SemLigacao() {
  const { falhou, recarregar } = useViagens();
  if (!falhou) return null;
  return (
    <div role="alert" data-sem-ligacao className="mx-5 mt-4 flex flex-col gap-2 px-3.5 py-3 rounded-[14px] border border-sol-atencao-borda bg-sol-atencao text-sm leading-snug text-sol-fundo">
      <span><strong>Não consegui falar com a Sol agora.</strong> Seus roteiros continuam guardados. Estou tentando de novo.</span>
      <button type="button" onClick={() => void recarregar()} className="self-start min-h-[40px] px-4 rounded-xl bg-sol-fundo text-white font-bold">Tentar agora</button>
    </div>
  );
}

export default function AppLayout() {
  const { pathname, search } = useLocation();
  const caminho = pathname.replace(/\/+$/, "") || "/app";
  const { isDemo, logout, profile } = useClientAuth();
  const navigate = useNavigate();
  // A conversa ocupa a altura exata da tela (aba Sol e aba Guia com a Guia ativa)
  const telaCheia = caminho === "/app/chat";
  // A tela da Guia (Guia ativa) também é de painel; a oferta da Guia, não
  const painel = TELAS_DE_PAINEL.test(caminho) || (caminho === "/app/guia" && !!profile?.hasCompanion && !search.includes("renovar=1"));

  // Altura real da faixa de demonstração e da barra de abas (variam por aparelho)
  const faixaRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const [medidas, setMedidas] = useState({ topo: 0, nav: 88 });
  useEffect(() => {
    const medir = () => setMedidas({
      topo: faixaRef.current?.offsetHeight ?? 0,
      nav: navRef.current?.offsetHeight ?? 88,
    });
    medir();
    const obs = new ResizeObserver(medir);
    if (faixaRef.current) obs.observe(faixaRef.current);
    if (navRef.current) obs.observe(navRef.current);
    return () => obs.disconnect();
  }, [isDemo]);
  // País onde a pessoa está, guardado no aparelho ao abrir o app (só se a localização já foi liberada; não abre pedido):
  // assim o SOS mostra os números do país certo mesmo sem internet (RA-SEG-05)
  useEffect(() => { if (!isDemo) void aquecerPaisAtual(); }, [isDemo]);
  // Toque numa notificação com o app já aberto: o service worker manda a tela a abrir (sempre dentro de /app)
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const ouvir = (e: MessageEvent) => {
      const link = e.data?.solAbrir;
      if (typeof link === "string" && link.startsWith("/app")) navigate(link);
    };
    navigator.serviceWorker.addEventListener("message", ouvir);
    return () => navigator.serviceWorker.removeEventListener("message", ouvir);
  }, [navigate]);
  // Espaço no fim de toda tela que rola (RA-NAV-01): a altura REAL da barra neste aparelho (já com a área segura
  // de baixo) + o quanto o botão do meio sobe acima da faixa (22 px) + uma folga. Antes eram só 16 px além da
  // faixa, e o último botão do meio da tela ficava encostado/atrás do círculo (relato de 23/12).
  const variaveis = { "--sol-topo": `${medidas.topo}px`, "--sol-nav": `${medidas.nav}px`, "--sol-rodape": `${medidas.nav + 38}px` } as CSSProperties;

  // Cadastro em etapas ainda não concluído (o perfil do bot novo traz "cadastro")
  // (Segurança/SOS fica liberada mesmo sem concluir: é o que a conta restrita de menor pode usar)
  if (!isDemo && profile?.cadastro && !profile.cadastro.concluidoEm && !location.pathname.startsWith("/app/seguranca")) return <Navigate to="/app/cadastro" replace />;

  // Quem já tinha cadastro antes da pergunta de localização existir: pergunta uma vez na entrada
  if (!isDemo && profile?.cadastro?.concluidoEm && profile.consentimentos && !profile.consentimentos.localizacao_viagem && !location.pathname.startsWith("/app/localizacao") && !jaPediuLocalizacao()) {
    return <Navigate to="/app/localizacao?primeira=1" replace state={{ de: `${location.pathname}${location.search}` }} />;
  }

  return (
    <ViagensProvider>
      <div style={variaveis} className="min-h-screen bg-sol-areia font-corpo text-sol-fundo min-[1024px]:pl-[248px]">
        <MenuLateral />
        <div data-coluna={painel ? "painel" : "simples"} className={`relative mx-auto flex flex-col min-h-screen w-full ${LARGURA_COLUNA} min-[1024px]:max-w-[760px] ${painel ? "min-[1200px]:max-w-[1120px]" : ""}`}>
        {isDemo && (
          <div ref={faixaRef} role="status" className="sticky top-0 z-40 flex items-center gap-2 px-4 py-2 bg-sol-creme text-sol-creme-texto text-[13px]">
            <span className="flex-1"><strong>Modo demonstração</strong> · viagem de exemplo, nada é salvo</span>
            <button
              type="button"
              onClick={() => { logout(); navigate("/app/entrar", { replace: true }); }}
              className="flex-none min-h-[44px] px-3 rounded-lg bg-white font-bold text-sol-fundo"
            >
              Entrar de verdade
            </button>
          </div>
        )}
        <main className={telaCheia ? "flex-1" : "flex-1 pb-[var(--sol-rodape)]"}>
          <SemLigacao />
          <Outlet />
        </main>
        </div>
        <CentralBugs />
        <RastreioViagem />
        <LembretesDaViagem />
        <WidgetDaSol />
        <BarraAbas navRef={navRef} />
      </div>
    </ViagensProvider>
  );
}
