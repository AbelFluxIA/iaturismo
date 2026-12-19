import { useState } from "react";
import { Route, X } from "lucide-react";
import { btnPrimario } from "@/components/app/ui";
import { queryDoMapa } from "@/lib/geo";

// Rota em outro app de mapas (RA-ROT-21): Google Maps, Waze ou Mapas (iPhone),
// com "Lembrar minha escolha".
const CHAVE = "sol_app_mapas";
type AppMapa = "google" | "waze" | "apple";

const ehIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent);

function link(app: AppMapa, mapUrl: string) {
  const q = queryDoMapa(mapUrl);
  if (!q || app === "google") return mapUrl;
  if (app === "waze") return `https://waze.com/ul?q=${encodeURIComponent(q)}&navigate=yes`;
  return `https://maps.apple.com/?q=${encodeURIComponent(q)}`;
}

// Cada app na folha: letra no quadrado, nome e o que acontece ao tocar. Os links procuram o lugar pelo nome;
// sem o nome no link do roteiro, os três abrem esse mesmo link.
const APPS: Record<AppMapa, { nome: string; letra: string; detalhe: string; cor: string }> = {
  google: { nome: "Google Maps", letra: "G", detalhe: "Abre o lugar no mapa", cor: "bg-sol-mar text-white" },
  waze: { nome: "Waze", letra: "W", detalhe: "Procura o lugar no Waze", cor: "bg-sol-claro text-sol-claro-texto" },
  apple: { nome: "Mapas", letra: "M", detalhe: "Apple, só no iPhone", cor: "bg-sol-fundo text-white" },
};

export function AbrirRota({ mapUrl, rotulo = "Ver rota", className = btnPrimario }: { mapUrl: string; rotulo?: string; className?: string }) {
  const [aberto, setAberto] = useState(false);
  const [lembrar, setLembrar] = useState(false);

  function abrir() {
    let salvo: AppMapa | null = null;
    try { salvo = localStorage.getItem(CHAVE) as AppMapa | null; } catch { /* ok */ }
    if (salvo) { window.open(link(salvo, mapUrl), "_blank", "noopener"); return; }
    setAberto(true);
  }
  function escolher(app: AppMapa) {
    if (lembrar) { try { localStorage.setItem(CHAVE, app); } catch { /* ok */ } }
    setAberto(false);
    window.open(link(app, mapUrl), "_blank", "noopener");
  }

  const opcoes: AppMapa[] = ["google", "waze", ...(ehIphone() ? ["apple" as AppMapa] : [])];
  // O que vai para o app de mapas: o nome do lugar que está no link do roteiro
  const destino = queryDoMapa(mapUrl);

  return (
    <>
      <button type="button" onClick={abrir} className={className}><Route size={18} /> {rotulo}</button>
      {aberto && (
        <div role="dialog" aria-modal="true" aria-label="Abrir com qual app?" className="fixed inset-0 z-[80] flex items-end bg-sol-fundo/45" onClick={() => setAberto(false)}>
          <div className="w-full max-w-[480px] mx-auto flex flex-col gap-2 px-5 pt-2.5 pb-[max(28px,env(safe-area-inset-bottom))] rounded-t-[22px] bg-white text-sol-fundo font-corpo text-left" onClick={(e) => e.stopPropagation()}>
            <span aria-hidden className="self-center w-10 h-1 rounded-full bg-sol-borda" />
            <div className="flex items-start gap-2">
              <div className="flex-1 min-w-0 flex flex-col gap-1 pt-1">
                <h2 className="m-0 font-display font-extrabold text-[20px] leading-[1.2]">Abrir com qual app?</h2>
                {destino && <span className="text-sm text-sol-texto2 [overflow-wrap:anywhere]">Destino: <strong className="text-sol-fundo">{destino}</strong></span>}
              </div>
              <button type="button" aria-label="Fechar" onClick={() => setAberto(false)} className="flex-none -mr-2 w-11 h-11 flex items-center justify-center text-sol-texto2"><X size={20} /></button>
            </div>
            {opcoes.map((app) => (
              <button key={app} type="button" onClick={() => escolher(app)} className="flex items-center gap-3 min-h-[56px] px-3 rounded-[14px] border border-sol-linha bg-white text-left text-sol-fundo">
                <span aria-hidden className={`flex-none w-9 h-9 rounded-[10px] flex items-center justify-center text-[15px] font-extrabold ${APPS[app].cor}`}>{APPS[app].letra}</span>
                <span className="flex-1 min-w-0 flex flex-col">
                  <span className="text-[15px] font-bold">{APPS[app].nome}</span>
                  <span className="text-xs text-sol-texto2">{app !== "google" && !destino ? "Abre o link do mapa" : APPS[app].detalhe}</span>
                </span>
              </button>
            ))}
            <label className="flex items-center justify-between gap-2.5 min-h-[48px] px-1 text-sm font-bold cursor-pointer">
              Lembrar minha escolha
              <input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} className="flex-none w-[22px] h-[22px] accent-sol-mar" />
            </label>
            <span className="text-xs leading-snug text-sol-texto2">Com a escolha lembrada, a rota abre direto nesse app nas próximas vezes.</span>
          </div>
        </div>
      )}
    </>
  );
}
