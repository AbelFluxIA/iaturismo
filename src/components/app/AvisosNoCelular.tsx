import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, BellRing } from "lucide-react";
import { useClientAuth } from "@/contexts/ClientAuthContext";
import { cartao } from "@/components/app/ui";
import { desligarPush, estadoDoPush, ligarPush, type EstadoPush } from "@/lib/push";
import { ehNativo } from "@/lib/nativo";

// Convite para ligar os avisos no celular (com o app fechado), para quem tem a Guia.
// - padrão: cartão em destaque (Início e "roteiro pronto"), enquanto a pessoa não ligou. "Agora não"
//   esconde por 7 dias neste aparelho (antes escondia para sempre e quase ninguém ligava).
// - compacto: liga/desliga para as telas de Notificações e de Localização.
// - SinoDosAvisos: sino no topo do Início, com um ponto vermelho enquanto os avisos estão desligados.
const CHAVE = "sol_push_dispensado";
const ESPERA = 7 * 86400000;
const MUDOU = "sol-push-mudou";

function dispensadoAgora(): boolean {
  try {
    const v = localStorage.getItem(CHAVE);
    if (!v) return false;
    const quando = Number(v); // o valor antigo "1" (escondido para sempre) passa a valer como vencido
    return Number.isFinite(quando) && quando > 1 && Date.now() - quando < ESPERA;
  } catch { return false; }
}

// Estado dos avisos neste aparelho; todos os lugares da tela mudam juntos quando a pessoa liga ou desliga
export function useEstadoDosAvisos(): [EstadoPush | null, (e: EstadoPush) => void] {
  const [estado, setEstado] = useState<EstadoPush | null>(null);
  useEffect(() => {
    let vivo = true;
    const ler = () => { estadoDoPush().then((e) => { if (vivo) setEstado(e); }); };
    ler();
    window.addEventListener(MUDOU, ler);
    return () => { vivo = false; window.removeEventListener(MUDOU, ler); };
  }, []);
  return [estado, (e) => { setEstado(e); window.dispatchEvent(new Event(MUDOU)); }];
}

// Apps de loja: lembretes agendados no próprio celular, para todo mundo (com ou sem a Guia)
const explicacaoNativa = (estado: EstadoPush) =>
  estado === "bloqueado" ? "As notificações estão bloqueadas para a Sol neste celular. Libere nos ajustes do celular, em Sol > Notificações, e volte aqui."
    : estado === "ligado" ? "Os lembretes da viagem chegam neste celular mesmo com o app fechado: véspera, resumo da manhã e 30 minutos antes de cada parada, das 7h às 22h."
    : "Receba no celular, mesmo com o app fechado: lembrete na véspera da viagem, resumo da manhã e aviso 30 minutos antes de cada parada.";
const explicacao = (estado: EstadoPush) =>
  ehNativo ? explicacaoNativa(estado)
    : estado === "precisa-instalar" ? "No iPhone, os avisos chegam quando o app está na tela inicial: toque em Compartilhar e em \"Adicionar à Tela de Início\", abra o app por lá e volte aqui."
    : estado === "bloqueado" ? "As notificações estão bloqueadas para o app neste celular. Libere nos ajustes do navegador (ou do celular) e volte aqui."
    : estado === "ligado" ? "Avisos da viagem chegam neste celular mesmo com o app fechado: no máximo 3 por dia, das 8h às 21h."
    : "Receba no celular, mesmo com o app fechado: alerta de chuva forte, lugar do roteiro fechado e o resumo da manhã. No máximo 3 por dia, das 8h às 21h.";

export default function AvisosNoCelular({ compacto = false }: { compacto?: boolean }) {
  const { token, profile } = useClientAuth();
  const [estado, setEstado] = useEstadoDosAvisos();
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [dispensado, setDispensado] = useState(dispensadoAgora);

  if (!token || (!profile?.hasCompanion && !ehNativo) || !estado || estado === "indisponivel") return null;
  if (!compacto && (estado === "ligado" || dispensado) && !aviso) return null;

  async function ligar() {
    setOcupado(true); setAviso(null);
    const r = await ligarPush(token!);
    setAviso(r.erro ?? (r.estado === "ligado" ? (ehNativo ? "Pronto. Um aviso de teste aparece em alguns segundos." : "Pronto. Mandei um aviso de teste para este celular.") : null));
    setEstado(r.estado);
    setOcupado(false);
  }
  async function desligar() { setOcupado(true); const e = await desligarPush(token!); setAviso(null); setEstado(e); setOcupado(false); }
  function agoraNao() { setDispensado(true); setAviso(null); try { localStorage.setItem(CHAVE, String(Date.now())); } catch { /* ok */ } }

  if (compacto) {
    return (
      <section aria-label="Avisos no celular" className={`${cartao} flex gap-3 p-4`}>
        <span className="flex-none w-11 h-11 rounded-xl bg-sol-creme flex items-center justify-center"><BellRing size={22} /></span>
        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          <strong className="text-[15px] leading-tight">Avisos no celular{estado === "ligado" ? ": ligados" : ""}</strong>
          <span className="text-[13px] leading-snug text-sol-texto2">{explicacao(estado)}</span>
          {aviso && <span role="status" className="text-[13px] font-semibold text-sol-fundo">{aviso}</span>}
          {estado === "desligado" && <button type="button" disabled={ocupado} onClick={ligar} className="self-start min-h-[44px] px-4 rounded-xl bg-sol-mar text-white text-sm font-bold disabled:opacity-50">{ocupado ? "Ligando…" : "Ligar avisos"}</button>}
          {estado === "ligado" && <button type="button" disabled={ocupado} onClick={desligar} className="self-start min-h-[44px] px-4 rounded-xl border-[1.5px] border-sol-borda bg-white text-sm font-bold disabled:opacity-50">Desligar avisos</button>}
        </div>
      </section>
    );
  }

  // Acabou de ligar: confirma no mesmo lugar, sem botões
  if (estado === "ligado") {
    return (
      <section aria-label="Avisos no celular" role="status" className="flex items-center gap-3 p-4 rounded-[22px] bg-sol-ok-claro text-sol-ok-texto">
        <BellRing size={24} className="flex-none" />
        <span className="flex-1 text-[15px] font-bold leading-snug">Avisos ligados. {aviso}</span>
      </section>
    );
  }

  return (
    <section aria-label="Avisos no celular" className="flex flex-col gap-3 p-5 rounded-[22px] bg-sol-fundo text-white shadow-[0_6px_20px_rgba(15,42,68,0.25)]">
      <div className="flex items-start gap-3">
        <span className="relative flex-none w-12 h-12 rounded-2xl bg-sol-sun text-sol-fundo flex items-center justify-center">
          <BellRing size={26} />
          <span aria-hidden className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-sol-sos border-2 border-sol-fundo" />
        </span>
        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <strong className="font-display font-extrabold text-[19px] leading-tight">{estado === "desligado" ? (ehNativo ? "Ligue os lembretes da sua viagem" : "Ligue os avisos da sua viagem") : "Avisos da viagem no celular"}</strong>
          <span className="text-[14px] leading-snug text-sol-azul-suave">{explicacao(estado)}</span>
        </div>
      </div>
      {aviso && <span role="status" className="text-[14px] font-semibold text-sol-sun">{aviso}</span>}
      {estado === "desligado" && (
        <button type="button" disabled={ocupado} onClick={ligar} className="flex items-center justify-center gap-2 min-h-[52px] px-4 rounded-[14px] bg-sol-sun text-sol-fundo text-[16px] font-extrabold disabled:opacity-60">
          <Bell size={20} strokeWidth={2.6} /> {ocupado ? "Ligando…" : "Ligar avisos"}
        </button>
      )}
      <button type="button" onClick={agoraNao} className="self-center min-h-[44px] px-4 text-[14px] font-bold text-sol-azul-suave underline underline-offset-2">Agora não</button>
    </section>
  );
}

// Sino no topo do Início: leva à tela de Notificações; o ponto vermelho mostra que os avisos estão desligados
export function SinoDosAvisos() {
  const { token, profile } = useClientAuth();
  const [estado] = useEstadoDosAvisos();
  if (!token || (!profile?.hasCompanion && !ehNativo) || !estado || estado === "indisponivel") return null;
  const ligado = estado === "ligado";
  return (
    <Link to="/app/notificacoes" aria-label={ligado ? "Notificações: avisos ligados" : "Notificações: avisos desligados, toque para ligar"} className="relative flex-none flex items-center justify-center w-11 h-11 rounded-full bg-white border-[1.5px] border-sol-borda text-sol-fundo no-underline">
      <Bell size={20} strokeWidth={2.2} aria-hidden />
      {!ligado && <span aria-hidden className="absolute top-0.5 right-0.5 w-3 h-3 rounded-full bg-sol-sos border-2 border-white" />}
    </Link>
  );
}
