import { MessageCircle } from "lucide-react";
import { TituloSecao, TopBar, btnPrimario, cartao } from "@/components/app/ui";

// "Sol no WhatsApp" (RA-SOL-07): o número, o que dá para fazer lá e o que é só no app. Abre pela conversa da Sol.
const SOL_WHATSAPP = (import.meta.env.VITE_SOL_PHONE as string | undefined)?.replace(/\D/g, "") || "";

export default function AppWhatsapp() {
  const numero = SOL_WHATSAPP.replace(/^(\d{2})(\d{2})(\d{4,5})(\d{4})$/, "+$1 $2 $3-$4");
  const item = "flex items-start gap-2.5 px-4 py-2.5 border-b border-[#F0E9DD] last:border-b-0 text-[15px] leading-snug";
  return (
    <div className="flex flex-col gap-3 pb-6">
      <TopBar title="Sol no WhatsApp" back="/app/chat" />
      <div className="flex flex-col gap-3 px-5">
        <section className={`${cartao} flex flex-col gap-1 p-[18px]`}>
          <span className="text-[13px] font-semibold text-sol-texto2">Número da Sol</span>
          <span className="font-display font-extrabold text-[22px]">{numero || "WhatsApp da Sol"}</span>
          <span className="text-[13px] text-sol-texto2">É a mesma conversa do app: o que você fala lá aparece aqui, e o que fala aqui aparece lá.</span>
        </section>
        <TituloSecao>O que dá para fazer no WhatsApp</TituloSecao>
        <ul className={`${cartao} m-0 p-0 list-none overflow-hidden`}>
          {["Conversar por texto, áudio e foto", "Criar um roteiro e receber o link", "Tirar dúvidas da viagem", "Receber a foto personalizada da viagem"].map((t) => <li key={t} className={item}>{t}</li>)}
        </ul>
        <TituloSecao>O que é só no app</TituloSecao>
        <ul className={`${cartao} m-0 p-0 list-none overflow-hidden`}>
          {["SOS e contatos de emergência", "Mapa do roteiro e checklist", "Álbum de fotos", "Tradutor", "Perfil, privacidade e exclusão da conta"].map((t) => <li key={t} className={item}>{t}</li>)}
        </ul>
        {SOL_WHATSAPP && (
          <a href={`https://wa.me/${SOL_WHATSAPP}`} target="_blank" rel="noopener noreferrer" className={`${btnPrimario} no-underline`}>
            <MessageCircle size={18} /> Abrir o WhatsApp
          </a>
        )}
      </div>
    </div>
  );
}
