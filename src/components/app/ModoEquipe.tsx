import { useState } from "react";
import { Link } from "react-router-dom";
import { LockKeyhole, LockKeyholeOpen } from "lucide-react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";

// Só para as contas de administração: "Desbloquear recursos".
// Ligado: roteiros sem limite e sem cobrança, Guia Sol ativa sem pagamento, conversa sem limite e os
// recursos da V2 visíveis. Desligado: a conta volta a funcionar como a de um usuário comum.
export function ModoEquipe() {
  const { profile, token, refreshProfile } = useClientAuth();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  if (!profile?.admin) return null;
  const ligado = !!profile.equipe?.desbloqueado;

  async function mudar() {
    setErro("");
    setOcupado(true);
    try {
      const res = await fetch(`${API_URL}/api/app/equipe/desbloqueio`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ligado: !ligado }),
      });
      if (!res.ok) setErro((await res.json().catch(() => null))?.error ?? "Não consegui mudar agora.");
      else await refreshProfile();
    } catch { setErro("Sem conexão."); }
    setOcupado(false);
  }

  return (
    <section aria-label="Modo da equipe" className={`flex flex-col gap-2.5 p-4 rounded-[18px] border-[1.5px] ${ligado ? "bg-sol-ok-claro border-sol-ok" : "bg-white border-sol-linha"}`}>
      <div className="flex items-center gap-3">
        <span className={`flex-none w-11 h-11 rounded-full flex items-center justify-center ${ligado ? "bg-sol-ok text-white" : "bg-sol-areia text-sol-fundo"}`}>
          {ligado ? <LockKeyholeOpen size={20} aria-hidden /> : <LockKeyhole size={20} aria-hidden />}
        </span>
        <div className="flex-1 min-w-0">
          <h2 className="m-0 text-[15px] font-extrabold">{ligado ? "Recursos desbloqueados" : "Modo de usuário comum"}</h2>
          <p className="m-0 text-xs leading-snug text-sol-texto2">Só as contas da equipe veem este botão.</p>
        </div>
        <button type="button" role="switch" aria-checked={ligado} aria-label="Desbloquear recursos" disabled={ocupado} onClick={mudar}
          className={`flex-none w-[52px] h-8 rounded-full p-1 transition-colors disabled:opacity-60 ${ligado ? "bg-sol-ok" : "bg-[#C9D1D8]"}`}>
          <span className={`block w-6 h-6 rounded-full bg-white transition-transform ${ligado ? "translate-x-5" : ""}`} />
        </button>
      </div>
      <p className="m-0 text-[13px] leading-snug">
        {ligado
          ? "Roteiros sem limite e sem cobrança, Guia Sol ativa sem pagamento, conversa sem limite diário e os recursos da V2 liberados."
          : "Sua conta está funcionando como a de qualquer pessoa: cota semanal, cobrança e Guia só com pagamento. Ligue para testar tudo sem limite."}
      </p>
      {ligado && profile.equipe?.v2 && <Link to="/app/v2" className="self-start min-h-[36px] flex items-center text-[13px] font-bold text-sol-mar underline">Abrir os recursos da V2</Link>}
      {erro && <p role="alert" className="m-0 text-[13px] font-bold text-sol-sos">{erro}</p>}
    </section>
  );
}
