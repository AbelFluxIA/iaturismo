import { Aviso, Chip } from "@/components/app/ui";

// V2 · Diário da viagem: tipos e peças usados pelas telas do diário (lista, parada, publicar e link).
export interface Foto { url: string; legenda: string | null; oculta: boolean }
export interface Parada { chave: string; hora: string; nome: string; nota: string; fotos: Foto[] }
export interface Diario { itineraryId: string; destino: string | null; estado: "privado" | "analise" | "publico" | "recusado"; url: string | null; motivo: string | null; desatualizado?: boolean; noAr?: boolean; totalFotos: number; dias: { numero: number; data: string | null; paradas: Parada[] }[] }

export type TelaDiario = "lista" | "parada" | "publicar" | "link";
// Aviso com "tela" só aparece naquela tela; sem "tela", aparece na tela seguinte à ação (ex.: "Diário salvo.")
export interface AvisoDiario { texto: string; tom: "info" | "erro" | "ok"; tela?: TelaDiario }

export const rotuloPequeno = "mt-1 text-xs font-extrabold tracking-[0.04em] uppercase text-sol-texto2";

// O diário já foi enviado para publicar (está em análise ou no ar)
export const foiEnviado = (d: Diario) => d.estado === "analise" || d.estado === "publico";

// "2026-10-04" → "Domingo, 04/10" (meio-dia UTC para o dia não mudar com o fuso)
export function diaPorExtenso(data: string | null | undefined): string | null {
  const iso = (data ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  const semana = new Intl.DateTimeFormat("pt-BR", { weekday: "long", timeZone: "UTC" }).format(d).replace("-feira", "");
  return `${semana.charAt(0).toUpperCase()}${semana.slice(1)}, ${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

// Etiqueta do estado do diário, como no protótipo: cinza "Privado", amarelo "Em análise", verde "Publicado"
export function EtiquetaEstado({ d }: { d: Diario }) {
  const [tom, rotulo] = d.estado === "publico" ? (["verde", "Publicado"] as const)
    : d.estado === "analise" ? (["amarelo", d.noAr ? "Nova versão em análise" : "Em análise"] as const)
    : d.estado === "recusado" ? (["vermelho", "Não aprovado"] as const)
    : (["cinza", "Privado"] as const);
  return <span data-diario-etiqueta={d.estado} className="flex-none flex"><Chip tom={tom}>{rotulo}</Chip></span>;
}

// O que a pessoa precisa saber sobre o pedido de publicação, conforme o estado
export function AvisosDaSituacao({ d, mudou }: { d: Diario; mudou: boolean }) {
  return (
    <>
      {d.estado === "recusado" && <Aviso tom="erro">A equipe não aprovou o diário.{d.motivo ? ` Motivo: ${d.motivo}` : ""}</Aviso>}
      {d.estado === "analise" && (
        <Aviso tom="info">{d.noAr ? "A versão anterior segue no ar até a equipe aprovar a nova." : "A equipe Sol confere o diário antes de o link funcionar. Até lá, o link mostra “Em análise”."}</Aviso>
      )}
      {d.estado === "publico" && d.motivo && <Aviso tom="atencao">A última atualização não foi aprovada: {d.motivo}. A versão anterior segue no ar.</Aviso>}
      {(d.desatualizado || (mudou && foiEnviado(d))) && (
        <Aviso tom="info">Você mudou o diário depois de enviar. A página pública continua com a versão enviada; para atualizar, envie de novo. Foto que você oculta ou apaga sai da página na hora.</Aviso>
      )}
    </>
  );
}

// Números do que está montado agora (com as mudanças ainda não salvas)
export function contarDiario(d: Diario, notas: Record<string, string>, ocultas: Set<string>) {
  const paradas = d.dias.flatMap((x) => x.paradas);
  const temNota = (p: Parada) => (notas[p.chave] ?? "").trim().length > 0;
  const visiveis = (p: Parada) => p.fotos.filter((f) => !ocultas.has(f.url)).length;
  return {
    paradas: paradas.length,
    fotos: paradas.reduce((n, p) => n + p.fotos.length, 0),
    fotosVisiveis: paradas.reduce((n, p) => n + visiveis(p), 0),
    notas: paradas.filter(temNota).length,
    paradasQueAparecem: paradas.filter((p) => temNota(p) || visiveis(p) > 0).length,
  };
}
