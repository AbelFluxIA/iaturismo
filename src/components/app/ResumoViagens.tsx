import { useEffect, useMemo, useState } from "react";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { useViagens } from "@/contexts/ViagensContext";
import { useAlbum } from "@/components/app/Album";
import { cartao, formatarData } from "@/components/app/ui";
import { hojeISO, nomeCurto, type Viagem, type ViagemReal } from "@/lib/roteiro";

// Os números da pessoa com a Sol (RA-SOL-06, resumo): viagens, cidades, dias viajando, roteiros, fotos e amigos.
// Só ela vê. Ficam na aba Guia.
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
    <div className="flex flex-col items-center justify-center min-h-[78px] px-1 py-2 rounded-2xl bg-sol-painel text-center">
      <span className="font-display font-extrabold text-[26px] leading-none">{valor}</span>
      <span className="mt-1 text-[13px] font-bold leading-tight">{rotulo}</span>
      {nota && <span className="text-[11px] text-sol-texto2 leading-tight">{nota}</span>}
    </div>
  );
}

export function ResumoViagens() {
  const { profile, token, isDemo } = useClientAuth();
  const { viagens, viagensReais } = useViagens();
  const { album } = useAlbum();
  const [amigos, setAmigos] = useState<number | null>(null);

  useEffect(() => {
    if (!token || isDemo) return;
    let vivo = true;
    fetch(`${API_URL}/api/app/indicacao`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (vivo && d && typeof d.convidados === "number") setAmigos(d.convidados); })
      .catch(() => { /* sem conexão: o número de amigos fica de fora */ });
    return () => { vivo = false; };
  }, [token, isDemo]);

  const r = useMemo(() => resumir(viagens ?? [], viagensReais, hojeISO()), [viagens, viagensReais]);
  const roteiros = viagens?.length ?? 0;
  const fotos = album?.total ?? 0;
  const desde = profile?.cadastro?.concluidoEm ?? null;
  const semNumeros = r.viagens === 0 && roteiros === 0 && fotos === 0 && !amigos;

  return (
    <section data-resumo-viagens className={`${cartao} flex flex-col gap-3 p-[18px]`}>
      <h2 className="m-0 font-display font-extrabold text-lg">Suas viagens com a Sol</h2>
      <div className="grid grid-cols-3 gap-2">
        <Numero valor={r.viagens} rotulo={plural(r.viagens, "viagem", "viagens")} nota={r.agora ? `${r.agora} agora` : undefined} />
        <Numero valor={r.cidades} rotulo={plural(r.cidades, "cidade", "cidades")} nota={r.ufs.length === 1 ? `em ${r.ufs[0]}` : r.ufs.length > 1 ? `em ${r.ufs.length} estados` : undefined} />
        <Numero valor={r.dias} rotulo={plural(r.dias, "dia viajando", "dias viajando")} />
        <Numero valor={roteiros} rotulo={plural(roteiros, "roteiro", "roteiros")} />
        <Numero valor={fotos} rotulo={plural(fotos, "foto", "fotos")} />
        <Numero valor={amigos ?? 0} rotulo={plural(amigos ?? 0, "amigo", "amigos")} nota="pelo seu convite" />
      </div>
      {r.proxima && (
        <p className="m-0 text-[13px] font-semibold">Próxima viagem: {nomeCurto(r.proxima.destino)}, em {formatarData(r.proxima.chegada)}.</p>
      )}
      <p className="m-0 text-xs text-sol-texto2">
        {semNumeros ? "Seus números aparecem aqui conforme você cria roteiros e viaja com a Sol. " : desde ? `Desde ${formatarData(desde, { day: "2-digit", month: "2-digit", year: "numeric" })}, com as viagens passadas cadastradas. ` : ""}
        Só você vê.
      </p>
    </section>
  );
}
