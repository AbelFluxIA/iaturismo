import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarDays, ExternalLink, MapPin } from "lucide-react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { useViagens } from "@/contexts/ViagensContext";
import { Aviso, TituloSecao, TopBar, Vazio, btnSecundario, cartao } from "@/components/app/ui";
import { hojeISO } from "@/lib/roteiro";
import { buscarEventosProximos, cidadeCurta, cidadeParaOWidget, contaDeMenor, type EventoProximo } from "@/lib/widget";

// Eventos próximos (V2 · WID, RA-WID-03 e RA-WID-09): é a tela que abre quando a pessoa toca num evento do
// widget. Mostra os eventos dos próximos 15 dias na mesma cidade do widget, cada um com a página de origem.
// A lista vem do servidor da Sol, que só guarda evento cuja página existe e fala dele. A Sol não vende ingresso.

function somarDias(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// "Hoje · ter 22/12", "Amanhã · qua 23/12", "sáb 26/12"
function tituloDoDia(iso: string, hoje: string): string {
  const semana = new Date(`${iso}T12:00:00Z`).toLocaleDateString("pt-BR", { weekday: "short", timeZone: "UTC" }).replace(".", "");
  const dia = `${semana} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
  return iso === hoje ? `Hoje · ${dia}` : iso === somarDias(hoje, 1) ? `Amanhã · ${dia}` : dia;
}

function Evento({ e, destaque }: { e: EventoProximo; destaque: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { if (destaque) ref.current?.scrollIntoView({ block: "center" }); }, [destaque]);
  const onde = [e.local, e.cidade].filter((x, i, l) => !!x && l.indexOf(x) === i).join(" · ");
  return (
    <article ref={ref} data-evento={e.id} className={`${cartao} flex flex-col gap-1.5 p-4 ${destaque ? "!border-sol-mar border-[1.5px]" : ""}`}>
      <span className="flex items-baseline gap-2">
        <strong className="flex-none text-sm font-extrabold text-sol-mar">{e.hora ? e.hora.replace(":", "h").replace(/h00$/, "h") : "Sem hora informada"}</strong>
        {e.tipo && <span className="text-xs text-sol-texto2 first-letter:uppercase">{e.tipo}</span>}
      </span>
      <h3 className="m-0 text-[15px] font-extrabold leading-[1.3] [overflow-wrap:anywhere]">{e.titulo}</h3>
      {onde && <span className="flex items-start gap-1.5 text-[13px] leading-[1.45] text-sol-texto2"><MapPin size={15} aria-hidden className="flex-none mt-0.5" /><span className="[overflow-wrap:anywhere]">{onde}</span></span>}
      {e.resumo && <p className="m-0 text-sm leading-[1.45] [overflow-wrap:anywhere]">{e.resumo}</p>}
      <a href={e.fonte} target="_blank" rel="noopener noreferrer" className={`${btnSecundario} no-underline mt-1 gap-1.5`}>
        Ver a página do evento <ExternalLink size={15} aria-hidden />
      </a>
    </article>
  );
}

export default function AppEventos() {
  const { token, profile, isDemo } = useClientAuth();
  const { atual } = useViagens();
  const [params] = useSearchParams();
  const pedido = params.get("id") ?? "";
  const menor = contaDeMenor(profile);
  const cidade = cidadeParaOWidget(atual?.destination, profile)?.nome ?? "";
  const [lista, setLista] = useState<EventoProximo[] | null | undefined>(undefined); // undefined = buscando; null = falhou
  const [vez, setVez] = useState(0);

  useEffect(() => {
    if (!token || isDemo || menor || !cidade) return;
    let vivo = true;
    setLista(undefined);
    void buscarEventosProximos(API_URL, token, cidade).then((r) => { if (vivo) setLista(r ? r.eventos : null); });
    return () => { vivo = false; };
  }, [token, isDemo, menor, cidade, vez]);

  const hoje = hojeISO();
  const validos = (lista ?? []).filter((e) => e.data >= hoje).sort((a, b) => a.data.localeCompare(b.data) || (a.hora || "99:99").localeCompare(b.hora || "99:99"));
  const dias = [...new Set(validos.map((e) => e.data))];
  const nome = cidadeCurta(cidade);

  return (
    <div className="flex flex-col">
      <TopBar title="Eventos próximos" step={nome || undefined} back="/app" />
      <div className="flex flex-col gap-3 px-5 pb-4">
        {menor ? (
          <Aviso tom="info">Nesta conta, de menor de 18 anos, a Sol não mostra a lista de eventos.</Aviso>
        ) : isDemo || !token ? (
          <Aviso tom="info">Entre na sua conta para ver os eventos da sua cidade.</Aviso>
        ) : !cidade ? (
          <Vazio icone={<MapPin size={32} />} titulo="Ainda sem cidade" texto="Crie um roteiro ou libere a localização no Início para a Sol saber de qual cidade mostrar os eventos." />
        ) : lista === undefined ? (
          <p role="status" className="m-0 py-8 text-center text-sm leading-[1.45] text-sol-texto2">Procurando eventos em {nome}…<br />Na primeira vez do dia pode levar até um minuto.</p>
        ) : lista === null ? (
          <div className="flex flex-col gap-3">
            <Aviso tom="atencao">Não consegui buscar os eventos agora. Confira a internet e tente de novo.</Aviso>
            <button type="button" onClick={() => setVez((n) => n + 1)} className={btnSecundario}>Tentar de novo</button>
          </div>
        ) : !validos.length ? (
          <Vazio icone={<CalendarDays size={32} />} titulo="Nenhum evento encontrado" texto={`A Sol não encontrou eventos confirmados em ${nome} nos próximos 15 dias.`} />
        ) : (
          <>
            <p className="m-0 text-sm leading-[1.45] text-sol-texto2">Eventos dos próximos 15 dias em {nome}, com a página onde cada um foi encontrado.</p>
            {pedido && !validos.some((e) => e.id === pedido) && <Aviso tom="neutro">O evento que você tocou não está mais na lista. Veja os próximos abaixo.</Aviso>}
            {dias.map((dia) => (
              <section key={dia} className="flex flex-col gap-2.5">
                <TituloSecao>{tituloDoDia(dia, hoje)}</TituloSecao>
                {validos.filter((e) => e.data === dia).map((e) => <Evento key={e.id} e={e} destaque={e.id === pedido} />)}
              </section>
            ))}
            <p className="m-0 text-xs leading-[1.45] text-sol-texto2">A Sol encontra estes eventos em páginas públicas e não vende ingresso. Data, hora e local podem mudar: confirme na página do evento antes de sair.</p>
          </>
        )}
      </div>
    </div>
  );
}
