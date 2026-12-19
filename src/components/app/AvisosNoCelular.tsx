import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, BellRing, X } from "lucide-react";
import { useClientAuth } from "@/contexts/ClientAuthContext";
import { cartao } from "@/components/app/ui";
import { desligarPush, estadoDoPush, ligarPush, type EstadoPush } from "@/lib/push";
import { ehNativo } from "@/lib/nativo";

// Convite para ligar os avisos no celular (com o app fechado), para quem tem a Guia.
// - padrão: faixa de uma linha (Início e "roteiro pronto"), enquanto a pessoa não ligou. "Ligar" leva à tela de
//   Notificações, que explica o que chega e tem o botão de ligar. O "×" ("Agora não") esconde por 7 dias neste
//   aparelho (antes escondia para sempre e quase ninguém ligava).
//   Com ligarAqui, "Ligar" pede a permissão na própria faixa, sem sair da tela onde ela está.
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

export default function AvisosNoCelular({ compacto = false, ligarAqui = false }: { compacto?: boolean; ligarAqui?: boolean }) {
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

  // Acabou de ligar (só acontece com ligarAqui): confirma no mesmo lugar, sem botões
  if (estado === "ligado") {
    return (
      <section aria-label="Avisos no celular" role="status" data-faixa-avisos="ligado" className="flex items-center gap-2 min-h-[48px] px-3 py-1.5 rounded-xl bg-sol-ok-claro text-sol-ok-texto">
        <BellRing size={18} className="flex-none" aria-hidden />
        <span className="flex-1 min-w-0 text-sm font-bold leading-[1.3]">Avisos ligados. {aviso}</span>
      </section>
    );
  }

  // Faixa de uma linha. Bloqueado e "falta instalar" não têm o que ligar aqui: a faixa diz o que houve e
  // leva à tela de Notificações, onde está o passo a passo.
  const parado = estado !== "desligado";
  const titulo = estado === "bloqueado" ? "Avisos bloqueados neste celular"
    : estado === "precisa-instalar" ? "No iPhone, os avisos pedem o app na tela inicial"
    : ehNativo ? "Ligue os lembretes da viagem" : "Ligue os avisos da viagem";
  const acao = "flex-none flex items-center min-h-[44px] px-2 text-sm font-extrabold text-sol-mar no-underline whitespace-nowrap disabled:opacity-60";
  return (
    <section aria-label="Avisos no celular" data-faixa-avisos={estado} className="flex flex-col gap-1">
      <div className={`flex items-center gap-1.5 min-h-[48px] py-0.5 pl-3 pr-1 rounded-xl border ${parado ? "bg-sol-atencao border-sol-atencao-borda" : "bg-sol-claro border-sol-azul-suave"}`}>
        <Bell size={18} strokeWidth={2.2} aria-hidden className={`flex-none max-[374px]:hidden ${parado ? "text-sol-atencao-texto" : "text-sol-claro-texto"}`} />
        <span className={`flex-1 min-w-0 text-sm font-bold leading-[1.3] ${parado ? "text-sol-atencao-texto" : "text-sol-fundo"}`}>{titulo}</span>
        {estado === "desligado" && ligarAqui
          ? <button type="button" disabled={ocupado} onClick={ligar} className={acao}>{ocupado ? "Ligando…" : "Ligar"}</button>
          : <Link to="/app/notificacoes" className={acao}>{estado === "desligado" ? "Ligar" : estado === "bloqueado" ? "Como liberar" : "Ver como"}</Link>}
        <button type="button" aria-label="Agora não" onClick={agoraNao} className="flex-none flex items-center justify-center w-11 h-11 text-sol-texto2"><X size={18} aria-hidden /></button>
      </div>
      {aviso && <span role="status" className="px-1 text-[13px] font-semibold leading-snug text-sol-fundo">{aviso}</span>}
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
    <Link to="/app/notificacoes" aria-label={ligado ? "Notificações: avisos ligados" : "Notificações: avisos desligados, toque para ligar"} className="relative flex-none flex items-center justify-center w-11 h-11 text-sol-fundo no-underline">
      <Bell size={20} strokeWidth={2.2} aria-hidden />
      {!ligado && <span aria-hidden className="absolute top-2 right-2 w-3 h-3 rounded-full bg-sol-sos border-2 border-white" />}
    </Link>
  );
}
