import { ExternalLink, Landmark } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { Aviso, TituloSecao, TopBar, cartao } from "@/components/app/ui";
import { AVISO_NAO_GOVERNO, FONTES_OFICIAIS } from "@/lib/fontesOficiais";

// Fontes oficiais e aviso de que a Sol não é órgão do governo (RA-ALE-09 e RA-PRI-13).
// A mesma tela abre dentro do app (/app/fontes) e sem login (/fontes-oficiais, a partir da tela de entrada).
// Dentro do app chega-se a ela por Perfil, "Sobre a Sol e fontes oficiais", e pelo "Saber mais" do painel
// da linha "App privado, não é órgão do governo" (AvisoAppPrivado). Nomes e links: só em lib/fontesOficiais.
export function ConteudoFontes() {
  return (
    <div className="flex flex-col gap-3 px-5 pb-6">
      <Aviso tom="info"><strong>A Sol não é um órgão do governo.</strong> {AVISO_NAO_GOVERNO}</Aviso>
      <TituloSecao>De onde vem cada informação oficial</TituloSecao>
      {FONTES_OFICIAIS.map((f) => (
        <article key={f.url} className={`${cartao} flex flex-col gap-1.5 p-3.5`}>
          <strong className="flex items-start gap-2 text-[15px] leading-tight"><Landmark size={18} className="flex-none mt-0.5 text-sol-mar" />{f.orgao}</strong>
          <span className="text-sm leading-snug text-sol-texto2">{f.oQue}</span>
          <a href={f.url} target="_blank" rel="noopener noreferrer" className="min-h-[44px] flex items-center gap-1.5 font-bold text-sol-mar underline break-all">
            Abrir a fonte oficial: {f.endereco}<ExternalLink size={15} className="flex-none" aria-hidden />
          </a>
        </article>
      ))}
      <TituloSecao>Outras informações</TituloSecao>
      <p className={`${cartao} m-0 p-3.5 text-sm leading-snug text-sol-texto2`}>
        A previsão do tempo vem do Open-Meteo, um serviço aberto de meteorologia (não é do governo). Horários, endereços e avaliações dos lugares vêm do Google Maps. Os roteiros são montados por inteligência artificial e podem conter erros: confirme horários e preços antes de sair.
      </p>
    </div>
  );
}

export default function AppFontes() {
  // Aberta pelo "Saber mais" do painel do aviso, a tela volta para onde a pessoa estava (ex.: o Início, num alerta).
  // Aberta pelo Perfil ou direto pelo endereço, volta para o Perfil.
  const de = (useLocation().state as { de?: unknown } | null)?.de;
  const voltar = typeof de === "string" && de.startsWith("/app") ? de : "/app/perfil";
  return (
    <div className="flex flex-col">
      <TopBar title="Fontes oficiais" back={voltar} />
      <ConteudoFontes />
    </div>
  );
}

export function FontesPublicas() {
  return (
    <div className="min-h-screen bg-sol-areia font-corpo text-sol-fundo">
      <div className="mx-auto w-full max-w-[560px] flex flex-col">
        <header className="flex items-center justify-between gap-3 px-5 pt-6 pb-3">
          <h1 className="m-0 font-display font-extrabold text-[22px] leading-tight">Fontes oficiais</h1>
          <Link to="/app/entrar" className="min-h-[44px] flex items-center font-bold text-sol-mar underline">Voltar</Link>
        </header>
        <ConteudoFontes />
      </div>
    </div>
  );
}
