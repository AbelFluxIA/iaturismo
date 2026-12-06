// Fontes oficiais das informações de governo que a Sol mostra (RA-ALE-09 e RA-PRI-13).
// A Sol não é órgão do governo: ela só repassa o que estes órgãos publicam, com o link de cada um.
export interface FonteOficial { orgao: string; oQue: string; endereco: string; url: string }

export const FONTE_INMET: FonteOficial = {
  orgao: "INMET · Instituto Nacional de Meteorologia",
  oQue: "Alertas de tempo severo (chuva forte, tempestade, vendaval, onda de calor) que aparecem no Início, na Segurança e nos avisos da Guia. O texto do alerta é o do próprio INMET.",
  endereco: "avisos.inmet.gov.br",
  url: "https://avisos.inmet.gov.br",
};

export const FONTE_TELEFONES: FonteOficial = {
  orgao: "Anatel · Serviços de Utilidade Pública e de Emergência",
  oQue: "Telefones de emergência que valem no Brasil inteiro: 190 Polícia Militar, 192 SAMU, 193 Corpo de Bombeiros e 199 Defesa Civil.",
  endereco: "gov.br/anatel",
  url: "https://www.gov.br/anatel/pt-br/regulado/numeracao/codigos-nacionais/servicos-de-utilidade-publica-e-de-emergencia",
};

export const FONTES_OFICIAIS: FonteOficial[] = [
  FONTE_INMET,
  FONTE_TELEFONES,
  {
    orgao: "Defesa Civil Nacional",
    oQue: "Órgão que coordena os avisos de desastre no país. Em caso de risco, siga sempre a orientação da Defesa Civil da cidade onde você está (telefone 199).",
    endereco: "gov.br/mdr · Proteção e Defesa Civil",
    url: "https://www.gov.br/mdr/pt-br/assuntos/protecao-e-defesa-civil",
  },
  {
    orgao: "Cemaden · Centro Nacional de Monitoramento e Alertas de Desastres Naturais",
    oQue: "Monitora risco de deslizamento e enchente. A Sol indica o site para consulta; os alertas que ela mostra hoje vêm do INMET.",
    endereco: "gov.br/cemaden",
    url: "https://www.gov.br/cemaden/pt-br",
  },
];

export const AVISO_NAO_GOVERNO = "Ela é um aplicativo privado: não representa nenhum órgão público e não tem vínculo com eles. Os alertas e telefones oficiais que aparecem aqui vêm das fontes públicas abaixo, e cada um traz o link para a fonte original.";

// O link de um aviso é de um site oficial do governo brasileiro?
export const ehLinkOficial = (link: string | null | undefined) => {
  try { return !!link && /\.gov\.br$/.test(new URL(link).hostname); } catch { return false; }
};
