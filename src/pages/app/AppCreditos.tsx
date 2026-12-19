import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import QRCode from "qrcode";
import { Award, Copy, Share2 } from "lucide-react";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { Aviso, Carregando, Chip, TopBar, btnPrimario, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import { copiarTexto } from "@/lib/copiar";

// Créditos e indicações (RA-IND). Na ordem do protótipo: saldo em dias de Guia, próximo patamar, "Meus créditos",
// selos e os dois botões (usar · convidar); depois o convite (link, QR Code, quem entrou) e as regras.
interface Indicacao {
  codigo: string | null;
  link: string | null;
  convidados: number;
  convertidos: number;
  embaixador: boolean;
  proximoPatamar: { faltam: number; em: number; dias: number } | null;
  diasGuia: { disponiveis: number; pendentes: number; itens: { dias: number; origem: string; liberaEm: string; expiraEm: string; liberado: boolean }[] };
  guiaAte: string | null;
  regras: { maxDiasPorViagem: number; maxDiasPorMes: number; validadeDias: number };
}

const ORIGEM: Record<string, string> = { convite: "convite aceito", patamar_3: "patamar de 3 amigos", patamar_10: "patamar de 10 amigos" };
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
const h2 = "m-0 font-display font-bold text-[20px] leading-tight";

export default function AppCreditos() {
  const { profile, token, isDemo, refreshProfile } = useClientAuth();
  const [ind, setInd] = useState<Indicacao | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<{ tom: "ok" | "erro"; texto: string } | null>(null);
  const creditos = profile?.freeCredits ?? 0;

  async function carregar() {
    if (!token || isDemo) return;
    try {
      const r = await fetch(`${API_URL}/api/app/indicacao`, { headers: { Authorization: `Bearer ${token}` } });
      if (!r.ok) { setFalhou(true); return; }
      // Resposta incompleta (servidor antigo ou falha) não pode derrubar a tela
      const d = await r.json().catch(() => null);
      if (!d || !d.diasGuia || !Array.isArray(d.diasGuia.itens) || !d.regras) { setFalhou(true); return; }
      setInd(d);
    } catch { setFalhou(true); }
  }
  useEffect(() => { carregar(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!ind?.link) return;
    QRCode.toDataURL(ind.link, { margin: 1, width: 360, color: { dark: "#0E2F45", light: "#FFFFFF" } }).then(setQr).catch(() => setQr(null));
  }, [ind?.link]);

  const texto = ind?.link ? `Monte seu roteiro de viagem com a Sol ☀️ Entrando pelo meu convite você ganha 1 dia de Guia: ${ind.link}` : "";
  async function compartilhar() {
    if (!ind?.link) return;
    try {
      if (navigator.share) { await navigator.share({ text: texto }); return; }
    } catch { return; }
    copiar();
  }
  function copiar() {
    if (!ind?.link) return;
    copiarTexto(ind.link).then((ok) => { if (!ok) return; setCopiado(true); setTimeout(() => setCopiado(false), 2000); });
  }
  async function usar(dias: number) {
    setOcupado(true); setMsg(null);
    try {
      const r = await fetch(`${API_URL}/api/app/indicacao/resgatar`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ dias }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { setMsg({ tom: "erro", texto: d.error ?? "Não consegui usar o crédito agora." }); return; }
      setMsg({ tom: "ok", texto: `Guia ativada até ${formatarData(d.guiaAte)}.` });
      await Promise.all([carregar(), refreshProfile()]);
    } catch { setMsg({ tom: "erro", texto: "Sem conexão. Tente de novo." }); } finally { setOcupado(false); }
  }

  if (!ind && !falhou && !isDemo) return <Carregando />;
  const dias = ind?.diasGuia;
  const disponiveis = dias?.disponiveis ?? 0;
  const comConvite = !falhou && !!ind?.link;
  // Só os créditos que ainda valem chegam do servidor; o que vence primeiro é o primeiro a ser usado
  const proximoVence = dias?.itens.filter((c) => c.liberado).map((c) => c.expiraEm).sort()[0] ?? null;
  const resumo = [
    disponiveis > 0 ? `Você tem ${plural(disponiveis, "dia", "dias")} de Guia.` : null,
    disponiveis > 0 && proximoVence ? `O próximo vence em ${formatarData(proximoVence.slice(0, 10))}.` : null,
    dias?.pendentes ? `Mais ${plural(dias.pendentes, "dia libera", "dias liberam")} em até 24 horas.` : null,
    ind?.guiaAte ? `Guia ativa por crédito até ${formatarData(ind.guiaAte)}.` : disponiveis > 0 ? null : "Ganhe dias convidando amigos e use na sua viagem.",
  ].filter(Boolean).join(" ");
  const patamar = ind?.proximoPatamar ?? null;

  return (
    <div className="flex flex-col">
      <TopBar title="Créditos e indicações" back="/app/perfil" />
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-3">
<div className="sol-duas">
<div className="sol-col">
        {/* Dias de Guia ganhos por indicação */}
        <section aria-label="Dias de Guia" className="flex flex-col gap-0.5 px-4 py-3 rounded-2xl bg-sol-fundo text-white">
          <span className="font-display font-extrabold text-[30px] leading-tight text-sol-sun">{plural(disponiveis, "dia", "dias")}</span>
          <span className="text-[13px] leading-[1.4]">{resumo}</span>
        </section>

        {comConvite && !ind.embaixador && patamar && (
          <section aria-label="Próximo patamar" className="flex flex-col gap-1.5 px-3.5 py-2.5 rounded-[14px] bg-white border border-sol-linha">
            <div className="flex flex-wrap justify-between gap-x-3 text-sm">
              <span className="font-bold">Próximo patamar</span>
              <span className="text-sol-texto2">{ind.convertidos} de {patamar.em} convertidos</span>
            </div>
            <div className="h-2.5 rounded-full bg-sol-linha overflow-hidden" aria-hidden>
              <div className="h-full bg-sol-mar" style={{ width: `${Math.min(100, (ind.convertidos / patamar.em) * 100)}%` }} />
            </div>
            <span className="text-xs leading-[1.4] text-sol-texto2">
              {patamar.faltam === 1 ? "Falta" : "Faltam"} {plural(patamar.faltam, "amigo", "amigos")} para {patamar.dias ? `ganhar ${plural(patamar.dias, "dia", "dias")} de Guia` : "virar Embaixador"}.
            </span>
          </section>
        )}

        {!!dias?.itens.length && (
          <section aria-label="Meus créditos" className="flex flex-col gap-1.5">
            <h2 className={`${h2} mt-1`}>Meus créditos</h2>
            <ul className="m-0 p-0 list-none flex flex-col gap-1.5">
              {dias.itens.map((c, i) => (
                <li key={i} className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white border border-sol-linha">
                  <span className="flex-1 min-w-0 flex flex-col">
                    <span className="text-[15px] font-bold leading-snug break-words">{plural(c.dias, "dia", "dias")} · {ORIGEM[c.origem] ?? c.origem}</span>
                    <span className="text-[13px] text-sol-texto2">{c.liberado ? `Vale até ${formatarData(c.expiraEm.slice(0, 10))}` : `Libera em ${formatarData(c.liberaEm.slice(0, 10))}`}</span>
                  </span>
                  <span className="flex-none flex"><Chip tom={c.liberado ? "verde" : "tracejado"}>{c.liberado ? "Liberado" : "Em segurança"}</Chip></span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {comConvite && (
          <section aria-label="Selos" className="flex flex-col gap-1.5">
            <h2 className={`${h2} mt-1`}>Selos</h2>
            <div className={`flex items-center gap-3 px-3.5 py-2.5 rounded-[14px] bg-white border ${ind.embaixador ? "border-sol-linha" : "border-dashed border-sol-borda"}`}>
              {ind.embaixador
                ? <span aria-hidden className="flex-none w-12 h-12 rounded-full bg-sol-creme text-sol-creme-texto flex items-center justify-center"><Award size={26} /></span>
                : <span aria-hidden className="flex-none w-12 h-12 rounded-full border-2 border-dashed border-[#8A9599]" />}
              <span className="flex-1 min-w-0 flex flex-col">
                <span className="text-sm font-bold">Embaixador</span>
                {ind.embaixador
                  ? <span className="text-xs font-bold text-sol-ok-texto">Conquistado</span>
                  : <span className="text-xs text-sol-texto2">{patamar && !patamar.dias ? `${ind.convertidos} de ${patamar.em} convertidos` : "Ainda não conquistado"}</span>}
              </span>
            </div>
          </section>
        )}

        {msg && <Aviso tom={msg.tom}>{msg.texto}</Aviso>}
        {(disponiveis > 0 || comConvite) && (
          <div className={disponiveis > 0 && comConvite ? "grid grid-cols-2 gap-2" : "flex flex-col"}>
            {disponiveis > 0 && (
              <button type="button" disabled={ocupado} onClick={() => usar(1)} aria-label="Usar 1 dia de Guia na minha viagem" className={`${btnSecundario} disabled:opacity-50`}>
                {ocupado ? "Ativando…" : "Usar 1 dia"}
              </button>
            )}
            {comConvite && <button type="button" onClick={compartilhar} className={btnPrimario}><Share2 size={18} aria-hidden /> {copiado ? "Link copiado" : "Convidar"}</button>}
          </div>
        )}
</div>
<div className="sol-col">
        {/* Convite */}
        {falhou ? (
          <Aviso tom="erro">Não consegui carregar suas indicações agora. Tente de novo em instantes.</Aviso>
        ) : ind?.link ? (
          <section aria-label="Convidar pessoas" className="flex flex-col gap-2.5">
            <h2 className={`${h2} mt-2`}>Convidar pessoas</h2>
            <p className="m-0 text-sm leading-[1.45] text-sol-texto2">Este é o seu link de convite. Publique onde quiser: quem ainda não tem a Sol e se cadastrar por ele ganha 1 dia de Guia, e o cadastro já fica ligado a você.</p>
            <div className="flex items-center gap-2 p-1.5 pl-3.5 rounded-[14px] bg-white border border-sol-linha">
              <span className="flex-1 min-w-0 text-sm text-sol-texto2 truncate">{ind.link.replace(/^https?:\/\//, "")}</span>
              <button type="button" onClick={copiar} aria-label="Copiar link do convite" className="flex-none flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-[10px] bg-sol-claro text-sol-claro-texto text-sm font-extrabold">
                <Copy size={15} aria-hidden /> {copiado ? "Copiado" : "Copiar"}
              </button>
            </div>
            {qr && (
              <div className={`${cartao} flex items-center gap-3 p-3`}>
                <img src={qr} alt="QR Code do seu convite" className="flex-none w-32 h-32 p-1.5 rounded-xl border-[1.5px] border-sol-linha bg-white" />
                <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                  <span className="text-[15px] font-extrabold leading-tight">QR Code do convite</span>
                  <span className="text-xs leading-[1.4] text-sol-texto2">Leva para o mesmo link. Mostre a tela para quem está perto de você.</span>
                </div>
              </div>
            )}
            <span className="text-xs leading-[1.4] text-sol-texto2">Você ganha dias quando seus amigos criam o primeiro roteiro.</span>
            <div className={`${cartao} flex flex-col gap-0.5 px-3.5 py-3`}>
              <span className="text-[15px] font-bold">Entraram pelo seu link</span>
              <span className="text-[13px] text-sol-texto2">{ind.convidados === 0 ? "Ninguém entrou ainda." : `${plural(ind.convidados, "pessoa", "pessoas")} · ${ind.convertidos} de ${ind.convidados} com roteiro`}</span>
            </div>
          </section>
        ) : (
          <div className={`${cartao} p-4 text-sm text-sol-texto2`}>Seu link de convite aparece aqui depois que você concluir o cadastro.</div>
        )}

        <section className={`${cartao} flex flex-col gap-2.5 p-4`}>
          <h2 className="m-0 text-base font-bold">Como funciona</h2>
          {[
            "Mande seu link ou mostre o QR Code. Seu amigo entra com o WhatsApp dele e ganha 1 dia de Guia.",
            "Conta como convertido quando ele conclui o cadastro e cria o primeiro roteiro com data futura.",
            "3 amigos convertidos: você ganha 1 dia de Guia. 10 amigos: mais 3 dias. 25: Embaixador.",
            `O dia ganho libera em 24 horas e vale por ${ind?.regras.validadeDias ?? 30} dias. Use até ${ind?.regras.maxDiasPorViagem ?? 3} por viagem e ${ind?.regras.maxDiasPorMes ?? 5} por mês.`,
          ].map((t, i) => (
            <div key={i} className="flex items-start gap-3">
              <span className="flex-none w-7 h-7 rounded-full bg-sol-claro text-sol-claro-texto text-sm font-extrabold flex items-center justify-center">{i + 1}</span>
              <p className="m-0 text-sm leading-snug text-sol-fundo pt-1">{t}</p>
            </div>
          ))}
        </section>

        {creditos > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-x-3 text-[13px] text-sol-texto2">
            <span>Você também tem {plural(creditos, "crédito", "créditos")} de roteiro.</span>
            <Link to="/app/criar" className="flex items-center min-h-[44px] font-bold text-sol-mar no-underline">Criar roteiro</Link>
          </div>
        )}
        {!profile?.hasCompanion && <Link to="/app/guia" className={`${btnSecundario} no-underline`}>Conhecer a Guia</Link>}
</div>
</div>
      </div>
    </div>
  );
}
