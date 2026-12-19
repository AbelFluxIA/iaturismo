import { type ReactNode, type Ref, useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, SwitchCamera } from "lucide-react";
import { Aviso, btnPrimario, btnSecundario } from "@/components/app/ui";
import { plataforma } from "@/lib/nativo";

// Câmera da Sol (V2_Camera e V2_CameraPrevia): a pessoa enquadra, tira a foto e confere a prévia sem sair do app.
// A foto vai direto para o envio do álbum: não passa pela galeria e não fica guardada no aparelho.
// Onde a câmera dentro do app não funciona, o álbum usa a câmera do próprio aparelho.

const LADO_MAIOR = 2000; // px
const QUALIDADE = 0.88;

type Lado = "environment" | "user";
type Fase = "abrindo" | "visor" | "previa" | "erro";
type Falha = "negada" | "falhou";

// Recusou a permissão nesta sessão: os próximos toques em "Tirar foto" vão direto para a câmera do aparelho
let negadaNestaSessao = false;

// No app Android das lojas a câmera dentro do app não é usada: lá o botão abre a câmera do aparelho
export function cameraDoAppDisponivel(): boolean {
  if (plataforma === "android") return false;
  if (typeof navigator === "undefined") return false;
  return typeof navigator.mediaDevices?.getUserMedia === "function";
}

// true quando a pessoa já recusou a câmera para a Sol (pelo aparelho ou nesta sessão)
export function useCameraNegada(): [boolean, () => void] {
  const [negada, setNegada] = useState(negadaNestaSessao);
  useEffect(() => {
    if (!cameraDoAppDisponivel() || typeof navigator.permissions?.query !== "function") return;
    let vivo = true;
    let estado: PermissionStatus | null = null;
    const ler = () => {
      if (!vivo || !estado) return;
      if (estado.state === "denied") { negadaNestaSessao = true; setNegada(true); }
      else if (estado.state === "granted") { negadaNestaSessao = false; setNegada(false); }
    };
    navigator.permissions.query({ name: "camera" as PermissionName })
      .then((s) => { if (!vivo) return; estado = s; ler(); s.addEventListener("change", ler); })
      .catch(() => { /* navegador que não informa a permissão da câmera */ });
    return () => { vivo = false; estado?.removeEventListener("change", ler); };
  }, []);
  const marcar = useCallback(() => { negadaNestaSessao = true; setNegada(true); }, []);
  return [negada, marcar];
}

const nomeDoErro = (e: unknown) => (e && typeof e === "object" && "name" in e ? String((e as { name: unknown }).name) : "");
const horaDe = (quando: number) => new Date(quando).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

// Moldura das duas telas: ocupa a tela toda, com o cabeçalho do app (voltar, etapa e título)
function Tela({ titulo, idTitulo, rotuloVoltar, aoVoltar, voltarDados, raiz, children, ...resto }: {
  titulo: string;
  idTitulo: string;
  rotuloVoltar: string;
  aoVoltar: () => void;
  voltarDados?: Record<string, string>;
  raiz?: Ref<HTMLDivElement>;
  children: ReactNode;
  [dado: `data-${string}`]: string | undefined;
}) {
  return (
    <div ref={raiz} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={idTitulo} {...resto}
      className="fixed inset-0 z-[85] flex flex-col overflow-y-auto bg-sol-areia text-sol-fundo font-corpo outline-none">
      <div className="flex-none w-full max-w-[480px] mx-auto flex items-center gap-1 px-4 pt-[max(24px,env(safe-area-inset-top))] pb-1.5">
        <button type="button" aria-label={rotuloVoltar} onClick={aoVoltar} {...voltarDados} className="flex-none flex items-center justify-center w-12 h-12 -ml-2 text-sol-fundo">
          <ChevronLeft size={24} aria-hidden />
        </button>
        <div className="flex-1 min-w-0 flex flex-col">
          <span className="text-xs font-semibold text-sol-texto2">Câmera</span>
          <h2 id={idTitulo} className="m-0 mt-px font-display font-extrabold text-[21px] leading-[1.15] tracking-[-0.01em]">{titulo}</h2>
        </div>
      </div>
      {children}
    </div>
  );
}

const corpo = "flex-1 min-h-0 w-full max-w-[480px] mx-auto flex flex-col gap-2.5 px-5 pt-1 pb-[max(16px,env(safe-area-inset-bottom))]";
const etiqueta = "max-w-[calc(100%-24px)] px-2.5 py-1 rounded-full bg-black/45 text-white text-xs [overflow-wrap:anywhere]";

// Foto na moldura, "Tirar de novo" à esquerda e "Usar foto" à direita
function CorpoDaPrevia({ url, quando, aoTirarDeNovo, aoUsar }: { url: string; quando: number; aoTirarDeNovo: () => void; aoUsar: () => void }) {
  return (
    <div data-camera-previa className={corpo}>
      <div className="relative flex-1 min-h-[200px] rounded-[18px] overflow-hidden bg-[#EEF1F4]">
        <img src={url} alt="Foto que você acabou de tirar" className="absolute inset-0 w-full h-full object-contain" />
        <span className={`absolute left-3 bottom-3 font-bold ${etiqueta}`}>Prévia da foto · {horaDe(quando)}</span>
      </div>
      <div className="flex-none grid grid-cols-2 gap-2">
        <button type="button" data-tirar-de-novo onClick={aoTirarDeNovo} className={btnSecundario}>Tirar de novo</button>
        <button type="button" data-usar-foto onClick={aoUsar} className={btnPrimario}>Usar foto</button>
      </div>
      <p className="flex-none m-0 text-[13px] leading-[1.45] text-sol-texto2">“Usar foto” envia a foto para o álbum, reduzida como as outras. “Tirar de novo” descarta esta.</p>
    </div>
  );
}

// Prévia de uma foto que veio da câmera do aparelho (mesma tela da prévia da câmera da Sol)
export function PreviaDaFoto({ url, quando, aoTirarDeNovo, aoUsar, aoVoltar }: { url: string; quando?: number; aoTirarDeNovo: () => void; aoUsar: () => void; aoVoltar: () => void }) {
  const [agora] = useState(() => Date.now());
  return (
    <Tela titulo="Prévia" idTitulo="previa-titulo" rotuloVoltar="Voltar sem usar a foto" aoVoltar={aoVoltar} data-previa-da-foto="">
      <CorpoDaPrevia url={url} quando={quando || agora} aoTirarDeNovo={aoTirarDeNovo} aoUsar={aoUsar} />
    </Tela>
  );
}

export default function CameraDaSol({ destino, aoUsar, aoFechar, aoAbrirCameraDoAparelho, aoNegar }: {
  destino?: string | null; // para o aviso "Vai para: álbum de ..."
  aoUsar: (arquivo: File) => void; // "Usar foto": o arquivo JPEG segue para o envio do álbum
  aoFechar: () => void;
  aoAbrirCameraDoAparelho: () => void; // a câmera daqui não abriu: quem chama abre a do aparelho
  aoNegar?: () => void; // a pessoa recusou a permissão da câmera
}) {
  const [fase, setFase] = useState<Fase>("abrindo");
  const [falha, setFalha] = useState<Falha | null>(null);
  const [lado, setLado] = useState<Lado>("environment");
  const [espelhar, setEspelhar] = useState(false);
  const [variasCameras, setVariasCameras] = useState(false);
  const [pronto, setPronto] = useState(false);
  const [tirando, setTirando] = useState(false);
  const [previa, setPrevia] = useState<{ arquivo: File; url: string; quando: number } | null>(null);

  const raiz = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const fluxo = useRef<MediaStream | null>(null);
  const pedido = useRef(0); // muda a cada ligar/desligar: resposta de um pedido antigo é descartada
  const vivo = useRef(true);
  const faseAtual = useRef<Fase>("abrindo");
  const ladoAtual = useRef<Lado>("environment");
  const urlDaPrevia = useRef<string | null>(null);
  const negar = useRef(aoNegar);
  negar.current = aoNegar;
  faseAtual.current = fase;

  // Desliga a câmera de verdade: para todas as faixas e solta o vídeo
  const desligar = useCallback(() => {
    pedido.current++;
    const s = fluxo.current;
    fluxo.current = null;
    s?.getTracks().forEach((t) => { try { t.stop(); } catch { /* já parada */ } });
    if (video.current) video.current.srcObject = null;
  }, []);

  const ligar = useCallback(async (qual: Lado) => {
    desligar();
    const meu = pedido.current;
    setPronto(false); setFalha(null); setFase("abrindo");
    const falhar = (qualFalha: Falha) => { setFalha(qualFalha); setFase("erro"); if (qualFalha === "negada") negar.current?.(); };
    if (!cameraDoAppDisponivel()) { falhar("falhou"); return; }
    try {
      let s: MediaStream;
      try {
        s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: qual, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      } catch (e) {
        // aparelho que não aceita o pedido com lado e tamanho: tenta qualquer câmera
        if (!["OverconstrainedError", "ConstraintNotSatisfiedError", "NotFoundError"].includes(nomeDoErro(e))) throw e;
        s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      if (meu !== pedido.current || !vivo.current || document.hidden) { s.getTracks().forEach((t) => t.stop()); return; }
      fluxo.current = s;
      const faixa = s.getVideoTracks()[0];
      if (!faixa) { desligar(); falhar("falhou"); return; }
      // outro app pegou a câmera ou a permissão foi tirada no meio
      faixa.addEventListener("ended", () => { if (fluxo.current === s) { desligar(); falhar("falhou"); } });
      setEspelhar(faixa.getSettings?.().facingMode === "user");
      setFase("visor");
      try {
        const aparelhos = await navigator.mediaDevices.enumerateDevices();
        if (meu === pedido.current && vivo.current) setVariasCameras(aparelhos.filter((a) => a.kind === "videoinput").length > 1);
      } catch { /* sem a lista de câmeras: fica sem o botão de trocar */ }
    } catch (e) {
      if (meu !== pedido.current || !vivo.current) return;
      falhar(["NotAllowedError", "PermissionDeniedError", "SecurityError"].includes(nomeDoErro(e)) ? "negada" : "falhou");
    }
  }, [desligar]);

  // Abre a câmera ao entrar; ao sair (fechar, trocar de tela), desliga e solta a prévia
  useEffect(() => {
    vivo.current = true;
    raiz.current?.focus();
    void ligar(ladoAtual.current);
    return () => {
      vivo.current = false;
      desligar();
      if (urlDaPrevia.current) { URL.revokeObjectURL(urlDaPrevia.current); urlDaPrevia.current = null; }
    };
  }, [ligar, desligar]);

  // App em segundo plano ou tela apagada: câmera desligada. Ao voltar, liga de novo se a pessoa ainda estava no visor.
  useEffect(() => {
    const aoMudar = () => {
      if (document.hidden) desligar();
      else if (faseAtual.current === "visor" || faseAtual.current === "abrindo") void ligar(ladoAtual.current);
    };
    const aoSair = () => desligar();
    document.addEventListener("visibilitychange", aoMudar);
    window.addEventListener("pagehide", aoSair);
    return () => { document.removeEventListener("visibilitychange", aoMudar); window.removeEventListener("pagehide", aoSair); };
  }, [ligar, desligar]);

  // Liga a imagem da câmera no visor
  useEffect(() => {
    const v = video.current;
    if (fase !== "visor" || !v || !fluxo.current) return;
    if (v.srcObject !== fluxo.current) v.srcObject = fluxo.current;
    v.play().catch(() => { /* o navegador começa sozinho pelo autoPlay */ });
  }, [fase]);

  const fechar = useCallback(() => { desligar(); aoFechar(); }, [desligar, aoFechar]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [fechar]);

  async function disparar() {
    const v = video.current;
    if (tirando || !v || !v.videoWidth || !v.videoHeight) return;
    setTirando(true);
    const escala = Math.min(1, LADO_MAIOR / Math.max(v.videoWidth, v.videoHeight));
    const quadro = document.createElement("canvas");
    quadro.width = Math.round(v.videoWidth * escala);
    quadro.height = Math.round(v.videoHeight * escala);
    const desenho = quadro.getContext("2d");
    desenho?.drawImage(v, 0, 0, quadro.width, quadro.height);
    desligar(); // com a imagem copiada, a câmera já pode desligar
    const jpeg = desenho ? await new Promise<Blob | null>((ok) => quadro.toBlob(ok, "image/jpeg", QUALIDADE)) : null;
    quadro.width = 0; quadro.height = 0;
    if (!vivo.current) return;
    setTirando(false);
    if (!jpeg) { setFalha("falhou"); setFase("erro"); return; }
    const quando = Date.now();
    const arquivo = new File([jpeg], `foto-${quando}.jpg`, { type: "image/jpeg", lastModified: quando });
    const url = URL.createObjectURL(jpeg);
    urlDaPrevia.current = url;
    setPrevia({ arquivo, url, quando });
    setFase("previa");
  }

  function soltarPrevia() {
    if (urlDaPrevia.current) { URL.revokeObjectURL(urlDaPrevia.current); urlDaPrevia.current = null; }
    setPrevia(null);
  }
  function tirarDeNovo() { soltarPrevia(); void ligar(ladoAtual.current); }
  function usar() {
    if (!previa) return;
    const arquivo = previa.arquivo;
    soltarPrevia();
    aoUsar(arquivo);
  }
  function trocarDeCamera() {
    const novo: Lado = ladoAtual.current === "environment" ? "user" : "environment";
    ladoAtual.current = novo;
    setLado(novo);
    void ligar(novo);
  }

  if (fase === "previa" && previa) {
    return (
      <Tela raiz={raiz} titulo="Prévia" idTitulo="previa-titulo" rotuloVoltar="Voltar para a câmera" aoVoltar={tirarDeNovo} data-camera="" data-camera-fase="previa">
        <CorpoDaPrevia url={previa.url} quando={previa.quando} aoTirarDeNovo={tirarDeNovo} aoUsar={usar} />
      </Tela>
    );
  }

  const nomeDoAlbum = destino?.trim() ? `álbum de ${destino.trim()}` : "álbum da viagem";
  return (
    <Tela raiz={raiz} titulo="Tirar foto para a Sol" idTitulo="camera-titulo" rotuloVoltar="Fechar a câmera" aoVoltar={fechar} voltarDados={{ "data-fechar-camera": "" }} data-camera="" data-camera-fase={fase}>
      {fase === "erro" ? (
        <div className={corpo}>
          <div data-camera-erro={falha ?? "falhou"}>
            <Aviso tom="atencao">
              {falha === "negada"
                ? "A Sol está sem permissão para usar a câmera: tire a foto com a câmera do aparelho."
                : "Não consegui abrir a câmera aqui: tire a foto com a câmera do aparelho."}
            </Aviso>
          </div>
          <button type="button" data-camera-do-aparelho onClick={aoAbrirCameraDoAparelho} className={btnPrimario}>Abrir a câmera do aparelho</button>
          <button type="button" data-cancelar-camera onClick={fechar} className={btnSecundario}>Cancelar</button>
        </div>
      ) : (
        <div className={corpo}>
          <div data-visor className="relative flex-1 min-h-[200px] rounded-[18px] overflow-hidden bg-[linear-gradient(170deg,#3E5A66,#1B2B33)]">
            <video ref={video} autoPlay playsInline muted aria-label="Imagem da câmera" onLoadedMetadata={() => setPronto(true)}
              className={`absolute inset-0 w-full h-full object-cover ${espelhar ? "-scale-x-100" : ""}`} />
            {fase === "abrindo" && <span role="status" className="absolute inset-0 flex items-center justify-center px-4 text-center text-sm font-semibold text-white">Abrindo a câmera…</span>}
            <span className={`absolute left-3 bottom-3 ${etiqueta}`}>Vai para: {nomeDoAlbum}</span>
          </div>
          <div className="flex-none flex items-center justify-center gap-6 py-2">
            <button type="button" data-cancelar-camera onClick={fechar} className="flex-none w-[76px] min-h-[44px] text-[15px] font-bold text-sol-fundo">Cancelar</button>
            <button type="button" data-disparar aria-label="Tirar a foto" disabled={fase !== "visor" || !pronto || tirando} onClick={disparar}
              className="flex-none w-[74px] h-[74px] rounded-full border-[5px] border-sol-fundo bg-white shadow-[0_0_0_3px_#F5B40F] active:scale-95 transition-transform disabled:opacity-50" />
            <span className="flex-none w-[76px] flex justify-center">
              {variasCameras && (
                <button type="button" data-trocar-camera data-camera-lado={lado} aria-label={lado === "environment" ? "Trocar para a câmera da frente" : "Trocar para a câmera de trás"}
                  disabled={fase !== "visor" || tirando} onClick={trocarDeCamera}
                  className="flex items-center justify-center w-12 h-12 rounded-full bg-white border-[1.5px] border-sol-borda text-sol-fundo disabled:opacity-50">
                  <SwitchCamera size={22} aria-hidden />
                </button>
              )}
            </span>
          </div>
          <p className="flex-none m-0 text-[13px] leading-[1.45] text-sol-texto2">A foto vai direto para o álbum, sem salvar na galeria do aparelho.</p>
        </div>
      )}
    </Tela>
  );
}
