import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Carregando, TopBar, btnPrimario } from "@/components/app/ui";
import { temV2 } from "@/lib/v2";
import { podeDizerGratis } from "@/lib/loja";

// V2 · COD: "Tenho um código promocional" (telas V2_CodigoResgatar, V2_CodigoAceito e V2_CodigoErro).
// A pessoa digita o código que ganhou de um parceiro; sendo válido, a conta ganha 1 mês da Guia na hora.
// Com a Guia já paga, o mês soma ao fim dela. Código inválido, vencido, sem resgates ou já usado mostra o motivo exato.
// O endereço pode trazer ?c=CODIGO: isso só preenche o campo. O resgate acontece apenas no toque em "Resgatar".

// A frase "No Início, você vai ver uma propaganda..." só entra quando a faixa "Patrocinado" estiver no Início
// (ela lê GET /api/app/v2/codigo/propaganda). Enquanto a faixa não existir, fica desligada para a tela não prometer o que não aparece.
const PROPAGANDA_NO_INICIO = false;
// D-326: a palavra "grátis" (que o protótipo traz) só entra a partir de 01/01/2027
const GRATIS = podeDizerGratis() ? " grátis" : "";
const O_MES = podeDizerGratis() ? "mês grátis" : "mês do código";

interface Aceito { parceiro: string; dias: number; guia: { pagaAte: string | null; liberadaAte: string | null; inicio: string; ate: string } }
interface Recusa { motivo: string; titulo: string; detalhe: string }

const soCodigo = (v: string) => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9 -]/g, "").slice(0, 40);
// "seg 05/10": o dia do calendário, como está na data (sem mexer com fuso)
const diaCurto = (iso: string) => {
  const semana = new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "short", timeZone: "UTC" }).replace(".", "");
  return `${semana} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
};
const tempo = (dias: number) => (dias === 30 ? "1 mês" : `${dias} dias`);

const campo = "h-12 w-full box-border px-3.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-base text-sol-fundo placeholder:text-sol-texto2 focus:outline-none focus:border-sol-mar";
const titulo = "m-0 mt-1 font-display font-extrabold text-2xl leading-[1.15]";

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="flex justify-between gap-3 py-[9px] border-t border-[#EEF1F4] text-sm">
      <span className="text-sol-texto2">{rotulo}</span>
      <strong className="text-right">{valor}</strong>
    </div>
  );
}

export default function AppCodigo() {
  const { token, profile, refreshProfile } = useClientAuth();
  const [busca] = useSearchParams();
  const [codigo, setCodigo] = useState(() => soCodigo(busca.get("c") ?? ""));
  const [enviando, setEnviando] = useState(false);
  const [falha, setFalha] = useState("");
  const [recusa, setRecusa] = useState<Recusa | null>(null);
  const [aceito, setAceito] = useState<Aceito | null>(null);
  const entrada = useRef<HTMLInputElement>(null);

  if (profile && !temV2(profile)) return <Navigate to="/app/perfil" replace />;
  if (!profile) return <Carregando />;

  async function resgatar(e: FormEvent) {
    e.preventDefault();
    if (enviando || recusa || !codigo.trim()) return;
    setEnviando(true); setFalha(""); setRecusa(null);
    try {
      const r = await fetch(`${API_URL}/api/app/v2/codigo/resgatar`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ codigo }) });
      const d = await r.json().catch(() => null);
      if (r.ok && d?.ok && d.guia?.ate && d.guia?.inicio) {
        setAceito({ parceiro: String(d.parceiro ?? "um parceiro da Sol"), dias: Number(d.dias) || 30, guia: d.guia });
        void refreshProfile();
      } else if (d?.motivo) {
        setRecusa({ motivo: String(d.motivo), titulo: String(d.titulo ?? d.error ?? "Não consegui resgatar este código."), detalhe: String(d.detalhe ?? "") });
      } else {
        setFalha(d?.error ?? "Não consegui resgatar agora. Tente de novo em instantes.");
      }
    } catch { setFalha("Sem conexão. Confira a internet e tente de novo."); }
    setEnviando(false);
  }
  function outroCodigo() {
    setRecusa(null); setFalha(""); setCodigo("");
    requestAnimationFrame(() => entrada.current?.focus());
  }
  // Mexer no campo depois de um erro volta para a tela de digitar (dá para corrigir uma letra e tentar de novo)
  function mudar(v: string) { setCodigo(soCodigo(v)); if (recusa) setRecusa(null); if (falha) setFalha(""); }

  if (aceito) {
    const g = aceito.guia;
    const liberada = g.liberadaAte && g.liberadaAte >= (g.pagaAte ?? "") ? g.liberadaAte : null;
    const jaTinha = !!g.pagaAte || !!liberada;
    return (
      <div className="flex flex-col">
        <TopBar title="Código promocional" step="Perfil" back="/app/perfil" />
        <div data-codigo-aceito className="flex flex-col gap-3 px-5 pt-1 pb-4">
          <span aria-hidden="true" className="self-start w-14 h-14 rounded-full bg-[#DCEFE6] flex items-center justify-center">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#14533C" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12 5 5 9-10" /></svg>
          </span>
          <h2 className={titulo}>Pronto: {tempo(aceito.dias)}{GRATIS} da Guia</h2>
          <div role="status" className="flex gap-2.5 items-start px-3.5 py-3 rounded-[14px] bg-[#E8F5EE] text-[#14533C] border border-[#BFE3CF] text-sm leading-[1.45]">
            <span className="[overflow-wrap:anywhere]">Presente de {aceito.parceiro}. {jaTinha ? "A Guia já está ativa com o mês a mais." : "A Guia já está ativa."}</span>
          </div>
          <div className="flex flex-col px-4 py-3.5 rounded-2xl bg-white border border-sol-linha">
            {g.pagaAte && <Linha rotulo="Guia paga até" valor={`${diaCurto(g.pagaAte)}, 23:59`} />}
            {liberada && <Linha rotulo="Guia liberada até" valor={`${diaCurto(liberada)}, 23:59`} />}
            <Linha rotulo={O_MES.charAt(0).toUpperCase() + O_MES.slice(1)} valor={`${diaCurto(g.inicio)} a ${diaCurto(g.ate)}`} />
            <Linha rotulo="Guia ativa até" valor={`${diaCurto(g.ate)}, 23:59`} />
          </div>
          {(jaTinha || PROPAGANDA_NO_INICIO) && (
            <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2 [overflow-wrap:anywhere]">
              {liberada
                ? `A Guia está liberada para todos até ${liberada.slice(8, 10)}/${liberada.slice(5, 7)}. O seu ${O_MES} começa a contar depois, sem perder nenhum dia. `
                : g.pagaAte ? `Como você já tinha a Guia ativa, o ${O_MES} soma ao fim dela, sem perder dias pagos. ` : ""}
              {PROPAGANDA_NO_INICIO && `No Início, você vai ver uma propaganda de ${aceito.parceiro}, marcada “Patrocinado”, que dá para fechar.`}
            </p>
          )}
          <div className="flex flex-col gap-2 mt-1">
            <Link to="/app" className={`${btnPrimario} w-full no-underline text-center`}>Ir para o Início</Link>
          </div>
        </div>
      </div>
    );
  }

  // Digitar e erro usam a mesma estrutura: o campo continua o mesmo ao corrigir uma letra depois de um erro
  return (
    <div className="flex flex-col">
      <TopBar title="Código promocional" step="Perfil" back="/app/perfil" />
      <form onSubmit={resgatar} className="flex flex-col gap-3 px-5 pt-1 pb-4">
        {!recusa && <h2 className={titulo}>Tenho um código promocional</h2>}
        {!recusa && <p className="m-0 text-[15px] leading-[1.45] text-sol-texto2">Ganhou um código de um parceiro da Sol? Digite aqui: um código válido dá 1 mês{GRATIS} da Guia.</p>}
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-bold">Código</span>
          <input
            ref={entrada} data-codigo-campo value={codigo} onChange={(e) => mudar(e.target.value)}
            placeholder={recusa ? "" : "Ex.: ABC123"} maxLength={40} inputMode="text" enterKeyHint="go"
            autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} className={campo}
          />
          {!recusa && <span className="text-xs text-sol-texto2">Letras e números, como está no cupom.</span>}
        </label>
        {recusa && (
          <div role="alert" data-codigo-erro={recusa.motivo} className="flex gap-2.5 items-start px-3.5 py-3 rounded-[14px] bg-[#FDECEA] text-[#7A1A12] border border-[#F1CFCA] text-sm leading-[1.45]">
            <span className="[overflow-wrap:anywhere]"><strong>{recusa.titulo}</strong>{recusa.detalhe ? ` ${recusa.detalhe}` : ""}</span>
          </div>
        )}
        {!recusa && falha && <p role="alert" className="m-0 text-sm font-bold text-sol-sos [overflow-wrap:anywhere]">{falha}</p>}
        <div className="flex flex-col gap-2 mt-1">
          {recusa
            ? <button key="outro" type="button" onClick={outroCodigo} className={`${btnPrimario} w-full`}>Tentar outro código</button>
            : <button key="resgatar" type="submit" data-codigo-resgatar disabled={enviando || !codigo.trim()} className={`${btnPrimario} w-full`}>{enviando ? "Conferindo..." : "Resgatar"}</button>}
        </div>
      </form>
    </div>
  );
}
