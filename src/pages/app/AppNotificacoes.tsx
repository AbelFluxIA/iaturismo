import { useState } from "react";
import { Link } from "react-router-dom";
import { useClientAuth } from "@/contexts/ClientAuthContext";
import { Aviso, TituloSecao, TopBar, cartao } from "@/components/app/ui";
import AvisosNoCelular, { useEstadoDosAvisos } from "@/components/app/AvisosNoCelular";
import { ehNativo } from "@/lib/nativo";
import { Interruptor } from "@/pages/app/AppCriadorPecas";
import { guardarSomDaSol, somDaSolLigado, tocarSomDaSol } from "@/lib/somDaSol";

// Notificações: liga ou desliga os avisos no celular (com o app fechado) e explica o que chega.
// Só aparece o que existe de verdade: não há chave por tipo de aviso nem horário de silêncio.
const O_QUE_CHEGA = [
  "Alerta de chuva forte ou tempestade na cidade da viagem",
  "Lugar do roteiro que consta fechado no dia",
  "Resumo da manhã: o que tem hoje no seu roteiro",
];

// Apps de loja: lembretes agendados no próprio celular
const O_QUE_CHEGA_NO_APP = [
  "Véspera da viagem: lembrete para ver o roteiro e o checklist",
  "Resumo da manhã: quantas paradas e qual é a primeira",
  "Próxima parada: 30 minutos antes da hora marcada",
  "Depois da viagem: convite para montar o diário",
];

export default function AppNotificacoes() {
  const { profile } = useClientAuth();
  const [estado] = useEstadoDosAvisos();
  // Som da Sol (RA-SOL-14, D-587): a escolha fica neste aparelho; ao ligar, toca uma vez para a pessoa ouvir
  const [som, setSom] = useState(somDaSolLigado);
  function mudarSom(ligado: boolean) {
    guardarSomDaSol(ligado);
    setSom(ligado);
    if (ligado) tocarSomDaSol(profile?.somDaSol);
  }
  return (
    <div className="flex flex-col">
      <TopBar title="Configurações e notificações" back="/app/perfil" />
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-3">
        {ehNativo && estado !== "indisponivel" ? (
          <AvisosNoCelular compacto />
        ) : !profile?.hasCompanion ? (
          <div role="status" data-avisos-com-a-guia className="flex items-center gap-2.5 py-2 pl-3 pr-2 rounded-[14px] bg-sol-atencao border border-sol-atencao-borda text-sol-atencao-texto">
            <span className="flex-1 min-w-0 flex flex-col">
              <span className="text-sm font-extrabold">Avisos no celular</span>
              <span className="text-xs leading-[1.35]">Os avisos no celular fazem parte da Guia: eles acompanham a sua viagem em tempo real.</span>
            </span>
            <Link to="/app/guia/comparar" className="flex-none flex items-center min-h-[44px] px-2.5 rounded-[10px] bg-sol-mar text-white text-[13px] font-bold no-underline">Ver o que muda</Link>
          </div>
        ) : estado === "indisponivel" ? (
          <Aviso>{ehNativo ? "Neste app, os avisos aparecem no Início enquanto ele está aberto. Avisos com o app fechado ainda não estão disponíveis aqui." : "Este navegador não recebe avisos com o app fechado. No celular, abra o app pelo Chrome (Android) ou adicione à tela inicial (iPhone)."}</Aviso>
        ) : (
          <AvisosNoCelular compacto />
        )}
        {/* Só aparece para a conta em que o servidor liga o som (por enquanto, a equipe) */}
        {profile?.somDaSol && (
          <section aria-label="Som da Sol" className={`${cartao} px-4 py-1.5`}>
            <Interruptor data-som-da-sol={som ? "ligado" : "desligado"} ligado={som} aoMudar={mudarSom} titulo="Som da Sol" detalhe="Um som curto quando a Sol responde. Desligado, as mensagens continuam chegando, só sem o som." />
          </section>
        )}
        <section aria-label="O que a Sol avisa" className={`${cartao} flex flex-col gap-2 px-4 py-3.5`}>
          <TituloSecao>O que a Sol avisa</TituloSecao>
          <ul className="m-0 pl-[18px] list-disc flex flex-col gap-1 text-sm leading-[1.4]">
            {(ehNativo ? O_QUE_CHEGA_NO_APP : O_QUE_CHEGA).map((texto) => <li key={texto}>{texto}</li>)}
          </ul>
          <p className="m-0 text-xs leading-[1.4] text-sol-texto2">{ehNativo ? "Os lembretes chegam das 7h às 22h, pelo horário do celular. Alerta de chuva forte e de lugar fechado aparecem no Início quando você abre o app. Dá para desligar aqui quando quiser." : "No máximo 3 avisos por dia, das 8h às 21h. Dá para desligar aqui quando quiser."}</p>
        </section>
        <p className="m-0 px-3 py-2 rounded-xl bg-sol-claro text-xs leading-[1.4]">O SOS não depende dos avisos: ele funciona com tudo desligado.</p>
      </div>
    </div>
  );
}
