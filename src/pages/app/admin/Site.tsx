import { useState } from "react";
import { BarrasPorDia, Estado, Numero, Secao, numero, useAdmin } from "./comum";

// Visitas e cliques da página de vendas (tripsol.com.br). Medição própria: sem cookie e sem identificar ninguém.
interface Site {
  dias: number;
  totais: { visitas: number; visitantes: number; cliques: number; cliquesApp: number; cliquesWhatsapp: number; chegadasApp: number };
  porDia: { dia: string; visitas: number; visitantes: number; cliques: number }[];
  paginas: { pagina: string; visitas: number; visitantes: number }[];
  origens: { origem: string; visitas: number }[];
  botoes: { alvo: string; cliques: number; pessoas: number }[];
  aparelhos: { aparelho: string; visitas: number }[];
  campanhas: { fonte: string; meio: string; campanha: string; visitas: number }[];
  chegadas: { de: string; chegadas: number }[];
}

// Nome de cada botão medido no site (data-medir), em português simples
const LUGAR: Record<string, string> = {
  topo: "barra do topo", hero: "abertura da página", produto: "seção das telas do app", final: "chamada final", rodape: "rodapé",
  onde: "seção Onde usar", onde_navegador: "Onde usar: no navegador", onde_instalar: "Onde usar: instalar",
  pagina_topo: "topo de página interna", pagina_fim: "fim de página interna", artigo_meio: "meio de um artigo",
};
function nomeDoBotao(alvo: string): string {
  if (alvo === "faixa_apps") return "Aviso dos apps em teste: ver como usar";
  const [tipo, ...resto] = alvo.split("_");
  const lugar = resto.join("_");
  const onde = lugar.startsWith("preco_") ? `preços (${lugar.slice(6).replace(/_/g, " ")})` : LUGAR[lugar] ?? lugar.replace(/_/g, " ");
  return `${tipo === "app" ? "Abrir o app" : tipo === "whatsapp" ? "WhatsApp" : tipo}: ${onde}`;
}
const pct = (parte: number, todo: number) => (todo > 0 ? `${((100 * parte) / todo).toFixed(1).replace(".", ",")}%` : "0%");

function Tabela({ colunas, linhas, vazio }: { colunas: [string, string?]; linhas: [string, number, number?][]; vazio: string }) {
  if (linhas.length === 0) return <p className="m-0 text-sm text-sol-texto2">{vazio}</p>;
  const maior = Math.max(...linhas.map((l) => l[1]), 1);
  return (
    <table className="w-full text-sm border-collapse">
      <thead><tr className="text-left text-xs text-sol-texto2"><th className="py-1 font-bold">{colunas[0]}</th><th className="py-1 font-bold text-right">{colunas[1] ?? "Visitas"}</th></tr></thead>
      <tbody>
        {linhas.map(([rotulo, valor, pessoas]) => (
          <tr key={rotulo} className="border-t border-sol-linha">
            <td className="py-1.5 pr-2 break-all">
              {rotulo}
              <span className="block h-1 mt-1 rounded-full bg-sol-mar/70" style={{ width: `${Math.max(3, (100 * valor) / maior)}%` }} aria-hidden />
            </td>
            <td className="py-1.5 text-right font-bold whitespace-nowrap align-top">{numero(valor)}{pessoas !== undefined && <span className="block text-xs font-normal text-sol-texto2">{numero(pessoas)} pessoas</span>}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Site() {
  const [dias, setDias] = useState(14);
  const { dados: d, erro, carregando, recarregar } = useAdmin<Site>(`/site?dias=${dias}`, (x) => !!x.totais && Array.isArray(x.porDia) && Array.isArray(x.paginas) && Array.isArray(x.botoes) && Array.isArray(x.origens));
  const periodo = (
    <div className="flex gap-1.5" role="group" aria-label="Período">
      {[7, 14, 30, 90].map((n) => (
        <button key={n} type="button" aria-pressed={dias === n} onClick={() => setDias(n)}
          className={`min-h-[36px] px-3 rounded-full text-sm font-bold border-[1.5px] ${dias === n ? "bg-sol-fundo text-white border-sol-fundo" : "bg-white text-sol-fundo border-sol-borda"}`}>{n} dias</button>
      ))}
    </div>
  );
  if (!d) return <div className="flex flex-col gap-3">{periodo}<Estado carregando={carregando} erro={erro} aoTentar={recarregar} /></div>;
  const t = d.totais;
  return (
    <div className="flex flex-col gap-3">
      {periodo}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
        <Numero rotulo="Visitas ao site" valor={numero(t.visitas)} detalhe={`páginas abertas em ${d.dias} dias`} />
        <Numero rotulo="Visitantes" valor={numero(t.visitantes)} detalhe="pessoas diferentes por dia, somadas" />
        <Numero rotulo="Cliques em botões" valor={numero(t.cliques)} detalhe={`${pct(t.cliques, t.visitantes)} dos visitantes`} />
        <Numero rotulo="Cliques em Abrir o app" valor={numero(t.cliquesApp)} detalhe={`${pct(t.cliquesApp, t.visitantes)} dos visitantes`} />
        <Numero rotulo="Cliques no WhatsApp" valor={numero(t.cliquesWhatsapp)} detalhe={`${pct(t.cliquesWhatsapp, t.visitantes)} dos visitantes`} />
        <Numero rotulo="Chegaram ao app pelo site" valor={numero(t.chegadasApp)} detalhe="abriram a tela de entrada do app" />
      </div>
      {t.visitas === 0 && <p className="m-0 p-3 rounded-xl bg-white border border-sol-linha text-sm text-sol-texto2">Ainda não há visitas medidas neste período. A medição começou em 28/11/2026 e conta só o site oficial (tripsol.com.br); robôs de busca ficam de fora.</p>}
      <div className="grid md:grid-cols-2 gap-3">
        <BarrasPorDia titulo="Visitas e visitantes por dia" pontos={d.porDia.map((x) => ({ dia: x.dia, a: x.visitas, b: x.visitantes }))} rotuloA="Visitas" rotuloB="Visitantes" />
        <BarrasPorDia titulo="Cliques em botões por dia" pontos={d.porDia.map((x) => ({ dia: x.dia, a: x.cliques }))} rotuloA="Cliques" />
        <Secao titulo="Botões mais clicados">
          <Tabela colunas={["Botão", "Cliques"]} linhas={d.botoes.map((b) => [nomeDoBotao(b.alvo), b.cliques, b.pessoas])} vazio="Nenhum clique medido ainda." />
        </Secao>
        <Secao titulo="Páginas mais vistas">
          <Tabela colunas={["Página"]} linhas={d.paginas.map((p) => [p.pagina === "/" ? "/ (página inicial)" : p.pagina, p.visitas, p.visitantes])} vazio="Nenhuma visita medida ainda." />
        </Secao>
        <Secao titulo="De onde as pessoas vieram">
          <Tabela colunas={["Origem"]} linhas={d.origens.map((o) => [o.origem, o.visitas])} vazio="Nenhuma visita medida ainda." />
        </Secao>
        <Secao titulo="Aparelho">
          <Tabela colunas={["Aparelho"]} linhas={d.aparelhos.map((a) => [a.aparelho, a.visitas])} vazio="Nenhuma visita medida ainda." />
        </Secao>
        <Secao titulo="Campanhas (links com utm_source)">
          <Tabela colunas={["Fonte · meio · campanha"]} linhas={d.campanhas.map((c) => [`${c.fonte} · ${c.meio} · ${c.campanha}`, c.visitas])} vazio="Nenhuma visita veio de link de campanha. Para medir um anúncio ou post, use o link do site com ?utm_source=instagram&utm_campaign=nome." />
        </Secao>
        <Secao titulo="Chegadas ao app, por botão do site">
          <Tabela colunas={["Veio de", "Chegadas"]} linhas={d.chegadas.map((c) => [c.de.startsWith("site-") ? nomeDoBotao(`app_${c.de.slice(5)}`) : c.de, c.chegadas])} vazio="Ninguém chegou ao app pelo site neste período." />
        </Secao>
      </div>
      <p className="m-0 text-xs text-sol-texto2">Medição própria da Sol, sem cookie e sem serviço de terceiros. O endereço de quem visita não é guardado: fica só um código anônimo que muda todo dia, para contar pessoas diferentes.</p>
    </div>
  );
}
