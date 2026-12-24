import { lazy, Suspense, useRef } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider, createBrowserRouter, ScrollRestoration, Outlet, Navigate, useLocation, useParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import NotFound from "./pages/NotFound";
import AdminDashboard from "./pages/AdminDashboard";
import MuralGallery from "./pages/MuralGallery";
import ViagemCompartilhada from "./pages/ViagemCompartilhada";
import ItineraryPage from "./pages/ItineraryPage";
import Login from "./pages/Login";
import { InstallPWAButton } from "@/components/InstallPWAButton";
import AppIA from "@/pages/app/AppIA";
import AppV2 from "@/pages/app/AppV2";
import RoteiroPublico from "./pages/RoteiroPublico";
import DiarioPublico from "./pages/DiarioPublico";
import GrupoPublico from "./pages/GrupoPublico";
import LinkPrivadoPublico from "./pages/LinkPrivadoPublico";
import AppEnviarRoteiro from "./pages/app/AppEnviarRoteiro";
import AppRoteiroCusto from "./pages/app/AppRoteiroCusto";
import AppVideo from "./pages/app/AppVideo";
import AppCodigo from "./pages/app/AppCodigo";
import AppGrupo from "./pages/app/AppGrupo";
import AppDicas from "./pages/app/AppDicas";
import AppPadroes from "./pages/app/AppPadroes";
import AppUsarRoteiro from "./pages/app/AppUsarRoteiro";
import AppWidget from "./pages/app/AppWidget";
import AppWidgetAdicionar from "./pages/app/AppWidgetAdicionar";
import AppEventos from "./pages/app/AppEventos";
import AppDicaEscrever from "./pages/app/AppDicaEscrever";
import AppVoos from "./pages/app/AppVoos";
import AppVooAdicionar from "./pages/app/AppVooAdicionar";
import AppVoo from "./pages/app/AppVoo";
import VitrinePublica from "./pages/VitrinePublica";
import AppCriador from "@/pages/app/AppCriador";
import AppImportar from "@/pages/app/AppImportar";
import AppDiario from "@/pages/app/AppDiario";
import { AvisoAtualizacao } from "@/components/AvisoAtualizacao";
import { ClientAuthProvider, useClientAuth } from "@/contexts/ClientAuthContext";
import AppLayout from "@/components/app/AppLayout";
import Entrar from "./pages/app/Entrar";
import AppDashboard from "./pages/app/AppDashboard";
import AppMural from "./pages/app/AppMural";
import AppRoteiro, { AppHoje } from "./pages/app/AppRoteiro";
import AppAtividade from "./pages/app/AppAtividade";
import AppChecklist from "./pages/app/AppChecklist";
import AppCriar from "./pages/app/AppCriar";
import AppGuia from "./pages/app/AppGuia";
import AppGuiaComparar from "./pages/app/AppGuiaComparar";
import AppTempo from "./pages/app/AppTempo";
import AppCadastro from "./pages/app/AppCadastro";
import AppVoz from "./pages/app/AppVoz";
import AppLocalizacao from "./pages/app/AppLocalizacao";
import AppNotificacoes from "./pages/app/AppNotificacoes";
import AppTradutor from "./pages/app/AppTradutor";
import { AppDestinos, AppDestino } from "./pages/app/AppDestinos";
import AppCreditos from "./pages/app/AppCreditos";
import AppChat from "./pages/app/AppChat";
import AppWhatsapp from "./pages/app/AppWhatsapp";
import AppConfig from "./pages/app/AppConfig";
import AppSeguranca from "./pages/app/AppSeguranca";
import AppPerfil from "./pages/app/AppPerfil";
import AppExcluirConta from "./pages/app/AppExcluirConta";
import AppFontes, { FontesPublicas } from "./pages/app/AppFontes";
import AppViagemNova from "./pages/app/AppViagemNova";
// Painel da equipe: carregado só quando um administrador abre (não pesa para o cliente)
const AppAdmin = lazy(() => import("./pages/app/AppAdmin"));
import AppPagar from "./pages/app/AppPagar";
import TelaErro from "@/components/app/TelaErro";
import { Carregando } from "@/components/app/ui";
import Convite from "./pages/Convite";
import { ehNativo } from "./lib/nativo";

const queryClient = new QueryClient();

const ClientProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { token } = useClientAuth();
  const location = useLocation();
  // Guarda aonde a pessoa ia (ex.: link /r/código) para voltar lá depois de entrar
  if (!token) return <Navigate to="/app/entrar" replace state={{ de: `${location.pathname}${location.search}` }} />;
  return <>{children}</>;
};

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { session, loading } = useAuth();
  const teveSessao = useRef(false);
  if (session) teveSessao.current = true;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  // Quem não é da equipe e abre o endereço sem "/app" (digitado, ou copiado do PDF do roteiro) vai para o app do
  // turista, e não para a entrada do painel da equipe. A equipe entra por /login; quem sai do painel volta para lá.
  if (!session) {
    return <Navigate to={teveSessao.current ? "/login" : "/app"} replace />;
  }

  return <>{children}</>;
};

// Link do roteiro que a Sol manda (/r/código): quem já entrou no app abre o
// roteiro dentro do app; quem não entrou vê a página pública de sempre.
const RoteiroCompartilhado = () => {
  const { shareCode } = useParams();
  let logado = false;
  try {
    const t = localStorage.getItem("sol_client_token");
    logado = !!t && t !== "demo";
  } catch { /* sem armazenamento: página pública */ }
  if (logado && shareCode) return <Navigate to={`/app/roteiro?codigo=${encodeURIComponent(shareCode)}`} replace />;
  return <ItineraryPage />;
};

// O link do mural inteiro deixou de existir (RA-FOT-05: compartilhar é por viagem).
// O endereço antigo só abre para a equipe, que entra pelo painel; para os outros, um aviso.
const MuralAntigo = () => {
  const { session, loading } = useAuth();
  if (loading) return null;
  if (session) return <MuralGallery />;
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-3 px-6 bg-sol-areia font-corpo text-sol-fundo text-center">
      <img src="/sol-mark.png" alt="Sol" className="w-16 h-16 object-contain" />
      <h1 className="m-0 font-display font-extrabold text-[22px] leading-tight">Este link não está mais ativo</h1>
      <p className="m-0 max-w-[320px] text-[15px] leading-snug text-sol-texto2">Agora cada viagem tem o seu próprio link. Peça um link novo para quem compartilhou com você.</p>
    </div>
  );
};

const Layout = () => (
  <>
    <ScrollRestoration />
    <Outlet />
    <InstallPWAButton />
  </>
);

const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <TelaErro inteira />,
    children: [
      {
        path: "/login",
        element: <Login />,
      },
      {
        path: "/",
        // No app nativo (lojas) a raiz é o app do turista; o painel admin é só do site
        element: ehNativo ? <Navigate to="/app" replace /> : (
          <ProtectedRoute>
            <AdminDashboard />
          </ProtectedRoute>
        ),
      },
      {
        path: "/convite/:codigo",
        element: <Convite />,
      },
      {
        path: "/mural/:shareCode",
        element: <MuralAntigo />,
      },
      {
        path: "/viagem/:codigo",
        element: <ViagemCompartilhada />,
      },
      {
        path: "/roteiro/:codigo",
        element: <RoteiroPublico />,
      },
      {
        // Fontes oficiais e aviso de que a Sol não é órgão do governo, sem login (RA-PRI-13)
        path: "/fontes-oficiais",
        element: <FontesPublicas />,
      },
      {
        path: "/diario/:codigo",
        element: <DiarioPublico />,
      },
      {
        // Convite de roteiro em grupo (V2 · GRU): quem recebe vê o roteiro e entra com a conta
        path: "/grupo/:codigo",
        element: <GrupoPublico />,
      },
      {
        // Roteiro enviado por link privado (V2 · RPU-05): só abre quem recebeu o link
        path: "/p/:codigo",
        element: <LinkPrivadoPublico />,
      },
      {
        path: "/c/:slug",
        element: <VitrinePublica />,
      },
      {
        path: "/r/:shareCode",
        element: <RoteiroCompartilhado />,
      },
      {
        // A página antiga de números por link foi fechada (os dados só aparecem para a própria pessoa, com login).
        // Os links já enviados no WhatsApp levam para a tela de créditos do app.
        path: "/stats/:referralCode",
        element: <Navigate to="/app/creditos" replace />,
      },
      {
        path: "*",
        element: <NotFound />,
      },
    ],
  },
  {
    path: "/app/entrar",
    errorElement: <TelaErro inteira />,
    element: (
      <ClientAuthProvider>
        <Entrar />
      </ClientAuthProvider>
    ),
  },
  {
    path: "/app/cadastro",
    errorElement: <TelaErro inteira />,
    element: (
      <ClientAuthProvider>
        <ClientProtectedRoute>
          <AppCadastro />
        </ClientProtectedRoute>
      </ClientAuthProvider>
    ),
  },
  {
    // Conversa por voz: tela cheia, fora das abas
    path: "/app/voz",
    errorElement: <TelaErro inteira />,
    element: (
      <ClientAuthProvider>
        <ClientProtectedRoute>
          <AppVoz />
        </ClientProtectedRoute>
      </ClientAuthProvider>
    ),
  },
  {
    path: "/app",
    errorElement: <TelaErro inteira />,
    element: (
      <ClientAuthProvider>
        <ClientProtectedRoute>
          <AppLayout />
        </ClientProtectedRoute>
      </ClientAuthProvider>
    ),
    children: [
      {
        // Erro em uma tela: as abas e o botão de relatar continuam; só o miolo vira a tela de erro
        errorElement: <TelaErro />,
        children: [
          { index: true, element: <AppDashboard /> },
          { path: "sol", element: <Navigate to="/app/chat" replace /> },
          { path: "whatsapp", element: <AppWhatsapp /> },
          { path: "chat", element: <AppChat /> },
          { path: "roteiro", element: <AppRoteiro /> },
          { path: "roteiro/atividade", element: <AppAtividade /> },
          { path: "roteiro/checklist", element: <AppChecklist /> },
          { path: "roteiro/custo", element: <AppRoteiroCusto /> },
          { path: "hoje", element: <AppHoje /> },
          { path: "criar", element: <AppCriar /> },
          { path: "guia", element: <AppGuia /> },
          { path: "guia/comparar", element: <AppGuiaComparar /> },
          { path: "tempo", element: <AppTempo /> },
          { path: "eventos", element: <AppEventos /> },
          { path: "localizacao", element: <AppLocalizacao /> },
          { path: "notificacoes", element: <AppNotificacoes /> },
          { path: "tradutor", element: <AppTradutor /> },
          { path: "destinos", element: <AppDestinos /> },
          { path: "destinos/:slug", element: <AppDestino /> },
          { path: "mural", element: <AppMural /> },
          { path: "creditos", element: <AppCreditos /> },
          { path: "config", element: <AppConfig /> },
          { path: "seguranca", element: <AppSeguranca /> },
          { path: "fontes", element: <AppFontes /> },
          { path: "viagem/nova", element: <AppViagemNova /> },
          { path: "perfil", element: <AppPerfil /> },
          { path: "perfil/excluir", element: <AppExcluirConta /> },
          { path: "ia", element: <AppIA /> },
          { path: "v2", element: <AppV2 /> },
          { path: "v2/diario/:id", element: <AppDiario /> },
          { path: "v2/criador", element: <AppCriador /> },
          { path: "v2/importar", element: <AppImportar /> },
          { path: "v2/voos", element: <AppVoos /> },
          { path: "v2/voo/novo", element: <AppVooAdicionar /> },
          { path: "v2/voo/:id", element: <AppVoo /> },
          { path: "v2/enviar/:id", element: <AppEnviarRoteiro /> },
          { path: "v2/video/:id", element: <AppVideo /> },
          { path: "v2/codigo", element: <AppCodigo /> },
          { path: "v2/dicas", element: <AppDicas /> },
          { path: "v2/padroes", element: <AppPadroes /> },
          { path: "v2/usar/:codigo", element: <AppUsarRoteiro /> },
          { path: "v2/widget", element: <AppWidget /> },
          { path: "v2/widget/adicionar", element: <AppWidgetAdicionar /> },
          { path: "v2/dicas/escrever", element: <AppDicaEscrever /> },
          { path: "v2/grupo/roteiro/:id", element: <AppGrupo /> },
          { path: "v2/grupo/:codigo", element: <AppGrupo /> },
          { path: "admin", element: <Suspense fallback={<Carregando />}><AppAdmin /></Suspense> },
          { path: "pagar/:ref", element: <AppPagar /> },
        ],
      },
    ],
  },
]);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <RouterProvider router={router} />
      <AvisoAtualizacao />
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
