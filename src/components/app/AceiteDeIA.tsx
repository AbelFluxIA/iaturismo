import { useState } from "react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { VERSAO_DOS_TEXTOS, paginaSol } from "@/lib/paginas";
import { btnPrimario, btnSecundario, cartao } from "@/components/app/ui";

// Aceite de IA de terceiros (tela ConsentimentoIA do protótipo de 26/11).
// Diferença do protótipo, de propósito: lá diz que a Sol não envia o nome; hoje o servidor envia o nome à IA
// (bloco "Nome do cliente" do prompt), então o texto diz a verdade. Se o nome deixar de ir, voltar ao texto do protótipo. Sem o aceite, a conversa e os
// comentários de foto ficam desligados; o resto do app continua. Dá para mudar em Perfil.
const BLOCOS: [string, string][] = [
  ["O que é enviado", "As mensagens que você escreve, os áudios e as fotos que você manda para a Sol, o destino e as preferências da viagem e, quando você usa os recursos de perto, sua localização."],
  ["Para quem", "OpenAI (Estados Unidos) e Google (Gemini). Elas processam o conteúdo só para responder a você. O seu nome vai junto, para a Sol tratar você pelo nome. A Sol não envia seu número de WhatsApp nem a data de nascimento."],
  ["Você decide", "Sem o aceite, a conversa e os comentários de foto ficam desligados. O resto do app continua. Você muda de ideia quando quiser em Perfil, IA de terceiros."],
];

export async function gravarAceiteDeIA(token: string | null, aceito: boolean): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/app/consentimento`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ tipo: "ia_terceiros", versao: VERSAO_DOS_TEXTOS, aceito }),
    });
    return res.ok;
  } catch { return false; }
}

export function AceiteDeIA({ aoRecusar }: { aoRecusar: () => void }) {
  const { token, refreshProfile } = useClientAuth();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");

  async function aceitar() {
    setErro("");
    setOcupado(true);
    if (await gravarAceiteDeIA(token, true)) await refreshProfile();
    else setErro("Não consegui gravar agora. Confira a internet e tente de novo.");
    setOcupado(false);
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto flex flex-col gap-3 px-5 py-4">
      <p className="m-0 text-[15px] leading-snug">
        A Sol usa inteligência artificial de empresas parceiras para responder, montar roteiros e comentar fotos. Precisamos do seu aceite.
      </p>
      {BLOCOS.map(([titulo, texto]) => (
        <div key={titulo} className={`${cartao} flex flex-col gap-1 p-3.5`}>
          <strong className="text-sm">{titulo}</strong>
          <span className="text-sm leading-snug text-sol-texto2">{texto}</span>
        </div>
      ))}
      <p className="m-0 text-[13px] leading-snug text-sol-texto2">
        A resposta da IA pode errar. Confira horários, preços e segurança. Se algo vier errado ou ofensivo, toque em Reportar.{" "}
        <a href={paginaSol("privacidade")} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline">Política de privacidade</a>
      </p>
      {erro && <p role="alert" className="m-0 text-sm font-bold text-sol-sos">{erro}</p>}
      <div className="mt-auto pt-2 grid grid-cols-2 gap-2.5">
        <button type="button" disabled={ocupado} onClick={aoRecusar} className={btnSecundario}>Agora não</button>
        <button type="button" disabled={ocupado} onClick={aceitar} className={`${btnPrimario} disabled:opacity-60`}>{ocupado ? "Gravando..." : "Aceito"}</button>
      </div>
    </div>
  );
}
