import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { Gift } from "lucide-react";
import { API_URL } from "@/contexts/ClientAuthContext";
import { guardarConvite } from "@/lib/convite";
import { btnPrimario } from "@/components/app/ui";

// Link de convite (/convite/CÓDIGO): tela de boas-vindas com o nome de quem convidou.
// O código fica guardado no aparelho assim que a página abre e só vale no fim do cadastro (RA-IND-02);
// quem já tem conta aberta neste aparelho só abre o app, sem benefício.
// O nome de quem convidou é um enfeite: sem ele (ou sem internet), a tela aparece igual, com a faixa genérica.
// Código que o servidor não conhece: a faixa não promete o dia de Guia, e a pessoa entra do mesmo jeito.
const AVISO_ENTRADA = "Você foi convidado para a Sol! Entre com o seu WhatsApp e ganhe 1 dia de Guia na sua próxima viagem.";
const FORMATO = /^[A-Z0-9]{4,12}$/;

type Quem = { estado: "generico" } | { estado: "nome"; apelido: string } | { estado: "invalido" };

export default function Convite() {
  const { codigo } = useParams();
  const navegar = useNavigate();
  const [logado] = useState(() => { try { return !!localStorage.getItem("sol_client_token"); } catch { return false; } });
  const [quem, setQuem] = useState<Quem>({ estado: "generico" });

  useEffect(() => {
    if (logado || !codigo) return;
    guardarConvite(codigo);
    // A página é de quem recebeu o link: buscadores não a indexam
    const meta = document.createElement("meta"); meta.name = "robots"; meta.content = "noindex, nofollow"; document.head.appendChild(meta);
    const c = codigo.trim().toUpperCase();
    let vivo = true;
    if (FORMATO.test(c)) {
      (async () => {
        try {
          const res = await fetch(`${API_URL}/api/app/publico/convite/${encodeURIComponent(c)}`);
          if (!vivo) return;
          if (res.status === 404) { setQuem({ estado: "invalido" }); return; }
          if (!res.ok) return;
          const d = await res.json().catch(() => null);
          const apelido = typeof d?.apelido === "string" ? d.apelido.trim().slice(0, 40) : "";
          if (vivo && apelido) setQuem({ estado: "nome", apelido });
        } catch { /* sem internet: fica a faixa genérica */ }
      })();
    } else {
      setQuem({ estado: "invalido" });
    }
    return () => { vivo = false; meta.remove(); };
  }, [codigo, logado]);

  if (logado) return <Navigate to="/app" replace />;

  const inicial = quem.estado === "nome" ? (quem.apelido.replace(/^@+/, "").charAt(0) || "S").toUpperCase() : null;
  return (
    <div data-tela="convite" className="min-h-screen flex flex-col min-[720px]:justify-center bg-sol-areia font-corpo text-sol-fundo">
      <div className="flex-1 flex flex-col w-full max-w-[430px] mx-auto px-6 pt-10 pb-10 min-[720px]:flex-none min-[720px]:max-w-[480px] min-[720px]:min-h-[620px] min-[720px]:my-10 min-[720px]:px-10 min-[720px]:rounded-[28px] min-[720px]:bg-white min-[720px]:border min-[720px]:border-sol-linha min-[720px]:shadow-[0_10px_40px_rgba(14,47,69,0.10)]">
        <div className="flex justify-center items-center h-[240px] mt-1">
          <img src="/sol-logo.png" alt="Sol" className="w-[180px] h-[224px] object-contain" />
        </div>

        <div role="status" data-convite-faixa data-convite-estado={quem.estado} className="flex items-center gap-3 mt-1 mb-4 px-3.5 py-3 rounded-[14px] bg-[#FEF1CC] text-sol-fundo">
          <span aria-hidden className="flex-none flex items-center justify-center w-9 h-9 rounded-full bg-sol-sun text-sol-fundo font-display font-extrabold text-[15px]">
            {inicial ?? <Gift size={18} strokeWidth={2.4} />}
          </span>
          <span className="min-w-0 text-sm leading-[1.4] [overflow-wrap:anywhere]">
            <strong data-convite-titulo>{quem.estado === "nome" ? `Convite de ${quem.apelido}` : "Você foi convidado para a Sol"}</strong><br />
            {quem.estado === "invalido"
              ? "Entre com o seu WhatsApp para começar."
              : <>Conclua o cadastro e ganhe <strong>1 dia de Guia</strong> para uma viagem com data futura.</>}
          </span>
        </div>

        <div className="flex flex-col gap-3.5">
          <h1 className="m-0 font-display font-extrabold text-[30px] leading-[1.02] tracking-[-0.03em]">Sua viagem inteligente</h1>
          <p className="m-0 text-[15px] leading-[1.45] text-sol-texto2">
            Roteiro, mapa, álbum e segurança no mesmo lugar, para qualquer destino. A Sol também atende você no WhatsApp.
          </p>
        </div>

        <div className="mt-auto pt-8 flex flex-col gap-3">
          <button type="button" data-comecar onClick={() => navegar("/app/entrar", { state: quem.estado === "invalido" ? undefined : { aviso: AVISO_ENTRADA } })} className={btnPrimario}>
            Começar com meu WhatsApp
          </button>
          <Link to="/app/entrar" data-ja-tenho-conta className="flex items-center justify-center min-h-[48px] rounded-[14px] text-base font-semibold text-sol-fundo no-underline">
            Já tenho conta
          </Link>
        </div>
      </div>
    </div>
  );
}
