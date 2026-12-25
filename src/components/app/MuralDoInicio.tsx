import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useAlbum, type Album, type Foto } from "@/components/app/Album";
import { Reportar } from "@/components/app/Reportar";
import { formatarData } from "@/components/app/ui";
import { UFS } from "@/lib/fotoLugar";
import { nomeCurto } from "@/lib/roteiro";

// "Mural de viagens" do Início (protótipo Inicio, PROT-91): uma fileira que rola para o lado, com as fotos mais
// recentes do álbum (até 10), o cartão "Ver todas" no fim e o total embaixo. Sem foto, o bloco não aparece.
// As fotos não passam sozinhas: quem rola é a pessoa (dedo, barra de rolagem no computador ou teclado).
//
// Usa o mesmo álbum que o Início já pedia (GET /api/app/album). Esse álbum traz, de cada foto, só o endereço,
// o comentário da Sol e a data; o nome que aparece no cartão é o da viagem (título do grupo do álbum).
const MAXIMO = 10;

interface FotoDoMural extends Foto { local: string; estado: string | null }

// As mais recentes primeiro (a ordem "principais" espera a resposta do PROT-91)
function maisRecentes(album: Album | null): FotoDoMural[] {
  const vistas = new Set<string>();
  const todas: (FotoDoMural & { ordem: number })[] = [];
  (album?.grupos ?? []).forEach((g, gi) => {
    const titulo = typeof g.titulo === "string" ? g.titulo.trim() : "";
    const uf = titulo.match(/[-–]\s*([A-Z]{2})$/)?.[1];
    const local = nomeCurto(titulo).trim() || "Viagem";
    (g.fotos ?? []).forEach((f, fi) => {
      if (!f?.url || vistas.has(f.url)) return;
      vistas.add(f.url);
      todas.push({ ...f, local, estado: uf ? UFS[uf] ?? uf : null, ordem: gi * 100000 + fi });
    });
  });
  const quando = (f: Foto) => Date.parse(f.data) || 0;
  return todas.sort((a, b) => quando(b) - quando(a) || b.ordem - a.ordem).slice(0, MAXIMO);
}

const dia = (f: Foto) => formatarData(f.data, { day: "2-digit", month: "2-digit", year: "numeric" });

export default function MuralDoInicio() {
  const { album } = useAlbum();
  const [aberta, setAberta] = useState<number | null>(null);
  // Ao fechar a foto, o foco volta para o cartão que a abriu
  const gatilho = useRef<HTMLButtonElement | null>(null);
  const fotos = maisRecentes(album);
  if (!fotos.length) return null;
  const total = Math.max(album?.total ?? 0, fotos.length);

  return (
    <section aria-label="Mural de viagens" data-mural-do-inicio className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <h2 className="m-0 font-display font-bold text-[20px]">Mural de viagens</h2>
        <Link to="/app/mural" className="inline-flex items-center min-h-[44px] text-sm font-bold text-sol-mar underline">Ver mural</Link>
      </div>
      {/* A fileira recebe foco: com o teclado, as setas rolam; no computador a barra de rolagem fica à vista */}
      <div
        role="group"
        aria-label="Fotos do mural. Role para o lado para ver mais."
        tabIndex={0}
        data-mural-fileira
        className="flex gap-2 overflow-x-auto max-[1023px]:no-scrollbar snap-x snap-proximity -mx-5 px-5 pb-0.5 scroll-pl-5"
      >
        {fotos.map((f, i) => {
          const onde = [f.local, f.estado].filter(Boolean).join(" · ");
          return (
            <button
              key={f.url}
              type="button"
              data-foto-do-mural
              onClick={(e) => { gatilho.current = e.currentTarget; setAberta(i); }}
              aria-label={`Foto: ${[f.local, f.estado, dia(f)].filter(Boolean).join(", ")}. Abrir a foto`}
              className="relative flex-none w-[210px] h-[144px] rounded-[14px] overflow-hidden bg-sol-claro snap-start text-left"
            >
              <img src={f.url} alt="" loading={i < 2 ? "eager" : "lazy"} decoding="async" draggable={false} className="absolute inset-0 w-full h-full object-cover" />
              <span aria-hidden className="absolute left-1.5 right-1.5 bottom-1.5 flex items-center text-white [text-shadow:0_1px_2px_rgba(0,0,0,0.45)]">
                <span className="relative z-[1] flex-none w-9 h-9 rounded-full border-2 border-sol-sun bg-white flex items-center justify-center">
                  <img src="/sol-mark.png" alt="" className="w-[78%] h-[78%] object-contain" />
                </span>
                <span className="flex-1 min-w-0 -ml-[18px] py-1 pr-1.5 pl-[23px] bg-[rgba(20,20,20,0.7)]">
                  <span className="block text-xs font-extrabold leading-[1.2] truncate">{onde}</span>
                  <span className="block text-xs font-bold leading-[1.2] truncate">{dia(f) ?? "tripsol.com.br"}</span>
                </span>
              </span>
            </button>
          );
        })}
        <Link to="/app/mural" data-mural-ver-todas className="flex-none w-[112px] h-[144px] rounded-[14px] bg-sol-azul-suave text-sol-fundo flex items-center justify-center text-center text-sm font-extrabold no-underline snap-start">Ver todas</Link>
      </div>
      <span className="text-xs text-sol-texto2">{total} {total === 1 ? "foto" : "fotos"} das suas viagens</span>
      {aberta !== null && (
        <FotoAberta
          fotos={fotos}
          inicial={Math.min(aberta, fotos.length - 1)}
          fechar={() => { setAberta(null); gatilho.current?.focus(); }}
        />
      )}
    </section>
  );
}

// A foto tocada, em tela cheia, com o comentário da Sol. Apagar e compartilhar continuam no álbum.
function FotoAberta({ fotos, inicial, fechar }: { fotos: FotoDoMural[]; inicial: number; fechar: () => void }) {
  const [i, setI] = useState(inicial);
  const [reportando, setReportando] = useState(false);
  const botaoFechar = useRef<HTMLButtonElement>(null);
  const foto = fotos[Math.min(i, fotos.length - 1)];

  useEffect(() => { botaoFechar.current?.focus(); }, []);
  useEffect(() => {
    if (reportando) return; // com o relato aberto, as teclas são dele
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") fechar();
      if (e.key === "ArrowLeft") setI((x) => Math.max(0, x - 1));
      if (e.key === "ArrowRight") setI((x) => Math.min(fotos.length - 1, x + 1));
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [fotos.length, fechar, reportando]);

  if (!foto) return null;
  const onde = [foto.local, foto.estado].filter(Boolean).join(", ");

  return (
    <div role="dialog" aria-modal="true" aria-label={`Foto: ${onde}`} data-foto-do-mural-aberta className="fixed inset-0 z-[80] flex flex-col bg-black text-white font-corpo">
      {reportando && <Reportar alvo="foto" referencia={{ foto: foto.url, texto: foto.legenda ?? undefined, onde: "mural do início" }} fechar={() => setReportando(false)} rotuloVoltar="Voltar para a foto" />}
      <div className="flex-none flex items-center justify-between px-2 pt-[max(8px,env(safe-area-inset-top))]">
        <span className="px-3 text-sm text-white/80">{i + 1} de {fotos.length} · {onde}{dia(foto) ? ` · ${dia(foto)}` : ""}</span>
        <button ref={botaoFechar} type="button" aria-label="Fechar" onClick={fechar} className="flex-none w-12 h-12 flex items-center justify-center"><X size={24} /></button>
      </div>
      <div className="flex-1 min-h-0 flex items-center justify-center px-2">
        <img src={foto.url} alt={foto.legenda ?? `Foto da viagem: ${onde}`} className="max-w-full max-h-full object-contain rounded-lg" />
      </div>
      <div className="flex-none flex flex-col gap-2 px-4 pt-3 pb-[max(16px,env(safe-area-inset-bottom))]">
        {foto.legenda && (
          <p className="m-0 text-[15px] leading-snug">
            <span className="font-extrabold text-sol-sun">Sol: </span>{foto.legenda}
            <span className="block mt-1 text-xs text-white/70">Gerado por IA, pode conter erros.</span>
          </p>
        )}
        <button type="button" onClick={() => setReportando(true)} className="self-start min-h-[44px] text-xs font-bold text-white/80 underline">Reportar este comentário ou esta foto</button>
        <div className="flex items-center justify-between">
          <button type="button" aria-label="Foto anterior" disabled={i === 0} onClick={() => setI(i - 1)} className="w-12 h-12 flex items-center justify-center disabled:opacity-30"><ChevronLeft size={28} /></button>
          <Link to="/app/mural" className="inline-flex items-center min-h-[44px] text-sm font-bold text-white/90 underline">Ver no álbum</Link>
          <button type="button" aria-label="Próxima foto" disabled={i >= fotos.length - 1} onClick={() => setI(i + 1)} className="w-12 h-12 flex items-center justify-center disabled:opacity-30"><ChevronRight size={28} /></button>
        </div>
      </div>
    </div>
  );
}
