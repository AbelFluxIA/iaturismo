import { CloudRain, MapPinOff, Sunrise } from "lucide-react";
import { useClientAuth } from "@/contexts/ClientAuthContext";
import { Aviso, TopBar, cartao } from "@/components/app/ui";
import AvisosNoCelular, { useEstadoDosAvisos } from "@/components/app/AvisosNoCelular";
import { ehNativo } from "@/lib/nativo";

// Notificações: liga ou desliga os avisos no celular (com o app fechado) e explica o que chega.
const O_QUE_CHEGA = [
  { Icon: CloudRain, texto: "Alerta de chuva forte ou tempestade na cidade da viagem" },
  { Icon: MapPinOff, texto: "Lugar do roteiro que consta fechado no dia" },
  { Icon: Sunrise, texto: "Resumo da manhã: o que tem hoje no seu roteiro" },
];

export default function AppNotificacoes() {
  const { profile } = useClientAuth();
  const [estado] = useEstadoDosAvisos();
  return (
    <div className="flex flex-col">
      <TopBar title="Notificações" back="/app/perfil" />
      <div className="flex flex-col gap-3 px-5 pt-2 pb-6">
        {!profile?.hasCompanion ? (
          <Aviso>Os avisos no celular fazem parte da Guia Sol: eles acompanham a sua viagem em tempo real.</Aviso>
        ) : estado === "indisponivel" ? (
          <Aviso>{ehNativo ? "Neste app, os avisos aparecem no Início enquanto ele está aberto. Avisos com o app fechado ainda não estão disponíveis aqui." : "Este navegador não recebe avisos com o app fechado. No celular, abra o app pelo Chrome (Android) ou adicione à tela inicial (iPhone)."}</Aviso>
        ) : (
          <AvisosNoCelular compacto />
        )}
        <section className={`${cartao} flex flex-col`}>
          <h2 className="m-0 px-4 pt-4 pb-1 text-[15px] font-extrabold">O que a Sol avisa</h2>
          <ul className="m-0 p-0 list-none flex flex-col">
            {O_QUE_CHEGA.map(({ Icon, texto }) => (
              <li key={texto} className="flex items-center gap-3 min-h-[52px] px-4 py-2 border-b border-[#F0E9DD] last:border-b-0 text-[15px] leading-snug">
                <Icon size={20} className="flex-none text-sol-mar" />{texto}
              </li>
            ))}
          </ul>
        </section>
        <p className="m-0 text-xs text-sol-texto2">No máximo 3 avisos por dia, das 8h às 21h. Dá para desligar aqui quando quiser.</p>
      </div>
    </div>
  );
}
