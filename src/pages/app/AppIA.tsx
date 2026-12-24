import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useClientAuth } from "@/contexts/ClientAuthContext";
import { AceiteDeIA, gravarAceiteDeIA } from "@/components/app/AceiteDeIA";
import { Aviso, TopBar, btnSecundario } from "@/components/app/ui";

// Perfil, "IA de terceiros": ver o aceite e mudar de ideia quando quiser.
export default function AppIA() {
  const { profile, token, refreshProfile } = useClientAuth();
  const navegar = useNavigate();
  const [ocupado, setOcupado] = useState(false);
  const aceite = profile?.consentimentos?.ia_terceiros;

  async function desligar() {
    if (!window.confirm("Desligar a IA de terceiros? A conversa com a Sol e os comentários de foto param de funcionar no app até você aceitar de novo.")) return;
    setOcupado(true);
    if (await gravarAceiteDeIA(token, false)) await refreshProfile();
    setOcupado(false);
  }

  return (
    <div className="flex flex-col min-h-[70dvh]">
      <TopBar title="IA de terceiros" back="/app/perfil" />
      {aceite?.aceito ? (
        <div className="flex flex-col gap-3 px-5">
          <Aviso tom="ok">Aceita em {new Date(aceite.em).toLocaleDateString("pt-BR")}. A conversa com a Sol e os comentários de foto estão ligados.</Aviso>
          <p className="m-0 text-sm leading-snug text-sol-texto2">
            A Sol envia à OpenAI (Estados Unidos) e ao Google (Gemini) as mensagens, os áudios e as fotos que você manda, o destino e as preferências da viagem e, nos recursos de perto, a sua localização. Elas processam o conteúdo só para responder a você. A Sol não envia seu nome, seu número de WhatsApp nem a data de nascimento. O que você mesmo disser em um áudio ou mostrar em uma foto vai como está.
          </p>
          <button type="button" disabled={ocupado} onClick={desligar} className={btnSecundario}>{ocupado ? "Desligando..." : "Desligar a IA de terceiros"}</button>
        </div>
      ) : (
        <AceiteDeIA aoRecusar={() => navegar("/app/perfil")} />
      )}
    </div>
  );
}
