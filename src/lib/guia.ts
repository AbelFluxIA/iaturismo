// Atalhos da Guia: perguntas prontas que abrem a conversa com a Sol.
// "local": manda a localização junto e envia na hora. Os outros só começam a frase, e a pessoa completa.
export interface AtalhoGuia { rotulo: string; texto: string; local?: boolean }

export const ATALHOS_GUIA: AtalhoGuia[] = [
  { rotulo: "Por perto", texto: "O que tem de bom perto de mim agora?", local: true },
  { rotulo: "Está aberto?", texto: "Quero confirmar se este lugar está aberto agora: " },
  { rotulo: "Reorganizar o dia", texto: "Pode reorganizar o meu dia de hoje? " },
  { rotulo: "Já visitei", texto: "Já visitei: " },
];

// Como abrir a conversa para um atalho. Frase a completar: vai no endereço ("?texto=") e só fica no campo.
// Pergunta que é enviada ao abrir: vai no estado da navegação, nunca no endereço, para que um link de fora
// não consiga fazer a pessoa mandar mensagem sem querer.
export const conversaDoAtalho = (a: AtalhoGuia): { to: string; state?: { enviarAtalho: string } } =>
  a.local ? { to: "/app/chat", state: { enviarAtalho: a.rotulo } } : { to: `/app/chat?texto=${encodeURIComponent(a.texto)}` };

// "Liberada até 31/12", "Ativa até 20/01" ou "Ativa na sua viagem"
export function situacaoDaGuia(guia: { ate: string | null; liberadaAte?: string | null } | undefined, data: (d: string) => string): string {
  if (guia?.liberadaAte && !(guia.ate && guia.ate > guia.liberadaAte)) return `Liberada até ${data(guia.liberadaAte)}`;
  if (guia?.ate) return `Ativa até ${data(guia.ate)}`;
  return "Ativa na sua viagem";
}
