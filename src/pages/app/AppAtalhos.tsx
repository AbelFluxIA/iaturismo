import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Search } from "lucide-react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { useViagens } from "@/contexts/ViagensContext";
import { TopBar } from "@/components/app/ui";
import { semCompraNoApp } from "@/lib/loja";
import { ehNativo } from "@/lib/nativo";
import { paginaSol } from "@/lib/paginas";
import { temV2 } from "@/lib/v2";
import { vozPossivel } from "@/lib/voz";

// "O que você quer fazer?" (protótipo: telas Atalhos e AtalhosGuia; Sol_Mapa_de_Toques, seção 6).
// A barra fica no Início e abre esta lista com as funções do app, separadas por assunto, com busca.
// Só entram funções que já têm tela no app: o que ainda não existe (comparar destinos, hotéis, pontos,
// álbum em grupo...) não aparece, para ninguém cair numa tela que não abre.
//
// A lista abre no endereço do próprio Início (/app?atalhos=1), por isso não pede rota nova.
export const ROTA_ATALHOS = "/app?atalhos=1";

// Explicação da Guia: é para onde vai quem toca numa função da Guia sem ter a Guia (nunca uma tela de erro)
const EXPLICA_GUIA = "/app/guia/comparar";

interface Atalho {
  nome: string;
  /** Tela do app */
  para?: string;
  /** Página pública da Sol, fora das telas do app (abre em outra aba) */
  fora?: string;
  /** Palavras parecidas que a busca também aceita ("cupom" acha Código promocional). Não aparecem na tela. */
  palavras: string;
  /** Ação que apaga algo: texto em vermelho */
  perigo?: boolean;
}
interface Grupo { titulo: string; itens: Atalho[] }

interface Situacao {
  guiaAtiva: boolean;
  v2: boolean;
  semCompra: boolean;
  voz: boolean;
  /** Roteiro em andamento ou o próximo; null = a pessoa não tem */
  idAtual: string | null;
  /** Estado do pedido de criador: null enquanto não se sabe */
  criador: string | null;
}

function montarGrupos({ guiaAtiva, v2, semCompra, voz, idAtual, criador }: Situacao): Grupo[] {
  const id = idAtual ? encodeURIComponent(idAtual) : null;
  const doRoteiro = (caminho: string) => (id ? caminho : "/app/roteiro");
  const grupos: Grupo[] = [
    {
      titulo: "Na viagem",
      itens: [
        ...(id ? [{ nome: "Roteiro de hoje", para: "/app/hoje", palavras: "agenda programação dia próxima parada" }] : []),
        { nome: "Perto de você", para: guiaAtiva ? "/app/guia" : EXPLICA_GUIA, palavras: "comer restaurante café farmácia mercado lugares abertos agora por perto" },
        { nome: "Mapa e rota", para: doRoteiro(`/app/roteiro?id=${id}&aba=mapa`), palavras: "caminho ir navegar trajeto" },
        { nome: "Tirar ou enviar fotos", para: "/app/mural", palavras: "foto câmera álbum mandar imagem" },
        { nome: "Checklist", para: doRoteiro(`/app/roteiro/checklist?id=${id}`), palavras: "mala documentos lista antes de sair" },
        // Sem a Guia, a tela do Tradutor explica o recurso e leva à comparação
        { nome: "Tradutor", para: "/app/tradutor", palavras: "traduzir tradução idioma língua conversa" },
        { nome: "Previsão do tempo", para: "/app/tempo", palavras: "clima chuva temperatura sol" },
        { nome: "Eventos", para: "/app/eventos", palavras: "show festa agenda semana o que fazer" },
        ...(v2 ? [{ nome: "Diário da viagem", para: "/app/v2", palavras: "anotar nota lembrança publicar diário" }] : []),
      ],
    },
    {
      titulo: "Roteiros e viagens",
      itens: [
        { nome: "Criar roteiro", para: "/app/criar", palavras: "novo planejar montar" },
        { nome: "Meus roteiros", para: "/app/roteiro", palavras: "viagens lista próximos feitos álbuns" },
        { nome: "Falar com a Sol", para: "/app/chat", palavras: "conversa chat perguntar ajuda dúvida suporte" },
        ...(voz ? [{ nome: "Conversar por voz", para: "/app/voz", palavras: "falar áudio microfone" }] : []),
        { nome: "Nova viagem", para: "/app/viagem/nova", palavras: "sem roteiro marcar cadastrar datas" },
        { nome: "Viagem que já aconteceu", para: "/app/viagem/nova?passada=1", palavras: "passada antiga cadastrar guardar fotos" },
        ...(v2 ? [{ nome: "Importar de vídeo ou link", para: "/app/v2/importar", palavras: "instagram youtube tiktok página site" }] : []),
        { nome: "Compartilhar roteiro", para: v2 ? doRoteiro(`/app/v2/enviar/${id}`) : "/app/roteiro", palavras: "enviar pdf whatsapp link mandar" },
        { nome: "Mudar o roteiro", para: guiaAtiva ? doRoteiro(`/app/roteiro?id=${id}`) : EXPLICA_GUIA, palavras: "editar alterar trocar parada" },
        ...(v2 ? [{ nome: "Roteiro em grupo", para: id ? `/app/v2/grupo/roteiro/${id}` : "/app/v2", palavras: "amigos viagem em grupo convidar votar família" }] : []),
        { nome: "Destinos", para: "/app/destinos", palavras: "para onde ir sugestões cidades lugares" },
      ],
    },
    ...(v2 ? [{
      titulo: "Voos",
      itens: [
        { nome: "Meus voos e preços de passagem", para: "/app/v2/voos", palavras: "avião voo passagem barata preço aeroporto" },
        { nome: "Adicionar voo", para: "/app/v2/voo/novo", palavras: "avião passagem cadastrar guardar" },
      ],
    }] : []),
    {
      titulo: "Segurança",
      itens: [
        { nome: "SOS e contatos de emergência", para: "/app/seguranca", palavras: "ajuda socorro polícia 190 samu bombeiros avisar novo contato compartilhar localização onde estou" },
        { nome: "Localização durante a viagem", para: "/app/localizacao", palavras: "gps posição ligar desligar privacidade" },
      ],
    },
    {
      titulo: "Guia e créditos",
      itens: [
        guiaAtiva
          ? { nome: "Minha Guia", para: "/app/guia", palavras: "assinatura plano prazo estender renovar" }
          // Apps das lojas não mostram botão de compra (D-393): ali o atalho só apresenta a Guia
          : { nome: semCompra ? "Conhecer a Guia" : "Contratar a Guia", para: "/app/guia", palavras: semCompra ? "plano o que é" : "comprar assinar plano ativar" },
        { nome: "Com e sem a Guia", para: EXPLICA_GUIA, palavras: "diferença comparar incluído o que muda" },
        { nome: "Créditos e convites", para: "/app/creditos", palavras: "convidar amigos indicar indicação ganhar convite" },
        ...(v2 && !ehNativo ? [{ nome: "Código promocional", para: "/app/v2/codigo", palavras: "cupom desconto resgatar voucher" }] : []),
      ],
    },
    {
      titulo: "Fotos e redes",
      itens: [
        { nome: "Álbum e mural", para: "/app/mural", palavras: "fotos viagens compartilhar link" },
        ...(v2 ? [{ nome: "Roteiros publicados", para: "/app/v2?tela=publicados", palavras: "publicar link página aberta vitrine" }] : []),
        // Quem não é criador aprovado vê só este caminho (o grupo "Para criadores" é de quem foi aprovado)
        ...(v2 && criador !== null && criador !== "aprovado" ? [{ nome: "Ser criador", para: "/app/v2/criador", palavras: "influencer criador de conteúdo pedido" }] : []),
      ],
    },
    ...(v2 && criador === "aprovado" ? [{
      titulo: "Para criadores",
      itens: [
        { nome: "Painel do criador", para: "/app/v2/criador", palavras: "influencer números cliques" },
        { nome: "Publicar roteiro", para: "/app/v2?tela=publicados", palavras: "link página aberta tirar do ar" },
        { nome: "Minha vitrine", para: "/app/v2/criador?tela=vitrine", palavras: "produto indicado loja" },
        { nome: "Meus vídeos", para: "/app/v2/criador?tela=videos", palavras: "youtube vídeo" },
      ],
    }] : []),
    {
      titulo: "Conta e ajuda",
      itens: [
        { nome: "Perfil", para: "/app/perfil", palavras: "conta foto nome preferências gostos sair versão atualizar" },
        { nome: "Minha conta e viagem", para: "/app/config", palavras: "dados cadastro cidade instagram" },
        { nome: "Avisos e notificações", para: "/app/notificacoes", palavras: "notificação lembretes ligar desligar escolher avisos" },
        ...(v2 ? [{ nome: "Padrões da viagem", para: "/app/v2/padroes", palavras: "origem horário aeroporto preferências" }] : []),
        { nome: "Sol no WhatsApp", para: "/app/whatsapp", palavras: "número zap ligar mensagem" },
        { nome: "Widget da Sol", para: "/app/v2/widget", palavras: "tela inicial celular atalho" },
        { nome: "IA de terceiros", para: "/app/ia", palavras: "privacidade inteligência artificial openai google consentimento aceite" },
        { nome: "Sobre a Sol e fontes oficiais", para: "/app/fontes", palavras: "app privado governo órgão público inmet anatel defesa civil cemaden oficial" },
        { nome: "Política de Privacidade", fora: paginaSol("privacidade"), palavras: "lgpd dados pessoais" },
        { nome: "Termos de Uso", fora: paginaSol("termos"), palavras: "regras contrato" },
        { nome: "Falar com o atendimento", fora: paginaSol("suporte"), palavras: "suporte humano contato e-mail reclamação sugestão problema" },
        { nome: "Excluir minha conta", para: "/app/perfil/excluir", palavras: "apagar encerrar cancelar conta", perigo: true },
      ],
    },
  ];
  return grupos.filter((g) => g.itens.length > 0);
}

// A busca ignora acento e maiúscula
const semAcento = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const classeDoAtalho = "flex items-center min-h-[44px] px-3.5 rounded-xl bg-sol-painel text-sm font-bold leading-tight no-underline";

/** Barra do Início que abre a lista. Aparece em todas as situações do Início, inclusive sem internet. */
export function BarraDeAtalhos() {
  return (
    <Link to={ROTA_ATALHOS} data-barra-de-atalhos className="flex items-center gap-2.5 min-h-[44px] px-3.5 rounded-xl bg-sol-painel text-sol-texto2 text-[15px] font-semibold no-underline">
      <Search size={18} strokeWidth={2.2} aria-hidden className="flex-none" />
      O que você quer fazer?
    </Link>
  );
}

export default function AppAtalhos() {
  const { profile, token, isDemo } = useClientAuth();
  const { atual } = useViagens();
  const navegar = useNavigate();
  const local = useLocation();
  const [busca, setBusca] = useState("");

  const v2 = temV2(profile);
  // Pedido de criador: decide entre o grupo "Para criadores" (aprovado) e o atalho "Ser criador" (os outros)
  const [criador, setCriador] = useState<string | null>(null);
  useEffect(() => {
    if (!token || isDemo || !v2) return;
    let vivo = true;
    fetch(`${API_URL}/api/app/v2/criador`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (vivo) setCriador(typeof d?.estado === "string" ? d.estado : "nenhum"); })
      .catch(() => { if (vivo) setCriador("nenhum"); });
    return () => { vivo = false; };
  }, [token, isDemo, v2]);

  const guiaAtiva = !!profile?.hasCompanion;
  const semCompra = semCompraNoApp(profile);
  const voz = !!profile?.voz && vozPossivel();
  const idAtual = atual?.id ?? null;
  const grupos = useMemo(
    () => montarGrupos({ guiaAtiva, v2, semCompra, voz, idAtual, criador }),
    [guiaAtiva, v2, semCompra, voz, idAtual, criador],
  );

  // Todas as palavras digitadas precisam aparecer no nome ou nas palavras parecidas do atalho
  const termos = semAcento(busca).split(/\s+/).filter(Boolean);
  const achados = termos.length === 0 ? grupos : grupos
    .map((g) => ({ ...g, itens: g.itens.filter((a) => { const onde = semAcento(`${a.nome} ${a.palavras}`); return termos.every((t) => onde.includes(t)); }) }))
    .filter((g) => g.itens.length > 0);
  const total = achados.reduce((n, g) => n + g.itens.length, 0);

  // Voltar leva ao Início de onde a pessoa veio, na mesma posição; aberta por link direto, vai para o Início
  const voltar = () => (local.key !== "default" ? navegar(-1) : navegar("/app", { replace: true }));

  return (
    <div className="flex flex-col" data-tela="atalhos">
      <TopBar title="O que você quer fazer?" aoVoltar={voltar} />
      <div className="flex flex-col gap-3 px-5 pt-1">
        <div role="search">
          <input
            type="search"
            aria-label="Buscar no app"
            placeholder="Ex.: tradutor, fotos, convite"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            enterKeyHint="search"
            autoComplete="off"
            data-busca-de-atalhos
            className="w-full h-12 px-3.5 rounded-[14px] border-[1.5px] border-[#6F7E83] bg-white text-base text-sol-fundo placeholder:text-sol-texto2"
          />
        </div>
        {/* Para o leitor de tela: quantos atalhos a busca deixou na lista */}
        {termos.length > 0 && total > 0 && <span role="status" className="sr-only">{total} {total === 1 ? "atalho encontrado" : "atalhos encontrados"}</span>}

        {achados.map((g) => (
          <section key={g.titulo} aria-label={g.titulo} data-grupo-de-atalhos className="flex flex-col gap-2">
            <h2 className="m-0 mt-1 text-[13px] font-extrabold tracking-[0.04em] uppercase text-sol-texto2">{g.titulo}</h2>
            <div className="flex flex-wrap gap-2">
              {g.itens.map((a) => {
                const classe = `${classeDoAtalho} ${a.perigo ? "text-sol-sos" : "text-sol-fundo"}`;
                return a.fora
                  ? <a key={a.nome} href={a.fora} target="_blank" rel="noopener noreferrer" data-atalho className={classe}>{a.nome}</a>
                  : <Link key={a.nome} to={a.para ?? "/app"} data-atalho className={classe}>{a.nome}</Link>;
              })}
            </div>
          </section>
        ))}

        {total === 0 && (
          <p role="status" data-atalhos-sem-resultado className="m-0 text-[15px] leading-[1.45]">
            Não achei isso no app.{" "}
            <Link to={`/app/chat?texto=${encodeURIComponent(busca.trim())}`} className="inline-flex items-center min-h-[44px] font-bold text-sol-mar underline">Perguntar à Sol</Link>
          </p>
        )}
      </div>
    </div>
  );
}
