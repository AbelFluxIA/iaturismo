import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Info, MessageCircle, Smartphone } from "lucide-react";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { useViagens } from "@/contexts/ViagensContext";
import { useAlbum } from "@/components/app/Album";
import { Carregando, LinhaMenu, TituloSecao, TopBar, btnPrimario, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import { hojeISO, nomeCurto, type Viagem, type ViagemReal } from "@/lib/roteiro";

// Aba Sol (D-262, RA-SOL-01): painel com "Falar com a Sol" (no app ou no WhatsApp), o resumo das viagens da pessoa,
// o aviso de que a Guia é outra coisa e os atalhos. A conversa grátis abre em /app/chat e volta para cá.
const SOL_WHATSAPP = (import.meta.env.VITE_SOL_PHONE as string | undefined)?.replace(/\D/g, "") || "";

const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);
const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const ufDe = (destino: string) => destino.match(/[-–]\s*([A-Z]{2})\s*$/)?.[1] ?? null;
const diasEntre = (a: string, b: string) => Math.max(1, Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000) + 1);

interface Periodo { destino: string; chegada: string; saida: string }

// Conta só o que já aconteceu ou está acontecendo; viagem futura aparece como "próxima"
function resumir(roteiros: Viagem[], reais: ViagemReal[], hoje: string) {
  const lista: Periodo[] = reais.length
    ? reais.map((v) => ({ destino: v.destino, chegada: v.chegada, saida: v.saida }))
    : roteiros.filter((r) => r.destination && r.arrivalDate && r.departureDate).map((r) => ({ destino: r.destination!, chegada: r.arrivalDate!, saida: r.departureDate! }));
  const feitas = lista.filter((v) => v.chegada <= hoje);
  const agora = feitas.filter((v) => hoje <= v.saida).length;
  const cidades = new Set(feitas.map((v) => semAcento(v.destino)));
  const ufs = new Set(feitas.map((v) => ufDe(v.destino)).filter(Boolean) as string[]);
  const dias = feitas.reduce((s, v) => s + diasEntre(v.chegada, v.saida < hoje ? v.saida : hoje), 0);
  const proxima = lista.filter((v) => v.chegada > hoje).sort((a, b) => a.chegada.localeCompare(b.chegada))[0] ?? null;
  return { viagens: feitas.length, agora, cidades: cidades.size, ufs: [...ufs], dias, proxima };
}

function Numero({ valor, rotulo, nota }: { valor: number; rotulo: string; nota?: string }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[78px] px-1 py-2 rounded-2xl bg-sol-areia text-center">
      <span className="font-display font-extrabold text-[26px] leading-none">{valor}</span>
      <span className="mt-1 text-[13px] font-bold leading-tight">{rotulo}</span>
      {nota && <span className="text-[11px] text-sol-texto2 leading-tight">{nota}</span>}
    </div>
  );
}

// "Sol no WhatsApp" (RA-SOL-07): o número, o que dá para fazer lá e o que é só no app
function SolNoWhatsApp({ aoVoltar }: { aoVoltar: () => void }) {
  const numero = SOL_WHATSAPP.replace(/^(\d{2})(\d{2})(\d{4,5})(\d{4})$/, "+$1 $2 $3-$4");
  const item = "flex items-start gap-2.5 px-4 py-2.5 border-b border-[#F0E9DD] last:border-b-0 text-[15px] leading-snug";
  return (
    <div className="flex flex-col gap-3 pb-6">
      <TopBar title="Sol no WhatsApp" aoVoltar={aoVoltar} />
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

export default function AppSol() {
  const { profile, token, isDemo } = useClientAuth();
  const { viagens, viagensReais } = useViagens();
  const { album } = useAlbum();
  const [busca, setBusca] = useSearchParams();
  const [amigos, setAmigos] = useState<{ convidados: number; dias: number } | null>(null);

  useEffect(() => {
    if (!token || isDemo) return;
    let vivo = true;
    fetch(`${API_URL}/api/app/indicacao`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (vivo && d && typeof d.convidados === "number") setAmigos({ convidados: d.convidados, dias: Number(d.diasGuia?.disponiveis) || 0 }); })
      .catch(() => { /* sem conexão: o número de amigos fica de fora */ });
    return () => { vivo = false; };
  }, [token, isDemo]);

  const r = useMemo(() => resumir(viagens ?? [], viagensReais, hojeISO()), [viagens, viagensReais]);

  if (busca.get("canal") === "whatsapp") return <SolNoWhatsApp aoVoltar={() => setBusca({}, { replace: true })} />;
  if (viagens === null) return <Carregando />;

  const roteiros = viagens.length;
  const fotos = album?.total ?? 0;
  const desde = profile?.cadastro?.concluidoEm ?? null;
  const semNumeros = r.viagens === 0 && roteiros === 0 && fotos === 0 && !amigos?.convidados;

  return (
    <div className="flex flex-col gap-3 px-5 pt-7 pb-6">
      <header className="flex items-center gap-2.5">
        <img src="/sol-mark.png" alt="" className="w-10 h-10 object-contain" />
        <h1 className="flex-1 m-0 font-display font-extrabold text-[28px] tracking-tight">Sol</h1>
      </header>

      <div className="sol-duas">
        <div className="sol-col">
          <section className="flex flex-col gap-3 p-5 rounded-[22px] bg-sol-fundo text-white">
            <h2 className="m-0 font-display font-extrabold text-2xl leading-tight">Falar com a Sol</h2>
            <div className="grid grid-cols-2 gap-2.5">
              <Link to="/app/chat" className="flex items-center justify-center gap-2 min-h-[52px] rounded-2xl bg-sol-sun text-sol-fundo text-[15px] font-extrabold no-underline">
                <Smartphone size={18} strokeWidth={2.4} /> No app
              </Link>
              <button type="button" onClick={() => setBusca({ canal: "whatsapp" })} className="flex items-center justify-center gap-2 min-h-[52px] rounded-2xl bg-white/15 border border-white/40 text-white text-[15px] font-extrabold">
                <MessageCircle size={18} strokeWidth={2.4} /> No WhatsApp
              </button>
            </div>
          </section>

          <section className={`${cartao} flex flex-col gap-3 p-[18px]`}>
            <h2 className="m-0 font-display font-extrabold text-lg">Suas viagens com a Sol</h2>
            <div className="grid grid-cols-3 gap-2">
              <Numero valor={r.viagens} rotulo={plural(r.viagens, "viagem", "viagens")} nota={r.agora ? `${r.agora} agora` : undefined} />
              <Numero valor={r.cidades} rotulo={plural(r.cidades, "cidade", "cidades")} nota={r.ufs.length === 1 ? `em ${r.ufs[0]}` : r.ufs.length > 1 ? `em ${r.ufs.length} estados` : undefined} />
              <Numero valor={r.dias} rotulo={plural(r.dias, "dia viajando", "dias viajando")} />
              <Numero valor={roteiros} rotulo={plural(roteiros, "roteiro", "roteiros")} />
              <Numero valor={fotos} rotulo={plural(fotos, "foto", "fotos")} />
              <Numero valor={amigos?.convidados ?? 0} rotulo={plural(amigos?.convidados ?? 0, "amigo", "amigos")} nota="pelo seu convite" />
            </div>
            {r.proxima && (
              <p className="m-0 text-[13px] font-semibold">Próxima viagem: {nomeCurto(r.proxima.destino)}, em {formatarData(r.proxima.chegada)}.</p>
            )}
            <p className="m-0 text-xs text-sol-texto2">
              {semNumeros ? "Seus números aparecem aqui conforme você cria roteiros e viaja com a Sol. " : desde ? `Desde ${formatarData(desde, { day: "2-digit", month: "2-digit", year: "numeric" })}, com as viagens passadas cadastradas. ` : ""}
              Só você vê.
            </p>
          </section>
        </div>

        <div className="sol-col">
          <section className="flex flex-col gap-2 p-[18px] rounded-2xl bg-sol-claro border border-[#CDE6F0] text-sol-claro-texto">
            <h2 className="m-0 flex items-center gap-2 font-display font-extrabold text-lg"><Info size={20} className="flex-none" /> A Guia é outra coisa</h2>
            <p className="m-0 text-sm leading-snug">A Guia acompanha a viagem em tempo real: o que está aberto perto, alertas e o dia reorganizado. Fica na aba Guia Sol.</p>
            <Link to="/app/guia/comparar" className={`${btnSecundario} no-underline`}>Ver o que muda com a Guia</Link>
          </section>

          <TituloSecao>Atalhos</TituloSecao>
          <nav aria-label="Atalhos da Sol" className={`${cartao} flex flex-col overflow-hidden`}>
            <LinhaMenu to="/app/criar" titulo="Criar roteiro" />
            <LinhaMenu to="/app/roteiro" titulo="Meus roteiros" detalhe={roteiros ? `${roteiros} ${plural(roteiros, "roteiro", "roteiros")}` : undefined} />
            <LinhaMenu to="/app/mural" titulo="Meus álbuns" detalhe={fotos ? `${fotos} ${plural(fotos, "foto", "fotos")}` : undefined} />
            <LinhaMenu to="/app/destinos" titulo="Para onde ir?" />
            <LinhaMenu to="/app/creditos" titulo="Convide e ganhe" detalhe={amigos?.dias ? `${amigos.dias} ${plural(amigos.dias, "dia de Guia disponível", "dias de Guia disponíveis")}` : undefined} />
          </nav>
        </div>
      </div>
    </div>
  );
}
