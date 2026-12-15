// Atalhos de cima da aba Guia. Cada um abre o seu painel na própria tela da Guia (a pessoa não é levada para a
// aba Sol): "Por perto" e "Está aberto?" consultam o Google Maps na hora; "Reorganizar o dia" e "Já visitei"
// perguntam à Sol e mostram a resposta ali mesmo (a pergunta também fica na conversa, que é uma só).
export type AtalhoGuia = "perto" | "aberto" | "reorganizar" | "visitei";

export const ATALHOS_GUIA: { chave: AtalhoGuia; rotulo: string }[] = [
  { chave: "perto", rotulo: "Por perto" },
  { chave: "aberto", rotulo: "Está aberto?" },
  { chave: "reorganizar", rotulo: "Reorganizar o dia" },
  { chave: "visitei", rotulo: "Já visitei" },
];

// "Liberada até 31/12", "Ativa até 20/01" ou "Ativa na sua viagem"
export function situacaoDaGuia(guia: { ate: string | null; liberadaAte?: string | null } | undefined, data: (d: string) => string): string {
  if (guia?.liberadaAte && !(guia.ate && guia.ate > guia.liberadaAte)) return `Liberada até ${data(guia.liberadaAte)}`;
  if (guia?.ate) return `Ativa até ${data(guia.ate)}`;
  return "Ativa na sua viagem";
}
