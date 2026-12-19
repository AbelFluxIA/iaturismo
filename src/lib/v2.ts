// Recursos da V2 (Sol_V2_Especificacao_Social): diário da viagem, criadores, importar de vídeo ou link e câmera direta.
// Em 19/12/2026 deixaram de ser só da equipe: o servidor diz em perfil.v2 se a conta os enxerga
// (perfil.equipe.v2 continua valendo para servidor antigo e para a equipe com os recursos desbloqueados).
export const temV2 = (perfil?: { v2?: boolean; equipe?: { v2?: boolean } } | null): boolean => !!(perfil?.v2 || perfil?.equipe?.v2);
// Equipe com os recursos desbloqueados: publica roteiro público sem ser criadora (para testar)
export const equipeV2 = (perfil?: { equipe?: { v2?: boolean } } | null): boolean => !!perfil?.equipe?.v2;
