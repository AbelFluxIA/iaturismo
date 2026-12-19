import { ExternalLink, Landmark } from "lucide-react";
import { Link } from "react-router-dom";
import { FONTES_OFICIAIS } from "@/lib/fontesOficiais";

// Aviso de que a Sol é um app privado, com os links das fontes oficiais à vista (RA-PRI-13 e RA-ALE-09).
// O Google Play recusou o app em 17/12/2026 porque este aviso e os links existiam, mas ficavam
// escondidos (letra pequena, último item do menu). Por isso ele aparece no primeiro nível das telas
// de entrada, Início, Perfil e Segurança, sempre com o endereço de cada órgão escrito.
//   publico: a tela é vista sem login (o "ver todas" abre a página pública)
//   curto: só a frase e os endereços, sem o título (Início)
const NOMES: Record<string, string> = {
  "avisos.inmet.gov.br": "INMET (alertas de tempo)",
  "gov.br/anatel": "Anatel (telefones de emergência)",
  "gov.br/mdr · Proteção e Defesa Civil": "Defesa Civil Nacional",
  "gov.br/cemaden": "Cemaden (risco de desastres)",
};

export default function AvisoAppPrivado({ publico = false, curto = false }: { publico?: boolean; curto?: boolean }) {
  return (
    <section aria-label="Aviso: a Sol é um aplicativo privado" data-aviso-app-privado className="flex flex-col gap-2 p-3.5 rounded-2xl bg-white border-[1.5px] border-sol-mar/40 text-sol-fundo">
      <div className="flex items-start gap-2.5">
        <Landmark size={20} className="flex-none mt-0.5 text-sol-mar" aria-hidden />
        <p className="m-0 text-sm leading-snug">
          <strong>A Sol é um aplicativo privado. Não é um órgão do governo, não representa nenhum órgão público e não tem vínculo com eles.</strong>
          {!curto && <> Os alertas de tempo e os telefones de emergência que aparecem aqui vêm de fontes oficiais. Toque para abrir a fonte original:</>}
          {curto && <> Fontes oficiais dos alertas e dos telefones de emergência:</>}
        </p>
      </div>
      <ul className="m-0 p-0 list-none flex flex-col">
        {FONTES_OFICIAIS.map((f) => (
          <li key={f.url}>
            <a href={f.url} target="_blank" rel="noopener noreferrer" className="min-h-[40px] flex items-center gap-1.5 text-[13px] leading-tight text-sol-mar">
              <ExternalLink size={14} className="flex-none" aria-hidden />
              <span className="min-w-0 break-words"><span className="font-bold text-sol-fundo">{NOMES[f.endereco] ?? f.orgao}:</span> <span className="font-bold underline">{f.endereco.split(" · ")[0]}</span></span>
            </a>
          </li>
        ))}
      </ul>
      <Link to={publico ? "/fontes-oficiais" : "/app/fontes"} className="self-start min-h-[36px] flex items-center text-[13px] font-bold text-sol-mar underline">Ver o que vem de cada fonte</Link>
    </section>
  );
}
