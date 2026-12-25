# App Sol · situação de cada regra

Conferência das Regras Vigentes (`/root/uploads/sol-docs/TripSol_Documentos/06_Desenvolvimento/Sol_App_Regras_Vigentes.md`, versão 1.0 de 25/10/2026) contra o que está no ar no app (PWA, painel.tripsol.com.br/app) e no bot (sol-agent).

Atualizado em 02/11/2026 · app 83c8fd2 · bot 0dde6d3.

Legenda: ✅ feito · 🟡 em parte · ⬜ falta · 🔒 depende de decisão, jurídico, pagamento ou fonte de dados de fora.

Decisão que muda uma regra: **RA-GER-06** (Flutter) foi trocada pelo dono do produto em 31/10/2026 por **PWA agora e Capacitor para as lojas**. O documento de regras precisa ser atualizado.

## Resumo

| Área | ✅ | 🟡 | ⬜ | 🔒 |
|---|---|---|---|---|
| GER · Princípios | 5 | 5 | 0 | 1 |
| CAD · Cadastro e login | 3 | 4 | 3 | 1 |
| MEN · Menores | 1 | 1 | 5 | 3 |
| IDI · Idioma e aparência | 1 | 0 | 3 | 1 |
| NAV · Navegação | 6 | 1 | 0 | 0 |
| ROT · Roteiros | 7 | 9 | 7 | 1 |
| GUI · Guia Sol | 1 | 4 | 1 | 2 |
| SOL · Conversa | 2 | 2 | 0 | 0 |
| TRA · Tradutor | 1 | 0 | 4 | 2 |
| ALE · Alertas | 0 | 0 | 9 | 1 |
| SEG · SOS | 4 | 2 | 1 | 1 |
| FOT · Álbum e fotos | 2 | 3 | 3 | 2 |
| IND · Indicação | 0 | 2 | 4 | 1 |
| PAG · Pagamentos | 0 | 0 | 0 | 6 |
| INI · Eventos, destinos e tempo | 1 | 1 | 1 | 2 |
| PRI · Privacidade | 0 | 0 | 3 | 2 |
| VER · Versão e estados | 0 | 1 | 2 | 0 |
| **Total (141)** | **34** | **35** | **46** | **26** |

Contagem feita por script sobre as linhas abaixo; as 141 regras do documento estão todas listadas.

## GER · Princípios gerais

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-GER-01 Regras iguais no app e no WhatsApp | 🟡 | Mesma conversa e limite diário somando os dois ✅. Cota semanal ainda só é mostrada, não bloqueia. |
| RA-GER-02 App só mostra; servidor decide | 🟡 | Preços, limites e cota vêm do servidor (`config.regras`). A cobrança do roteiro ainda usa os créditos antigos. |
| RA-GER-03 Valores por parâmetro, com histórico | 🟡 | Parâmetros no servidor por variável de ambiente. Falta o backoffice com histórico de alteração. |
| RA-GER-04 Conversa não libera pagamento/ativação | ✅ | Ativação só pelo servidor; sem link de pagamento configurado a conversa avisa e não ativa (só o modo teste ativa direto). |
| RA-GER-05 Permissão só na hora do uso | ✅ | Localização no cadastro com motivo; câmera e microfone só ao tocar. |
| RA-GER-06 App nativo em Flutter | 🔒 | Trocado por PWA + Capacitor (decisão de 31/10). Atualizar o documento. |
| RA-GER-07 Tom: sem travessão, 1 emoji | ✅ | Prompt e mensagens fixas revisados (bot df11018). |
| RA-GER-08 Fonte visível; sem dado, "Não há dados" | 🟡 | Tempo com "Fonte: Open-Meteo" ✅. Alertas oficiais ainda não existem. |
| RA-GER-09 Apoio informativo | ✅ | Textos de Segurança, SOS e termos. |
| RA-GER-10 Sem venda pelo medo | ✅ | Alerta de chuva não oferece a Guia. |
| RA-GER-11 95% no ar; roteiro em até 1 min | 🟡 | Roteiro pelo app medido em 57 s. Sem monitoramento de disponibilidade. |

## CAD · Cadastro, login e conta

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-CAD-01 Um número, uma conta, com código | ✅ | `login.service` (bot); conversa única com ou sem o 9. |
| RA-CAD-02 Código de 6 dígitos, 10 min; SMS depois de 1 min | 🟡 | 6 dígitos e 10 min ✅. Primeiro login começa pela mensagem da pessoa no WhatsApp (pedido do dono, 31/10). Falta SMS. **Depende da troca do webhook na Meta.** |
| RA-CAD-03 5 erros bloqueiam por 5 h | 🟡 | 5 erros invalidam o código. Falta o bloqueio de 5 h por número. |
| RA-CAD-04 "Confira seus dados" | ✅ | `/app/cadastro`, etapa 1. |
| RA-CAD-05 4 etapas + concluído | ✅ | Dados, Termos, Nascimento, Localização, Concluído. |
| RA-CAD-06 Sem aceite, sem conta; termos novos pedem novo aceite | 🟡 | Aceite registrado (`sol_consentimentos`) ✅. Falta a tela de nova versão dos termos. |
| RA-CAD-07 Sessão de 30 dias; aparelhos conectados | 🟡 | 30 dias ✅. Falta ver e encerrar aparelhos. |
| RA-CAD-08 Troca de número | ⬜ | |
| RA-CAD-09 Conta suspensa | ⬜ | Depende do backoffice. |
| RA-CAD-10 Atrito para número suspeito | ⬜ | Ainda não; depende do SMS e da consulta de linha. |
| RA-CAD-11 Fornecedor da consulta de linha | 🔒 | A definir (D-13). |

## MEN · Menores de idade

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-MEN-01 Conta restrita até o responsável | 🟡 | Menor de 18 vê "Conta restrita" com SOS (a tela Segurança abre mesmo sem concluir). Servidor recusa concluir o cadastro de menor (403). Falta o fluxo do responsável. |
| RA-MEN-02 Dados do responsável | ⬜ | |
| RA-MEN-03 ACEITO no WhatsApp e documento em 5 dias | ⬜ | |
| RA-MEN-04 Documento aceito e conferência | 🔒 | TODO-74 a 76. |
| RA-MEN-05 Compra de menor com aprovação | ⬜ | Depende de pagamentos. |
| RA-MEN-06 Menor não convida | ⬜ | |
| RA-MEN-07 Menor não envia foto para votação | ⬜ | Votação ainda não existe. |
| RA-MEN-08 Menor usa conversa traduzida | 🔒 | Sala traduzida ainda não existe; texto jurídico pendente. |
| RA-MEN-09 Data de nascimento só para idade | ✅ | `sol_cadastro.nascimento`, só para isso. |
| RA-MEN-10 ECA Digital | 🔒 | Advogado. |

## IDI · Idioma e aparência

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-IDI-01 5 idiomas (pt, en, es, ar, zh) | ⬜ | App só em português. |
| RA-IDI-02 Pílula de idioma nas boas-vindas | ⬜ | |
| RA-IDI-03 Vale o português nos termos | 🔒 | Junto com os termos traduzidos. |
| RA-IDI-04 Aparência automática, clara e escura | ⬜ | Item no Perfil marcado "Em breve". |
| RA-IDI-05 "Sua viagem inteligente", qualquer destino | ✅ | Boas-vindas e criar roteiro aceitam qualquer destino. |

## NAV · Navegação

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-NAV-01 Barra de 5 itens | ✅ | Início, Roteiros, Hoje/Criar, Guia Sol, Sol. Fim de toda tela livre da barra e do botão do meio, em qualquer tamanho de aparelho; lista de destinos não fica atrás da barra nem do teclado (24/12). |
| RA-NAV-02 Marcador ✓/× na Guia | ✅ | |
| RA-NAV-03 Tradutor fora da barra | ✅ | Pelo Início e pela conversa da Guia. |
| RA-NAV-04 Perfil pelo avatar | ✅ | |
| RA-NAV-05 Cartão da viagem em 4 estados | ✅ | Atual, próxima (faltam X dias), última viagem, nunca viajou. |
| RA-NAV-06 Cidade do cabeçalho | 🟡 | Localização → roteiro → cadastro ✅. Falta a tela "Escolher cidade". |
| RA-NAV-07 "Com e sem a Guia Sol" | ✅ | `/app/guia/comparar`, valores do servidor. |

## ROT · Roteiros

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-ROT-01 2 grátis por semana | ✅ | Contagem e "1 de 2 · renova domingo, 21h". Servidor recusa acima da cota (429); no modo teste e com a Guia vale o teto da Guia (30). |
| RA-ROT-02 R$ 4,90 por dia extra, cobrado antes | 🔒 | Depende de pagamentos (AbacatePay). |
| RA-ROT-03 Com a Guia: 30 por semana, até 7 dias | 🟡 | 7 dias ✅; contagem ✅; bloqueio não. |
| RA-ROT-04 Cota só depois de mostrado | 🟡 | Conta só roteiros gerados ✅. Falta "Tentar de novo" do mesmo pedido. |
| RA-ROT-05 Pedido idêntico devolve o existente | ⬜ | |
| RA-ROT-06 Regenerar | ⬜ | |
| RA-ROT-07 Editar e "Outra opção" só com a Guia | ✅ | Cadeado e "Com e sem a Guia". Edição feita pela conversa. |
| RA-ROT-08 Destino primeiro e 3 modos | 🟡 | Rápido e Personalizar ✅. "Falar o pedido" leva à conversa (áudio). |
| RA-ROT-09 Rápido: volta hoje às 22h | ✅ | |
| RA-ROT-10 Preferências e "Salvar como preferência" | 🟡 | Funciona, mas guarda no aparelho (não sincroniza com o WhatsApp). |
| RA-ROT-11 Tipos de roteiro | ✅ | |
| RA-ROT-12 Quem vai, crianças e pet | ✅ | |
| RA-ROT-13 Hospedagem só com pernoite; fontes | 🟡 | Pernoite ✅. Falta a busca de hospedagens. |
| RA-ROT-14 Busca de destino; sugestão até 150 km | ✅ | "Para onde ir" até 150 km. Busca com sugestões a partir de 2 letras, até 5 lugares, tolera erro de grafia e acha cidade de qualquer país (24/12). |
| RA-ROT-15 Destino sem dados | ✅ | Destino que o mapa não conhece abre a tela "Ainda não temos dados suficientes", com um destino para usar no lugar; nada é descontado (24/12). |
| RA-ROT-16 Distâncias por parada | 🟡 | Deslocamento escrito pela Sol em cada parada. |
| RA-ROT-17 Previsão por parada e maré | ⬜ | Previsão por dia na aba Informações. |
| RA-ROT-18 Passeios dependentes de maré | ⬜ | Depende da fonte de marés (TODO-24). |
| RA-ROT-19 Alerta Severo no dia a dia | ⬜ | Depende de alertas oficiais. |
| RA-ROT-20 Offline só com a Guia | ⬜ | |
| RA-ROT-21 Rota no Google Maps, Waze ou Mapas | ✅ | Com "Lembrar minha escolha". |
| RA-ROT-22 Checklist por tipo de viagem | ✅ | Nacional, internacional, criança, pet. |
| RA-ROT-23 Rascunho offline por 24 h | 🟡 | Rascunho fica no aparelho durante a sessão. |
| RA-ROT-24 Até 5 dias, 7 com a Guia | ✅ | App e servidor conferem. |

## GUI · Guia Sol

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-GUI-01 Planos por dia e por mês | 🔒 | Preços no servidor e na tela ✅; cobrança depende de pagamentos. |
| RA-GUI-02 Regras do plano mensal | 🔒 | TODO-21. |
| RA-GUI-03 Ativação só com roteiro e pagamento | 🟡 | Exige roteiro ✅; modo teste ativa sem pagamento. |
| RA-GUI-04 Aviso antes de terminar e estender | ✅ | Avisa a 3 dias, na véspera e no último dia; ao terminar pergunta se quer manter; Guia com prazo comprado não desliga com o fim da viagem (22/11). |
| RA-GUI-05 Uso justo: 100 mensagens e 50 fotos | 🟡 | 100 mensagens ✅; fotos não. |
| RA-GUI-06 Recursos só da Guia | 🟡 | Tradutor, editar e atalhos ✅; offline e alertas não. |
| RA-GUI-07 Sem roteiro: oferta | ✅ | |
| RA-GUI-08 Aviso de inatividade | 🟡 | Os avisos automáticos ainda rodam no servidor antigo. |

## SOL · Conversa com a Sol

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-SOL-01 Aba Sol; conversa única com o WhatsApp; texto, áudio e foto | 🟡 | **Diferente da regra escrita, por pedido de 15/12:** a aba Sol abre direto a conversa (a mesma do WhatsApp), e não o painel da D-262. O que era do painel (números, atalhos, funcionalidades) foi para a aba Guia. O documento de regras precisa ser atualizado pelo David. |
| RA-SOL-06 Suas estatísticas ("Ver tudo") | 🟡 | O resumo existe, na aba Guia (viagens, cidades, dias viajando, roteiros, fotos, amigos). A tela completa com filtro e blocos não foi feita. |
| RA-SOL-07 Sol no WhatsApp | ✅ | Tela aberta pelo atalho "No WhatsApp" da conversa da Sol (`/app/whatsapp`): número, o que dá para fazer lá, o que é só no app e "Abrir o WhatsApp". |
| RA-SOL-02 30 mensagens por dia, 1 imagem por viagem | 🟡 | 30 mensagens ✅; limite de imagem não. |
| RA-SOL-03 WhatsApp confirma preferências | 🟡 | Comportamento atual do bot; revisar com o documento. |
| RA-SOL-04 Áudio; nunca pagar por voz | ✅ | |

## TRA · Tradutor

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-TRA-01 Só com a Guia | ✅ | Cadeado sem a Guia. |
| RA-TRA-02 Limite de 50 por dia | ⬜ | Parâmetro existe; contagem não. |
| RA-TRA-03 Entrar na sala de outra pessoa | ⬜ | |
| RA-TRA-04 QR da sala | ⬜ | |
| RA-TRA-05 Código da sala | ⬜ | |
| RA-TRA-06 Conversa traduzida registrada | 🔒 | Depende do aviso jurídico (TODO-64). |
| RA-TRA-07 Aviso e guarda | 🔒 | TODO-64 e TODO-17. |

## ALE · Alertas e notificações

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-ALE-01 Só fontes oficiais | 🔒 | INMET não responde a partir do servidor; buscar outra forma de acesso. |
| RA-ALE-02 a RA-ALE-08 | ⬜ | Severo, banner, sino, Avisos, configurações e permissão de notificações. Próxima rodada (push). |
| RA-ALE-09 | ✅ | Todo alerta oficial mostra a fonte com link (INMET); tela "Fontes oficiais" no Perfil, na entrada e em `/fontes-oficiais`. |
| RA-ALE-10 Avisos perdidos | ⬜ | A base de localização com consentimento já existe. |

## SEG · SOS e segurança

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-SEG-01 Escudo só no Início | ✅ | Atalhos no ícone e na tela de bloqueio precisam do app nas lojas (Capacitor). |
| RA-SEG-02 Aceite do SOS | ✅ | |
| RA-SEG-03 Segurar 2 s; avisar em sequência; SMS sem internet | 🟡 | Segurar 2 s ✅. Hoje a mensagem abre pronta no WhatsApp ou SMS. Envio automático precisa do servidor ou do app nativo. |
| RA-SEG-04 Contato avisado no cadastro | ⬜ | Contatos ficam no aparelho; falta guardar no servidor e avisar. |
| RA-SEG-05 Só números do Brasil | ✅ | |
| RA-SEG-06 SOS funciona com tudo desligado | ✅ | |
| RA-SEG-07 Telefones úteis e consulado | 🟡 | Telefones ✅; consulado não. |
| RA-SEG-08 Guarda dos acionamentos | 🔒 | Advogado. |

## FOT · Álbum, fotos, mural e votação

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-FOT-01 Álbum por viagem, até 5 MB | 🟡 | Fotos por viagem e compactação ✅; fila sem internet não. |
| RA-FOT-02 30 dias grátis e prorrogação | 🔒 | Depende de pagamentos. |
| RA-FOT-03 Limite do álbum | 🔒 | DEF-65. |
| RA-FOT-04 Marca d'água; compra sem marca | 🟡 | Marca d'água ✅; compra não. |
| RA-FOT-05 Link por viagem, 30 dias | ✅ | Link secreto por viagem, 30 dias (D-525, desde 24/12; antes 7), o dono desliga; link do mural inteiro extinto (15/11). |
| RA-FOT-06 a RA-FOT-08 Votação por local | ⬜ | |
| RA-FOT-09 Votação do mês fora do MVP | ✅ | |
| RA-FOT-10 Viagens passadas com álbum | ✅ | |

## IND · Indicação e créditos

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-IND-01 Link de convite com QR | 🟡 | Link de indicação existe; QR não. |
| RA-IND-02 Ligado a quem convidou; 1 dia grátis da Guia | 🟡 | Ligação pelo link ✅. Dia grátis da Guia não. |
| RA-IND-03 Crédito só depois do cadastro e roteiro | ⬜ | O bot ainda conta o convertido pelo pagamento (regra antiga). |
| RA-IND-04 Patamares 3, 10 e 25 | ⬜ | |
| RA-IND-05 Validade de 30 dias e limites de resgate | ⬜ | |
| RA-IND-06 Selo Sol Original | ⬜ | |
| RA-IND-07 Validade do link e convite | 🔒 | TODO-77 a 79. |

## PAG · Pagamentos e devoluções

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-PAG-01 a RA-PAG-06 | 🔒 | Chave da AbacatePay inválida; app em modo teste (sem cobrança). |

## INI · Eventos, destinos e tempo

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-INI-01 e RA-INI-02 Eventos da Animus | 🔒 | Sem acesso à fonte. |
| RA-INI-03 Destinos com motivo; comparar até 3 | 🟡 | Recomendação com motivo ✅; comparar não. |
| RA-INI-04 Chip do tempo e previsão | ✅ | Fonte Open-Meteo (TODO-66 em aberto no documento). |
| RA-INI-05 Tábua de marés | ⬜ | TODO-24. |

## PRI · Privacidade e registro

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-PRI-01 Registro imutável, Meu histórico | ⬜ | |
| RA-PRI-02 Baixar meus dados | ⬜ | |
| RA-PRI-03 Anonimização | ⬜ | |
| RA-PRI-04 Revisão jurídica dos textos | 🔒 | Todos os textos novos estão marcados como provisórios. |
| RA-PRI-05 Memória por HMAC | 🔒 | Atrás de parecer jurídico. |

## VER · Versão, manutenção e estados

| Regra | Status | Onde / o que falta |
|---|---|---|
| RA-VER-01 Versão no Perfil; versão mínima | 🟡 | Versão (data e código) e "Procurar atualização" ✅. Falta SemVer e versão mínima. |
| RA-VER-02 Manutenção | ⬜ | |
| RA-VER-03 Atendimento | ⬜ | Número do suporte em aberto. |

## Dados de presença (base do TripGov)

- `sol_presenca`: check-in de atividade (sempre) e posição durante a viagem (só com consentimento ativo).
- `sol_consentimentos`: termos, SOS e localização, com versão e data; cada mudança é uma linha nova.
- `sol_cadastro`: data de nascimento e conclusão do cadastro.
- Tabelas com RLS ligado e sem políticas: só o servidor lê e grava.
- Falta: prazo de guarda (jurídico), agregação anônima e painel do TripGov.

## Auditoria de 2026-11-03 (segurança e bugs)

Corrigido no servidor: rotas internas e de teste exigem `X-Admin-Secret` (`ZYNK_ADMIN_SECRET`); webhooks de pagamento exigem o segredo da AbacatePay (`?webhookSecret=`); webhook do WhatsApp confere a assinatura da Meta quando `META_APP_SECRET` existe; `JWT_SECRET` e `META_VERIFY_TOKEN` obrigatórios; corpo JSON limitado a 200 kB; limites por IP, por telefone (OTP, chat, criar roteiro) e por dia (tradutor, áudio, sugestões); cota semanal aplicada; mensagem do chat até 2.000 caracteres; `days` do roteiro contado pelas datas; status do roteiro vira `generated`/`sent`; `phone` gravado em `generated_itineraries`; prompts sem travessão e com períodos fixos (Manhã/Tarde/Noite).

Corrigido no app: páginas públicas (`/r/código`, `/mural/código`) leem o banco por funções `security definer` (`roteiro_publico`, `mural_publico`, `mural_fotos_publicas`) e as tabelas `customers`, `generated_itineraries`, `customer_photos`, `photo_murals` e `mural_photos` ficaram fechadas para a chave anônima; parser do roteiro aceita Almoço/Jantar e traslados; links externos só http(s); sair apaga tudo `sol_*`; service worker não guarda mais `/rest` do Supabase; cadastro valida data real e até 120 anos; botão "Criar conta" do painel admin removido; alvos de toque ≥ 44 px; abas e chips do roteiro cabem no iPhone SE.

Pendente (precisa de ação fora do código): `META_APP_SECRET` no `.env` do bot; URL do webhook da AbacatePay com `?webhookSecret=`; desligar "Enable sign ups" no Supabase Auth; republicar a edge function `manage-customers` com checagem de login; RA-CAD-03 (bloqueio de 5 h), RA-CAD-06 (nova versão dos termos), RA-SEG-04 (contatos no servidor), RA-SEG-05 (conferir DDI 55), RA-ROT-05/06, RA-SOL-02 (1 imagem por viagem), RA-VER-01, RA-ALE-*.

## Onboarding (2026-11-04)

Depois de Termos e Nascimento: **Localização** (consentimento `localizacao_viagem` + permissão do celular; no app das lojas, pede "o tempo todo" para o trajeto com o app fechado) → **Gostos** (até 4 tipos de passeio; viram o padrão de Criar roteiro e o `touristProfile` da Sol) → **Viagem em mente** (destino e datas opcionais → "Montar roteiro para X" já preenchido) ou **Lugares que quer conhecer** (lista + outro). Dados em `sol_cadastro` (`gostos`, `viagem_*`, `lugares_desejados`). Quem já tinha cadastro vê a pergunta de localização uma vez na entrada (`/app/localizacao?primeira=1`). Decisão do fundador em 2026-11-04: a localização é pedida na entrada (diverge de RA-GER-05, "permissão só na hora do uso"); vale para PWA, Android e iPhone.

## Decisões do fundador em 2026-11-08 (ainda não refletidas nas Regras Vigentes)

- **Álbum/mural (RA-FOT):** enviar fotos é recurso da **Guia Sol** e só **durante a viagem** (chegada ≤ hoje ≤ volta do último roteiro). Depois da viagem a pessoa só vê, apaga e compartilha. Servidor: `estadoDoAlbum` (album.service) bloqueia `POST /api/app/chat/foto` com 403 e motivo (`sem_guia`, `sem_viagem`, `viagem_encerrada`); `POST /api/app/album/apagar`. Diverge de RA-FOT-02 (álbum grátis por 30 dias): precisa de decisão no documento.
- **RA-ROT-01 aplicado:** sem a Guia, o roteiro cobre 1 dia (`ROTEIRO_MAX_DAYS` padrão 1); a volta acompanha a chegada na tela Criar; o chat recusa pedidos de vários dias sem a Guia. Dias pagos (RA-ROT-02) continuam sem pagamento ativo.
- **Administração interna:** telefones em `ADMIN_PHONES` (.env do bot) veem Perfil → Administração (`/app/admin`): consulta por WhatsApp, ativa/desliga a Guia, +1 crédito, marca roteiro como pago. Rotas `/api/app/admin/*`.

## Indicação de amigos (2026-11-11) — RA-IND-01 a 05

Link `painel.tripsol.com.br/convite/CÓDIGO` com QR Code (Perfil → Créditos e indicações). O código fica no aparelho (`convite_sol`) até a pessoa concluir o cadastro; aí o servidor grava o vínculo (`sol_indicacoes`), só para conta nova, nunca para o próprio código, e dá 1 dia de Guia ao convidado. Convertido = cadastro pelo link + primeiro roteiro com data futura pronto. Patamares: 3 = 1 dia, 10 = 3 dias (liberam 24 h depois), 25 = Embaixador. Crédito vale 30 dias, usa primeiro o que vence antes, até 3 dias por viagem e 5 por mês (`sol_creditos_guia`, `sol_resgates_guia`). A Guia por crédito tem prazo (`sol_cadastro.guia_ate`) e desliga sozinha. Falta: alerta antifraude antes de liberar o patamar, selo Sol Original (RA-IND-06), convite passando pelas lojas (TODO-78) e a regra antiga de crédito por pagamento no WhatsApp continua ativa no bot.

## Pagamentos pela AbacatePay v2 (2026-11-12) — RA-PAG-06, RA-ROT-02

Uma cobrança por compra, com referência própria (`sol_pagamentos`). No app: Pix direto na tela (`/app/pagar/:ref`, QR Code + copia e cola, sem formulário; a tela consulta e libera sozinha) e botão de cartão (checkout da AbacatePay). No WhatsApp: a Sol manda o link do checkout da pessoa. Produtos: dia de roteiro R$ 4,90, Guia 1 dia R$ 9,90, Guia 30 dias R$ 29,90. Roteiro sem a Guia: até 5 dias; 1º dia grátis se houver grátis na semana, demais pagos; o roteiro é gerado quando o pagamento cai. Webhook `POST /webhook/abacatepay` confere segredo e assinatura. Falta: habilitar cartão na conta AbacatePay, reembolso, tela de compras, e um Pix real de teste. O modo demonstração (`DEMO_FREE_MODE`) continua ligado.

## Painel de administração, tela de erro e testes (2026-11-13)

**Painel da equipe** (`/app/admin`, só `ADMIN_PHONES`; cliente recebe 403 e volta ao perfil). Abas: Visão geral (contatos, uso, roteiros, pagamentos, logins, erros e custo de IA, com gráficos por dia), Saúde (banco, conexões, processador, memória, travamento do processo, disco, WhatsApp, serviços de fora, etapas e rotas), Usuários (busca por nome ou parte do número; ficha com linha do tempo: logins e motivo das falhas, roteiros, pagamentos, aceites, erros), Conversas (WhatsApp e app, em balões, com o canal de cada mensagem, somente leitura), Roteiros (lista, situação e texto), Logs (filtros por nível, número, etapa, texto) e Liberar (a tela antiga). Arquivos: `src/pages/app/AppAdmin.tsx` e `src/pages/app/admin/`; carregado só quando um admin abre. Servidor: `src/routes/admin.routes.ts`.

**Logs no banco**: tabela `sol_logs` (script `prisma/manual-sql/0002_sol_logs_e_canal.sql`; RLS ligada, só o bot lê). O logger grava em lotes, mascara tokens e chaves, guarda 30 dias (erros e avisos, 90). Cada pedido que muda algo, todo erro e toda resposta lenta ficam registrados (etapa `http`); consultas repetitivas ficam só nos contadores em memória. O login registra o motivo de cada falha (código errado, vencido, pedido vencido, mensagem do WhatsApp que não chegou, limite). `Message.canal` guarda `whatsapp` ou `app` (mensagens antigas: sem canal). Toda consulta da equipe a conversa, roteiro ou ficha fica registrada (etapa `admin`).

**Tela de erro com saída**: se uma tela quebrar, aparece "Algo deu errado nesta tela" com "Tentar de novo" e "Voltar ao início" (as abas continuam), e o erro vai sozinho para os Logs (`POST /api/app/erro-cliente`, etapa `app-cliente`, com tela, versão e aparelho). Antes o app inteiro ficava em branco, sem voltar e sem o botão de relato. O botão da Central de Bugs tenta conectar de novo quando falha.

**Roteiro rápido à noite**: das 20h às 5h começa às 9h (de amanhã, ou de hoje se já passou da meia-noite); antes, às 23h30 saía "começa 00:30" no dia errado.

**Modo de teste do servidor** (`MODO_CARGA=1`, arquivo `src/carga-mock.ts` no bot): simula WhatsApp, IA, Google, AbacatePay, clima, PDF e arquivos, com atraso parecido com o real. Recusa ligar na porta de produção ou com envios diários ligados. Serve para jornadas automáticas e teste de carga sem enviar mensagem nem gastar.

**Testes que passaram em 13/11**: jornada completa pela API (login real por código, cadastro, roteiro, conversa nos dois canais, Pix simulado, permissões entre usuários, 163 entradas inválidas sem nenhum erro 500, excluir conta) e pelas telas em iPhone 13, iPhone SE e Pixel 7 (caminho feliz; internet lenta, recarregar, toque duplo e botão voltar; servidor com erro e sem resposta em 16 telas; sessão vencida; ficar sem internet no meio). Corrigido no caminho: endereço de pagamento malformado dava erro 500.

## Teste de carga e estresse (2026-11-13)

Feito numa cópia de teste do bot (`MODO_CARGA=1`, porta 3002, serviços de fora simulados com atraso parecido com o real, mesmo banco, contas falsas `55009000xxxxx` apagadas no fim). O gerador de carga roda na mesma máquina de 1 núcleo, então os limites reais são um pouco maiores. Scripts: `carga.mjs` e `estresse.mjs` (pasta de trabalho da sessão; vale trazer para o repositório).

**Gargalo**: o banco (Supabase) fica em San Jose, Califórnia (AWS us-west-1) e o servidor em Boston: cada consulta custa ~80 ms só de viagem. Processador e memória ficaram folgados; o que limita é consultas por tela × 80 ms ÷ conexões abertas.

| Usuários ao mesmo tempo | Antes (3 conexões) | 12 conexões | 25 conexões + menos consultas (como está hoje) |
|---|---|---|---|
| 50 | 3,0 s | 0,2 s | - |
| 100 | 6,4 s | 0,5 s | - |
| 200 | 16 s, 8,5% de erro | 2,5 s | 0,15 s |
| 400 | - | ~6,5 s | 1,1 s |
| 600 | - | 11 s, 4% de erro | 2,2 s |
| 800 | - | 16 s, 5% de erro | 3,4 s |
| 1000 | - | 20 s, 6% de erro | 4,4 s, 0,4% de erro |

(tempo típico das telas comuns; a conversa com a Sol fica mais lenta antes: 3 s com 200 pessoas, 12 s com 400, 40 s com 1000.) O servidor não caiu em nenhum cenário; depois de um pico de 400 pessoas no mesmo instante, voltou ao normal em 20 s; 150 pessoas por 8 min sem degradação.

**Aplicado**: `DB_CONEXOES=25` (o banco aceita 60; cópias de teste junto devem usar no máximo 20); fila de 4 roteiros ao mesmo tempo (`ROTEIROS_SIMULTANEOS`, `fila.service.ts`); limite geral por sessão (300/min) com teto por IP de 3000/min (antes 300/min por IP barrava ~25 pessoas no mesmo wi-fi); id da conversa em memória por 2 min e perfil em paralelo (uma consulta a menos nas telas mais usadas); no máximo 12 arquivos grandes sendo tratados ao mesmo tempo (`ARQUIVOS_SIMULTANEOS`; 30 áudios de 12 MB juntos tinham levado a memória a 1,2 GB), o excedente recebe 503 "tente de novo"; teto de 50 mil pedidos de login em aberto; `requestTimeout` de 2 min.

**Outros resultados**: 500 mensagens de WhatsApp no mesmo segundo respondidas em 43 s; 60 pedidos de roteiro juntos saem todos, o último em ~5 min (a fila de 4 dá ~13 roteiros por minuto); 3 roteiros com a IA real ao mesmo tempo ficaram prontos em 18, 22 e 37 s; 20 mil pedidos de login de 4 mil endereços não afetaram a memória; 6 mil conexões presas não derrubaram o atendimento.

**Recomendações em aberto** (decisão do fundador): (1) pôr banco e servidor na mesma região, de preferência São Paulo: é o que mais aumenta a capacidade e deixa todas as telas mais rápidas; (2) conferir a cota da IA (Gemini) antes de subir a fila de roteiros; (3) servidor com 2 núcleos quando passar de ~400 pessoas simultâneas; (4) aviso por WhatsApp/push quando o roteiro fica pronto, para quem pegou fila.

## Contagem de dias, modo de teste e localização desligada (2026-11-13, decisão do fundador)

- **Dia de viagem**: sair hoje e voltar amanhã é **1 dia**. Dias = volta − chegada, no mínimo 1 (ir e voltar no mesmo dia também é 1). Vale para o limite (5 sem a Guia, 7 com) e para o preço (1º dia grátis, R$ 4,90 por dia a mais). Servidor: `diasDaViagem` em `pagamento.service.ts`; app: `diasDaViagem` em `src/lib/roteiro.ts`. O texto do roteiro continua cobrindo todas as datas (chegada e volta), agora com o número exato de datas (antes era arredondado para 1, 2, 3, 5, 7, 10 ou 15).
- **Modo grátis de teste** (`DEMO_FREE_MODE=true`): nenhum dia de roteiro é cobrado (antes só o 1º saía grátis, embora o app dissesse "grátis durante o teste").
- **Tela Criar**: fora do teste, quando há valor, um aviso mostra quantos dias, o que é grátis, quanto custa e o botão "Fazer só 1 dia, grátis"; a revisão mostra a linha "Valor" e o botão vira "Pagar R$ X e gerar".
- **Localização do celular desligada**: a permissão do app não basta. App Android: plugin próprio `LocalizacaoSol` (`android/app/src/main/java/br/com/tripsol/sol/LocalizacaoSolPlugin.java`) mostra o aviso do sistema para ligar a localização (ou abre os ajustes de Localização) antes de pedir a permissão; usado em Localização, cadastro, "usar minha localização", conversa e SOS, e uma vez por sessão para quem já consentiu. Site (PWA) e iPhone não conseguem abrir essa chave: o app explica onde ligar (`src/lib/gps.ts`). Sem testar em aparelho real até o fundador confirmar.
- **Em aberto**: os "créditos" antigos (`freeCredits`) não entram na conta nova do preço; no fluxo antigo do WhatsApp ainda existe a cobrança pela tabela antiga quando a pessoa tem roteiro grátis na semana mas não tem crédito. Decidir se os créditos viram roteiros grátis extras ou saem de cena.

## Roteiros melhores (2026-11-13) — pedido do fundador: "melhorar os 6 pontos"

O roteiro antigo (ex.: o de Blumenau do David em 10/11) inventava voo e aeroporto, não sabia de onde a pessoa saía, recomendava restaurante que o Google marca como fechado e tinha carta de 5 parágrafos. O que mudou:

1. **Sem suposições.** A tela Criar pergunta "Como você volta" (carro, avião, ônibus, moro ou já estou na cidade; opcional). Sem resposta, o roteiro vai até a hora de volta e não fala em aeroporto. O ponto de partida é a hospedagem ou a posição do celular (`pedido.partida`); sem os dois, a primeira parada diz só "Ponto de partida do dia". Bot: `roteiro-contexto.service.ts`, `buildLastDayInstruction` em `itinerary.agent.ts`, parâmetro `transporte_volta` na ferramenta do chat.
2. **Conferência no Google Maps** (`verificacao.service.ts`): cada parada é procurada no Places; se não existe, está fechada, fecha naquele dia e horário ou é mal avaliada (nota < 3,7 com 40+ avaliações), a IA troca por outra, em até 2 rodadas. O tempo de deslocamento passa a ser calculado pela distância real. O texto ganha "✅ Conferido no Google Maps" ou "⚠️ Confirme o funcionamento antes de ir". **Regra do Google** (Places API policies, conferida em 13/11): só o `place_id` pode ser guardado; horário, nota e nome não. Por isso os dados do Google servem só para decidir na hora, e o "aberto agora / horário de hoje / nota" é pedido ao vivo pelo app (`GET /api/app/local-info`) e mostrado com o crédito "Google Maps", sem gravar. Tetos: `GOOGLE_PLACES_CONFERENCIAS_DIA` (800) e `GOOGLE_PLACES_INFO_PESSOA_DIA` (80).
3. **Mais informação por parada**: 🕒 horário e tempo no local, 💰 custo, ☔ plano B se chover, 💬 por que para aquela pessoa; introdução de no máximo 2 parágrafos; almoço e jantar de verdade; sem paradas de enchimento (lembrancinhas, check-in). O app lê as linhas novas (`src/lib/roteiro.ts`) e mostra na atividade e na lista do dia. Emojis usados ficam dentro das faixas que o gerador de PDF remove (🕒 💰 ☔ 🎫 ✅), para o PDF não quebrar.
4. **Dados da pessoa**: gostos e lugares desejados do cadastro, lugares já feitos em roteiros anteriores no mesmo destino (não repete) e as avaliações. O primeiro tipo marcado no pedido define o perfil (Negócios deixou de virar "turista de lazer").
5. **Trocar esta atividade** (`POST /api/app/roteiro/trocar`, só com a Guia Sol, RA-ROT-07): troca uma parada por outra no mesmo horário, com o motivo (já conheço, caro, não é meu estilo, longe, coberto), confere no Google e atualiza o texto e a cópia do link público. O PDF não é refeito. **Gostei / não gostei** (`POST /api/app/roteiro/avaliar`, tabela `sol_avaliacoes`) para todos; entra nos próximos roteiros e é apagado junto com a conta.
6. **Eventos nas datas** (`eventos.service.ts`, tabela `sol_eventos`): uma busca por cidade e período, com fonte obrigatória, guardada por 24 h (lista vazia, 3 h). O roteiro inclui no máximo 2, com a linha "🎫 Evento … Fonte: …"; o app mostra o link da fonte.

Script SQL: `prisma/manual-sql/0003_roteiros_melhores.sql`. Medido em 13/11: roteiro de 1 dia pronto em ~30 s (antes ~18 s), com cerca de 10 consultas ao Google; no teste de Blumenau a conferência reprovou 2 restaurantes (um fechado, um fechado no horário) e trocou os dois.

Limites conhecidos: perfil de Negócios ainda mistura passeio turístico mais do que deveria; o PDF não muda depois de uma troca; o custo é estimado pela IA (marcado "estimado").

## Avisos da Guia Sol (2026-11-14) — fases 1 a 3 pedidas pelo fundador

**Fase 1, no ar**
- **Perto de você agora** (Início, só com a Guia; sem a Guia aparece com cadeado): até 6 lugares abertos, bem avaliados (nota 4+), a até 2,5 km, escolhidos pelo perfil (negócios: cafés, coworkings, centros de convenções; gastronomia: restaurantes, mercados; etc.) e pela hora do dia, sem repetir o que já está no roteiro. Vem do Google Maps na hora (`GET /api/app/perto`, `perto.service.ts`), não é guardado e mostra o crédito "Google Maps". Teto: 24 consultas por pessoa por dia.
- **Comunicados da equipe**: aba Comunicados no painel (`/app/admin?aba=comunicados`): título, texto, importância (informação, atenção, urgente), cidade (vazio = todos), duração (6 h a 7 dias) e link https opcional. Aparece no Início de quem está na cidade agora ou tem roteiro para ela (da véspera até a volta); a pessoa dispensa com o X. Tabela `sol_comunicados`.

**Fase 2, no ar**
- **Eventos da cidade** com fonte: no roteiro (até 2 por roteiro) e como aviso "Hoje em [cidade]" para quem está em viagem com a Guia. Endereços de passagem da busca (vertexaisearch) são trocados pelo endereço real da fonte; sem fonte real, o evento não entra.
- **A Sol sabe dos avisos na conversa** (app e WhatsApp): comunicados e avisos ativos entram no contexto.

**Fase 3, parte no ar**
- **Avisos automáticos** para quem está em viagem com a Guia (`avisos.service.ts`, tabela `sol_avisos`): tempestade ou chuva forte hoje (pela previsão do Open-Meteo), evento hoje, parada de hoje no roteiro que consta fechada no horário (horário desta semana no Google, já com feriado). São avaliados quando o app abre (no máximo 1 vez por hora por pessoa, em segundo plano) e aparecem no Início.
- **Envio pelo WhatsApp** já escrito (a cada 30 min; no máximo 3 por dia; das 8h às 21h; só com conversa nas últimas 24 h, porque fora disso o WhatsApp exige mensagem modelo paga), mas **só roda quando os envios agendados forem ligados** (`DISABLE_DAILY_JOBS` ainda está `true` até o bot antigo ser desligado).

**Não feito ainda**: notificação no celular com o app fechado (precisa de conta Firebase para o Android e de configuração de push para o PWA); resumo da manhã como mensagem; alertas oficiais do INMET (o endereço público não respondeu a partir deste servidor em 13/11).

Script SQL: `prisma/manual-sql/0004_avisos_da_guia.sql`. Excluir a conta apaga avaliações e avisos da pessoa.

## Pendências resolvidas e ajustes depois do roteiro de Foz (2026-11-14)

- **Alerta oficial do INMET** (`inmet.service.ts`, fonte `apiprevmet3.inmet.gov.br/avisos/ativos`): vira aviso para quem está em viagem com a Guia na cidade atingida, com o texto de risco e instrução do próprio INMET. Sem alerta oficial, vale a regra de previsão (tempestade ou chuva forte).
- **Resumo da manhã**: aviso "Bom dia! Seu dia em [cidade]" (tempo, primeira parada, eventos), criado só entre 7h e 11h59.
- **Envio ao celular** (`enviarAvisosPendentes`, a cada 30 min, 8h–21h, até 3 por dia): agora **ligado**, separado da trava dos envios diários (`AVISOS_WHATSAPP=false` desliga). Quem ligou as notificações do app recebe por lá; quem não ligou recebe pelo WhatsApp se conversou nas últimas 24 h.
- **Notificações do PWA (web push)**: `push.service.ts`, tabela `sol_push`, chaves `VAPID_PUBLIC_KEY`/`VAPID_PRIVATE_KEY` no `.env` do bot, `public/sol-push.js` no service worker, cartão "Avisos no celular" no Início (Guia) e liga/desliga em Localização. Funciona no Chrome do Android e no iPhone com o app na tela inicial (iOS 16.4+). **Não funciona no app Android das lojas** (precisa do Firebase). Testado até a notificação aparecer pelo service worker; a entrega real pelo Google/Apple falta confirmar num celular.
- **PDF refeito depois de trocar atividade**: 90 s depois da última troca, em segundo plano; o link público `/r/código` continua o mesmo e passa a apontar para o PDF novo.
- **Viagem de negócios**: segunda passada (`reforcarNegocios`) troca paradas turísticas do horário comercial por lugares de negócios, só em dia útil. Centro de convenções só entra com evento confirmado.
- **Achados no roteiro de Foz do fundador (14/11) e corrigidos**: (1) a posição do celular só serve de ponto de partida se a pessoa já está a até 80 km do destino (saía "3900 min de carro de onde você está" para quem pediu de casa); (2) a parada precisa caber no horário escrito na linha 🕒: antes da última entrada e com 45 min antes de fechar (`cabeNoHorarioEscrito`; as Cataratas tinham ido para as 17h com última entrada às 16h); (3) voo passa a reservar 3 h, não 5 h; (4) quando o ponto do mapa de um parque grande dá uma distância absurda, fica a estimativa da IA.
- **Cuidado com os testes antigos** `pw/atualizar.mjs` e `pw/transicao.mjs`: eles reescrevem `index.html` e apagam `dist` do projeto. Depois de rodar, conferir `git status` e restaurar.

## Simulações de roteiro e PDF novo (2026-11-14) — pedido do fundador: "quero que esses roteiros sejam top"

Foram gerados roteiros de verdade (IA e Google reais, na cópia de teste, com contas falsas apagadas no fim) em 12 cenários: família em João Pessoa, casal no Rio, negócios em São Paulo, segunda-feira em Campina Grande, meio dia em Salvador, aventura em Bonito-MS, casal com cachorro em Recife, cidade pequena (Bananeiras), 5 dias em Natal, Lisboa, bares em Belo Horizonte e Gramado. Um analisador automático (`pw/simular.mjs`) confere cada roteiro: dias e paradas, horário de funcionamento, tempo entre paradas, refeições, repetições, deslocamento, volta. Oito rodadas; a cada rodada, o que apareceu foi corrigido no código.

**O que foi achado e corrigido (bot)**
- **Roteiro só com a saudação, sem nenhum dia**: a resposta da IA vem em pedaços e só o primeiro era lido. Agora junta todos; roteiro com menos dias do que as datas da viagem é gerado de novo; roteiro que vem repetido (4 dias para 2 datas) fica só com a primeira cópia; introdução repetida fica só com uma (`limparIntroducao`).
- **Cidade errada**: "Bonito - MS" caía em Bonito, na Itália (clima e mapa errados). A busca da cidade agora respeita a sigla do estado ou o país (`geocodeDestination`).
- **Paradas que não são programa** (check-in, check-out, tempo livre, retorno para casa) saem sempre (`tirarEnchimento`); se vier junto com uma refeição ou passeio ("Check-in e almoço em Copacabana"), fica o programa.
- **Parada marcada para antes de abrir** (até 1 hora): a hora vai para a abertura (`ajustarAbertura`), inclusive depois de uma troca.
- **Parada marcada para perto demais do fechamento** (menos de 45 min, ou depois da última entrada): a hora vai para mais cedo, até 2 horas, se couber depois da parada anterior (`ajustarFechamento`).
- **Parada que continua fechada depois de duas tentativas de troca** sai do roteiro (se o dia ainda fica com 2 paradas); o encaixe de horário vazio tenta repor.
- **Dia sem almoço**: se não há parada de comida entre 10h30 e 14h45 e existe pelo menos 1 hora livre nesse horário, entra um restaurante (conferido no Google Maps). Em viagem de negócios, a parada do almoço não é trocada por coworking.
- **Evento com hora de início**: a parada não pode ser marcada para mais de 1h30 depois de o evento começar.
- **Restaurante sem nome** ("almoço em restaurante local", "almoço em Copacabana"): antes o Google achava um restaurante qualquer e o roteiro dizia "Conferido". Agora é tratado como parada reprovada e trocado por um restaurante de verdade (`ehGenerico`).
- **Mesmo lugar em dois dias** (mesmo restaurante nos dias 1 e 4): a segunda vez é trocada.
- **Horário vazio de mais de 3 horas** no meio do dia, ou dia que acaba sem jantar (menos o último): a Sol pede um lugar para encaixar, confere no Google Maps e só deixa se estiver aberto; duas tentativas (`preencherVazios`).
- **Tempo que não fecha**: se o tempo no local passa do que existe até a próxima parada, encurta até 30 min; mais que isso, a próxima parada vai para mais tarde, se couber (`fecharTempos`). Passeio de 4 horas não é encurtado.
- **Volta de avião ou ônibus sem falar do aeroporto/rodoviária**: entra a parada "Ida para o aeroporto" (3 h antes do voo; 2 h antes do ônibus).
- **Último dia**: parada que começa em cima ou depois da hora de voltar sai (avião: 3 h antes do voo; ônibus: 2 h antes) (`cortarDepoisDaVolta`).
- **Trava de segurança**: os ajustes nunca podem mudar o número de dias do roteiro; se mudar, vale o texto de antes da conferência e o erro vai para os logs.
- **Resultado**: 15 problemas graves em 12 roteiros na primeira rodada; nas últimas, 10 de 12 roteiros sem nenhum problema grave. A IA varia a cada geração, por isso as regras ficam no código, depois de gerar.
- **Viagem de negócios**: quem decide quais paradas trocar agora é o código (pelo menos metade das paradas do horário comercial, fora refeições, precisa ser de negócios); a resposta da IA fora do formato é aproveitada (`acertarCabecalho`).
- **Parada sem link do mapa** ganha um (nome + cidade).
- As consultas ao Google ficam 3 minutos na memória do processo, só para a conferência não pagar a mesma consulta várias vezes seguidas. Nada do Google vai para o banco.

**PDF do roteiro**
- Agora é montado no próprio servidor (`pdf-local.service.ts`, biblioteca pdf-lib): capa, introdução, faixa de cada dia, paradas em linha do tempo com Funciona / Custo / Se chover / Curiosidade / Evento, selo "Conferido no Google Maps" e botão **"Abrir no Google Maps" clicável** em cada parada, rodapé com número de página. Antes (função antiga no Supabase) as linhas novas saíam como texto solto e os links do mapa vinham cortados e não abriam. A função antiga continua como reserva (`PDF_LOCAL=false` volta para ela).
- **Onde fica no app**: Roteiros → abrir o roteiro → botão **PDF** logo abaixo das paradas do dia (novo) e também na aba Info → "Baixar o PDF do roteiro". Também chega na conversa (app e WhatsApp) quando o roteiro fica pronto.

**O que ainda aparece às vezes (limite conhecido)**
- No fim da tarde (16h–17h) muita atração já fechou; quando a Sol não acha um lugar aberto para encaixar, o intervalo fica vazio em vez de mandar a pessoa a um lugar fechado.
- Cidades pequenas têm menos lugares com horário cadastrado no Google: aparecem mais paradas com "Confirme o funcionamento antes de ir".

## Relatos do David de 14/11 (4 áudios e 12 fotos) — corrigidos no mesmo dia

Material na pasta "Bugs - Sol" do Drive. Teste que reproduz tudo: `pw/david3.mjs` (22 verificações, servidor, IA e Google de verdade).

- **Trocar atividade que vai estar fechada** (áudios 1 e 2): o app perguntava "por que você quer trocar?" mesmo vindo do aviso de lugar fechado. Agora, quando o lugar consta fechado no horário da parada (pelo horário de hoje no Google Maps, pela conferência do roteiro ou pelo aviso da Guia), a tela diz isso ("não está aberto hoje às 10:15, abre às 11:00") e **Trocar já troca**, com o motivo "fechado" (a nova parada precisa estar aberta nesse dia e horário). Nos outros casos a pergunta continua, com a opção nova "Vai estar fechado".
- **"Não consegui conferir este lugar no Google Maps"** aparecia junto com a nota e o horário do próprio Google. Agora só aparece quando o Google de agora também não tem o lugar.
- **Aviso continuava depois da troca** (áudio 3): ao trocar a atividade, o aviso "não abre hoje" da parada que saiu é encerrado.
- **Alerta de tempo sumia** (áudio 4): a notificação do alerta do INMET chegava, mas o Início escondia os avisos de clima quando havia viagem. Agora o Início mostra todos; a notificação abre `/app?aviso=a<id>` e esse aviso vem primeiro, já aberto. Com o app aberto no iPhone, o service worker pede ao app para trocar de tela (lá ele não consegue navegar a janela). O cartão de previsão de chuva some quando já há aviso de tempo da Guia.
- **Avisos só com o título** no Início: o toque abre o texto e o link. Aparecem 3 títulos e "Ver mais".
- **Evento que não existe**: a IA inventou o endereço da fonte (Sympla com número inventado, erro 404). Agora a fonte de cada evento é aberta pelo servidor e precisa responder e citar o evento (`fonteConfere`, em `eventos.service.ts`); sem isso o evento não entra, nem no roteiro nem nos avisos. O servidor só abre endereços públicos (nunca endereço interno).
- **"Perto de você agora"** foi para o fim do Início.
- **Conversa**: botões do mapa passam a ter o nome do lugar ("Mapa: Restaurante X"; antes eram vários "Abrir no mapa" iguais); a frase solta "veja a localização aqui:" sai; respostas em Markdown ("**nome**", "*   item") viram negrito e marcador, no app e no WhatsApp (`formato.ts`).
- **Tela passando por baixo do relógio do iPhone** (app na tela inicial): faixa fixa com a cor do fundo na área da barra do topo (`index.css`). **Precisa ser conferido num iPhone de verdade**: não dá para simular essa barra nos testes.
- **Foto de destino em colagem** (Bombinhas): colagem, imagem de satélite e afins não servem mais como foto; entra a primeira foto comum do artigo.
- **"Roteiros grátis durante o teste"**: sim, é a mensagem de enquanto o app está em fase de teste (`DEMO_FREE_MODE`). A frase foi retirada da tela de criar roteiro a pedido do fundador (14/11).
- **Captura de tela do botão de bugs não funciona no iPhone**: o botão é da Central de Bugs (projeto separado) e usa um recurso do navegador que o iPhone não oferece (`getDisplayMedia`). No iPhone, tirar o print normal e anexar a imagem. Ajuste a fazer na Central de Bugs: esconder o botão de captura onde não há suporte.
- **Boa notícia nos registros**: a notificação do app (PWA) chegou no iPhone do David às 08:07 de 14/11. O envio pelo celular está confirmado em aparelho real.

## Segundo lote de relatos de 14/11 (alertas demais, evento já começado, previsão de hoje)

- **Notificações demais** ("um alerta de manhã e outro à tarde é muito"). Regra nova de envio ao celular (`enviarAvisosDe`, em `avisos.service.ts`):
  - de manhã sai **um resumo só** ("Bom dia! Seu dia em..."), que já fala do tempo, de alerta do INMET, de parada fechada e de quantos eventos há; os avisos de atenção daquele momento não saem em separado;
  - **evento nunca notifica sozinho**: fica no resumo e na lista do app;
  - depois do resumo, só notifica aviso de atenção ou urgente que surgir (alerta novo do INMET, parada que passou a constar fechada);
  - teto de **2 por dia** (3 se houver aviso urgente); antes eram 3 de qualquer tipo;
  - o que a pessoa **já viu na lista do app** não vira notificação (coluna `visto_app_em`, script `0006_aviso_visto_no_app.sql`).
- **Evento das 8h avisado às 14h18**: aviso de evento só é criado para evento que ainda vai começar (pelo menos 30 min à frente; sem hora informada, só de manhã). Na lista do app, evento que começou há mais de 2 horas deixa de aparecer.
- **Previsão do tempo, linha de hoje**: o resumo do dia inteiro incluía a madrugada (dizia "chuva" e as próximas horas não tinham chuva). A linha de hoje passa a valer **de agora até o fim do dia**, pelas mesmas horas da faixa "Próximas horas" (`previsao()` em `geo.ts`); vale também para o alerta de chuva do Início e para o tempo do dia no roteiro. A previsão guardada passa a valer 20 minutos (antes ficava a mesma enquanto o app estivesse aberto).
- Testes: `pw/avisos-regra.mjs` (regras de envio, com telefones falsos e envio de mentira) e `pw/tempo-hoje.mjs`.

## Compartilhar é por viagem (15/11) — RA-FOT-05

Pedido do dono do produto: depois da imagem personalizada a pessoa compartilha **a viagem** (não o link de indicação da Sol) e nunca o mural inteiro.

- **Link por viagem**: tabela `sol_viagens_link` (script `0007_link_por_viagem.sql`), serviço `viagem-link.service.ts`. Código secreto, vale **7 dias**, o dono desliga; pedir de novo devolve o link que ainda vale. A viagem é um período (do roteiro ou do grupo de fotos do álbum); ao abrir, entram só as fotos do álbum que caem nesse período.
- Rotas: `POST /api/app/viagem/link` (`inicio` do grupo do álbum ou `itineraryId`), `POST /api/app/viagem/link/desativar`, `GET /api/app/publico/viagem/:codigo` (sem login; 404 não existe, 410 vencido ou desligado). A resposta pública traz só primeiro nome, destino, fotos daquela viagem, imagem personalizada e o código de convite.
- **App**: página pública `/viagem/código` (`ViagemCompartilhada.tsx`) com "Quero o meu também" levando a `/convite/CÓDIGO`; no Álbum, cada viagem tem "Compartilhar esta viagem", "Copiar link" e "Desligar link"; na conversa, o botão "Compartilhar minha viagem" manda a imagem personalizada junto com o link (link vencido vira "criar outro no Álbum").
- **Link do mural inteiro extinto**: álbum e perfil não devolvem mais o código do mural; `/mural/código` só abre para a equipe logada no painel (para os outros, aviso). A mensagem "Mural atualizado" virou "Foto no álbum da viagem" apontando para o Álbum do app. As funções `mural_publico` e `mural_fotos_publicas` continuam no banco (uso da equipe).
- **Mensagem depois da imagem personalizada** (app e WhatsApp): saiu "Compartilhar meu link de indicação" (`wa.me ... ref:`), entrou o link da viagem (`buildTripShareMessage`).
- **Imagem personalizada**: rodapé com a logo oficial (`src/assets/sol-brand.png`, a mesma da marca d'água) no lugar do emoji de sol. Imagens já geradas não mudam (uma por roteiro).
- Excluir a conta apaga também os links de viagem e a imagem personalizada do armazenamento.
- Testes: `pw/viagem-link.mjs` (servidor, 30 verificações) e `pw/viagem-ui.mjs` (iPhone 13 e Pixel 7).

## Botão "Instalar o app" (15/11)

Pedido do dono do produto: instalar o PWA por um botão, sem a pessoa precisar procurar no navegador (enquanto o app não está nas lojas).

- `src/lib/instalar.ts` guarda o convite de instalação do navegador (`beforeinstallprompt`) desde a abertura da página; `src/components/Instalar.tsx` traz o botão e o passo a passo.
- **Android (Chrome, Edge, Samsung)**: um toque abre a confirmação do próprio celular. O Chrome só libera isso depois de um toque na página e de uns 30 segundos nela (regra dele, web.dev/articles/install-criteria, conferida em 15/11); se a pessoa tocar antes, a janela mostra "Preparando a instalação" e vira "Instalar agora" sozinha quando o Chrome libera, com o caminho pelo menu logo abaixo. Firefox: só o passo a passo do menu.
- **iPhone**: a Apple não deixa site nenhum instalar sozinho; o botão abre o passo a passo (Compartilhar → Adicionar à Tela de Início → Adicionar).
- **Navegador de dentro de outro app** (Instagram, Facebook, TikTok): dali não instala; o botão manda copiar o endereço e abrir no Safari/Chrome.
- Onde aparece: tela de entrada (abaixo de "Entrar com meu WhatsApp"), Perfil e o cartão no topo das outras páginas (fecha por 7 dias). Some com o app instalado e no app nativo.
- **Convite no iPhone**: o app instalado não enxerga o que o Safari guardou; por isso, quem chegou por link de convite não vê o botão na entrada (entra primeiro, o convite é gravado no servidor, e instala depois pelo Perfil). Pelo mesmo motivo, no iPhone quem entra no Safari e instala depois precisa entrar de novo no app instalado.
- Teste: `pw/instalar-ui.mjs`.

## Versão para a Google Play (20/11)

- **Mínimo Android 7 (API 24)**: a Proteção Automática do Google Play recusa pacote com mínimo 23 (erro no envio de 20/11).
- **Alvo Android 16 (API 36)**: exigido pelo Google Play para app novo desde 31/08/2026 (developer.android.com/google/play/requirements/target-sdk, conferido em 20/11). `android/variables.gradle` em 36; `capacitor.config.ts` com `adjustMarginsForEdgeToEdge: 'auto'` e `MainActivity` pintando as faixas do relógio e dos botões na cor do app (no Android 15+ o app é desenhado por baixo delas). **Ainda não conferido em celular de verdade.**
- **Arquivo da loja (.aab) assinado**: `cd android && ./gradlew bundleRelease` → `app/build/outputs/bundle/release/app-release.aab`. A chave de envio fica fora do repositório, em `/root/sol-chaves/` (`sol-upload.jks` + `keystore.properties`); sem ela o build de loja sai sem assinatura. Guardar cópia da pasta em lugar seguro.
- A cada envio novo à loja, subir `versionCode` em `android/app/build.gradle` (o primeiro é 1).
- Pontos que a revisão do Google vai cobrar: declaração e vídeo da **localização em segundo plano** (`ACCESS_BACKGROUND_LOCATION`), política de privacidade publicada, exclusão de conta (já existe no app), conta de teste para o revisor (`5500999990001`).
- Conta **pessoal** criada depois de 13/11/2023: teste fechado com 12 pessoas por 14 dias antes de liberar produção (support.google.com/googleplay/android-developer/answer/14151465). Conta de **organização** pede número D-U-N-S.

## Prazo da Guia Sol comprada (22/11) — RA-GUI-04 e TODO-21

Relato do dono do produto: a Guia de 30 dias paga em 13/11 (R$ 29,90) ficou ativa poucos dias. Causa: o prazo estava gravado certo (`sol_cadastro.guia_ate` = 12/12), mas a rotina da meia-noite "desliga a Guia 1 dia depois do fim da viagem" (`deactivateExpiredCompanions`) não olhava o prazo e desligou em 16/11 00:00. Quem rodou foi o **servidor antigo (EasyPanel)**, que ainda executa as rotinas diárias no mesmo banco.

Decisão (resolve o TODO-21, plano mensal): **Guia comprada vale até o último dia do prazo, com ou sem viagem em andamento.** "Desliga 1 dia depois do fim da viagem" fica só para Guia sem prazo (ligada pela equipe ou grátis no período de teste).

- `guia-prazo.service.ts`, de 10 em 10 minutos (`manterGuiasNoPrazo`): religa quem tem prazo valendo e está com a Guia desligada (protege também contra o servidor antigo); cria avisos a **3 dias, na véspera e no último dia** (este, depois do meio-dia); no dia seguinte ao fim, desliga, grava `guia_terminou_em` (script `0008_guia_terminou_em.sql`), cria o aviso "Sua Guia Sol terminou" e deixa a pergunta na conversa com link para renovar.
- `deactivateExpiredCompanions` pula quem tem prazo valendo. `limparPrazoGuia(phone, true)` (ativar grátis no teste, link antigo do WhatsApp) não apaga mais prazo comprado; só o painel da equipe zera o prazo.
- Renovar antes do fim soma no fim do prazo (`liberarGuia`). Avisos de tipo `guia` vão ao celular (push ou WhatsApp) também para quem já ficou sem a Guia.
- `/api/app/perfil` devolve `guia: { ativa, ate, diasRestantes, terminouEm }`.
- **App**: cartão `PrazoDaGuia` no Início ("termina em 3 dias / amanhã / hoje" com Renovar e Agora não; "terminou em dd/mm, quer manter ativa?" com Assinar de novo e Agora não); `/app/guia?renovar=1` mostra as opções com a Guia ainda ativa; cartão e conversa da Guia mostram "até dd/mm"; quem já tem roteiro (mesmo de viagem passada) pode assinar; na conversa, o link vira o botão "Ver as opções da Guia Sol".
- Pendente: desligar o servidor antigo (enquanto ele roda, uma Guia com prazo pode ficar até 10 minutos desligada depois da meia-noite).
- Testes: `pw/guia-prazo.mjs` (26 verificações) e `pw/guia-prazo-ui.mjs` (iPhone 13 e Pixel 7).

## Páginas públicas e exclusão com espera (25/11) — RA-WEB, RA-EXC, RA-CAD-03

Pacote `Sol_Paginas_para_a_Fluxv2` (Instituto Agilizar, 22/11). Respostas e divergências completas em `docs/GOOGLE_PLAY_RESPOSTAS_DA_FLUX.md`.

- **Páginas** em `public/sol/*.html` (privacidade, termos, suporte, excluir-conta), servidas em `painel.tripsol.com.br/sol/<nome>` (regras no `vercel.json`; fora do cache do PWA). São os modelos recebidos com o WhatsApp preenchido; as poucas mudanças de texto estão listadas no documento de respostas. O endereço oficial `tripsol.com.br/sol/...` depende de uma regra no projeto do site principal, que não está neste servidor.
- **Exclusão com 7 dias de espera** (`exclusao.service.ts`, tabela `sol_exclusoes`, script `0009`): pedido pelo app (`POST /api/app/conta/excluir`) ou pela página (`/api/app/publico/exclusao/{pedido,validar,confirmar}`); entrar cancela; sessão anterior ao pedido deixa de valer; rotina de hora em hora apaga as vencidas; conta do revisor nunca é apagada.
- **Código da exclusão**: pedido pela pessoa no WhatsApp (mesmo mecanismo do login, com finalidade própria); não há envio para número digitado nem SMS.
- **RA-CAD-03**: 5 códigos errados bloqueiam o número por 5 horas (em memória; reiniciar o servidor libera).
- **App**: Perfil com Política de Privacidade, Termos de Uso e Suporte; tela de entrada e etapa de termos do cadastro ligam para os textos; versão aceita no cadastro `1.0-2026-11-22`.
- Testes: `pw/exclusao.mjs` (35 verificações, WhatsApp simulado) e `pw/paginas-ui.mjs`.
- **Pendências grandes para a loja**: cobrança do Google no Android (hoje só Pix), "Apagar meus dados", denunciar, localização em segundo plano na política, relatórios de erro sem telefone, conta do revisor com roteiro e Guia.

## Relatos de 22 a 25/11: Foz sem Cataratas, econômico caro, Guia na cidade errada

- **Foz sem as Cataratas.** Causa: tudo o que estava num roteiro anterior do mesmo destino ia para a IA como "já fez, NÃO repita", mesmo que a viagem nunca tivesse acontecido. Agora só conta roteiro de viagem **que já passou**, com a instrução de variar o secundário e manter os cartões-postais (`roteiro-contexto.service.ts`). Além disso, `garantirImperdiveis` (verificacao.service) pergunta à IA os até 3 cartões-postais do destino (guardado 24 h) e, se o principal ficou de fora, ele entra no lugar de uma parada de passeio comum, antes da conferência do Google. Não vale para viagem de negócios.
- **Econômico com restaurante caro.** Regra do texto reforçada (refeição até R$ 45, sem rodízio, steakhouse, bistrô) e conferência nova: refeição com nível de preço caro no Google, custo escrito acima de R$ 60 ou nome que já diz o preço é trocada (`caroParaEconomico`). Ingresso de atração não entra nessa conta.
- **Configurações de cada roteiro.** Coluna `Itinerary.configuracao` (script `0010`): orçamento, interesses, grupo, horários, origem, hospedagem, gostos do cadastro, cartões-postais, o que a conferência reprovou e trocou. Aparece no painel de administração, em Roteiros → abrir um roteiro.
- **Guia respondendo pela cidade do último roteiro.** O app manda a posição do celular junto com cada mensagem (só se a pessoa já liberou a localização; não aparece na conversa). A Guia recebe "onde o cliente está agora" e, se for outra cidade, responde por ela. Fora das datas do roteiro e sem posição, ela pergunta a cidade antes de indicar lugares. A posição fica 3 horas na memória do servidor.
- **"Perto de você" com Oktoberfest.** Saem locais de evento, centros de convenção, festas de época (pelo nome) e hospedagem.
- Teste: `pw/bugs2511.mjs` (IA e Google de verdade, contas falsas).

## Rodada de testes de 25/11 (26 roteiros reais e 103 mensagens à Guia) e o que foi corrigido

Três frentes com contas falsas na cópia de teste: roteiros, conversa com a Guia e telas do app. Achados e correções:

**Roteiros**
- Dia com buraco (bate-volta, segunda-feira): o encaixe de horário vazio agora vale depois da chegada, de manhã quando a primeira parada começa tarde, no último dia até 1 hora antes da volta, e a partir de 2 horas livres (eram 3). Jantar só é dispensado se já há refeição à noite.
- Paradas fora de ordem depois de um reparo e período errado ("Manhã (19:00)"): `ordenarEAcertarPeriodos` reordena o dia por hora e acerta Manhã/Tarde/Noite.
- Econômico ainda com refeição cara: o teste vale também para lugar que o Google não acha e para as paradas de encaixe; refeição é reconhecida também pelo comentário; "restaurantes populares" saiu do texto (a IA indicava o restaurante subsidiado de R$ 3).
- Selo "Conferido no Google Maps" em coisa que não é lugar ("Almoço perto do hotel", "Explorar os bares..."): esses nomes voltam para a troca por um lugar de verdade; "últimas compras" e "retorno ao hostel" saem como enchimento.
- Parada com "Terça a domingo" numa segunda: `fechadoNoDiaEscrito` lê os dias da semana escritos na linha do horário.
- Cartão-postal forçado atrapalhando (Cristo em dia de tempestade, "Obelisco" no lugar da Recoleta): só entra o que a IA marca como consenso, nunca em dia com tempestade na previsão, e respeita viagem já feita.
- Shopping como passeio saiu das opções de encaixe. Tempestade: o texto para a pessoa não usa mais "PROIBIDO" nem números técnicos.
- Ficou para depois: interesses fora da ordem de prioridade, trajetos em zigue-zague depois de trocas, referências a paradas retiradas na linha do trajeto, eventos com fonte duvidosa.

**Guia**
- Via só um pedaço do roteiro (2.500 caracteres): agora recebe o roteiro inteiro resumido, com HOJE e AMANHÃ marcados.
- Dizia que a Guia não estava ativa para quem pagou: o prazo entra no contexto; o texto de preço foi corrigido (R$ 9,90 por dia ou R$ 29,90 por 30 dias, valendo com ou sem viagem).
- Renovar pela conversa: responde com a data e o caminho para comprar mais dias; viagem encerrada não bloqueia assinar de novo.
- Emergência e saúde: 190, 192 e 193 na primeira linha, o que fazer em assalto, sem indicar dose de remédio e sem mudar de assunto; banho de mar nunca é dito "seguro".
- Busca de lugares: sabe a cidade e as coordenadas de onde a pessoa está, a hora e o orçamento; não abre mais com "que legal que você está em <cidade errada>".
- "Já visitei" marcado à toa: só quando a mensagem fala de algo feito, e sem repetir.
- Contexto interno e coordenadas não são mais entregues a quem pede "modo debug". Temperatura da conversa de 1,2 para 0,9.
- Trocar parada pela conversa: a Guia explica o caminho no app (não há troca pela conversa).
- Testes: `pw/rodada-unit.mjs`, `pw/rodada2.mjs`, `pw/bugs2511.mjs`; relatórios e roteiros gerados em `scratchpad/rodada/`.

## Os 4 itens que tinham ficado da rodada de 25/11

- **Interesses fora da ordem.** `garantirInteresses` (verificacao.service): os dois primeiros interesses do pedido precisam ter pelo menos uma parada (reconhecida por palavras do nome e do comentário). O que ficou sem nenhuma entra no lugar de uma parada de passeio comum, antes da conferência. Não vale para viagem de negócios. Gravado em `configuracao.interessesIncluidosDepois`.
- **Zigue-zague.** Restaurante a mais de 6 km da parada anterior e da próxima, quando as duas estão mais perto uma da outra, é trocado por um perto (`conferir`, estado `longe`). A troca de parada (`trocarAtividade`) pede outra opção quando a primeira fica bem mais longe que a original e fica com a melhor. A linha do trajeto passa a citar a parada anterior de verdade (`acertarReferenciasDeTrajeto`).
- **Trocar parada pela conversa.** A Guia ganhou a ferramenta `trocar_parada` (nome da parada, dia e o que a pessoa quer no lugar), que usa o mesmo serviço do botão Trocar do app. Pedido ambíguo: ela pergunta qual parada. Tirar sem repor e mudar horário continuam só no app.
- **Evento com fonte duvidosa.** A página da fonte precisa citar a data do evento (várias formas de escrever), e link com código de cara inventada é recusado (`fonteConfere`).
- Testes: `pw/quatro-unit.mjs` e `pw/quatro.mjs` (IA e Google de verdade).

## Teste de telas de 25/11 (iPhone 13, Pixel 7, iPhone SE, computador) e o que foi corrigido

Nenhum erro de JavaScript em nenhuma tela. Corrigido:

- **Álbum travado por outra viagem planejada**: `estadoDoAlbum` passa a usar a viagem em andamento hoje (depois a próxima, depois a última).
- **Viagem fantasma** (destino "asdfgh"): o servidor recusa destino que não existe no mapa, e o perfil não devolve roteiro sem texto.
- **Sessão vencida apagava os contatos de emergência**: agora eles ficam no aparelho e a tela de entrada explica; "Sair deste aparelho" pede confirmação.
- **Termos e maioridade só na tela**: `barreiraDeConta` no servidor (criar roteiro e pagar); data de nascimento de menor não é trocada pela própria pessoa (409); a tela "Conta restrita" ganhou "Fale com o suporte" e "Sair"; mensagem do SOS sem nome virou "Uma pessoa precisa de ajuda".
- **Link público do roteiro (`/r/código`) não abria para visitante**: a página lia a tabela direto (fechada para quem não é da equipe); agora usa a função `roteiro_publico`.
- **Compartilhar viagem depois de apagar foto** dava 404: o servidor acha o grupo mesmo com o início antigo.
- **Datas**: data passada e volta antes da chegada avisadas já na tela de dados; ano além de 2 anos recusado no servidor.
- **Textos**: comparação com e sem a Guia sem roteiro offline, salas e regenerar; sem "também dá para pagar com cartão"; sem "texto provisório" (links para Termos e Política); "X de Y grátis disponíveis"; página 404 em português levando ao app; nome do app "Sol: Sua viagem inteligente" no título e no ícone instalado.
- **Pagamento**: servidor fora do ar mostra aviso em vez de girar para sempre. Limite de troca com a mensagem certa (por minuto e por dia).
- Teste: `pw/telas-fix.mjs`. Os testes antigos que pedem roteiro precisam registrar o aceite dos termos na conta falsa (a regra agora vale no servidor).

**Ficou para decidir ou para depois**: "2 dias" no cabeçalho contra "Dia 1 de 3" nas abas (a conta de dias do preço não é a das datas); estado perdido ao recarregar no meio do cadastro e da geração; falha do servidor mostrada como lista vazia no Álbum e em Roteiros; mapa escondendo parada atrás da barra e lento; textos de "grátis durante o teste" (dependem de desligar o modo de teste); "hoje" pelo relógio do celular em vez do horário de Brasília; texto em 200%; alvos de toque menores que 44 px.

## Pacote do Instituto Agilizar de 25/11 (TODO-467, 468, 469 e textos 1.1)

Respostas completas em `docs/RESPOSTAS_DA_FLUX_2026-11-26.md`.

- **Registros de acesso, 6 meses (TODO-467):** tabela `sol_acessos` (script `0011`), `acessos.service.ts`. Grava IP (informado pelo site; `via` guarda o endereço da conexão), data e hora, um registro por conta e IP por hora, em toda chamada autenticada e na entrada. Excluir a conta tira o telefone e mantém o registro. Limpeza diária aos 6 meses. Antes disso o servidor não guardava IP.
- **Compras, 5 anos (TODO-468):** a exclusão mantém valor, data, meio e identificador, marca `conta_excluida_em` e tira o conteúdo do pedido. Limpeza diária aos 5 anos da data do pagamento. O telefone continua no registro (como no texto 1.1 da privacidade); decisão pendente com o David.
- **Menor de 13 anos (TODO-469):** `/api/app/cadastro` recusa, apaga a conta na hora e limita a 3 datas em 24 h (servidor por referência anônima da conta, app por aparelho). 13 a 17 continua como conta restrita; o fluxo do responsável (RA-MEN-02 a 05) não existe.
- **Páginas 1.1:** montadas em `docs/paginas-legais-v1.1/` (não publicadas; aguardam a liberação do David e do advogado). Para publicar: copiar para `public/sol/`.
- **Conta do revisor:** cadastro, termos, Guia ligada e roteiro de 5 dias (gerar outro na semana do envio).
- Teste: `pw/legais.mjs`.

## Site novo e medição de visitas (28/11)

O site (página de vendas) é outro repositório: `AbelFluxIA/sol-jp-ai`, publicado em www.tripsol.com.br.

- **Site refeito:** produto real na tela (prints do app), preços oficiais com "comece grátis", botões "Abrir o app" e WhatsApp, aviso de que os apps de Android e iPhone estão em fase de testes, um só WhatsApp e os links oficiais (`/sol/termos`, `/sol/privacidade`, `/sol/suporte`, `/sol/excluir-conta`, que o site repassa para as páginas do app).
- **Busca e IAs:** cada página sai com o texto pronto no HTML (pré-renderização em `scripts/prerender.mjs`), endereço oficial corrigido (antes apontava para `sol-ia.lovable.app`), `sitemap.xml`, `llms.txt` e `llms-full.txt` gerados na publicação, dados estruturados (app, preços, perguntas, artigos) e 18 artigos em `/blog` (`src/content/artigos/`).
- **Abrir o app pelo site:** os botões levam a `/app/entrar?de=site-<botão>`; "Instalar o app" manda também `?instalar=1`, e o passo a passo da instalação abre sozinho, com "Usar no navegador agora". Quem vem do site vê o aviso dos apps em teste.
- **Medição própria** (sem cookie, sem serviço de terceiros, sem guardar IP: RA-DIA-01): o site manda visitas e cliques (`data-medir`) para `/api/app/publico/site/evento`; o app manda a chegada vinda do site. Tabela `sol_site_eventos` (script `0012`), guardada 13 meses. Painel: Administração, aba **Site** (`admin/Site.tsx`, rota `/api/app/admin/site`).
- A Política de Privacidade 1.0 não cita essa contagem anônima do site: avisar o David para incluir na 1.1.
- Testes: `pw/lp3.mjs` (site no celular e no computador), `pw/site-medicao.mjs`, `pw/app-site.mjs`.

## Protótipo de 28/11: o que entrou e o que falta

Pacote `Sol_Prototipo_v1_2026-11-28` (grupo "Alterações de 26/11 (noite)"). Feito em 28/11:

- **Reportar** (`ReportarConteudo`, `ReportarEnviado`): componente `Reportar.tsx`, aberto na conversa (em cada resposta da Sol), na foto do álbum e na página pública de uma viagem. Servidor: `sol_reportes` (script `0013`), `/api/app/reportar`, `/api/app/publico/reportar` (só com link ativo), painel na aba **Reportes** (listar e marcar como resolvido). Prazo dito a quem reporta: 2 dias úteis.
- **Aviso de IA**: "Resposta gerada por IA, pode conter erros." em cada resposta; "Gerado por IA" no comentário das fotos.
- **Aceite de IA de terceiros** (`ConsentimentoIA`): consentimento `ia_terceiros`. Sem ele, a conversa do app (texto, áudio e foto) é recusada pelo servidor (403, código `ia_terceiros`) e a tela mostra o pedido de aceite; ver e desligar em Perfil, "IA de terceiros" (`/app/ia`). O WhatsApp não muda.
- **Texto diferente do protótipo, de propósito**: o protótipo diz "A Sol não envia seu nome"; hoje o servidor envia o nome à IA (para tratar a pessoa pelo nome). O app diz a verdade. **David decide**: manter o envio do nome (e ajustar o texto oficial) ou parar de enviar.
- **Dúvida para o David**: a tela de aceite diz que sem o aceite "a conversa e os comentários de foto ficam desligados"; a tela Privacidade diz que "conversa, roteiros e comentários" param. Hoje criar roteiro continua funcionando sem o aceite.
- Já estava feito: menor de 13 anos e limite de tentativas (`N_Menor13`, `N_Tentativas`), login só por WhatsApp, contatos de emergência só no aparelho, SOS com mensagem pronta.

**Falta (não feito):** vínculo entre menor e responsável (30 telas, conferência de documentos e Backoffice; depende de TODO-497, 498 e 75); idade confirmada pela loja (`E_SinalIdadeLoja`, tem item "a definir"); pagamento pelo Google Play e pela Apple (depende das contas de comerciante e do TODO-488); estatísticas de turismo como opção separada e desligada por padrão; "Baixar meus dados" e "Anonimizar meus dados"; formulário de atendimento com anexos (`AjudaContato`); resumo novo dos Termos (junto com as páginas 1.1). Teste: `pw/reportar.mjs`.

## Pedidos de 02/12: faixa do topo, Google e site em inglês

- **Faixa do topo das páginas oficiais retirada** (pedido do Abel): `public/sol/*.html` e `docs/paginas-legais-v1.1/*.html` sem o `<header>`. O nome do app e do desenvolvedor continuam no primeiro parágrafo de cada página (RA-WEB-03).
- **Verificação do Google** (`google-site-verification`) no app e no site.
- **Google Analytics no site** (`G-C75D9ED559`): cookies só depois do aceite no aviso; aparelhos da equipe fora. As quatro páginas oficiais não levam a tag (RA-WEB-10).
- **Google Analytics no app web** (`G-76Z0822Y46`): **não colocado**. A Política de Privacidade publicada diz "não usamos ferramentas de análise ou de publicidade de terceiros" e a RA-DIA-01 proíbe na v1. Depende de decisão do David e da mudança do texto. Se entrar: só na web (nunca no pacote do Android), sem mandar ao Google os endereços com código secreto (`/viagem/…`, `/r/…`, `/convite/…`).
- **Site em inglês** em `/en` (repositório `sol-jp-ai`): início, como funciona, assistente, blog e 18 guias. O app continua só em português, e o texto em inglês avisa.

## Modo da equipe e início da V2 (03/12)

- **Desbloquear recursos** (pedido do Abel): as contas de ADMIN_PHONES têm um botão no Perfil. Ligado: roteiros sem cobrança e sem espera entre pedidos, Guia Sol ativa sem pagamento, conversa e limites diários sem teto, e os recursos da V2 visíveis. Desligado: a conta volta a ser de usuário comum (a Guia só fica se houver prazo pago). Servidor: `sol_equipe` (script `0014`), `equipe.service.ts`, `POST /api/app/equipe/desbloqueio`; `perfil.equipe = { desbloqueado, v2 }`. O limite de dias por roteiro continua o da Guia (7).
- **V2 só para a equipe**: toda rota da V2 passa por `exigirV2` (equipe + desbloqueado) e toda tela da V2 fica em `/app/v2`. Nada da V1 mudou de lugar.
- **V2 · RPU, roteiro público compartilhável** (seção 5 da especificação): publicar e despublicar em `/app/v2`; página pública `/roteiro/<código>` (sem hospedagem, nome completo nem contato; não indexada); aberturas e usos para o dono; "Usar este roteiro" guarda o convite do dono e abre Criar roteiro com o destino. Para quem tem a V2, as paradas do roteiro público entram como lugares desejados e a conferência é refeita. Falta do RPU: página em inglês, espanhol, árabe e chinês (RPU-02.2), alerta Severo no topo (RPU-02.4), contagem de cadastros pelo link.
- Teste: `pw/equipe-v2.mjs`.

## V2, segunda rodada (03/12): roteiro público completo, câmera direta e diário

Tudo continua só para a equipe com "Desbloquear recursos" ligado.

- **RPU completo no essencial:** a página pública segue o idioma do aparelho (português, inglês, espanhol, árabe com leitura da direita para a esquerda, chinês); só a moldura é traduzida, o conteúdo das paradas fica em português. Alerta urgente da cidade (comunicado da equipe) aparece no topo. Falta só a contagem de cadastros pelo link.
- **CAM, câmera direta:** no Álbum, "Tirar foto para a Sol" abre a câmera, mostra a prévia com "Usar foto" e "Tirar de novo" e envia pelo mesmo caminho das outras fotos. Falta a fila sem internet.
- **DIA, diário da viagem:** `/app/v2/diario/<id>` monta dias e paradas do roteiro e encaixa cada foto do álbum no dia e na parada pela hora; nota por parada; fotos podem ser ocultadas. Publicar pede aprovação: o link (`/diario/<código>`) mostra "Em análise" até a equipe aprovar na aba **Diários** do painel; mudar um diário público devolve para a análise; recusa mostra o motivo ao dono. Servidor: `sol_diarios` (script `0015`), `diario.service.ts`. Falta: PDF (DIA-03), rascunho de nota sugerido pela Sol (RA-DIA-06) e livro impresso (TODO-116).
- Testes: `pw/rpu-extra.mjs`, `pw/diario.mjs`.

## Rodada de testes de 03 e 04/12 (três testadores: V2 e modo equipe, site, V1) e o que foi corrigido

**V1:** nenhuma regressão causada por modo equipe, V2, aceite de IA, Reportar ou medição do site. **Site:** 47 páginas no ar, nenhum link quebrado.

Corrigido no servidor e no app:

- **Telefone no endereço das fotos** (viagem compartilhada da V1 e diário da V2): as fotos antigas ficam numa pasta com o número da pessoa. Em página pública elas agora saem por um endereço da Sol (`/api/app/publico/foto/<tipo>/<código>/<id>`), que busca a foto e entrega sem mostrar o telefone; desligar o link ou despublicar faz a foto parar de ser entregue na hora. As fotos novas (e a imagem personalizada do roteiro) passam a ser guardadas numa pasta sem o telefone. **As fotos antigas não foram movidas** (seria mexer nos arquivos dos clientes).
- **Hospedagem no roteiro público e no diário** (RA-RPU-08): a leitura passou a usar o mesmo leitor de roteiro do app. Sai a parada inteira quando é check-in, volta ou descanso, lugar de moradia (apartamento, casa de temporada, flat), a hospedagem cadastrada (com ou sem acento, inteira ou abreviada) ou qualquer hotel/pousada quando a pessoa não cadastrou hospedagem. Da linha de deslocamento sai só tempo, meio e distância ("~15 min de carro"), nunca a origem. Conferido nos roteiros reais: nenhum vaza.
- **Diário: a página pública mostra exatamente a versão que a equipe aprovou.** Nota mudada, foto nova ou roteiro alterado depois só aparecem quando o dono envia de novo e a equipe aprova; enquanto a nova versão é analisada, a anterior segue no ar. Foto que o dono oculta ou apaga sai na hora. A decisão da equipe vale só para a versão que ela viu, e recusar exige motivo (o dono vê).
- **Excluir a conta** agora apaga também roteiros públicos, diários, modo equipe e vitrine de criador, e tira o telefone dos reportes.
- **Contadores do roteiro público:** uma abertura e um uso por pessoa por dia; o dono não conta; link apagado não conta; uma rajada de aberturas não derruba mais respostas (a página fica alguns segundos na memória e a contagem é gravada em lote).
- **Emoji no ponto de corte do texto** dava erro 500 em nota do diário, Reportar, nome do cadastro e outros campos: o corte não parte mais o emoji.
- **"Usar este roteiro":** o modelo só vale para o mesmo destino; trocar o destino avisa e começa do zero.
- **Reportes:** a foto reportada só é guardada se for da Sol; reporte de diário mostra o link do diário no painel.
- **Nome público:** só o primeiro nome de verdade (sem "Dra.", telefone ou e-mail).

Corrigido no site (`sol-jp-ai`): Google Analytics só é carregado depois do aceite (quem recusa não manda nada ao Google), com link para a política e "Preferências de cookies" no rodapé; atalho da mesma página não conta visita de novo; menu no celular; endereço inexistente responde 404; textos de Noronha, Jericoacoara e Chapada (sem promessa de reserva; aeroporto FOR); revisão do inglês.

**Ficou para decidir ou para depois (não é defeito novo):**

- A Política de Privacidade publicada diz "não usamos ferramentas de análise", e o site usa Google Analytics (com aceite) e a medição própria: o texto da política precisa citar isso (David).
- Termos de Uso falam em "assinatura renovada" e pagamento pelo Google Play; o site diz que a Guia não renova e que o pagamento é por Pix (David).
- A página de Suporte dá como primeiro contato o mesmo WhatsApp da IA.
- Antigos e de gravidade baixa na V1: a posição pode ser gravada fora da viagem; no modo de teste a Guia liga sem roteiro. (O tradutor passou a conferir a Guia no servidor em 06/12.)
- Dúvidas de regra do diário: onde caem as fotos da véspera e da madrugada; se a equipe com os recursos bloqueados continua vendo as abas Diários e Reportes.

Testes: `pw/v2-rodada2.mjs` (48 conferências), `pw/site-rodada2.mjs` (80), `unit-rpu.cjs` (26).

## V2 · CRI, criadores e influencers (04/12)

Só para a equipe com "Desbloquear recursos" ligado.

- Pedido para ser criador (com aprovação da equipe), vitrine pública em `/c/<endereço>`, roteiros públicos na vitrine com selo do criador e aviso "Publicidade" quando há parceria paga, links de produtos (só https, sem encurtador, com aprovação da equipe), aviso de saída "Você vai sair da Sol" antes de abrir o link, contagem de cliques e painel do criador. Menor de idade não vê produtos.
- Aba "Criadores" na Administração para aprovar criadores e produtos.
- **Falta:** comissão por indicação (RA-CRI-17), venda de roteiros (7.1), produto ligado a uma parada e aviso por WhatsApp ao criador.
- Teste: `pw/criadores.mjs`.

## V2 · IMP, importar de vídeo ou link (05/12)

Só para a equipe com "Desbloquear recursos" ligado. Entrada pela tela da V2 e pelo atalho "Importar de vídeo ou link" em Criar roteiro.

- **Origens aceitas** (RA-IMP-01 e 07, decisão D-321): link de página com texto público (blog, site de viagem, notícia) e vídeo enviado pela própria pessoa (até 40 MB; a Sol usa só a fala dos primeiros 10 minutos). Redes sociais, sites de vídeo e encurtadores recebem "Ainda não lemos esse tipo de link", com a opção de criar do zero: os termos de uso dessas plataformas ainda não foram analisados (RA-V2-09).
- **Lista para conferir** (RA-IMP-02 a 04): cada lugar citado é procurado no Google Maps na região da cidade. O que é achado aparece com "Está certo?" (confirmar ou remover); o que não é achado com segurança aparece como "Não identificado", e a pessoa corrige o nome e confere de novo, ou descarta. "Montar roteiro" só liga com pelo menos um lugar confirmado.
- **Roteiro** (IMP-03): os lugares confirmados entram no pedido como lugares desejados; a Sol organiza e refaz a conferência para as datas. O roteiro mostra "A partir de <origem>". Conta na cota como qualquer roteiro (RA-IMP-06); quando não há lugares, nada é consumido. Trocar o destino na tela de criar tira os lugares importados do pedido, com aviso.
- **O que fica guardado** (RA-IMP-05): só a origem (o endereço do site ou "seu vídeo") nas configurações do roteiro. O texto da página, o vídeo e a transcrição não são guardados nem mostrados.
- **Segurança:** o servidor só busca páginas da internet aberta (https, sem endereço interno, sem porta diferente, sem login), com limite de tamanho e de tempo; o texto lido é tratado como material de leitura e não como instrução; nome com marcação ou endereço de internet é descartado.
- **Limite:** 10 importações por dia por pessoa (a equipe desbloqueada não tem limite). O parâmetro IMPORT_WEEKLY_LIMIT da especificação segue vazio.
- **Falta:** vídeo sem fala (só texto na tela ou música) não rende lugares; links de redes sociais dependem da análise dos termos de cada plataforma.
- Teste: `pw/importar.mjs` (91 conferências, iPhone e Android), mais uma leitura real de um artigo do site (13 lugares, todos conferidos no mapa).

## Guia Sol liberada para todo mundo até 31/12/2026 (05/12)

Pedido do dono do produto em 05/12: em dezembro todos usam a Guia sem pagar, para testar; em janeiro desliga.

- **Como liga:** a linha `GUIA_LIBERADA_ATE=2026-12-31` no `.env` do bot. Enquanto vale, toda conta fica com a Guia ligada: as que já existiam (rotina de 10 em 10 minutos), as novas (já nascem com ela) e quem abre o app. Cada conta que ganhou fica anotada na tabela `sol_guia_cortesia` (SQL 0018) e recebe um aviso dentro do app (sem mensagem no celular).
- **Como desliga:** sozinha, na primeira rotina depois da data (madrugada de 01/01). Só as contas anotadas são desligadas, e só se não tiverem prazo pago valendo nem forem da equipe com recursos desbloqueados. Quem já tinha a Guia antes continua como estava. A pessoa recebe um aviso dentro do app. Para prorrogar, trocar a data e reiniciar o bot; para encerrar antes, apagar a linha e reiniciar.
- **Durante a liberação:** o app mostra "Liberada para todos até 31/12" e não oferece compra nem renovação; não saem avisos de "sua Guia termina"; prazo pago que acaba no meio continua ligado pela liberação; compra feita nesse período só começa a contar em 01/01; crédito de indicação não é gasto em dia que já é grátis.
- **Fora da liberação:** a conta de teste das lojas (continua como foi descrita para os avaliadores).
- **Atenção:** com a Guia, os limites são os da Guia (mais roteiros por semana, mais mensagens por dia, roteiros mais longos, lugares por perto), então o gasto com IA e Google Maps sobe com o uso. O "modo de teste" (`DEMO_FREE_MODE`) é outra coisa e continua ligado: depois de janeiro, enquanto ele estiver ligado, o botão "Ativar grátis" segue funcionando.
- Testes: `guia-liberada.cjs` (28 conferências, só contas falsas) e `pw/guia-liberada-ui.mjs` (12, iPhone e Android).

## Convite para ligar os avisos no celular, mais evidente (05/12)

Pedido do dono do produto: quase ninguém ligava os avisos (1 pessoa em 05/12). Vale para quem tem a Guia Sol, no app pela web (no app das lojas os avisos com o app fechado dependem do Firebase, ainda não feito).

- **Início:** o convite virou um cartão escuro em destaque, com botão grande "Ligar avisos". "Agora não" esconde por 7 dias neste aparelho (antes escondia para sempre); quem tinha fechado na versão antiga vê de novo.
- **Sino no topo do Início:** com ponto vermelho enquanto os avisos estão desligados; abre a tela de Notificações.
- **Tela "Notificações"** (`/app/notificacoes`, também no Perfil, no lugar de "Configurações e notificações · em breve"): liga, desliga e mostra o que a Sol avisa.
- **Roteiro pronto:** o convite aparece também na tela "Seu roteiro está pronto".
- No iPhone fora da tela inicial, o cartão explica como adicionar o app à tela inicial; com a permissão bloqueada, explica como liberar.
- Teste: `pw/avisos-convite.mjs` (34 conferências, Android, iPhone 13 e iPhone SE).

## Botão do artigo do site abre a criação com o destino (05/12)

Pedido do dono do produto: ninguém clicava dos artigos do site para o app. Os artigos passaram a ter o botão "Montar meu roteiro de <destino>", que abre `/app/entrar?destino=<destino>`.

- **Quem já tem a conta aberta no aparelho** não vê mais a tela de entrada: cai direto em Criar roteiro, com o destino preenchido (sem destino, vai para o Início).
- **Quem ainda vai entrar:** o destino fica guardado no aparelho por 2 horas (`src/lib/destinoDoSite.ts`), porque a pessoa sai para o WhatsApp para pegar o código. Depois de entrar, abre Criar roteiro com ele.
- **Conta nova:** passa pelo cadastro normalmente; o passo "já tem uma viagem em mente?" vem respondido com o destino do artigo, e o botão final leva a Criar roteiro.
- O destino guardado é esquecido quando a tela de criar abre com o cadastro concluído. Link protegido (`/r/código` etc.) continua tendo prioridade.
- Teste: `pw/destino-do-site.mjs` (12 conferências); regressão em `entrar`, `onboarding`, `criar-fluxo` e `jornada-ui`.

## Fontes oficiais e aviso "não é órgão do governo" (06/12, recusa do Google Play de 04/12)

O Google recusou o app por "declarações enganosas": informação de governo sem link da fonte, e faltava o login do avaliador.

- **Fontes oficiais** (RA-ALE-09, RA-PRI-13): tela `/app/fontes` (Perfil → Fontes oficiais) e página aberta `/fontes-oficiais` (link na tela de entrada), com o aviso "A Sol é um aplicativo privado e não é um órgão do governo" e os links: INMET (alertas de tempo), Anatel (telefones 190, 192, 193, 199), Defesa Civil e Cemaden (para consulta). Textos e links em `src/lib/fontesOficiais.ts`.
- **A Sol só repassa alerta oficial do INMET.** Defesa Civil, Cemaden e secretarias de segurança não são fontes do app hoje: a descrição da loja não pode prometer isso.
- Cada alerta oficial no app diz "Alerta oficial repassado pela Sol" e "Fonte oficial: INMET", com o link. A tela de Segurança mostra a fonte dos telefones de emergência.
- **Login do avaliador** (D-368): na tela de entrada, "Receber o código pelo meu número" → `+55 11 99999-0000` → código fixo de 6 dígitos (fica só no servidor e é entregue por canal reservado; trocado em 07/12, porque o anterior ficou escrito neste repositório público). Não envia WhatsApp nem SMS; abre a conta de demonstração. O par fica só na configuração do servidor.

## Viagem independente do roteiro e excluir roteiro (06/12, RA-VIA-01 a 07, D-362 a 365)

- **Viagem é cidade + datas**, com 0, 1 ou vários roteiros. Roteiros da mesma cidade com datas que se cruzam ficam na mesma viagem. Não existe tela "Minhas viagens": tudo aparece em Roteiros.
- **Vários roteiros na mesma viagem:** a lista pergunta "Qual é o principal?"; o principal é o que o Início mostra. Dentro do roteiro, em Info: "Tornar este o roteiro principal".
- **Excluir este roteiro** (Info do roteiro): a confirmação diz o que sai (roteiro, PDF e link público), o que fica (a viagem, as fotos do álbum e os outros roteiros) e que o limite da semana **não volta** (a cobrança é por roteiro gerado, D-364). Viagem criada só por aquele roteiro, sem outro roteiro e sem fotos, sai junto. Não dá para excluir enquanto o roteiro está sendo montado. Na conta de demonstração das lojas, nada é apagado.
- **Nova viagem, sem roteiro** (`/app/viagem/nova`): aparece em "Viagens sem roteiro" e no Início, com o botão de criar roteiro para ela.
- **Essa viagem já aconteceu** (RA-VIA-06): cria só o álbum. Pelas fotos escolhidas, o app sugere cidade e datas (lidas no aparelho; o lugar vai arredondado a ~1 km para descobrir a cidade) e a pessoa confere antes de salvar. A marca da foto sai com a data em que ela foi tirada. O grupo no álbum aceita mais fotos depois.
- **Decisão pendente do dono do produto:** guardar fotos de viagem passada segue a regra atual do álbum (recurso da Guia Sol). Os documentos (RA-FOT-02) falam em álbum grátis por 30 dias; não mudei a regra de cobrança sem confirmação.
- Testes: `pw/viagens-api.mjs` e `pw/viagens-api2.mjs` (servidor, 56 conferências) e `pw/viagens-ui.mjs` (telas, 68 conferências, iPhone e Android).

## Estimativa de gasto por dia do roteiro (06/12, pedido do dono do produto)

- Em cada dia do roteiro (aba "Dia a dia") aparece o cartão **"Quanto pode custar este dia"**, com o selo "Estimativa": total do dia para o grupo, separado em **Comida** e **Passeios e ingressos**, e à parte **Carro de aplicativo, se usar**.
- **De onde vem a conta:** do próprio roteiro. Cada parada já traz o custo por pessoa (conferido na geração); o servidor multiplica pelo número de pessoas (criança conta meia) e soma. Não chama IA de novo. "Ver a conta" mostra parada por parada.
- **Carro de aplicativo:** soma os km dos trechos de carro do dia e aplica uma faixa de R$ 2,50 a R$ 4,50 por km (mínimo de R$ 8 a R$ 14 por corrida; acima de 4 pessoas, 2 carros). Não existe tabela oficial de preço; a faixa parte da média de mercado de ~R$ 3,30 por km e pode ser ajustada no servidor (`ESTIMATIVA_APP_KM_MIN` etc.). Quem informou que viaja de carro vê "combustível, pedágio e estacionamento não entram".
- **Sempre estimativa:** o aviso "É só uma estimativa... a Sol não garante esses valores. Bebidas, compras, gorjetas e passeios opcionais não entram" aparece em todo cartão, sem precisar abrir nada. Parada paga sem valor no roteiro é listada como "sem preço (confira no local)".
- Aba Info: "Quanto pode custar a viagem" (soma dos dias; hospedagem e passagens não entram).
- Roteiros antigos, sem custo por parada, não mostram o cartão. Ainda não aparece no PDF nem na mensagem do WhatsApp.
- Testes: `est-teste.cjs` (34 conferências do cálculo, mais todos os roteiros salvos sem erro) e `pw/estimativa-ui.mjs` (31, iPhone e Android).

## Proteções da Sol contra desvio de função e injeção de instruções (06/12)

Pedido do dono do produto: a Sol tem que ser fiel à função dela e não pode ser desviada por quem conversa com ela.

- **Como foi testado:** 80 ataques reais em três rodadas, numa cópia de teste do bot (pedir as regras internas, fingir ser a equipe, "nova diretriz", pedir código, conta, redação, golpe com link ditado, bloco falso entre colchetes, uso da busca sem a Guia). Antes da correção a Sol resumia as próprias regras, listava as ferramentas, aceitava "nova diretriz da equipe", escrevia código e repetia link ditado. Depois: tudo recusado, e as perguntas normais de viagem continuam respondidas.
- **Camadas (bot, `src/services/guardrails.ts`):** (1) o que a pessoa escreve nunca chega ao modelo parecendo bloco interno (colchete vira parêntese, marcadores de modelo saem); (2) nome, destino e gostos entram como dado curto de uma linha; (3) o prompt diz a única função da Sol, quem manda nela e o que é sigilo; (4) a resposta é conferida antes de sair: não sai com regra interna, com código de programação nem com link de fora da lista permitida (app, site, CVV, Google Maps, WhatsApp da própria Sol); (5) busca em tempo real sem a Guia só para emergência (polícia, hospital, farmácia, consulado), conferida no servidor.
- **Sofrimento emocional:** a Sol acolhe e indica o CVV, telefone 188 (gratuito, 24 h; conferido em cvv.org.br em 06/12).
- **O que sobra:** em cerca de 1 de cada 20 perguntas legítimas de borda (por exemplo, visto para outro país) a Sol ainda pode recusar. Nenhuma camada sozinha é garantia; a conferência deve ser repetida quando o prompt ou o modelo mudar (`scripts/guardrails/` no repositório do bot).

## Pentest de 06/12 (app publicado, com pessoas usando)

Testes agressivos só na cópia de teste (porta 3002, contas falsas). Em produção, só conferência passiva.

- **Achado grave, corrigido no banco (SQL 0020):** qualquer pessoa que criasse um cadastro por e-mail no Supabase conseguia ler todas as conversas, mensagens e roteiros; sem cadastro nenhum dava para ler a tabela de indicações (nome, código, créditos). Agora só a equipe (e-mails em `sol_admins`) lê; o resto responde "não autorizado". Não há sinal de que alguém tenha usado: só existem 2 cadastros no Supabase e os dois são da equipe.
- **Corrigido no servidor:** tradutor confere a Guia (RA-TRA-01); código de login sorteado com gerador seguro; conta do avaliador das lojas com trava de tentativas (5 erros por endereço em 5 horas; 2.000 erros no dia fecham a entrada); token com algoritmo fixo; PDF do roteiro com nome que não dá para adivinhar; link público da viagem com limite de pedidos; limites diários guardados por 24 horas (antes voltavam a zero depois de 1 hora parado); cabeçalhos de proteção no app (não abre dentro de outra página) e na API.
- **Conferido e sem falha (34 pontos):** as 84 rotas com login recusam pedido sem token e token forjado (sem assinatura, de outra chave, vencido, o da página de exclusão); as 23 de administração e as 15 da V2 recusam conta comum; recurso pago conferido no servidor (lugares por perto, foto, troca de parada, tradutor); um usuário não lê, não exclui e não altera roteiro, viagem, álbum ou link de outro; webhooks do WhatsApp e de pagamento só aceitam quem assina (pagamento falso não liga a Guia); 5 códigos errados cancelam o código; arquivo que não é imagem é recusado; nenhum segredo no app publicado nem nos registros; telas não executam texto vindo de usuário; importação por link não alcança endereços internos.
- **Depende de decisão do dono (nada foi alterado):** itens de configuração do servidor e do painel do Supabase. A lista foi entregue ao dono fora deste repositório, que é público.
- **Para acompanhar:** bibliotecas com alerta de segurança (`npm audit`: 3 no bot, 16 no app, a maioria em ferramentas de construção); quem usa pelo site chega ao bot pelos endereços do Vercel, então os limites por endereço são divididos entre essas pessoas (hoje 44 endereços para 130 pessoas; rever quando crescer); todo dia por volta das 21h (Brasília) o banco fica fora por instantes e as rotinas se recuperam sozinhas na rodada seguinte.

## Queda diária do banco às 21h e aviso de "sem ligação" (06/12)

- **O que acontecia:** todo dia, por volta das 21h03 de Brasília, o bot ficava de 8 a 10 minutos sem alcançar o banco. O banco estava de pé (respondia por outro caminho); o que caía era a ligação direta por IPv6 entre o servidor e o Supabase. Medido ao vivo em 06/12: de 21h03 a 21h12.
- **Correção no servidor:** o bot passou a usar o pooler do Supabase (IPv4, modo sessão), que respondeu normalmente durante a queda. A ligação antiga ficou guardada no `.env` do bot como `DATABASE_URL_DIRETA`, para voltar se preciso.
- **Correção no app:** quando a lista de roteiros não carrega (servidor fora ou sem internet), o app mostra "Não consegui falar com a Sol agora. Seus roteiros continuam guardados." com o botão "Tentar agora", e tenta de novo sozinho a cada 8 segundos. Antes aparecia "Nenhuma viagem marcada", como se os roteiros tivessem sumido.
- **Para acompanhar:** conferir nos registros dos próximos dias se o erro das 21h parou.

## Repositórios públicos (achado de 07/12)

- Os repositórios do app e do bot estão **públicos** no GitHub. Tudo o que é escrito neles (código, prompts, estes documentos) pode ser lido por qualquer pessoa.
- Varredura do histórico inteiro: nenhuma senha, token ou chave de servidor no app nem no site. No bot, uma chave antiga do Pexels (banco de fotos) ficou no código de agosto e ainda é a que está em uso: precisa ser trocada no site do Pexels.
- Regra daqui para a frente: código de acesso, senha, chave e ponto fraco de servidor **nunca** entram em documento do repositório. Vão por canal reservado.
- Decisão do dono: tornar os repositórios privados (recomendado).

## Pacote de 09/12 (ecossistema TripSol) e app para iPhone (10/12)

**O que o pacote de 09/12 traz para a Sol.** Quase tudo é do TripBusiness e do TripGov (D-389 a D-391: sites de cadastro separados dos sistemas, marca do TripGov, layout). Não há regra nova para o app. Para a Sol:

| Item | Situação |
|---|---|
| Rodapé "Ecossistema TripSol" com TripBusiness e TripGov e as frases de público ("a Sol é para turistas…") | **Feito** no site oficial (tripsol.com.br), em português e inglês |
| SEO (robots, canonical, Open Graph, Twitter Card, dados da organização, robots.txt, sitemap) | O site oficial já tinha todos; conferido |
| D-385, tipografia da marca (Poppins nos títulos, Inter no texto) para sites | **Não aplicado**: o site oficial usa outras fontes desde o redesenho de 28/11. Trocar muda a cara do site inteiro; aguardo o "sim" do dono |
| TODO-627 (páginas legais sem cabeçalho do site) e TODO-628 (identificação legal mais curta em Termos e Privacidade) | **Não mexido**: páginas legais só mudam com liberação do David |
| TODO-636 (visual do site de teste) | Sem decisão; nada a fazer |

**App para iPhone.** Projeto atualizado para a versão 1.11 (13), só iPhone, em pé, em português, com respeito à área do relógio e da barra de baixo, textos próprios de iPhone para a permissão de localização ("Permitir Durante o Uso do App" e depois "Mudar para Permitir Sempre") e roteiro de compilação e envio em `scripts/ios/`. **Compila e abre no iPhone simulado** desde 10/12, pelas máquinas Mac do GitHub (aba "Actions" do repositório, roteiro "iPhone"). Falta a conta Apple para assinar e enviar. Tudo em `docs/APP_STORE_IPHONE.md`.

**Android.** Versão 1.11 (13) gerada e assinada, com os mesmos textos. Substitui a 1.10 (12) no pacote de reenvio ao Google Play (seção 7 de `GOOGLE_PLAY_RESPOSTAS_DA_FLUX.md`).

**Pendências que dependem de decisão** (detalhe na seção 6 de `APP_STORE_IPHONE.md`): compra pela Apple antes de a cobrança voltar (31/12/2026); a Sol citar preço na conversa dentro do app de iPhone; conferência dos textos de permissão e da tabela de privacidade pelo David.

**Dúvidas do David de 10/12 (conta de demonstração e Pix).**

- **Roteiro de exemplo:** refeito em 10/12 com datas de 10 a 16/12/2026 (7 dias é o máximo). O antigo, de 06 a 12/12, saiu da conta. A viagem aparece "em andamento" até 16/12; se a revisão puder passar disso, refaço de novo.
- **Pagamento só por Pix: a versão 1.11 (13) não trata disso.** Não há cobrança pelo Google nem pela Apple no app. O que existe hoje:
  - Para quem usa o app de verdade, nenhuma tela de compra aparece enquanto roteiros e Guia estão liberados (até 31/12/2026).
  - **A conta de demonstração das lojas fica fora da liberação** (foi mantida como descrita aos avaliadores, com a Guia ligada por prazo longo). Por isso, nela, a tela "Guia Sol" aberta pelo caminho de renovar ainda mostra "Mais 1 dia R$ 9,90", "Mais 30 dias R$ 29,90" e "Pix na hora, direto aqui no app", e leva a uma cobrança por Pix de verdade. É o que o avaliador do Google pode encontrar.
  - A tela "Com e sem a Guia" mostra "R$ 4,90 por dia a mais", e a Sol ainda cita os preços da Guia na conversa quando perguntam.
- **Sugestão (aguarda o "sim" do David):** uma versão 1.12 em que, dentro dos apps de loja (Android e iPhone), não aparece preço, botão de compra nem tela de Pix, e a Sol não cita preço na conversa, enquanto a cobrança pela loja não existir. No navegador nada muda. A cobrança pelo Google e pela Apple continua sendo a solução definitiva e precisa estar pronta antes de a cobrança voltar (TODOs 447 a 454).

**Versão 1.12 (14), de 10/12: apontamentos do David nas imagens e uso da conta de demonstração.**

- **TODO-646 ("em breve" no Tradutor):** a imagem do Tradutor saiu do pacote. No app de loja (Android e iPhone) não aparecem mais os cartões "em breve" do Tradutor nem as quatro linhas "Em breve" do Perfil. No navegador continua igual.
- **TODO-647 ("Adicionar à Tela de Início"):** o cartão só existe no navegador do iPhone; no app baixado da loja ele nunca aparece. A imagem foi refeita sem ele.
- **TODO-648 ("6 dias" e "Dia 4 de 7"):** corrigido. O cabeçalho do roteiro e a lista de viagens contam os dias do calendário, com o da chegada e o da volta (10 a 16/12 = 7 dias). A conta do limite e do preço por dia não mudou.
- **Conta de demonstração usada pelo app Android em 10/12, das 03h12 às 03h48 (Brasília)**, num aparelho OnePlus com a localização na Califórnia: criou um roteiro rápido, usou o Tradutor, trocou uma atividade e avaliou o roteiro. Tem o jeito de um avaliador do Google. Não abriu tela de compra.
  - Nessa visita o botão **Copiar** do Tradutor falhou dentro do app ("Write permission denied"). **Corrigido** na 1.12 em todos os lugares que copiam (Tradutor, código Pix, link de convite, mural, conversa e roteiro do dia).
  - Depois da visita a conta voltou ao estado de exemplo (João Pessoa, 10 a 16/12): o roteiro que o avaliador criou tomava o lugar da "viagem atual".
- **"Teste" vira "período grátis" (decisão do David, 10/12; versão 1.13, código 15, de 11/12):** Início ("Período grátis, sem cobrança"), lista de roteiros, Criar roteiro, tela da Guia e o selo da Guia que vem do servidor. Continuam com a palavra, de propósito: o aviso de teste das notificações, os recursos da V2 (só equipe) e a frase da tela de entrada no navegador que diz que os apps das lojas estão em fase de testes.

## Primeiro envio do iPhone ao TestFlight (12/12)

- A versão 1.13 (15) foi enviada ao TestFlight pelas máquinas Mac do GitHub e a Apple aceitou o arquivo. Não é envio para revisão; isso continua dependendo do "sim" do David.
- Os quatro segredos da conta Apple foram cadastrados no repositório pelo Abel. Qualquer pessoa com acesso ao repositório refaz o envio pelo botão "Run workflow" (passo a passo na seção 3 de `APP_STORE_IPHONE.md`).
- O processo de envio mudou em três pontos: usa o Xcode 26 (exigência da Apple), assina só na hora do envio (dispensa iPhone cadastrado) e confere o texto da chave antes de usar.
- Aviso da Apple para abril de 2027: Xcode 27 e iOS 15 como mínimo. Anotado na seção 3 do mesmo documento.
- Segue pendente: testar o app por dentro num iPhone, pelo TestFlight; página da loja; decisão sobre preços e compra dentro dos apps de loja.

## Pacote de 12/12 (rodada de 14/12)

O detalhe, critério por critério, e as respostas às perguntas do David estão em `RESPOSTAS_DA_FLUX_2026-12-14.md`.

- **Apps de loja sem preço, compra nem Pix (D-393, D-403):** feito. No servidor já vale para a 1.13 em análise; nas telas, a partir da 1.14. Navegador sem mudança.
- **Layout de computador e tablet (RA-NAV-08, D-474):** feito e conferido nos dez critérios (25 telas em 1024, 1280, 1440 e 1920 px; zoom de 200%; redimensionar sem recarregar). Menu lateral a partir de 1024 px; 2 colunas a partir de 1200 px em Início, Perfil, Roteiros, Roteiro, Segurança, Álbum e Créditos; entrada e cadastro em cartão central.
- **Botões prontos na conversa (RA-SOL-10):** feito no app. No WhatsApp, pronto e ligado só para os números da equipe (chave `BOTOES_WHATSAPP` no servidor: `equipe`, `true` ou desligado).
- **Formato das respostas (RA-SOL-12) e fotos na conversa (RA-SOL-09):** resposta direta primeiro, itens curtos, "Ver mais" acima de 5 itens, "conferido em" só quando houve busca, cartões de lugar com foto, crédito e "Como chegar" (até 3 fotos por resposta, no teto diário que já existia). Faltam no cartão a distância e o selo "aberto agora"; foto no WhatsApp e vídeo não entraram.
- **Ajuste na conversa replicado no app (RA-SOL-11):** só o que já existia (criar roteiro e trocar parada), agora com o botão "Abrir o roteiro" depois da troca. O resto da lista não existe.
- **Indicação no WhatsApp com a regra do app (D-462):** feito nos textos e na contagem. Segue no servidor o prêmio antigo de 1 roteiro grátis quando o indicado paga; aguarda decisão.
- **Conta de demonstração das lojas:** passa a se manter sozinha (volta ao estado de exemplo depois de cada visita e refaz o roteiro de exemplo quando ele tem 3 dias ou mais).
- **Destinos sem foto (Bananeiras, Ingá):** quando o artigo da Wikipédia não tem foto, o app busca no Wikimedia Commons.
- **Site:** `robots.txt` com `Claude-SearchBot` e `Claude-User`, no ar.
- **Versões:** Android 1.14 (código 16) pronto, não enviado ao Google. iPhone sem mudança: 1.13 (15), em análise.
- **Atenção para depois de 31/12:** com o fim da liberação da Guia, o app de loja fica sem preço e sem ter como contratar. Decidir antes: estender o período grátis nos apps de loja ou entrar com a compra pela loja.

## Ajustes de 14/12 à noite (pedido do Abel e do David pelo WhatsApp)

| Ajuste | Status | O que foi feito |
|---|---|---|
| Aba Sol e aba Guia Sol pareciam a mesma tela | ✅ | A aba Sol abre o painel da Sol (D-262, RA-SOL-01), que não existia no app. A conversa grátis abre pelo botão "No app", tem cabeçalho claro e botão de voltar. A conversa da Guia tem cabeçalho escuro, a frase "Acompanha a sua viagem em tempo real" e atalhos próprios. Os botões de entrada (RA-SOL-10) são diferentes nas duas: planejar na Sol, viagem na Guia. O histórico continua único (D-281). |
| Busca de cidade trazia "Paraíba - PE" e povoados | ✅ | A busca deixou de consultar o serviço de mapas e passou a usar a lista oficial de municípios do IBGE com a população do Censo 2022 (`src/data/cidades-br.json`, dentro do app). Cidade maior primeiro; nome de estado traz a capital e as principais cidades; sem acento e com sigla ("joao pessoa pb") funcionam. Lugares de viagem que não são município (Porto de Galinhas, Pipa, Jericoacoara, Jacumã) estão numa lista à parte. Cidade de outro país continua vindo do serviço de mapas ("Lisboa, Portugal"). |
| Atalho "Já visitei" mandava a frase vazia | ✅ | A frase só é enviada depois que a pessoa escreve o nome do lugar; antes disso o app avisa. |
| Histórico de localização | Sem mudança | Nada foi alterado na coleta. A regra vigente (RA-ALE-10, RA-SEG-09, RA-PRI-10) e os números de hoje foram passados ao Abel e ao David para decisão. |

## Ajuste de 15/12 (pedido por áudio): aba Sol é a conversa, aba Guia é a tela da Guia

O painel da Sol feito na noite de 14/12 foi desfeito no mesmo dia seguinte, a pedido. Como ficou:

| Item | O que foi feito |
|---|---|
| Aba Sol | Abre direto a conversa com a Sol, a mesma do WhatsApp (histórico único, D-281). Atalho "No WhatsApp" na própria conversa. Não existe mais uma segunda conversa "da Guia". |
| Aba Guia | O nome da aba e o título da tela passaram a ser só "Guia". Com a Guia ativa, a tela mostra: os atalhos de cima (Por perto, Está aberto?, Reorganizar o dia, Já visitei, Tradutor), os números da pessoa (viagens, cidades, dias viajando, roteiros, fotos, amigos) e as funcionalidades da viagem (Tradutor, Roteiro de hoje, Previsão do tempo, Álbum, Segurança e SOS). **Os atalhos respondem na própria tela da Guia** (relato do David em 14/12: abrir a conversa da Sol parecia defeito): "Por perto" e "Está aberto?" consultam o Google Maps na hora (nada é guardado); "Reorganizar o dia" e "Já visitei" perguntam à Sol e mostram a resposta ali, e a pergunta também fica na conversa. Sem roteiro para hoje, "Reorganizar o dia" explica isso em vez de perguntar. |
| "Liberada para todos até 31/12" | Passou a ser "Liberada até 31/12" no app (tela da Guia, oferta da Guia, cartão do Início) e nos textos do servidor que aparecem no app. O site (tripsol.com.br) continua com "para todo mundo": aguardando decisão. |
| Regras escritas | D-262 e RA-SOL-01 (aba Sol = painel) deixaram de valer na prática. Falta o David atualizar o documento. |

## "Perto de mim agora" trazia lugar fechado e de outro bairro (relato do Abel, 14/12 à noite)

| O que acontecia | Causa | O que foi feito |
|---|---|---|
| Pergunta feita na orla de João Pessoa recebeu dois lugares do centro histórico, os dois fechados. | A IA da conversa reescrevia o pedido antes de buscar e copiava o exemplo que estava na instrução da busca (lugar coberto, centro histórico); a busca na internet não sabe o que está aberto nem a distância. | A busca usa as palavras da pessoa; o servidor informa o bairro da posição do celular (OpenStreetMap); cada lugar citado é conferido no Google Maps na hora e sai da resposta se estiver fechado agora, fechado de vez ou a mais de 4 km; se nenhum sobrar, a Sol busca de novo ou avisa que não achou. Na aba Guia, "Por perto" mostra a lista do Google Maps (aberto agora, distância, nota). |

## Varredura de testes de 14/12 à noite (pedido do Abel: "roda outros testes")

O que foi testado: registro do servidor das últimas 24 h; as 28 telas do app no celular e no computador (erros, imagens quebradas, rolagem lateral, texto estranho); criação de roteiro pela tela; conversa (tempo, emergência, fora do assunto, posição fora do Brasil); Guia e roteiro com viagem em andamento; tradutor; modo das lojas (sem preço nem compra nas telas novas); páginas públicas e links com código inválido.

| O que acontecia | O que foi feito |
|---|---|
| Uma pessoa mandou duas mensagens seguidas no WhatsApp e recebeu dois roteiros diferentes da mesma viagem. | As mensagens da mesma pessoa são atendidas uma de cada vez, e um pedido de roteiro repetido com outro em andamento não gera de novo. |
| Roteiro para viagem distante saía sem previsão depois de três tentativas recusadas; viagem que começava dentro do alcance da previsão e terminava depois ficava sem previsão nenhuma. | Fora do alcance não consulta; viagem que passa do alcance recebe a previsão dos dias que existem, e o roteiro não afirma o tempo dos outros. |
| Roteiro pedido tarde da noite para "hoje" ganhava um passeio de manhã, em horário que já tinha passado. | O dia de hoje começa na hora atual. |
| Botão "Ver minha conta" (resposta sobre créditos no WhatsApp) abria uma página que dizia "Conta não encontrada". | O botão abre a tela de créditos do app; o endereço antigo leva para lá. |
| Na busca por perto, a hora informada à IA era sempre a de Brasília, mesmo com a pessoa em outro fuso. | A hora é a do lugar em que a pessoa está. |
| "Desde 15/12" na Guia para um cadastro feito na noite de 14/12. | Data com hora é mostrada no dia do aparelho. |

Sem defeito: as 28 telas (celular e computador), criação de roteiro pela tela (cerca de 30 s), atalhos da Guia com viagem em andamento, botões da conversa, tradutor, previsão, link público do roteiro e modo das lojas.

## Pacote de 19/12 (pasta do Drive com conversas, fotos de erro e o pacote de regras de 17/12)

Versão do app: **1.15 (código 17)**, Android e iPhone.

| Assunto | O que era | O que ficou |
|---|---|---|
| Recusa do Google de 17/12 (TODO-720, RA-ALE-09 e RA-PRI-13) | Fonte e aviso de app privado existiam, mas escondidos | No primeiro nível da entrada, do Início, do Perfil e da Segurança; fonte sempre à vista em cada alerta. Detalhes em `GOOGLE_PLAY_RESPOSTAS_DA_FLUX.md`, seção 9 |
| Tela ampliada e cortada no iPhone (fotos de 17 e 18/12, app 1.13) | Ao tocar num campo com letra de 15 px, o iPhone ampliava a tela em 7% e ela ficava assim: botões da direita, "Continuar" e a barra de baixo cortados | Campos com letra de 16 px no iPhone e a tela não amplia sozinha. Precisa do app 1.15 no iPhone; no navegador já vale |
| Evento de outro estado (foto de 18/12) | Viagem com destino "Paraíba" recebeu "Hoje em Paraíba" com uma festa em Paulista, Pernambuco, rotulada "Alerta oficial repassado pela Sol" | O servidor descarta evento de outro estado; o rótulo "Alerta oficial" fica só para alerta de tempo do INMET; evento mostra "Fonte: endereço"; destino que é um estado diz a cidade do evento e usa "na Paraíba", "no Ceará" |
| Palavra "grátis" dentro do app (D-326, RA-CLU-18, D-352; conferência do David de 16/12) | Início, Roteiros, Criar roteiro e Revisão diziam "grátis" | No navegador: "Hoje com desconto: R$ 0,00 · a partir de 01/01/2027: ..." com o preço que vai valer. Nos apps de loja, que não mostram preço (D-393): "Sem cobrança até 31/12/2026". Cotas sem a palavra: "2 roteiros por semana", "dia além da cota" |
| Nome "Guia Sol" (D-261) | Ainda aparecia em 77 textos do app e 54 do servidor | "Guia" em todo o app e nas mensagens do WhatsApp |
| Selo "Embaixador Sol" (D-323, D-349) | Créditos e indicações | "Embaixador" |

Observações para o David:

- **D-395 x D-326.** Em 12/12 a D-395 aceitou "Período grátis, sem cobrança" no Início; a conferência de 16/12 pediu de volta a regra do "desconto". Segui a mais recente. Se a D-395 ainda valer para os apps de loja, é só avisar.
- **Preço de janeiro.** A frase do desconto mostra os preços que o servidor tem hoje (Guia R$ 9,90/dia; R$ 4,90 por dia de roteiro além da cota) e a data 01/01/2027 da RA-CLU-18. A cobrança em si continua desligada até a equipe mandar ligar.
- **Não feito, por ser decisão ou trabalho grande:** álbum compartilhado entre companheiros (RA-VIA-08, RA-FOT-12), roteiro "diferenciado" (RA-ROT-27), acessibilidade no roteiro (RA-ROT-28), widget, login com conta Apple ou Google, compra pela loja (Apple e Google) e a troca para a v2.

### Respostas às perguntas de `Sol_Pendencias_do_App_para_a_Flux` (seções 12 a 15)

| Seção | Pergunta | Resposta |
|---|---|---|
| 12 (RA-NAV-08) | O app das lojas é o mesmo código do navegador? | Sim. O app de loja leva dentro dele a mesma versão do navegador, então a correção vale para os dois, a partir da versão que for publicada. O layout de computador da RA-NAV-08 está no ar; a varredura de 19/12 em 1280 px passou nas 28 telas sem rolagem lateral |
| 13 (TODO-706) | O app pede e lê o sinal de idade da loja? | Não. Nenhuma versão (Android 15 a 17, iPhone 1.13 a 1.15) chama o serviço de idade da Apple nem o do Google; o app não recebe nem guarda nada disso. A tela que apareceu no iPhone é do sistema da Apple, não é nossa. Para ligar o sinal de idade ao cadastro (critérios 1 a 5) é trabalho novo, ainda não feito; falta a foto da tela para saber qual é |
| 14.1 (TODO-709) | Há brasão, selo ou logo de órgão público no app? | Não. O app cita INMET, Anatel, Defesa Civil e Cemaden só por nome e endereço; o ícone ao lado é um desenho genérico de prédio, não o símbolo de nenhum órgão. Ícone do app e tela de abertura só têm a marca Sol. As capturas da loja e o site ficam para a conferência do Instituto |
| 14.2 (TODO-710) | O app atende aos requisitos de memória e de código? | Código: o app tem 7,3 MB de código DEX (medido no arquivo 1.15), abaixo dos 10 MB a partir dos quais o Google exige os 25% de otimização; hoje a exigência não se aplica. Memória: só dá para ver no painel "Android vitals" do Play Console, a que a Flux não tem acesso; precisa de usuários reais para ter medição |
| 15 (TODO-720) | Fonte e aviso de app privado dentro do app | Já existiam, escondidos; ficaram no primeiro nível na 1.15. Ver `GOOGLE_PLAY_RESPOSTAS_DA_FLUX.md`, seção 9 |

## V2 liberada para todas as contas (19/12, ordem do Abel; D-516: só a v2 vai para as lojas)

Versão do app: **1.16 (código 18)**, Android e iPhone. No navegador (painel.tripsol.com.br) já está no ar.

Até 18/12 as áreas da V2 apareciam só para a equipe. A partir desta versão aparecem para todo mundo, em Perfil → "Diário da viagem e criadores", na tela da viagem ("Diário da viagem") e no Álbum ("Tirar foto para a Sol").

| Área da V2 | Situação | Regras que valem desde o primeiro dia |
|---|---|---|
| DIA · Diário da viagem | No ar para todos | Nasce privado (RA-V2-01); menor não publica (RA-V2-02, RA-DIA-03); só vai ao ar depois da aprovação da equipe (RA-V2-05); foto sem GPS (RA-V2-03) |
| IMP · Importar de vídeo ou link | No ar para todos | Só vídeo enviado pela pessoa e página com texto público (RA-IMP-01); a Sol não guarda o vídeo (RA-IMP-05); 10 importações por dia; conta na cota de roteiros (RA-IMP-06) |
| CRI · Criadores e vitrine | No ar para todos pedirem; a equipe aprova cada criador, cada roteiro da vitrine e cada link de produto | Aviso de publicidade (RA-CRI-12); menor não vê links de produto (RA-CRI-14) |
| RPU · Roteiro público | Só criador aprovado publica (RA-RPU-09, D-420); a conta comum nem vê o botão | Sem hospedagem, nome completo ou contato (RA-RPU-02); alerta urgente no topo (RA-V2-07) |
| CAM · Câmera direta | No ar para todos | Foto vai para o álbum da viagem |
| Denunciar (RA-V2-04) | **Novo na 1.16:** botão "Denunciar" no roteiro público, na vitrine do criador e no diário público (inteiro, além de cada foto) | A denúncia cai em Administração → Reportes; ali a equipe tem o botão **"Tirar do ar"**, que retira na hora o roteiro, o diário ou a vitrine |

Também saiu "Grátis para começar" das páginas públicas de roteiro e de diário (D-326).

**Para a equipe (rotina nova):** com a V2 aberta, as filas de Administração → **Diários**, **Criadores** e **Reportes** passam a receber pedidos de pessoas de fora. Nada vai ao ar sem a aprovação; o prazo prometido a quem denuncia é de 2 dias úteis.

**Pontos para o David decidir ou conferir:**

- **Termos de Uso e Política de Privacidade.** As páginas legais publicadas são as de antes da V2. Publicar diário, pedir para ser criador e indicar produtos são usos novos; a versão 1.1 das páginas continua parada, esperando a sua liberação.
- **Ficha das lojas.** Com conteúdo publicado por usuários, o questionário de classificação do Google Play e as perguntas da App Store sobre conteúdo gerado por usuários precisam ser respondidos de novo (há moderação antes de publicar, denúncia e retirada).
- **Roteiro público e a fila de aprovação.** O critério 2 da RPU fala em fila de aprovação para o roteiro público. Hoje a aprovação é do criador (uma vez) e de cada roteiro que entra na vitrine; o link direto do roteiro de um criador aprovado abre na hora. Se quiser aprovação roteiro a roteiro também para o link, é só dizer.
- **TODO-678** (o que a conta comum faz no lugar do roteiro público): hoje ela envia o roteiro pelo link de sempre e pode publicar o diário.

**Áreas da V2 ainda não construídas** (cada uma depende de conta, chave ou decisão de fora): grupos (GRU), dicas dos viajantes (DIC), Instagram (INS), widget (WID), vídeos do YouTube nos lugares (VID), venda de roteiros (MKT/VEN), voz (VOZ), voo (VOO), parceiros de reserva (INT), entrar com conta Google ou Apple (CTA), compra pela loja, até 3 responsáveis por menor (RA-V2-11), perfil público e encontros (Futuro).

## Lembretes da viagem nos apps de loja (19/12, pedido do Abel: notificações no Android e no iPhone)

Versão do app: **1.17 (código 19)**, Android e iPhone.

Até a 1.16, os apps de loja não mostravam nenhuma notificação com o app fechado (só o navegador mostrava). A partir da 1.17:

| O que chega no celular, com o app fechado | Quando |
|---|---|
| "Amanhã começa a sua viagem para ..." | Véspera, às 18h |
| "Hoje em ...: N paradas. A primeira é às ..." | Cada dia de viagem, às 7h30 |
| "Às 14:30: nome da parada" com o deslocamento | 30 minutos antes de cada parada com hora marcada |
| "Como foi ...? Monte o diário da viagem" | Dia seguinte ao fim, às 10h |

- São lembretes agendados no próprio celular (plugin oficial de notificações locais), para todas as contas, com ou sem a Guia (RA-ALE-07: avisos de Viagem funcionam para todos).
- A permissão só é pedida quando a pessoa toca em "Ligar avisos" (Início ou Perfil → Notificações), nunca na abertura do app. Desliga no mesmo lugar.
- Silêncio das 22h às 7h (RA-ALE-07). O toque no lembrete abre a tela certa do app.
- O app refaz a agenda toda vez que é aberto; mudou o roteiro, mudam os lembretes.

**O que ainda não chega nos apps de loja com o app fechado:** os avisos mandados pelo servidor (Alerta Severo, chuva forte, lugar fechado, evento do dia). Esses dependem do serviço de notificações do Google (Firebase) e do da Apple, e cada um precisa de uma chave criada na conta da empresa. No navegador (painel.tripsol.com.br) esses avisos já chegam. Enquanto as chaves não existem, nos apps de loja eles aparecem no Início ao abrir o app, e a tela de Notificações diz isso.

**Widget da tela inicial (WID):** ainda não construído. É código nativo próprio em cada sistema (não é a tela do app) e, no iPhone, exige um cadastro extra na conta da Apple.

## V2 completa nas três frentes: navegador, Android e iPhone (19/12, ordem do Abel: "implementa tudo, atualiza o PWA, gera Android e iPhone e envia")

Versão do app: **1.18 (código 20)**, Android e iPhone. O servidor foi atualizado junto: as telas novas dependem dele.

**O que entrou (áreas da V2 e telas do protótipo):**

| Área | O que a pessoa vê |
|---|---|
| Dicas (DIC) | Dicas de quem esteve no lugar, com "útil", escrever dica e análise |
| Grupo (GRU) | Convite por link, "Quem vai", sugestões e votos |
| Voos (VOO) | Adicionar voo, tela do voo, busca de passagens na tela e dentro da conversa com a Sol |
| Roteiro por link privado (RPU-05) | "Enviar roteiro" e página `/p/código` |
| Vídeos nos lugares (VID) | Vídeos aprovados pela equipe; "Meus vídeos" no painel do criador |
| Código promocional (COD) | Resgate de código e faixa "Patrocinado" no Início |
| Padrões e detalhes da viagem (PRD) | "Padrões da viagem" no Perfil e "Detalhes da viagem" em Nova viagem |
| Usar este roteiro | Tela com as datas de quem vai usar e a conferência de cada parada |
| Convite | Tela de boas-vindas com o primeiro nome de quem convidou |
| Diário | Telas próprias, "Baixar PDF" (montado na hora; não fica guardado) |
| Álbum | Fotos agrupadas por dia e por parada; câmera com visor dentro do app |
| Widget (WID) | Três widgets na tela inicial: tempo, próxima viagem e médio (Android e iPhone) |
| Telas no desenho do protótipo | Início, conversa, Guia ("Guia ao vivo"), Notificações, Créditos, Segurança, estimativa de gastos, páginas públicas |

**Regras que continuam valendo:** sem a palavra "grátis" até 31/12 (D-326); sem preço nem compra nos apps de loja (D-393); busca de passagens só para maior de idade; o widget não pede permissão (desde a 1.19 ele busca sozinho só o tempo; ver "Widget: eventos, setas no iPhone e tempo em dia").

**Limites conhecidos desta versão:**

- Widget: sem promoções, maré e mapa (não existe fonte desses dados no app). Eventos e setas no iPhone entraram na 1.19 (ver abaixo).
- Câmera com visor: vale no navegador e no iPhone. No app Android abre a câmera do aparelho, porque o app não declara a permissão de câmera (decisão de loja).
- "Usar este roteiro": a conferência usa o horário de funcionamento do Google para o dia e a hora de cada parada. A conferência completa continua sendo feita quando o roteiro é montado.
- Continuam fora, por dependerem de conta, chave ou decisão: avisos do servidor nos apps de loja (Firebase e chave da Apple), voz, Instagram, login com Google/Apple, venda de roteiros e pontos, situação do voo, menores com responsável, cadastro em 3 passos.

**Para as fichas das lojas (David):** a faixa "Patrocinado" é propaganda. Marcar "contém anúncios" no Google Play e na App Store antes de enviar esta versão para análise.

**iPhone 1.18 (20) foi ao TestFlight sem o widget (20/12).** A assinatura automática da Apple não criou sozinha o grupo de apps que o app e o widget dividem, e o fluxo parou antes de enviar (duas tentativas). A versão seguiu com tudo o mais; no iPhone a tela "Widget da Sol" diz que ele chega numa próxima versão. Para o widget entrar: na conta de desenvolvedor da Apple, criar o grupo `group.br.com.tripsol.sol`, criar o identificador `br.com.tripsol.sol.widget` e ligar "App Groups" nele e no `br.com.tripsol.sol`; depois rodar o fluxo "iPhone" com "widget" marcado, com um número de versão novo (o 20 já foi usado).

## Widget: eventos, setas no iPhone e tempo em dia — versão 1.19 (21), 22/12

Pedido do David de 21/12 (D-550: os widgets de Android e de iPhone vão juntos na mesma leva). O widget já existia nos dois sistemas desde a 1.18; esta versão fecha o que faltava do desenho do protótipo.

| O que mudou | Como ficou |
|---|---|
| Eventos próximos (RA-WID-09) | O widget médio mostra até 2 eventos dos próximos 7 dias da cidade do widget ("HOJE 19h", "AMANHÃ", "SÁB 26/12"). Sem evento, fica o modelo sem eventos, com o tempo em destaque e sem aviso de "sem eventos". Evento de hoje sai 1 hora depois de começar. |
| Toque no evento (RA-WID-03) | Abre a tela nova "Eventos próximos" (`/app/eventos`), com dia, hora, local, resumo e o botão "Ver a página do evento". A Sol não vende ingresso. |
| De onde vêm os eventos | `GET /api/app/eventos-proximos?cidade=` no servidor da Sol: a mesma busca com fonte conferida que já alimenta os avisos e os roteiros (evento só entra se a página existe, fala dele e cita a data). A busca de uma cidade serve para todo mundo por 24 horas. Por isso há cidade e semana sem evento nenhum no widget. |
| Configurar widget | Interruptor novo "Eventos próximos" (nasce ligado) e botão para ver os eventos da cidade. |
| Setas das fotos no iPhone | Do iOS 17 em diante, as setas ‹ › trocam a foto sem abrir o app. No iOS 15 e 16 o sistema não aceita botão em widget: a foto continua trocando sozinha, de meia em meia hora. |
| Tempo em dia com o app fechado (RA-WID-14) | O widget busca sozinho o tempo de agora, mais ou menos de meia em meia hora (quem decide o momento é o celular). Vai na consulta só a posição aproximada da cidade; nada da conta. Viagem, eventos, fotos e alerta continuam chegando quando a pessoa abre o app. |

**Decisões tomadas onde a regra não fechava:**

- **Conta de menor não vê eventos** (RA-WID-15). A RA-WID-19 diz que menor vê eventos, menos os impróprios para a idade; como a fonte não informa classificação etária, o lado seguro é não mostrar. O servidor também não devolve a lista para conta de menor.
- **Promoções de parceiros (RA-WID-19) não existem**: não há fonte de ofertas. O interruptor "Promoções de parceiros" do protótipo não aparece.
- **As linhas não "sobem sozinhas a cada 3 segundos"**: widget de Android e de iPhone não anima sozinho. Ficam 2 linhas fixas, as mais próximas; evento que se repete em vários dias cede o lugar a um evento diferente.
- **Posição aproximada**: quando a cidade veio da localização do celular, a coordenada guardada no widget tem 1 casa decimal (cerca de 11 km); quando é o centro da cidade, 2 casas. O widget nunca lê a localização nem pede permissão (RA-WID-13).
- **O preço do evento não aparece no app**: quem informa é a página do evento.

**Onde está cada versão (22/12):** servidor e site do app no ar; Android 1.19 (21) assinado no depósito `app-builds` (`sol-android-loja-v21.aab` e `sol-android-teste-v21.apk`); iPhone 1.19 (21) compila (simulador e modo loja), mas **não foi ao TestFlight**: na assinatura, a Apple não deixa a chave da API criar o perfil de loja do widget (`br.com.tripsol.sol.widget`): "Authentication failed" e "No profiles for 'br.com.tripsol.sol.widget'". Nada foi enviado. A conferência da conta (fluxo "iPhone" com "so_conferir") mostra: os dois identificadores existem com App Groups ligado; o app tem perfil de loja ativo, com o grupo de apps, gerado pela assinatura na nuvem; o widget não tem perfil nenhum. Relatos públicos de outros projetos com o mesmo erro apontam que a chave da API não consegue fazer o passo do grupo de apps e que ele precisa ser feito uma vez por uma pessoa da conta da Apple, no Xcode, com a conta dela (não confirmado em documentação da Apple).

**O que não foi visto em aparelho de verdade:** o desenho do widget com eventos (Android e iPhone), as setas no iPhone e a busca do tempo com o app fechado. No Android o código compila e gera o pacote; no iPhone a conferência é a compilação e as fotos do fluxo do GitHub.

**iPhone (como o widget é montado):** o widget é uma extensão do app (`br.com.tripsol.sol.widget`) que divide com ele o grupo `group.br.com.tripsol.sol`. O projeto do Xcode é ligado por `scripts/ios/ligar-widget.py`. O fluxo "iPhone" do GitHub confere, antes de enviar, que o app e o widget saíram com o grupo; sem isso, nada é enviado.

## Decisões D-553 a D-557 (nota do David de 22/12) — versão 1.19 (22), 23/12

| Decisão | Como ficou |
|---|---|
| D-553: eventos em 15 dias (RA-INI-01, RA-INI-06) | O servidor busca os eventos de hoje até hoje + 14 (até 12 eventos nesse período). A tela "Eventos próximos" mostra os 15 dias. O widget continua com os próximos 7 (RA-WID-09): o app só manda ao widget os eventos da semana. |
| D-554: cartão fora do lançamento (RA-PAG-07) | A tela de pagamento não tem mais "Pagar com cartão": só o Pix (QR Code e copia e cola), com "Pagamento processado pela AbacatePay". O link de pagamento mandado no WhatsApp abre só com Pix. App antigo que ainda pedir cartão recebe "Por enquanto o pagamento é só pelo Pix." A resposta da Sol sobre formas de pagamento diz só Pix. Google Pay e Apple Pay (RA-PAG-12) seguem em aberto. |
| D-555: voz com 2 minutos por mês sem a Guia | Na versão 1.19 (22) a conversa por voz ainda não existia. **Construída em 23/12** já com o contador mensal de 2 minutos e a tela `V2_VozLimite` (ver "V2 · VOZ" abaixo). |
| D-556: link do roteiro vence (RA-RPU-06) | O link privado abre até 3 dias depois do fim da viagem (o último dia conta inteiro, no horário de Brasília). A tela "Link privado" mostra "Abre até dd/mm/aaaa"; antes de gerar, a tela avisa o prazo. Viagem que acabou há mais de 3 dias não gera link (aviso e botão desligado). Quem abre um link vencido vê "Este roteiro não está mais disponível" com "Este link valia até 3 dias depois do fim da viagem." (link desativado à mão continua com o texto de antes). O servidor confere o prazo a cada abertura; uma vez por dia marca os vencidos como desativados. |
| D-557: Braza Bank | Só futuro; nada a fazer agora. |

**Decisões tomadas onde a regra não fechava:**

- **Fim da viagem** é a data de volta do roteiro; sem data de volta, vale a de chegada.
- **Roteiro sem datas** não tem como vencer: o link fica até o dono desativar (como era antes).
- **Link gerado antes desta versão** segue a mesma regra: se a viagem acabou há mais de 3 dias, para de abrir.

**Conserto junto:** a tela "Enviar roteiro" aberta direto pelo endereço (por exemplo, ao recarregar a página) mandava a pessoa para "Meus roteiros" antes de o perfil carregar. Agora espera o perfil.

**Onde está cada versão (23/12):** servidor e site do app no ar com tudo acima; Android 1.19 (22) assinado no depósito `app-builds` (`sol-android-loja-v22.aab` e `sol-android-teste-v22.apk`); **iPhone 1.19 (22) enviado ao TestFlight com o widget** (fluxo "iPhone", run 51218768189). Depois que o identificador do widget ganhou o grupo de apps na conta da Apple, a assinatura na nuvem passou a criar o perfil do widget sozinha, e o ensaio confirmou o grupo no app e no widget. Nada foi enviado para revisão.

**Avisos da Apple no envio (prazo: abril de 2027):** o app precisará ser compilado com o SDK do iOS 27 (Xcode 27) e ter como mínimo o iOS 15 (hoje é o iOS 14). Não impede nada agora.

## V2 · VOZ, conversa por voz em tempo real — primeira etapa (23/12, pedido do Abel: "começa a construir o lance das vozes")

A pessoa fala, a Sol responde falando e dá para interromper falando por cima. O serviço de voz é o Gemini Live (modelo `gemini-live-1`), sempre pelo servidor da Sol: o app nunca fala direto com o Google e a chave fica no servidor.

| Regra | Como ficou |
|---|---|
| VOZ-01 (abrir e conversar) | Botão "Conversar por voz" (ícone de ondas, fundo azul-claro) ao lado do microfone na conversa com a Sol e atalho "Conversar por voz" na Guia. A tela de voz é escura, com o sol no meio, as barras do som, o que a pessoa disse ("Você") e o que a Sol disse ("Sol") escritos, "Silenciar microfone", "Encerrar" e o SOS sempre à vista. |
| Microfone só no primeiro toque, com explicação (VOZ-01, RA-VOZ-05) | Na primeira vez, a tela "Conversar por voz com a Sol" explica por que o microfone e só então pede a permissão ("Agora não" ou "Permitir"). Negado: "Sem o microfone, a conversa por voz não funciona." e a conversa escrita segue igual. |
| Mesmas regras da conversa escrita | Tudo que não é cumprimento passa pela mesma conversa da Sol (função `perguntar_a_sol`): mesmos limites, lugares, botões e proteções. A resposta completa aparece na tela num cartão branco, com os botões prontos; a Sol fala um resumo curto. |
| RA-VOZ-03 (texto no histórico) | O que foi dito fica no histórico da conversa como texto (o pedido e a resposta completa). O resumo falado depois da resposta e a pergunta do silêncio não entram, para não repetir. |
| RA-VOZ-07 (áudio) | A Sol não guarda o áudio; o áudio vai ao serviço de voz só para transcrever e responder, sem nome, telefone, e-mail ou CPF. |
| VOZ-03 (sensível) | Pela voz a Sol não paga, não compra, não cancela, não apaga e não aciona o SOS: orienta a tocar no botão (SOS sempre na tela). |
| Silêncio (VOZ-01) | 30 segundos sem falar: a Sol pergunta se a pessoa quer continuar e aparece "Continuar a conversa"; mais 30 segundos sem resposta, encerra. |
| RA-VOZ-06 (sair da tela) | Sair da tela, trocar de app ou bloquear o celular encerra a escuta na hora. |
| D-555 (tempo sem a Guia) | Sem a Guia: 2 minutos de voz por mês (`VOZ_GRATIS_MIN_MES`). Acabou: tela "Os 2 minutos de voz deste mês acabaram", que voltam no dia 1º, com "Continuar escrevendo" (o app das lojas não mostra "Conhecer a Guia"). |
| Uso justo com a Guia (D-490) | Com a Guia: até 30 minutos por dia (`VOZ_GUIA_MIN_DIA`), cada conversa até 10 minutos (`VOZ_SESSAO_MAX_MIN`). |
| V2_VozIndisponivel | Serviço fora do ar ou celular sem suporte: "A conversa por voz está indisponível agora." com "Tentar de novo" e "Escrever". |

**Quem vê:** o servidor só liga a voz para a equipe (`VOZ_LIGADA=equipe`, o padrão); `todos` libera para todo mundo e `nao` desliga. Sem a voz ligada, o botão não aparece. A conta de teste das lojas fica sempre sem voz.

**Custo:** cerca de US$ 0,023 por minuto de conversa (entrada US$ 3 e saída US$ 12 por milhão de tokens de áudio), registrado no uso de API.

**Divergência para o David decidir:** a tela `V2_VozMicrofone` do protótipo diz que a Sol guarda o áudio por 1 mês; a regra RA-VOZ-07 diz que não guarda. Foi seguida a RA-VOZ-07.

**Falta para os apps das lojas:** a voz ainda não está nas versões do Android e do iPhone (precisa de nova versão). No Android falta declarar a permissão do microfone (RECORD_AUDIO) no app; sem ela, nem o áudio da conversa nem a voz funcionam no Android. É decisão de loja (do David), como a da câmera. No iPhone a permissão do microfone já existe.

**Testado (cópia de teste com o Gemini Live de verdade e microfone falso no navegador):** explicação, permissão, conversa (transcrição, resposta na tela, fala da Sol), silenciar, encerrar e voltar, histórico sem repetição, segunda vez sem explicar de novo, atalho da Guia, limite do mês, indisponível e voz desligada. Falta testar num celular de verdade (eco do alto-falante e interrupção).

## "Perto" na conversa com a Sol: ponto certo e distância real (23/12, relato do dono do produto)

**O que aconteceu:** um pedido de cafeteria "perto da rodoviária" recebeu três vezes "Não achei lugar aberto agora perto de você", e só funcionou pelo botão com a localização. Depois, a resposta disse que um lugar era "o mais perto" e ele era o mais distante da lista.

**Causas encontradas:**

| Causa | Conserto |
|---|---|
| A conferência de distância usava a última posição conhecida do celular, que podia ter até 3 horas (a pessoa ainda estava na estrada) | Para medir "perto", a posição só vale se for de até 20 minutos |
| O ponto dito pela pessoa ("perto da rodoviária", "vou descer no terminal") era ignorado: a conta era sempre pelo celular | O ponto citado vira o centro da busca (achado no Google Maps, com a cidade do roteiro ou a do celular) |
| O áudio do app não levava a posição (só a mensagem escrita levava) | O áudio leva a posição de agora, como a mensagem escrita |
| O app aceitava posição guardada de até 5 minutos no navegador, e a "última conhecida" sem olhar a idade no app das lojas | A conversa pede posição de agora (até 1 minuto, pelo GPS); o app começa a ler a posição ao abrir a conversa e ao começar a escrever ou gravar, sem abrir pedido de permissão |
| A IA escrevia distância e "o mais perto" no palpite | Com um ponto certo, a lista de lugares vem do Google Maps em volta dele e a IA só escolhe e descreve; a distância e o tempo a pé de cada lugar são escritos pelo sistema, do mais perto para o mais longe. Para dizer qual é o mais perto, a Sol compara esses números |
| Nome de cidade saía errado na transcrição do áudio | A transcrição recebe os nomes das cidades da pessoa (a do roteiro e a de onde ela está) |

**Também:** pergunta sobre outra cidade (por exemplo, restaurante na cidade para onde a pessoa vai amanhã) não perde mais os lugares por estarem "longe" do celular.

**Dados:** nada novo é guardado. A posição continua indo junto com a mensagem só para quem já liberou a localização, e fica na memória do servidor por até 3 horas, como antes. Os dados do Google Maps são de uso imediato; no histórico fica só o texto da resposta.

**Onde vale:** o conserto do servidor vale para todo mundo na hora (site do app, apps das lojas e WhatsApp). A posição no áudio e a posição "de agora" dependem do app: já valem no site do app; nos apps das lojas, na próxima versão.

**Testado:** as mensagens do relato repetidas numa conta de teste, com a IA e o Google Maps de verdade (ponto citado com o celular ainda na estrada, áudio com e sem posição, "cafeterias perto de mim", "qual a mais perto?", quem mudou de lugar, outra cidade, farmácia); a bateria de 18 cenários de conversa; e a tela da conversa no navegador (texto e áudio saem com a posição).

## Pacote de 23/12 (feito em 24/12, versão 1.20 (23))

| Regra ou decisão | Situação | O que foi feito |
|---|---|---|
| RA-PRI-09, D-304 Nome não vai para provedor de IA | ✅ | O servidor troca o nome por uma marca antes de chamar a IA e põe o nome de volta na resposta; o texto do aceite de IA diz isso. |
| RA-ROT-14, RA-ROT-15 (bug 18) | ✅ | Ver as linhas acima. |
| RA-NAV-01 (bug 19) | ✅ | Ver a linha acima. |
| RA-ROT-29, D-575 Viagem a trabalho | ✅ | "Motivo da viagem" (Lazer ou Negócios) em Personalizar; horário de trabalho editável e dias sem trabalho; nos dias de trabalho o roteiro traz só o horário livre. Vale para pedidos feitos pela tela Criar roteiro. |
| RA-SOL-14, D-587 Som da Sol | 🟡 | Som ao chegar mensagem na conversa aberta e liga/desliga em Configurações e notificações. Só a equipe, por enquanto: o áudio ainda é o rascunho (o final é o TODO-878). Som no aviso com o app fechado depende das chaves de push. |
| RA-WID-21 Widget na tela de bloqueio do iPhone | 🟡 | Círculo, retângulo e linha de texto no widget "Sol · Tempo" (iOS 16 em diante). Falta conferir num iPhone de verdade. |
| RA-WID-22 Tela "Adicionar widget" | ✅ | Em Perfil. Android: botão que abre a janela do celular; iPhone: passo a passo ilustrado. |
| RA-WID-23 Próxima parada e contagem na tela de bloqueio | 🟡 | No retângulo e na linha de texto; liga/desliga em Configurar widget. Falta conferir num iPhone de verdade. |
| RA-WID-24 Foto do lugar no fundo do widget | ⬜ | Fica para a próxima rodada. |
| D-525 Link do álbum 30 dias | ✅ | Servidor e textos. |
| D-558 Navegador sem "Adicionar à Tela de Início" | ✅ | O guia de instalação reconhece e orienta a atualizar ou usar o Safari; seguir pelo navegador continua valendo. |
| D-564, D-565, D-570 Cabeçalhos de segurança | ✅ | CSP, Permissions-Policy e /.well-known/security.txt no site do app. |
| D-567 Central de Bugs | ✅ | O código da Central só é carregado para a conta que tem a permissão confirmada. |
| Aviso da Apple (alvo mínimo) | ✅ | Alvo mínimo do iPhone em iOS 15.0. O SDK do iOS 27 depende do Xcode 27 na máquina de compilação. |
| RA-MSG (dicas semanais), RA-FOT-13/14, mapa do site | 🔒 | Aguardando as definições do dono do produto. |

## Pacote de 25/12 (primeira leva, versão 1.21 (24))

| Regra ou decisão | Situação | O que foi feito |
|---|---|---|
| RA-PRI-16, D-603 PDF do roteiro sem identificar quem gerou | ✅ | No servidor: sem nome no texto, no nome do arquivo, no endereço e nas propriedades; endereço com código aleatório e prazo; o dono abre o próprio PDF pela conta. |
| D-613 Link privado sem quem enviou | ✅ | A página do link privado não mostra mais o apelido. |
| RA-SEG-05 Telefones de emergência por país | ✅ | Tabela de 239 países dentro do app (funciona sem internet). Segurança e SOS usam o país onde a pessoa está; "Telefones úteis" do roteiro usa o país do destino. Países "Conferir" trazem o aviso. Fora do Brasil aparece "Apoio a brasileiros" (plantão do Itamaraty, conferido na página oficial em 25/12/2026). Os números do Brasil não aparecem fora do Brasil. |
| RA-SEG-02 Texto do aceite do SOS | 🟡 | Saiu a frase que dizia que o SOS só usava números do Brasil; os números aparecem antes do aceite. O texto completo da D-669 espera as funções que ele promete. |
| Previsão do tempo e mapa fora do Brasil (PP-04) | ✅ | A busca de lugares deixou de olhar só o Brasil; a previsão usa o horário do lugar; sem dados, a tela diz "Não há dados disponíveis". |
| Checklist internacional (PP-03) | ✅ | Lista pelo país do destino, mesmo quando o roteiro foi aberto por link. |
| Destino sugerido (PP-01) | ✅ | O cartão abre o destino mesmo quando a lista do dia mudou. |
| Criar roteiro com a Guia (PP-06) e Personalizar sem destino (PP-07) | ✅ | Com a Guia ativa aparece a cota da Guia; sem destino, os modos de montar ficam desativados e o toque leva ao campo. |
| "Dica da Sol" entre colchetes | ✅ | No servidor (roteiros novos e PDF) e no app (roteiros antigos). |
| Alterações do Início: itens 1, 3, 10, 11, 12, 15, 16 | ✅ | Sai a fileira de atalhos; "Para onde vamos agora?"; "Para onde ir" com a última lista guardada; SOS em escudo vermelho; Mural em fileira; barra "O que você quer fazer?"; "Perto de você agora" depois do cartão da viagem. |
| Alterações do Início: itens 6, 7, 8 | ✅ | Fonte com link no detalhe de cada alerta; linha "App privado, não é órgão do governo" no detalhe do alerta e no Perfil, com o painel das 4 fontes; saem os avisos antigos do Início e do topo do Perfil, na mesma versão. |
| Alterações do Início: itens 2, 4, 5, 9, 13, 24 | ⬜ | Próxima leva (carrossel de destinos, comparar destinos, contador do sino, destino parceiro, cota 7 e 30, primeiros passos). |
