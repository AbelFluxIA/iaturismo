import { type ReactNode, useEffect, useRef, useState } from "react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { GradeFotos, type Foto } from "@/components/app/Album";
import { diaPorExtenso } from "@/pages/app/AppDiarioComum";
import { temV2 } from "@/lib/v2";

// Álbum de uma viagem organizado por lugar: o diário já encaixa cada foto no dia e na parada dela, na ordem do
// roteiro. Aqui as mesmas fotos do álbum aparecem nesses blocos; as que o diário não encaixou ficam em
// "Outras fotos da viagem". Sem o diário (conta sem os recursos novos, falha ou demora), mostra `children`,
// que é a grade simples de sempre.

interface LugarDoDiario { chave: string; nome: string; fotos: string[] }
interface DiaDoDiario { numero: number; data: string | null; lugares: LugarDoDiario[] }

// Quanto tempo a tela espera o diário antes de mostrar a grade simples
const ESPERA_MS = 3000;

// Última organização recebida de cada roteiro, só na memória: ao voltar para a aba, os blocos aparecem na hora
const guardados = new Map<string, DiaDoDiario[]>();

const nomeDoArquivo = (url: string) => url.split("?")[0].split("/").pop() || url;

// Fica só com o que esta tela usa: dia, parada e endereço das fotos
function lerDiario(j: unknown): DiaDoDiario[] | null {
  const dias = (j as { dias?: unknown } | null)?.dias;
  if (!Array.isArray(dias)) return null;
  return dias.map((d, i) => ({
    numero: Number(d?.numero) || i + 1,
    data: typeof d?.data === "string" ? d.data : null,
    lugares: (Array.isArray(d?.paradas) ? d.paradas : []).map((p: { chave?: unknown; nome?: unknown; fotos?: unknown }, n: number) => ({
      chave: typeof p?.chave === "string" && p.chave ? p.chave : `d${i + 1}-${n}`,
      nome: typeof p?.nome === "string" && p.nome.trim() ? p.nome.trim() : "Parada",
      fotos: (Array.isArray(p?.fotos) ? p.fotos : []).map((f: { url?: unknown }) => (typeof f?.url === "string" ? f.url : "")).filter(Boolean),
    })),
  }));
}

function agrupar(dias: DiaDoDiario[], fotos: Foto[]) {
  const porUrl = new Map(fotos.map((f) => [f.url, f]));
  const porNome = new Map(fotos.map((f) => [nomeDoArquivo(f.url), f]));
  const usadas = new Set<string>();
  const grupos = dias.map((dia) => ({
    numero: dia.numero,
    rotulo: diaPorExtenso(dia.data) ?? `Dia ${dia.numero}`,
    lugares: dia.lugares.map((l) => {
      const doLugar: Foto[] = [];
      for (const url of l.fotos) {
        const f = porUrl.get(url) ?? porNome.get(nomeDoArquivo(url));
        if (f && !usadas.has(f.url)) { usadas.add(f.url); doLugar.push(f); }
      }
      return { chave: l.chave, nome: l.nome, fotos: doLugar };
    }).filter((l) => l.fotos.length > 0),
  })).filter((dia) => dia.lugares.length > 0);
  return { grupos, outras: fotos.filter((f) => !usadas.has(f.url)) };
}

const quantas = (n: number) => `${n} ${n === 1 ? "foto" : "fotos"}`;

function Bloco({ chave, nome, fotos, aoApagar }: { chave: string; nome: string; fotos: Foto[]; aoApagar?: (foto: Foto) => Promise<boolean> }) {
  return (
    <div data-lugar-do-album={chave} className="flex flex-col gap-1.5">
      <p className="m-0 text-sm leading-snug [overflow-wrap:anywhere]">
        <strong data-lugar-nome className="font-bold text-sol-fundo">{nome}</strong>
        <span data-lugar-fotos className="text-[13px] text-sol-texto2"> · {quantas(fotos.length)}</span>
      </p>
      <GradeFotos fotos={fotos} aoApagar={aoApagar} />
    </div>
  );
}

export default function AlbumPorLugar({ itineraryId, fotos, aoApagar, children }: {
  itineraryId: string | null | undefined; // roteiro aberto
  fotos: Foto[]; // fotos desta viagem, já carregadas pelo álbum
  aoApagar?: (foto: Foto) => Promise<boolean>;
  children: ReactNode; // grade simples, mostrada quando não dá para organizar por lugar
}) {
  const { profile, token, isDemo } = useClientAuth();
  const id = itineraryId || "";
  const pode = !!id && !!token && !isDemo && temV2(profile);
  const [dias, setDias] = useState<{ id: string; dias: DiaDoDiario[] } | null>(() => (guardados.has(id) ? { id, dias: guardados.get(id)! } : null));
  // Roteiro em que a espera pelo diário acabou sem resposta: fica com a grade de sempre até a pessoa sair da aba
  const [semDiario, setSemDiario] = useState<string | null>(null);
  const [rodada, setRodada] = useState(0);
  const buscar = pode && fotos.length > 0; // sem fotos não há o que organizar

  useEffect(() => {
    if (!buscar) return;
    let vivo = true;
    const guardado = guardados.get(id);
    if (guardado) setDias({ id, dias: guardado });
    const desistir = () => { if (vivo && !guardados.has(id)) setSemDiario(id); };
    const espera = window.setTimeout(desistir, ESPERA_MS);
    (async () => {
      try {
        const r = await fetch(`${API_URL}/api/app/v2/diario?id=${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` } });
        const lido = r.ok ? lerDiario(await r.json().catch(() => null)) : null;
        if (lido) guardados.set(id, lido);
        if (!vivo) return;
        if (lido) setDias({ id, dias: lido });
        else desistir();
      } catch {
        desistir();
      } finally {
        window.clearTimeout(espera);
      }
    })();
    return () => { vivo = false; window.clearTimeout(espera); };
  }, [buscar, id, token, rodada]);

  // Foto nova no álbum (acabou de ser enviada): pede o diário de novo para ela cair na parada certa
  const vistas = useRef<Set<string> | null>(null);
  useEffect(() => {
    const antes = vistas.current;
    vistas.current = new Set(fotos.map((f) => f.url));
    if (antes && antes.size > 0 && fotos.some((f) => !antes.has(f.url))) setRodada((n) => n + 1);
  }, [fotos]);

  // Grade simples: sem os recursos novos, sem fotos, ou quando o diário não respondeu a tempo. Se ele responder
  // depois de a grade simples já estar na tela, ela fica como está, para não fechar uma foto aberta.
  if (!buscar || semDiario === id) return <>{children}</>;
  const doRoteiro = dias?.id === id ? dias.dias : null;
  if (!doRoteiro) {
    return (
      <div role="status" aria-label="Organizando as fotos por lugar" data-album-por-lugar-carregando className="grid grid-cols-3 gap-1.5">
        {Array.from({ length: Math.min(fotos.length, 6) }, (_, i) => <span key={i} className="block aspect-square rounded-[10px] bg-sol-claro animate-pulse" />)}
      </div>
    );
  }

  const { grupos, outras } = agrupar(doRoteiro, fotos);
  if (grupos.length === 0) return <>{children}</>;
  return (
    <div data-album-por-lugar className="flex flex-col gap-4">
      {grupos.map((dia) => (
        <section key={dia.numero} aria-label={dia.rotulo} data-dia-do-album={dia.numero} className="flex flex-col gap-2.5">
          <h3 className="m-0 font-display font-extrabold text-[17px] leading-[1.2]">{dia.rotulo}</h3>
          {dia.lugares.map((l) => <Bloco key={l.chave} chave={l.chave} nome={l.nome} fotos={l.fotos} aoApagar={aoApagar} />)}
        </section>
      ))}
      {outras.length > 0 && (
        <section aria-label="Outras fotos da viagem" className="flex flex-col gap-2.5">
          <Bloco chave="outras" nome="Outras fotos da viagem" fotos={outras} aoApagar={aoApagar} />
        </section>
      )}
    </div>
  );
}
