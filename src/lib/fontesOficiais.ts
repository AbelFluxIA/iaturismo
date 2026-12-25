// Fontes oficiais das informações de governo que a Sol mostra (RA-ALE-09 e RA-PRI-13).
// A Sol não é órgão do governo: ela só repassa o que estes órgãos publicam, com o link de cada um.
// Este arquivo é o único lugar com o nome e o link de cada fonte. Os 4 links são os da tabela
// de 25/12/2026 (item 6): todos têm de abrir uma página que existe.
//   nome: nome curto, como aparece no "Fonte:" de um alerta e no painel do aviso de app privado
//   assunto: uma linha sobre o que a fonte cobre, no painel
//   oQue: explicação inteira, na tela "Fontes oficiais"
export interface FonteOficial { nome: string; orgao: string; assunto: string; oQue: string; endereco: string; url: string }

export const FONTE_INMET: FonteOficial = {
  nome: "INMET",
  orgao: "INMET · Instituto Nacional de Meteorologia",
  assunto: "Alertas de tempo",
  oQue: "Alertas de tempo severo (chuva forte, tempestade, vendaval, onda de calor) que aparecem no Início, na Segurança e nos avisos da Guia. O texto do alerta é o do próprio INMET.",
  endereco: "avisos.inmet.gov.br",
  url: "https://avisos.inmet.gov.br",
};

export const FONTE_TELEFONES: FonteOficial = {
  nome: "Anatel",
  orgao: "Anatel · Serviços de Utilidade Pública e de Emergência",
  assunto: "Telefones de emergência",
  oQue: "Telefones de emergência que valem no Brasil inteiro: 190 Polícia Militar, 192 SAMU, 193 Corpo de Bombeiros e 199 Defesa Civil.",
  endereco: "gov.br/anatel",
  url: "https://www.gov.br/anatel",
};

// Cemaden e Defesa Civil entram para consulta: os alertas que a Sol repassa hoje vêm só do INMET.
// Só escreva que um alerta "vem" de um deles quando o servidor passar a ler o que eles publicam.
export const FONTE_CEMADEN: FonteOficial = {
  nome: "Cemaden",
  orgao: "Cemaden · Centro Nacional de Monitoramento e Alertas de Desastres Naturais",
  assunto: "Risco de desastres, para consulta",
  oQue: "Monitora risco de deslizamento e enchente. A Sol indica o site para consulta; os alertas que ela mostra hoje vêm do INMET.",
  endereco: "gov.br/cemaden",
  url: "https://www.gov.br/cemaden",
};

export const FONTE_DEFESA_CIVIL: FonteOficial = {
  nome: "Defesa Civil Nacional",
  orgao: "Defesa Civil Nacional",
  assunto: "Defesa civil, para consulta",
  oQue: "Órgão que coordena os avisos de desastre no país. Em caso de risco, siga sempre a orientação da Defesa Civil da cidade onde você está (telefone 199).",
  endereco: "gov.br/mdr",
  url: "https://www.gov.br/mdr/pt-br/assuntos/protecao-e-defesa-civil",
};

// Na ordem da tabela de 25/12/2026: INMET, Cemaden, Defesa Civil Nacional e Anatel
export const FONTES_OFICIAIS: FonteOficial[] = [FONTE_INMET, FONTE_CEMADEN, FONTE_DEFESA_CIVIL, FONTE_TELEFONES];

// Previsão do tempo do dia a dia: NÃO é fonte oficial nem órgão do governo (RA-INI-04), por isso fica fora da lista acima.
export const FONTE_PREVISAO = { nome: "Open-Meteo", endereco: "open-meteo.com", url: "https://open-meteo.com" };

export const AVISO_NAO_GOVERNO = "Ela é um aplicativo privado: não representa nenhum órgão público e não tem vínculo com eles. Os alertas e telefones oficiais que aparecem aqui vêm das fontes públicas abaixo, e cada um traz o link para a fonte original.";

// O link de um aviso é de um site oficial do governo brasileiro?
export const ehLinkOficial = (link: string | null | undefined) => {
  try { return !!link && /\.gov\.br$/.test(new URL(link).hostname); } catch { return false; }
};

// De qual das fontes acima é este link? (null: de nenhuma delas)
// Serve para escrever o nome do órgão no "Fonte:" do alerta, sem repetir nomes pelas telas.
const semWww = (h: string) => h.replace(/^www\./, "");
export const fonteOficialDoLink = (link: string | null | undefined): FonteOficial | null => {
  try {
    if (!link) return null;
    const u = new URL(link);
    const h = semWww(u.hostname);
    if (/(^|\.)inmet\.gov\.br$/.test(h)) return FONTE_INMET; // avisos., alertas2., portal.
    return FONTES_OFICIAIS.find((f) => {
      const base = new URL(f.url);
      return base.pathname.length > 1 && semWww(base.hostname) === h && u.pathname.startsWith(base.pathname);
    }) ?? null;
  } catch { return null; }
};
