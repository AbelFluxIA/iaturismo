import { useEffect, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Aviso, TituloSecao, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";
import { nota } from "@/pages/app/AppCriadorPecas";
import { plataforma } from "@/lib/nativo";
import { pedirWidget, podePedirWidget, widgetDisponivel, type TipoDeWidget } from "@/lib/widget";
import { ExemploBloqueio, ExemploMedio, ExemploTempo, ExemploViagem, FiguraSol, Passo } from "@/pages/app/AppWidget";

// V2 · WID: tela "Adicionar widget" (RA-WID-22), aberta pelo Perfil e pela tela "Widget da Sol".
//   Android  cada widget tem um botão que pede ao celular a janela "adicionar à tela inicial"; quem confirma é
//            a pessoa, na janela do próprio celular. Se a tela inicial do aparelho não aceita o pedido (ou o
//            celular é antigo), ficam os passos para fazer à mão.
//   iPhone   o sistema não deixa um app abrir a tela de widgets: a página mostra o passo a passo com desenhos,
//            para a tela de Início e para a tela de bloqueio (iOS 16 em diante, RA-WID-21).
//   Site     o widget só existe no app instalado pela loja: a página diz isso.
// A Sol nunca coloca o widget sozinha.

const TELA_SOBRE = "/app/v2/widget";
const TELA_CONFIGURAR = "/app/v2/widget?tela=configurar";

// ─── Desenhos pequenos de celular (só ilustração; o leitor de tela lê os passos, não os desenhos) ───────

const FUNDO_INICIO = { background: "linear-gradient(170deg, #5E9BBE 0%, #2C5D7E 55%, #173A52 100%)" };
const FUNDO_BLOQUEIO = { background: "linear-gradient(170deg, #2B4D66 0%, #13283A 100%)" };

function Celular({ legenda, bloqueio = false, children }: { legenda: string; bloqueio?: boolean; children: ReactNode }) {
  return (
    <figure className="m-0 flex flex-col items-center gap-1.5 min-w-0">
      <div aria-hidden className="relative w-full max-w-[108px] aspect-[9/17] rounded-[18px] border-[3px] border-sol-fundo overflow-hidden text-white" style={bloqueio ? FUNDO_BLOQUEIO : FUNDO_INICIO}>
        {children}
      </div>
      <figcaption className="text-xs leading-snug text-center text-sol-texto2">{legenda}</figcaption>
    </figure>
  );
}

// Ícones de apps na tela de Início ("tremendo" = com o sinal de menos no canto)
function Icones({ quantos, tremendo = false }: { quantos: number; tremendo?: boolean }) {
  return (
    <div className="grid grid-cols-4 gap-[6px] px-2 pt-6">
      {Array.from({ length: quantos }, (_, i) => (
        <span key={i} className={`relative aspect-square rounded-[5px] bg-white/75 ${tremendo ? (i % 2 ? "rotate-[4deg]" : "-rotate-[4deg]") : ""}`}>
          {tremendo && <span className="absolute -top-[3px] -left-[3px] w-[7px] h-[7px] rounded-full bg-white border border-sol-fundo" />}
        </span>
      ))}
    </div>
  );
}

// Onde o dedo toca
function Toque({ className }: { className: string }) {
  return <span className={`absolute w-6 h-6 rounded-full border-2 border-white bg-white/35 ${className}`} />;
}

function Relogio() {
  return (
    <>
      <span className="mt-[22px] text-[8px] font-semibold opacity-90">sáb., 4 de out.</span>
      <span className="font-display font-extrabold text-[26px] leading-none">9:41</span>
    </>
  );
}

function DesenhosDoInicio() {
  return (
    <div className="grid grid-cols-3 gap-2.5" data-widget-desenhos="inicio">
      <Celular legenda="1. Toque e segure num espaço vazio">
        <Icones quantos={8} />
        <Toque className="left-1/2 -translate-x-1/2 bottom-[22%]" />
      </Celular>
      <Celular legenda="2. Editar e Adicionar widget">
        <span className="absolute top-1 left-1.5 px-1.5 py-px rounded-full bg-white text-sol-fundo text-[8px] font-extrabold">Editar</span>
        <Icones quantos={8} tremendo />
        <Toque className="left-10 top-0" />
      </Celular>
      <Celular legenda="3 e 4. Procure Sol e escolha">
        <div className="absolute inset-x-0 bottom-0 top-[18%] flex flex-col gap-1.5 px-2 pt-2 rounded-t-[12px] bg-white text-sol-fundo">
          <span className="h-3.5 rounded-full bg-[#EEF1F4]" />
          <span className="flex items-center gap-1 text-[10px] font-extrabold"><FiguraSol tamanho={16} />Sol</span>
          <span className="flex flex-col gap-px px-1.5 py-1 rounded-[7px] border border-sol-linha" style={{ background: "linear-gradient(160deg, #E8F6FB, #FFFFFF)" }}>
            <span className="font-display font-extrabold text-[13px] leading-none">27°</span>
            <span className="text-[7px] font-bold">Sol</span>
          </span>
          <span className="py-0.5 rounded-full bg-sol-mar text-white text-[7px] font-extrabold text-center">Adicionar widget</span>
        </div>
      </Celular>
    </div>
  );
}

function DesenhosDoBloqueio() {
  const tracejado = "border border-dashed border-white/80 rounded-[6px]";
  return (
    <div className="grid grid-cols-3 gap-2.5" data-widget-desenhos="bloqueio">
      <Celular bloqueio legenda="1 e 2. Segure e toque em Personalizar">
        <div className="flex flex-col items-center"><Relogio /></div>
        <Toque className="left-1/2 -translate-x-1/2 top-[48%]" />
        <span className="absolute left-1/2 -translate-x-1/2 bottom-2 px-2 py-0.5 rounded-full bg-white text-sol-fundo text-[8px] font-extrabold whitespace-nowrap">Personalizar</span>
      </Celular>
      <Celular bloqueio legenda="3. Toque no espaço dos widgets">
        <div className="flex flex-col items-center px-2">
          <Relogio />
          <span className={`${tracejado} flex items-center justify-center w-full h-7 mt-1.5 text-[8px] font-extrabold`}>+ Widgets</span>
        </div>
        <Toque className="right-1.5 top-[44%]" />
      </Celular>
      <Celular bloqueio legenda="4 e 5. Escolha Sol e toque em OK">
        <span className="absolute top-1 right-1.5 px-1.5 py-px rounded-full bg-white text-sol-fundo text-[8px] font-extrabold">OK</span>
        <div className="flex flex-col items-center px-2">
          <Relogio />
          <span className="flex items-center gap-1 w-full mt-1.5">
            <span className="flex-none w-6 h-6 rounded-full bg-white/25 flex items-center justify-center text-[8px] font-extrabold">27°</span>
            <span className="flex-1 min-w-0 flex flex-col gap-[3px]">
              <span className="h-[3px] w-full rounded-full bg-white/90" />
              <span className="h-[3px] w-4/5 rounded-full bg-white/70" />
              <span className="h-[3px] w-3/5 rounded-full bg-white/70" />
            </span>
          </span>
        </div>
      </Celular>
    </div>
  );
}

const listaDePassos = `${cartao} m-0 list-none flex flex-col gap-2.5 p-4`;
const textoMenor = "m-0 text-xs leading-[1.45] text-sol-texto2";

// ─── iPhone: passo a passo com desenhos ───────────────────────────────────────────────────────────────

function NoIphone() {
  return (
    <>
      <p className="m-0 text-[15px] leading-[1.45]">No iPhone, quem coloca o widget é você: o sistema não deixa um app abrir essa tela. São poucos toques. Veja o passo a passo.</p>

      <TituloSecao>Na tela de Início</TituloSecao>
      <DesenhosDoInicio />
      <ol data-passos-widget="ios-inicio" className={listaDePassos}>
        <Passo n={1}>Na tela de Início do iPhone, toque e segure num espaço vazio até os apps tremerem.</Passo>
        <Passo n={2}>Toque em <strong>Editar</strong> e depois em <strong>Adicionar widget</strong> (ou no <strong>+</strong>, no canto de cima).</Passo>
        <Passo n={3}>Procure <strong>Sol</strong> na lista.</Passo>
        <Passo n={4}>Escolha <strong>Tempo</strong>, <strong>Próxima viagem</strong> ou <strong>Tempo e viagem</strong> e toque em <strong>Adicionar widget</strong>.</Passo>
        <Passo n={5}>Abra a Sol uma vez, com a sua conta, para o widget receber os dados.</Passo>
      </ol>

      <TituloSecao>Na tela de bloqueio</TituloSecao>
      <p className={textoMenor}>Só no iPhone com iOS 16 ou mais novo. Em iPhone com sistema mais antigo, a Sol não aparece nessa lista.</p>
      <DesenhosDoBloqueio />
      <ol data-passos-widget="ios-bloqueio" className={listaDePassos}>
        <Passo n={1}>Com o iPhone na tela de bloqueio, toque e segure na tela até aparecer o botão <strong>Personalizar</strong>. O iPhone pede o seu rosto, a sua digital ou o seu código.</Passo>
        <Passo n={2}>Toque em <strong>Personalizar</strong> e escolha a <strong>Tela Bloqueada</strong>.</Passo>
        <Passo n={3}>Toque no espaço dos widgets, embaixo do relógio. Para a linha de texto, toque na data, em cima do relógio.</Passo>
        <Passo n={4}>Procure <strong>Sol</strong> na lista e toque no círculo ou no retângulo.</Passo>
        <Passo n={5}>Toque em <strong>OK</strong>, no canto de cima, para guardar.</Passo>
        <Passo n={6}>Abra a Sol uma vez, com a sua conta, para o widget receber os dados.</Passo>
      </ol>
      <figure className="m-0 flex flex-col gap-2">
        <div aria-hidden><ExemploBloqueio /></div>
        <figcaption className="text-[13px] leading-[1.45] text-sol-texto2">Como fica: o círculo mostra o tempo; o retângulo, o tempo e mais duas linhas (durante a viagem, a próxima parada de hoje e quantos dias faltam para o próximo destino; fora dela, o próximo evento). Alerta severo oficial vem sempre na frente. Ali não aparecem fotos.</figcaption>
      </figure>
      <div role="note" className={nota}>
        A tela de bloqueio fica à vista de quem pegar o celular. Se preferir, desligue “Mostrar próxima parada na tela de bloqueio” em Configurar o widget: ela passa a mostrar só o tempo, o próximo evento e o alerta severo.
      </div>
      <p className={textoMenor}>Os nomes dos botões mudam um pouco de uma versão do iPhone para outra. A Sol nunca coloca o widget sozinha: é você quem decide.</p>
    </>
  );
}

// ─── Android: botão que abre a janela do celular ──────────────────────────────────────────────────────

const WIDGETS: { tipo: TipoDeWidget; nome: string; detalhe: string }[] = [
  { tipo: "tempo", nome: "Tempo", detalhe: "Pequeno. Temperatura, condição, chance de chuva e cidade." },
  { tipo: "viagem", nome: "Próxima viagem", detalhe: "Pequeno. Quantos dias faltam e, durante a viagem, a próxima parada de hoje." },
  { tipo: "medio", nome: "Tempo e viagem", detalhe: "Médio. O tempo, a próxima cidade, os eventos próximos e, se você ligar, as suas fotos de viagem." },
];

function DesenhoDoWidget({ tipo }: { tipo: TipoDeWidget }) {
  if (tipo === "medio") return <ExemploMedio />;
  return (
    <div className="w-[150px] max-w-full">
      {tipo === "tempo" ? <ExemploTempo /> : <ExemploViagem rotulo="PRÓXIMA VIAGEM" numero="14" linha="dias para Bananeiras" rodape="dom 18/10 a ter 20/10" />}
    </div>
  );
}

function PassosDoAndroid() {
  return (
    <>
      <ol data-passos-widget="android" className={listaDePassos}>
        <Passo n={1}>Na tela inicial do celular, toque e segure num espaço vazio.</Passo>
        <Passo n={2}>Toque em <strong>Widgets</strong>.</Passo>
        <Passo n={3}>Procure <strong>Sol</strong> na lista.</Passo>
        <Passo n={4}>Escolha <strong>Tempo</strong>, <strong>Próxima viagem</strong> ou <strong>Tempo e viagem</strong>. Toque e segure o widget e arraste para a tela.</Passo>
        <Passo n={5}>Abra a Sol uma vez, com a sua conta, para o widget receber os dados.</Passo>
      </ol>
      <p className={textoMenor}>O caminho muda um pouco de um celular para outro. A Sol nunca coloca o widget sozinha: é você quem decide.</p>
    </>
  );
}

function NoAndroid() {
  // null = ainda perguntando ao celular se ele aceita o pedido feito pelo app
  const [pode, setPode] = useState<boolean | null>(null);
  const [pedindo, setPedindo] = useState<TipoDeWidget | null>(null);
  const [resultado, setResultado] = useState<{ tipo: TipoDeWidget; pediu: boolean } | null>(null);

  useEffect(() => {
    let vivo = true;
    void podePedirWidget().then((p) => { if (vivo) setPode(p); });
    return () => { vivo = false; };
  }, []);

  async function adicionar(tipo: TipoDeWidget) {
    if (pedindo) return;
    setPedindo(tipo);
    setResultado(null);
    const pediu = await pedirWidget(tipo);
    setPedindo(null);
    setResultado({ tipo, pediu });
  }

  if (pode === null) return <p role="status" className="m-0 text-sm text-sol-texto2">Conferindo o seu celular…</p>;

  if (!pode) {
    return (
      <>
        <Aviso tom="info">Neste celular, o app não consegue abrir a janela de adicionar widget. Dá para colocar em poucos toques, pelos passos abaixo.</Aviso>
        <TituloSecao>Como colocar no Android</TituloSecao>
        <PassosDoAndroid />
      </>
    );
  }

  return (
    <>
      <p className="m-0 text-[15px] leading-[1.45]">Escolha o widget e toque em <strong>Adicionar à tela inicial</strong>. O celular abre uma janela para você confirmar. A Sol nunca coloca o widget sozinha.</p>

      {WIDGETS.map((w) => (
        <section key={w.tipo} data-widget-adicionar={w.tipo} aria-label={`Widget ${w.nome}`} className={`${cartao} flex flex-col gap-2.5 p-4`}>
          <div className="flex flex-col gap-0.5">
            <strong className="text-[15px]">{w.nome}</strong>
            <span className="text-[13px] leading-[1.45] text-sol-texto2">{w.detalhe}</span>
          </div>
          <div aria-hidden className="flex justify-center p-3 rounded-[20px]" style={FUNDO_INICIO}><DesenhoDoWidget tipo={w.tipo} /></div>
          <button type="button" disabled={pedindo !== null} onClick={() => void adicionar(w.tipo)} className={btnPrimario}>
            {pedindo === w.tipo ? "Abrindo…" : "Adicionar à tela inicial"}
          </button>
          {resultado?.tipo === w.tipo && (
            resultado.pediu
              ? <p role="status" className="m-0 text-[13px] leading-[1.45] text-sol-texto2">Pedido feito. Confirme na janela do celular. Se a janela não aparecer, use os passos no fim desta tela.</p>
              : <p role="status" className="m-0 text-[13px] leading-[1.45] text-sol-texto2">O celular não aceitou o pedido. Use os passos no fim desta tela.</p>
          )}
        </section>
      ))}

      <TituloSecao>Se preferir, faça pelo celular</TituloSecao>
      <PassosDoAndroid />
    </>
  );
}

// ─── Site (ou iPhone montado sem o widget) ────────────────────────────────────────────────────────────

function ForaDoApp() {
  return (
    <>
      <Aviso tom="info">
        {plataforma === "ios"
          ? "No iPhone, o widget chega numa próxima versão do app. No app para Android ele já existe."
          : "O widget só existe no app da Sol instalado pela loja de apps, no Android e no iPhone. Pelo navegador não dá para adicionar."}
      </Aviso>
      <div aria-hidden className="grid grid-cols-2 gap-3 p-3 rounded-[24px]" style={FUNDO_INICIO}>
        <ExemploTempo />
        <ExemploViagem rotulo="PRÓXIMA VIAGEM" numero="14" linha="dias para Bananeiras" rodape="dom 18/10 a ter 20/10" />
      </div>
      <p className={textoMenor}>O widget fica na tela inicial do celular e mostra o tempo, a próxima viagem e os eventos próximos sem abrir a Sol.</p>
    </>
  );
}

export default function AppWidgetAdicionar() {
  const [params] = useSearchParams();
  // Aberta pelo Perfil (o normal) ou pela tela "Widget da Sol" (?de=widget): o "voltar" leva de onde veio
  const voltar = params.get("de") === "widget" ? TELA_SOBRE : "/app/perfil";

  return (
    <div className="flex flex-col">
      <TopBar title="Adicionar widget" back={voltar} />
      <div className="flex flex-col gap-3 px-5 pb-4">
        {!widgetDisponivel ? <ForaDoApp /> : plataforma === "android" ? <NoAndroid /> : <NoIphone />}
        <Link to={TELA_SOBRE} className={`${btnSecundario} no-underline`}>Ver o que o widget mostra</Link>
        {widgetDisponivel && <Link to={TELA_CONFIGURAR} className={`${btnSecundario} no-underline`}>Configurar o widget</Link>}
      </div>
    </div>
  );
}
