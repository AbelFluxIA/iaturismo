// Som da Sol (RA-SOL-14, D-587): um som curto quando chega mensagem nova da Sol com a conversa aberta.
// - Quem ouve: só a conta em que o servidor liga (profile.somDaSol). Hoje é só a equipe, porque o arquivo
//   /sons/sol-mensagem.mp3 ainda é o rascunho, não o som final. Abrir para todo mundo é uma troca só, no
//   servidor (SOM_DA_SOL=todos); aqui no app não muda nada.
// - A pessoa liga ou desliga em Configurações e notificações. A escolha fica neste aparelho e nasce ligada.
//   Desligado, as mensagens chegam do mesmo jeito, só sem o som.
// - Toca pelo som comum da página (um único <audio>, reaproveitado), sem Web Audio. O volume é o do celular.
// - Nunca dá erro: se o navegador não deixar tocar, fica em silêncio.

const CHAVE = "sol_som_da_sol"; // "0" = desligado; qualquer outro valor (ou nenhum) = ligado
const ARQUIVO = "/sons/sol-mensagem.mp3";
const VOLUME = 0.5; // discreto; o iPhone ignora este número e usa só o volume do aparelho
const INTERVALO_MS = 1500; // várias mensagens juntas tocam uma vez só

let audio: HTMLAudioElement | null = null;
let ultimaVez = 0;
let preparado = false;

// A escolha da pessoa neste aparelho (ligado enquanto ela não desligar)
export function somDaSolLigado(): boolean {
  try { return localStorage.getItem(CHAVE) !== "0"; } catch { return true; }
}

export function guardarSomDaSol(ligado: boolean): void {
  try { localStorage.setItem(CHAVE, ligado ? "1" : "0"); } catch { /* sem armazenamento: vale o padrão (ligado) */ }
}

function elemento(): HTMLAudioElement | null {
  try {
    if (!audio) {
      audio = new Audio(ARQUIVO);
      audio.preload = "auto";
      audio.volume = VOLUME;
    }
    return audio;
  } catch { return null; }
}

// iPhone (Safari 16.4 ou mais novo): som do tipo "ambiente" respeita a chave de silencioso e não interrompe a
// música de outro app. Vale só enquanto o som toca; depois volta ao automático (a gravação de áudio e a
// conversa por voz precisam do modo normal). Em navegador sem esse recurso, não faz nada.
function somAmbiente(ligar: boolean): void {
  try {
    const sessao = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (sessao) sessao.type = ligar ? "ambient" : "auto";
  } catch { /* navegador sem o recurso */ }
}

// Toca o som uma vez. "liberado" é o profile.somDaSol da conta. Não toca com o som desligado pela pessoa,
// com a conta sem o recurso, com o app fora da tela nem duas vezes em menos de 1,5 s.
export function tocarSomDaSol(liberado: boolean | undefined): void {
  try {
    if (!liberado || !somDaSolLigado()) return;
    if (typeof document === "undefined" || document.visibilityState !== "visible") return;
    const agora = Date.now();
    if (agora - ultimaVez < INTERVALO_MS) return;
    const a = elemento();
    if (!a) return;
    ultimaVez = agora;
    a.muted = false;
    a.currentTime = 0;
    somAmbiente(true);
    a.onended = () => somAmbiente(false);
    const tocando = a.play();
    // O navegador pode recusar (som sem toque da pessoa, arquivo que não carregou): fica em silêncio
    if (tocando && typeof tocando.catch === "function") tocando.catch(() => { somAmbiente(false); /* sem som desta vez */ });
  } catch { /* sem som desta vez */ }
}

// No iPhone, o navegador só deixa tocar sozinho um som que já foi tocado num toque da pessoa. Então, no
// primeiro toque (ou tecla) depois de a conversa abrir, o som é tocado mudo e parado na hora: a pessoa não
// ouve nada, e a resposta da Sol, que chega segundos depois, já pode tocar. Acontece uma vez por abertura do app.
export function prepararSomDaSol(liberado: boolean | undefined): void {
  try {
    if (preparado || !liberado || !somDaSolLigado() || typeof document === "undefined") return;
    preparado = true;
    const parar = () => {
      document.removeEventListener("click", destravar, true);
      document.removeEventListener("keydown", destravar, true);
    };
    const destravar = () => {
      try {
        const a = elemento();
        if (!a) { parar(); return; }
        if (!a.paused && !a.ended) return; // já está tocando (de verdade ou nesta preparação)
        a.muted = true;
        const tocando = a.play();
        if (!tocando || typeof tocando.then !== "function") { a.pause(); a.muted = false; parar(); return; }
        tocando.then(
          () => {
            parar();
            // Se o som de verdade começou nesse meio-tempo (ele tira o mudo), não interrompe
            if (a.muted) { a.pause(); a.currentTime = 0; a.muted = false; }
          },
          () => { a.muted = false; /* ainda não deixou: tenta no próximo toque */ },
        );
      } catch { /* tenta no próximo toque */ }
    };
    document.addEventListener("click", destravar, true);
    document.addEventListener("keydown", destravar, true);
  } catch { /* sem preparação: o som pode ficar mudo neste navegador */ }
}
