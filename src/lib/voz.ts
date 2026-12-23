// Conversa por voz em tempo real com a Sol (V2 · VOZ-01 a 03, RA-VOZ-01 a 11).
// O app abre um WebSocket com o servidor da Sol (/api/app/voz/ws), manda o som do microfone em pedaços de 100 ms
// (PCM de 16 bits, 16 kHz, mono) e toca o som que volta (PCM de 16 bits, 24 kHz). O servidor liga isso ao serviço
// de voz do Google; a chave do Google nunca vem para o aparelho. Interromper a Sol é só falar por cima: o serviço
// avisa ("interrompido") e o app para de tocar na hora.
// O áudio não é gravado em lugar nenhum. O que foi dito vira texto e entra no histórico da conversa.
import { API_NATIVA, ehNativo } from "@/lib/nativo";

export interface SituacaoDaVoz {
  disponivel: boolean;
  motivo?: "desligada" | "limite";
  comGuia: boolean;
  periodo: "mes" | "dia";
  limiteSeg: number;
  usadoSeg: number;
  restanteSeg: number;
}
export type EstadoDaVoz = "conectando" | "ouvindo" | "falando" | "pensando" | "mudo";
export interface BotaoDaVoz { texto: string; tela?: string; local?: boolean }
export interface EventosDaVoz {
  estado(e: EstadoDaVoz): void;
  pronto(d: { restanteSeg: number; periodo: "mes" | "dia"; comGuia: boolean }): void;
  voce(pedaco: string): void;
  sol(pedaco: string): void;
  resposta(texto: string, botoes: BotaoDaVoz[]): void;
  fimDaVez(): void;
  silencio(): void;
  restante(seg: number): void;
  nivel(n: number): void;
  fim(motivo: string, dados?: Record<string, unknown>): void;
}

// Endereço do WebSocket: no app das lojas e no site é o servidor da Sol direto (o site do app na Vercel não repassa
// WebSocket). VITE_VOZ_WS troca o endereço nos testes.
export function enderecoDaVoz(): string {
  const env = import.meta.env as Record<string, string | undefined>;
  if (env.VITE_VOZ_WS) return env.VITE_VOZ_WS;
  const base = env.VITE_API_URL || API_NATIVA;
  return `${base.replace(/^http/, "ws")}/api/app/voz/ws`;
}

export const vozPossivel = (): boolean =>
  typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof WebSocket !== "undefined" &&
  (typeof AudioContext !== "undefined" || typeof (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext !== "undefined");

export async function lerSituacaoDaVoz(apiUrl: string, token: string): Promise<SituacaoDaVoz | null> {
  try {
    const r = await fetch(`${apiUrl}/api/app/voz`, { headers: { Authorization: `Bearer ${token}` } });
    if (!r.ok) return null;
    const d = await r.json();
    return typeof d?.disponivel === "boolean" ? (d as SituacaoDaVoz) : null;
  } catch { return null; }
}

// Primeira vez: a tela explica o microfone antes do pedido do celular (RA-VOZ-06)
const CHAVE_EXPLICADA = "sol_voz_explicada";
export const vozJaExplicada = () => { try { return localStorage.getItem(CHAVE_EXPLICADA) === "1"; } catch { return false; } };
export const marcarVozExplicada = () => { try { localStorage.setItem(CHAVE_EXPLICADA, "1"); } catch { /* sem armazenamento */ } };

// Processador do microfone: reduz para 16 kHz (média das amostras de cada passo) e entrega pedaços de 100 ms
const CAPTURA = `
class SolCaptura extends AudioWorkletProcessor {
  constructor() { super(); this.razao = sampleRate / 16000; this.buf = new Int16Array(1600); this.n = 0; this.pos = 0; this.soma = 0; this.cont = 0; }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      this.soma += ch[i]; this.cont++; this.pos += 1;
      if (this.pos >= this.razao) {
        this.pos -= this.razao;
        const v = Math.max(-1, Math.min(1, this.soma / this.cont)); this.soma = 0; this.cont = 0;
        this.buf[this.n++] = v < 0 ? v * 0x8000 : v * 0x7fff;
        if (this.n === this.buf.length) { this.port.postMessage(this.buf.buffer.slice(0)); this.n = 0; }
      }
    }
    return true;
  }
}
registerProcessor('sol-captura', SolCaptura);
`;

export class ConversaPorVoz {
  private ws: WebSocket | null = null;
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private no: AudioNode | null = null;
  private fonte: MediaStreamAudioSourceNode | null = null;
  private tocando: AudioBufferSourceNode[] = [];
  private proxima = 0;
  private mudo = false;
  private pensando = false;
  private pronto = false;
  private acabou = false;
  private ultimoEstado: EstadoDaVoz | null = null;

  constructor(private ev: EventosDaVoz) {}

  get rodando(): boolean { return this.ctx?.state === "running"; }

  /** Pede o microfone e prepara o som. Chamar dentro de um toque (o iPhone só libera o som assim). */
  async abrirMicrofone(): Promise<"ok" | "negado" | "sem_suporte"> {
    if (!vozPossivel()) return "sem_suporte";
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
    } catch (e) {
      const nome = (e as { name?: string })?.name ?? "";
      return /NotAllowed|Permission|Security/i.test(nome) ? "negado" : "sem_suporte";
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new Ctx();
    await this.ctx.resume().catch(() => {});
    return "ok";
  }

  /** Tenta ligar o som de novo (depois de um toque, quando o celular segurou o som). */
  async retomar(): Promise<boolean> {
    await this.ctx?.resume().catch(() => {});
    return this.rodando;
  }

  async conectar(token: string, idioma: string, posicao?: { lat: number; lng: number } | null): Promise<void> {
    if (!this.ctx || !this.stream) throw new Error("microfone fechado");
    this.mudarEstado("conectando");
    await this.ligarCaptura();
    const ws = new WebSocket(enderecoDaVoz());
    ws.binaryType = "arraybuffer";
    this.ws = ws;
    ws.onopen = () => ws.send(JSON.stringify({ tipo: "inicio", token, idioma, ...(posicao ? { posicao } : {}), app: ehNativo ? "loja" : "web" }));
    ws.onmessage = (e) => {
      if (e.data instanceof ArrayBuffer) { this.tocar(e.data); return; }
      let m: Record<string, unknown>;
      try { m = JSON.parse(String(e.data)); } catch { return; }
      switch (m.tipo) {
        case "pronto": this.pronto = true; this.mudarEstado(this.mudo ? "mudo" : "ouvindo"); this.ev.pronto(m as never); break;
        case "voce": this.ev.voce(String(m.texto ?? "")); break;
        case "sol": this.ev.sol(String(m.texto ?? "")); break;
        case "interrompido": this.pararDeTocar(); break;
        case "pensando": this.pensando = true; this.atualizarEstado(); break;
        case "resposta": this.pensando = false; this.ev.resposta(String(m.texto ?? ""), Array.isArray(m.botoes) ? (m.botoes as BotaoDaVoz[]) : []); this.atualizarEstado(); break;
        case "fim_da_vez": this.ev.fimDaVez(); break;
        case "silencio": this.ev.silencio(); break;
        case "restante": this.ev.restante(Number(m.seg) || 0); break;
        case "limite": this.terminar(String(m.periodo ?? "limite") === "dia" ? "dia" : m.motivo === "sessoes" ? "sessoes" : "mes", m); break;
        case "indisponivel": this.terminar("indisponivel"); break;
        case "encerrado": this.terminar(String(m.motivo ?? "fim"), m); break;
      }
    };
    ws.onclose = () => { if (!this.acabou) this.terminar(this.pronto ? "falha" : "indisponivel"); };
    ws.onerror = () => { /* o onclose resolve */ };
  }

  silenciar(sim: boolean): void {
    this.mudo = sim;
    if (this.stream) for (const t of this.stream.getAudioTracks()) t.enabled = !sim;
    this.enviarJson({ tipo: "mudo", ligado: sim });
    this.atualizarEstado();
  }

  continuar(): void { this.enviarJson({ tipo: "continuo" }); }

  /** Toque num botão pronto: vai como se a pessoa tivesse falado */
  dizer(texto: string): void { this.enviarJson({ tipo: "texto", texto }); }

  encerrar(motivo = "fim"): void {
    this.enviarJson({ tipo: "fim" });
    this.terminar(motivo);
  }

  private enviarJson(m: Record<string, unknown>) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }

  private async ligarCaptura(): Promise<void> {
    const ctx = this.ctx!;
    this.fonte = ctx.createMediaStreamSource(this.stream!);
    const enviar = (buf: ArrayBuffer) => {
      if (this.mudo || !this.pronto || this.ws?.readyState !== WebSocket.OPEN) return;
      this.ws.send(buf);
      const pcm = new Int16Array(buf);
      let soma = 0;
      for (let i = 0; i < pcm.length; i += 4) soma += (pcm[i] / 32768) ** 2;
      this.ev.nivel(Math.min(1, Math.sqrt(soma / (pcm.length / 4)) * 4));
    };
    const silencioso = ctx.createGain();
    silencioso.gain.value = 0;
    silencioso.connect(ctx.destination);
    if (ctx.audioWorklet && typeof AudioWorkletNode !== "undefined") {
      const url = URL.createObjectURL(new Blob([CAPTURA], { type: "application/javascript" }));
      try { await ctx.audioWorklet.addModule(url); } finally { URL.revokeObjectURL(url); }
      const no = new AudioWorkletNode(ctx, "sol-captura");
      no.port.onmessage = (e) => enviar(e.data as ArrayBuffer);
      this.fonte.connect(no); no.connect(silencioso);
      this.no = no;
      return;
    }
    // Celular antigo sem AudioWorklet: o mesmo cálculo no ScriptProcessor
    const razao = ctx.sampleRate / 16000;
    let pos = 0, somaA = 0, cont = 0, n = 0;
    let buf = new Int16Array(1600);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    proc.onaudioprocess = (e) => {
      const ch = e.inputBuffer.getChannelData(0);
      for (let i = 0; i < ch.length; i++) {
        somaA += ch[i]; cont++; pos += 1;
        if (pos >= razao) {
          pos -= razao;
          const v = Math.max(-1, Math.min(1, somaA / cont)); somaA = 0; cont = 0;
          buf[n++] = v < 0 ? v * 0x8000 : v * 0x7fff;
          if (n === buf.length) { enviar(buf.buffer); buf = new Int16Array(1600); n = 0; }
        }
      }
    };
    this.fonte.connect(proc); proc.connect(silencioso);
    this.no = proc;
  }

  private tocar(dado: ArrayBuffer) {
    const ctx = this.ctx;
    if (!ctx || this.acabou || dado.byteLength < 2) return;
    const pcm = new Int16Array(dado, 0, Math.floor(dado.byteLength / 2));
    const ab = ctx.createBuffer(1, pcm.length, 24000);
    const canal = ab.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) canal[i] = pcm[i] / 32768;
    const src = ctx.createBufferSource();
    src.buffer = ab;
    src.connect(ctx.destination);
    const agora = ctx.currentTime;
    if (this.proxima < agora + 0.04) this.proxima = agora + 0.04;
    src.start(this.proxima);
    this.proxima += ab.duration;
    this.tocando.push(src);
    src.onended = () => { this.tocando = this.tocando.filter((s) => s !== src); this.atualizarEstado(); };
    this.atualizarEstado();
  }

  private pararDeTocar() {
    for (const s of this.tocando) { try { s.onended = null; s.stop(); } catch { /* já parou */ } }
    this.tocando = [];
    this.proxima = 0;
    this.atualizarEstado();
  }

  private atualizarEstado() {
    if (!this.pronto || this.acabou) return;
    this.mudarEstado(this.tocando.length ? "falando" : this.pensando ? "pensando" : this.mudo ? "mudo" : "ouvindo");
  }
  private mudarEstado(e: EstadoDaVoz) { if (e !== this.ultimoEstado) { this.ultimoEstado = e; this.ev.estado(e); } }

  private terminar(motivo: string, dados?: Record<string, unknown>) {
    if (this.acabou) return;
    this.acabou = true;
    this.pararDeTocar();
    try { this.ws?.close(); } catch { /* já fechou */ }
    try { this.fonte?.disconnect(); this.no?.disconnect(); } catch { /* já desligou */ }
    for (const t of this.stream?.getTracks() ?? []) t.stop(); // o microfone desliga na hora (VOZ-01, critério 8)
    void this.ctx?.close().catch(() => {});
    this.ev.fim(motivo, dados);
  }
}
