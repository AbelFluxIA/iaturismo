# Sol: páginas públicas no ar e respostas da Flux (Google Play)

Resposta ao pacote `Sol_Paginas_para_a_Fluxv2` (briefing `00_LEIA-ME_Flux`, requisitos RA-WEB e perguntas PF-01 a PF-50). Data: 25/11/2026. App `1f89097`+ / servidor `eb1ac68`+.

## 1. O que está no ar

| Página | Endereço que funciona hoje | Situação |
|---|---|---|
| Política de Privacidade | https://painel.tripsol.com.br/sol/privacidade | Texto final 1.0, WhatsApp preenchido |
| Termos de Uso | https://painel.tripsol.com.br/sol/termos | Texto final 1.0, WhatsApp preenchido |
| Suporte e contatos | https://painel.tripsol.com.br/sol/suporte | Texto final 1.0, **sem o horário de atendimento** (falta informar) |
| Excluir conta | https://painel.tripsol.com.br/sol/excluir-conta | Texto final 1.0 e **formulário funcionando** |

Conferido: abrem sem login, em https, HTML comum, no celular e no computador; nome do app e desenvolvedor no topo; razão social, CNPJ, data e versão no rodapé; os quatro rodapés se ligam; nenhuma chamada a serviço de fora (sem anúncio nem Analytics); nenhum `{{...}}` sobrando.

**Endereço `tripsol.com.br/sol/...` ainda não.** O site `www.tripsol.com.br` é outro projeto na Vercel, e a Flux não tem o código nem o acesso dele neste servidor. Para os endereços oficiais funcionarem, quem cuida desse projeto acrescenta no `vercel.json` dele, antes da regra geral:

```json
{ "source": "/sol/:pagina(privacidade|termos|suporte|excluir-conta)", "destination": "https://painel.tripsol.com.br/sol/:pagina" }
```

Com isso `tripsol.com.br/sol/privacidade` mostra a mesma página, sem redirecionar. O formulário de exclusão já está preparado para rodar nos dois endereços. **Até lá, não cadastrar `tripsol.com.br/sol/...` no Play Console** (hoje esse endereço abre a página inicial do site, não a política). Dá para cadastrar o endereço `painel.tripsol.com.br/sol/...`, que é estável, mas trocar depois exige avisar o Google.

## 2. Exclusão de conta: como ficou

- **No app** (Perfil → Excluir minha conta) e **na página pública**: os dois registram o mesmo pedido.
- **7 dias de espera.** Entrar na conta nesse período cancela o pedido (e o Início avisa). A sessão que estava aberta antes do pedido deixa de valer, então a pessoa precisa entrar de novo para continuar usando.
- **Execução:** de hora em hora o servidor apaga as contas cuja espera terminou. Se falhar, tenta de novo na hora seguinte e registra erro quando passa de 13 dias. O registro do pedido fica sem telefone (data, origem, resultado).
- **Resumo antes de confirmar:** o que é apagado, o que é mantido e, se houver Guia paga, o aviso com a data.
- **Confirmação:** tela com as datas (espera e conclusão) e mensagem no WhatsApp.
- **Proteção:** 20 pedidos de código por hora por endereço; 5 códigos errados bloqueiam o número por 5 horas (RA-CAD-03, que também passou a valer para entrar no app); o passe da página não serve como sessão do app.
- **Conta de teste das lojas:** o revisor vê "pedido registrado", mas a conta nunca é apagada.

**Diferença em relação ao briefing (seção 3):** o código **não é enviado para um número digitado**. A pessoa toca em "Pedir o código pelo WhatsApp", o WhatsApp abre com uma mensagem pronta e a Sol responde com o código. É o mesmo login do app. Motivo: a Sol só consegue mandar mensagem para quem falou com ela nas últimas 24 horas (regra do WhatsApp); para mandar primeiro seria preciso um modelo de mensagem aprovado pela Meta, que não existe. Vantagem: só o dono do número consegue pedir, e a página nunca revela se um número tem conta.

## 3. Mudanças que fiz nos textos (para o David aprovar)

Só onde o texto mandava a pessoa fazer algo que não existe. Todo o resto está igual ao recebido.

| Página | Texto recebido | Texto publicado |
|---|---|---|
| Excluir conta, "Como pedir" 1 | "Informe o número de WhatsApp cadastrado na Sol." | "Toque em Pedir o código pelo WhatsApp, no fim desta página. O WhatsApp abre com uma mensagem pronta para a Sol: envie do número cadastrado." |
| Excluir conta, "Como pedir" 2 | "Digite o código de 6 dígitos que enviamos pelo WhatsApp (ou por SMS, se você pedir)." | "A Sol responde com um código de 6 dígitos. Digite o código nesta página." |
| Excluir conta, formulário | Campo de telefone, "Enviar código pelo WhatsApp", "Receber por SMS" | Botão do WhatsApp, campo do código, resumo e confirmação (sem SMS) |
| Suporte, contato | "Atendimento {{HORARIO_ATENDIMENTO}}." | Frase retirada até o horário ser informado |
| Suporte, "Como entro no app?" | "Informe o número de WhatsApp e digite o código de 6 dígitos que enviamos." | "Toque em 'Entrar com meu WhatsApp'. O WhatsApp abre com uma mensagem pronta para a Sol: envie e digite no app o código de 6 dígitos que ela responde." |
| Suporte, "Não recebi o código." | "Espere 1 minuto e toque em 'Receber o código por SMS'." | "Confira se a mensagem para a Sol foi enviada pelo WhatsApp e espere 1 minuto." |
| Privacidade (só estilo) | Tabelas sem estilo | Tabelas com borda, ajustadas para caber no celular |

`{{WHATSAPP_SOL}}` foi preenchido com o número que o app já usa para falar com a Sol (final 1245). Se o número oficial de suporte for outro, é só avisar.

## 4. Onde o texto promete e o app ainda não faz

A política precisa bater com o app (RA-DIA-09). Estes pontos estão **publicados como vieram**, mas hoje não são verdade no app. Para cada um, ou o app muda, ou o texto muda.

| # | O texto diz | O app faz hoje | Peso |
|---|---|---|---|
| 1 | Pagamento "pelo Google Play ou por Pix"; assinaturas canceladas no Google Play | **Só Pix (AbacatePay).** Não há Google Play Billing nem assinatura | **Bloqueia a publicação** (ver PF-42) |
| 2 | Perfil → Privacidade → "Apagar meus dados" (apagar só uma parte) | **Não existe.** Dá para apagar foto por foto no Álbum; o resto não | Alto: três páginas citam |
| 3 | Código por SMS | Não existe SMS, só WhatsApp | Médio (termos, privacidade §3, RA-CAD-02) |
| 4 | Firebase Crashlytics, relatórios "sem dados pessoais" e chave "Enviar relatórios de falhas" | Não há Crashlytics. Os erros vão para o **servidor da própria Sol**, **com o telefone da conta**, e não há chave para desligar | Alto: a declaração de Segurança dos dados fala em Crashlytics |
| 5 | Coleta de e-mail e, para compra, CPF | O app **não pede e-mail nem CPF** | Baixo (texto declara a mais) |
| 6 | Contatos de emergência guardados pela Sol, "avisados do cadastro e podem recusar" | Contatos ficam **só no aparelho**; ninguém é avisado do cadastro | Médio |
| 7 | SOS avisa os contatos "pelo WhatsApp (e por SMS quando não há internet)" | O SOS abre a mensagem pronta no WhatsApp ou no SMS **do próprio celular**, para a pessoa enviar. O servidor não envia nada | Médio (texto sensível) |
| 8 | Registros de acionamento do SOS guardados 5 anos | Não há registro de SOS no servidor | Médio |
| 9 | Registros de acesso (IP, data e hora) por 6 meses | Registros ficam **30 dias** (erros 90) e nem todo acesso é gravado | Médio (Marco Civil) |
| 10 | Roteiros e uso da Guia anonimizados por 10 anos após a exclusão | A exclusão **apaga** roteiros e conversas (não anonimiza) | Baixo ("até 10 anos" comporta apagar) |
| 11 | Compras "separadas do seu perfil" | O registro de pagamento continua com o **telefone** | Médio |
| 12 | "Você pode denunciar outro usuário ou conteúdo dentro do app" | Não há botão de denunciar. Na v1 também não há conteúdo de um usuário visto por outro, fora o link de viagem compartilhado | Médio (declaração do Play, PF-29) |
| 13 | Localização "quando você permite", sem falar de segundo plano | O app Android pede localização **em segundo plano** ("o tempo todo") para o acompanhamento da viagem | Alto: o Google confere (RA-WEB-13) |
| 14 | Adolescentes: localização só com contatos do responsável, privacidade mais protetora por padrão | Existe a etapa "menor" no cadastro; essas duas garantias não estão implementadas | Médio |
| 15 | Mensagem final quando a exclusão termina | Só chega se a pessoa falou com a Sol nas últimas 24 h (regra do WhatsApp) | Baixo |
| 16 | Nome do app "Sol: Sua viagem inteligente" | No Play Console o app está como "Sol - Guia de Viagens"; o ícone instalado diz "Sol" | Alto: o nome da página tem de ser igual ao da loja |

Fora da lista, mas o Google pergunta: o app também envia dados a **serviços que a política cobre só de forma genérica** (seção 5, PF-22).

## 5. Respostas às perguntas técnicas

**A. Conta de teste do revisor**
- **PF-01.** Sim. Existe um número de teste em produção, com conta pronta. O número e o código ficam no servidor (`REVISOR_PHONE`, `REVISOR_CODE`); passo por canal reservado, não por este arquivo.
- **PF-02.** Sim: código fixo, sem WhatsApp nem SMS, funciona a qualquer hora e de qualquer país. Caminho: "Entrar com meu WhatsApp" → "Receber o código pelo meu número" → digita o número e o código.
- **PF-03.** **Ainda não.** Conferido em 25/11: a conta de teste existe, mas está vazia (sem roteiro e sem Guia). Antes de mandar para revisão a Flux deixa nela um roteiro pronto e a Guia ligada (sem prazo). Álbum pago não existe na v1.
- **PF-04.** O SOS não envia nada pelo servidor (abre o WhatsApp do aparelho), então não há disparo real pela Sol. Cobrança: só acontece se o revisor pagar um Pix. A conta de teste não é apagada pelo pedido de exclusão.
- **PF-05.** Escrevo o passo a passo (português e inglês) quando o fluxo de localização em segundo plano estiver conferido em aparelho.

**B. Build e assinatura**
- **PF-06.** `br.com.tripsol.sol`.
- **PF-07.** Sim, Play App Signing (chave do app com o Google). A chave de envio fica com a Flux, fora do repositório.
- **PF-08.** Enviado ao teste interno: versão 1.0, código 1. Pronto para envio: 1.1, código 2. Regra: o código sobe 1 a cada envio.
- **PF-09.** Alvo 36 (Android 16), mínimo 24 (Android 7).
- **PF-10.** **Não é Flutter.** É Capacitor 7 (o mesmo app web empacotado), decisão de 31/10. Comando: `./gradlew bundleRelease`.
- **PF-11.** Já temos acesso; o primeiro envio foi feito em 20/11 pela conta do Abel.
- **PF-12.** Não há ofuscação (sem mapping.txt) nem código nativo próprio com símbolos. O aviso do Play sobre isso é só informativo.

**C. Permissões**
- **PF-13.** `INTERNET`; `ACCESS_COARSE_LOCATION` e `ACCESS_FINE_LOCATION` (o que há perto, roteiro, SOS); `ACCESS_BACKGROUND_LOCATION` (acompanhar a viagem com o app fechado); `FOREGROUND_SERVICE` e `FOREGROUND_SERVICE_LOCATION` (serviço que mantém a localização ligada, com notificação fixa); `POST_NOTIFICATIONS` (essa notificação).
- **PF-14.** Sim, usa. Função: "Localização durante a viagem" (acompanhar o trajeto e avisar o que há por perto). A pessoa vê uma tela do app explicando, aceita, e só então o Android pergunta. **Ainda não testado em aparelho real**; o vídeo para o Google depende disso.
- **PF-15.** Sim, tipo `location` (biblioteca `@capacitor-community/background-geolocation`).
- **PF-16.** Não lê nem envia SMS. O SOS abre o aplicativo de SMS do celular com a mensagem pronta (sem permissão).
- **PF-17.** Câmera e arquivos: só pelo seletor do sistema ao mandar foto (sem permissão no manifesto). Microfone: gravação de áudio na conversa, pelo navegador interno. Contatos e calendário: não. Notificações: sim.
- **PF-18.** Mostra 190, 192, 193 e 199 como links que abrem o discador. Não liga sozinho.
- **PF-19.** Não declara `AD_ID`.
- **PF-20.** Sessão do app (token de 30 dias) guardada no aparelho. No PWA, a inscrição de notificação do navegador fica no servidor até a pessoa desligar ou excluir a conta. Não há identificador de publicidade.

**D. Bibliotecas e dados enviados**
- **PF-21.** Capacitor 7.6 (core, android, splash-screen), background-geolocation 1.3, play-services-location 21.0.1, Supabase JS 2.95, Leaflet e MapLibre (mapas), jsPDF, qrcode. Lista completa no `package.json` do repositório.
- **PF-22.** Do servidor: **Google Gemini** (texto das conversas e do pedido de roteiro; EUA), **OpenAI** (a foto enviada, para o comentário da Guia; EUA), **Meta WhatsApp** (mensagens e número), **Google Places/Maps** (nome de lugares e coordenadas), **AbacatePay** (valor e referência do Pix; Brasil), **Pexels** (nome do destino), **Open-Meteo e INMET** (coordenadas da cidade), **Supabase** (banco e arquivos) e **Vercel** (site). Do aparelho, direto: **OpenStreetMap/Nominatim e OSRM** (coordenadas, para endereço e rota), **OpenFreeMap** (mapa), **Open-Meteo** (coordenadas, previsão), **Wikimedia** (nome do lugar, para foto). No PWA há ainda o botão de relatar erro, que envia texto e imagem para a Central de Bugs (ferramenta da Flux); no app Android ele não aparece.
- **PF-23.** Nenhum SDK de anúncio, atribuição ou Analytics.
- **PF-24.** Crashlytics **não está instalado**. Ver item 4 da seção 4.
- **PF-25.** Android vitals é do próprio Play; sem mapeamento porque não há ofuscação.
- **PF-26.** Tudo em HTTPS. Sem exceção de texto puro.
- **PF-27.** O token fica no armazenamento do app (isolado pelo sistema, `allowBackup` desligado), **sem criptografia própria**. Fotos e mensagens ficam no servidor.

**E. Interações entre usuários**
- **PF-28.** Bloquear: não existe. "Não" está certo.
- **PF-29.** Denunciar: **não existe**. A declaração "Sim" precisa virar "Não", ou o botão precisa ser feito.
- **PF-30.** Moderação: não. "Não" está certo.
- **PF-31.** Na v1 um usuário não conversa com outro. O único conteúdo que sai é o link de uma viagem (fotos), enviado por quem compartilha.
- **PF-32.** Não entre usuários do app. No SOS, a localização vai na mensagem que a própria pessoa envia aos seus contatos pelo WhatsApp ou SMS.
- **PF-33.** Fotos e comentários da Guia aparecem para quem recebe o link da viagem (7 dias, pode ser desligado).
- **PF-34.** Sim, há conteúdo de IA (roteiros e Guia). Não há filtro próprio além do do provedor; há avaliação de roteiro e de parada, mas não um "reportar resposta" na conversa.

**F. Exclusão e privacidade**
- **PF-35.** Sim, e agora com 7 dias de espera (seção 2).
- **PF-36.** A rotina apaga banco e arquivos. Não alcança: cópias de segurança do Supabase (prazo a confirmar no plano contratado) e o que já foi enviado a provedores de IA e à Meta.
- **PF-37.** Não. Hoje são 30 dias (seção 4, item 9).
- **PF-38.** Não. O SOS não passa pelo servidor.
- **PF-39.** A Flux fez (seção 1). O login por WhatsApp e código foi reaproveitado.
- **PF-40.** `www.tripsol.com.br` está na Vercel, em projeto que a Flux não acessa deste servidor. Falta saber de quem é a conta.
- **PF-41.** Decisão do Abel.

**G. Compras**
- **PF-42.** **Não usa Google Play Billing.** Conferido na regra do Google em 25/11: app do Play que cobra por recurso digital dentro do app **precisa** usar a cobrança do Google; no Brasil existe o programa de "escolha do usuário", em que o Pix pode aparecer **ao lado** da cobrança do Google, mas a página do programa não prevê só o Pix. Do jeito que está, a versão de produção tende a ser recusada.
- **PF-43.** Não há inscrição no programa. Quem pede é o dono da conta do Play.
- **PF-44.** Não há IDs de produto do Google. No servidor os tipos são `roteiro`, `guia_dia` e `guia_mes`. Não existe assinatura nem produto de álbum.
- **PF-45.** Não se aplica ainda.
- **PF-46.** Não há reembolso automático. Hoje é manual.

**H. Testes e publicação**
- **PF-47.** Já estamos no teste interno (lista "Testadores Iniciais", 3 pessoas).
- **PF-48.** Primeiro build assinado: 20/11. Build "com tudo desta lista": depende das decisões da seção 6.
- **PF-49.** iPhone: só o PWA. Não há build para a App Store.
- **PF-50.** Não há ambiente separado. O revisor usa produção com a conta de teste.

## 6. O que preciso de volta

1. **Horário de atendimento** do WhatsApp (para a página de Suporte).
2. **Aprovar ou corrigir** as mudanças de texto da seção 3.
3. **Quem cuida de `www.tripsol.com.br`**, para pôr a regra da seção 1.
4. **Pagamento no Android (item 1 da seção 4):** integrar a cobrança do Google, ou tirar a venda de dentro do app Android. Sem isso a produção não passa.
5. Para cada item da seção 4: muda o app ou muda o texto. Sugestão de ordem: 16 (nome), 13 (segundo plano na política), 2 (Apagar meus dados), 4 (relatórios de erro), 12 (denunciar), 9 (registros de acesso).
6. **Nome do app** igual nas páginas e na loja.

## 7. Reenvio depois da recusa de 04/12/2026 (pacote de 07/12)

O Google recusou por dois motivos. Os dois estão resolvidos no app; falta só colar os textos abaixo no Play Console e subir o arquivo novo.

### 7.1 Arquivo novo para subir

- **Versão 1.17 (código 19)**, de 19/12 (V2 aberta para todos e lembretes da viagem), assinada com a chave de envio: <https://pdrdpzzkxgyiigbclrpj.supabase.co/storage/v1/object/public/app-builds/sol-android-loja-v19.aab> (para instalar direto no celular, sem loja: <https://pdrdpzzkxgyiigbclrpj.supabase.co/storage/v1/object/public/app-builds/sol-android-teste-v19.apk>). **Ainda não enviada ao Google.** É a 1.16 mais os lembretes da viagem no celular. Usa uma permissão nova, a de notificações (POST_NOTIFICATIONS), pedida só quando a pessoa toca em "Ligar avisos"; essa permissão não exige declaração no Play Console.
- **Versão 1.16 (código 18)**, de 19/12 (V2 aberta para todos), assinada com a chave de envio: <https://pdrdpzzkxgyiigbclrpj.supabase.co/storage/v1/object/public/app-builds/sol-android-loja-v18.aab> (para instalar direto no celular, sem loja: <https://pdrdpzzkxgyiigbclrpj.supabase.co/storage/v1/object/public/app-builds/sol-android-teste-v18.apk>). **Ainda não enviada ao Google.** Em relação à 1.14: aviso de app privado e fontes oficiais no primeiro nível (seção 9), textos sem "grátis", "Guia" no lugar de "Guia Sol". **Em relação à 1.15:** diário da viagem, importar de vídeo ou link e criadores abertos para todas as contas, e botão "Denunciar" nas páginas públicas. Como o app passa a ter conteúdo publicado por usuários (sempre aprovado pela equipe antes), o questionário de classificação de conteúdo do Play Console precisa ser respondido de novo.
- **Versão 1.15 (código 17)**, de 19/12, assinada com a chave de envio: <https://pdrdpzzkxgyiigbclrpj.supabase.co/storage/v1/object/public/app-builds/sol-android-loja-v17.aab> (para instalar direto no celular, sem loja: <https://pdrdpzzkxgyiigbclrpj.supabase.co/storage/v1/object/public/app-builds/sol-android-teste-v17.apk>). **Ainda não enviada ao Google.** Em relação à 1.14: aviso de app privado e fontes oficiais no primeiro nível (seção 9), textos sem "grátis", "Guia" no lugar de "Guia Sol".
- **Versão 1.14 (código 16)**, de 14/12, assinada com a chave de envio: <https://pdrdpzzkxgyiigbclrpj.supabase.co/storage/v1/object/public/app-builds/sol-android-loja-v16.aab>. **Ainda não enviada ao Google**: a 1.13 (15) está em análise desde 12/12 e a 1.14 só sobe com o "sim" do David. O que muda em relação à 1.13: nenhuma tela do app de loja mostra preço, botão de compra ou Pix (D-393); botões prontos, "Ver mais" e cartões de lugar com foto na conversa; layout de tablet; foto dos destinos que vinham sem imagem. Para instalar direto num celular e testar: <https://pdrdpzzkxgyiigbclrpj.supabase.co/storage/v1/object/public/app-builds/sol-android-teste-v16.apk> (assinatura diferente da versão da loja: desinstale uma antes de instalar a outra).
- **Versão 1.13 (código 15)**, de 11/12, assinada com a chave de envio: <https://pdrdpzzkxgyiigbclrpj.supabase.co/storage/v1/object/public/app-builds/sol-android-loja-v15.aab> (substitui as anteriores, códigos 12, 13 e 14). Desde a 12 mudou: o botão Copiar funciona dentro do app, o roteiro mostra os dias do calendário ("7 dias"), saem as linhas e cartões "em breve" e a palavra "teste" dá lugar a "período grátis".
- O que mudou desde a versão recusada: fontes oficiais com link em cada alerta, aviso de que a Sol não é órgão do governo, viagem independente do roteiro, excluir roteiro, estimativa de gasto por dia e aviso de "sem ligação".

### 7.2 Motivo 1, "falta do link para a fonte de informações governamentais" (RA-ALE-09 e RA-PRI-13)

O que o app faz agora:

- Cada alerta de tempo severo traz o botão "Fonte oficial: INMET", que abre <https://avisos.inmet.gov.br>.
- A tela "Fontes oficiais" (Perfil e Segurança) lista cada órgão com o link, e diz que a Sol é um aplicativo privado, sem vínculo com órgão público.
- A mesma lista está pública, sem login: <https://www.tripsol.com.br/fontes-oficiais> e <https://painel.tripsol.com.br/fontes-oficiais>.

**Atenção à descrição da loja:** a frase que o Google citou ("Alertas Severos de fontes oficiais (Defesa Civil, INMET, Cemaden e secretarias de segurança), sempre ligados") promete mais do que o app entrega. Hoje os alertas vêm **só do INMET**. Trocar esse trecho por:

> Alertas de tempo severo: a Sol repassa os avisos publicados pelo INMET (Instituto Nacional de Meteorologia). Cada alerta traz o link para a fonte oficial: https://avisos.inmet.gov.br
>
> Telefones de emergência (190, 192, 193 e 199): fonte Anatel, https://www.gov.br/anatel
>
> A Sol é um aplicativo privado. Não representa nenhum órgão público e não tem vínculo com eles. Lista completa das fontes oficiais: https://www.tripsol.com.br/fontes-oficiais

Se a descrição curta citar "alertas oficiais", usar: **"Roteiro de viagem com alertas de tempo do INMET"** (ou tirar a menção).

### 7.3 Motivo 2, "falta de credenciais de login" (D-368; PF-01, PF-02 e PF-04 respondidas)

O par número e código existe no servidor e foi conferido ao vivo em 07/12. O código foi trocado em 07/12, porque o anterior tinha ficado escrito neste repositório, que é público. Valores para "Acesso ao app > Detalhes do login":

- **Número (PF-01):** +55 11 99999-0000
- **Código (PF-02):** fixo, de 6 dígitos, não vence e não chega por WhatsApp. **Não fica escrito aqui** (este repositório é público): a Flux entrega por canal reservado.
- **Caminho (PF-04):** abrir o app > "Entrar com meu WhatsApp" > "Receber o código pelo meu número" > digitar o número > digitar o código.
- A conta já tem a Guia Sol ligada e um roteiro de exemplo em João Pessoa, de **10 a 16/12/2026** (refeito em 10/12). **Se a revisão puder passar de 16/12, me avise antes:** eu refaço o roteiro com datas novas, para o avaliador ver a viagem "em andamento".

Texto em inglês para o campo de instruções (o avaliador lê em inglês):

> This app signs in with a phone number and a 6-digit code. Use the test account below; no WhatsApp message is needed.
> 1. Open the app and tap "Entrar com meu WhatsApp".
> 2. Tap "Receber o código pelo meu número".
> 3. Phone number: +55 11 99999-0000
> 4. Code: (o código de 6 dígitos entregue por canal reservado)
> The test account has all paid features unlocked (Guia Sol) and a sample itinerary. Government information (severe weather alerts) comes from INMET; each alert links to the official source, and the full list is under Profile > "Fontes oficiais" and at https://www.tripsol.com.br/fontes-oficiais

Proteção desta conta: 5 códigos errados do mesmo endereço fecham a entrada dele por 5 horas. Não repassar o código fora do Play Console.

### 7.4 Ordem no Play Console

1. Produção (ou o teste em que o app foi recusado) > criar nova versão > subir o arquivo da seção 7.1.
2. Presença na loja > Detalhes do app: trocar o trecho da descrição (seção 7.2).
3. Conteúdo do app > Acesso ao app: preencher os detalhes do login (seção 7.3).
4. Enviar para revisão.

## 8. Recusa de 15/12/2026: a ficha em inglês ficou sem as fontes oficiais (pacote de 16/12)

### 8.1 O que aconteceu

O motivo é o mesmo da recusa de 04/12 (fonte das informações de governo), mas agora na **ficha da loja traduzida**, não no app.

- A descrição em português foi corrigida em 07/12 (seção 7.2).
- As traduções cadastradas no Play (en-US, es-419, ar e zh-CN, salvas em 22/11 como rascunho, `Traducoes_Loja_Play/`) **continuaram com o texto antigo**. As quatro ainda dizem "Alertas Severos de fontes oficiais (Defesa Civil, INMET, Cemaden e secretarias de segurança), sempre ligados", que é a frase que o Google citou em 04/12, e nenhuma traz o link das fontes nem o aviso de que a Sol não é do governo.
- O avaliador do Google lê a ficha em inglês. Para ele, a correção não existia.

Conferido no arquivo `en-US.txt` do pacote de documentos (cópia de 14/12). A Flux não tem acesso ao Play Console: se o texto que está lá hoje for diferente desse arquivo, vale o que o e-mail da recusa citar.

### 8.2 O que a regra do Google pede

Página oficial, lida em 16/12/2026: <https://support.google.com/googleplay/android-developer/answer/9514050?hl=en> ("Requirements for apps that communicate government information"). Para app que não é do governo e mostra informação de governo, são dois passos, os dois obrigatórios:

1. "Include easy-to-see information sources in your app's description and store listing page."
2. "Make it clear that the app doesn't represent a government or political entity."

A página não fala de idiomas. Na prática, cada tradução é uma descrição do app, então cada uma precisa trazer as fontes e o aviso.

### 8.3 Textos corrigidos, prontos para colar

Na pasta `docs/traducoes-loja-play/` deste repositório, um arquivo por idioma, no mesmo formato dos arquivos do David (nome, descrição breve e descrição completa, com a contagem de caracteres já refeita):

| Idioma | Arquivo | Breve | Completa |
|---|---|---|---|
| Inglês | `en-US.txt` | 71/80 | 2195/4000 |
| Espanhol | `es-419.txt` | 69/80 | 2335/4000 |
| Árabe | `ar.txt` | 72/80 | 1899/4000 |
| Chinês simplificado | `zh-CN.txt` | 29/80 | 887/4000 |

O que mudou em cada um, e só isso:

- **Descrição breve:** "alertas oficiais" virou "alertas de tempo do INMET".
- **Primeiro parágrafo:** "se há algum alerta oficial na região" virou "se o INMET, o instituto nacional de meteorologia do Brasil, tem alerta de tempo severo para a região".
- **Item dos alertas:** saiu a lista de órgãos que o app não usa (Defesa Civil, Cemaden, secretarias) e entrou "alertas de tempo severo publicados pelo INMET, cada um com o link para a fonte oficial", com o endereço.
- **Bloco novo no fim, "Fontes oficiais":** a Sol é um aplicativo privado e não representa nenhum órgão de governo nem entidade política; alertas: INMET, <https://avisos.inmet.gov.br>; telefones de emergência: Anatel, <https://www.gov.br/anatel>; lista completa: <https://www.tripsol.com.br/fontes-oficiais>.

O árabe e o chinês não foram revistos por quem fala a língua (TODO-404 continua aberto). Se preferir não arriscar, apague essas duas traduções no Play Console até a revisão: sem tradução cadastrada, a loja usa a ficha padrão.

### 8.4 Conferir antes de reenviar

1. **Português:** confirmar que a descrição breve e a completa que estão hoje no Play Console trazem o INMET com o link e o aviso "aplicativo privado" (seção 7.2). A cópia do guia `Sol_Publicacao_nas_Lojas.md` que a Flux tem (14/12) ainda mostra o texto antigo na descrição completa e "alertas oficiais" na breve.
2. **Todos os idiomas cadastrados:** em Presença na loja > Detalhes do app > Gerenciar traduções, abrir um por um e colar o arquivo da seção 8.3.
3. **Imagens da ficha:** se alguma imagem tiver texto sobre "alertas oficiais", a mesma regra vale para ela.
4. **Conta de demonstração:** conferida em 16/12, com a Guia ligada e viagem em andamento em João Pessoa de 14 a 20/12. O texto de instruções em inglês da seção 7.3 continua valendo.

### 8.5 Outras frases da ficha que não batem com o app de loja de hoje

Não foram o motivo desta recusa, mas são promessa na ficha que o avaliador não encontra no app. Decisão do David se saem agora:

| Frase na ficha (todos os idiomas) | Como o app de loja está hoje |
|---|---|
| "Votação das melhores fotos de cada lugar" | Não existe na versão 1 (é da versão 2). |
| "Idiomas: português, inglês, espanhol, árabe e chinês simplificado" | As telas do app são só em português. Esses idiomas, e outros, existem no Tradutor. |
| "o valor total sempre antes de pagar" e "Por dia ou por mês, com o preço mostrado antes da compra" | O app de loja não mostra preço nem botão de compra (D-393). |
| "Todos os níveis de alerta" | Os alertas vêm só do INMET. |

## 9. Recusa de 17/12/2026: fonte e aviso de app privado "dentro do app" (resposta ao TODO-720, 19/12)

### 9.1 Resposta curta

**Os dois itens já existiam na versão que o Google analisou (1.13, código 15), mas escondidos.** O link da fonte só aparecia depois de tocar no alerta para abri-lo; o aviso de "não é órgão do governo" estava em letra pequena na Segurança e na última linha do menu do Perfil ("Fontes oficiais"). Pelo critério 3 do TODO-720 ("se a pessoa não encontraria por acaso, não cumpre"), não cumpria. Era problema de posição e destaque, não de falta.

**Corrigido em 19/12, na versão 1.15 (código 17).** No navegador (painel.tripsol.com.br) já está no ar; nos apps de loja entra com o arquivo novo.

### 9.2 O que mudou no app

| Onde | Antes | Agora |
|---|---|---|
| Tela de entrada (antes do login) | Só um link "Fontes oficiais" no rodapé | Quadro com a frase "A Sol é um aplicativo privado. Não é órgão do governo e não representa nenhum órgão público" e os links do INMET e da Anatel, sem rolar a tela |
| Início | Nada fixo; a fonte só aparecia quando havia alerta, e depois de abri-lo | Faixa fixa no alto ("App privado, não é órgão do governo. Ver fontes oficiais") e, no fim da tela, o quadro completo com os quatro endereços |
| Cada alerta no Início (RA-ALE-09) | "Fonte oficial: INMET" só com o alerta aberto | "Fonte oficial: INMET (avisos.inmet.gov.br)" sempre à vista, mesmo com o alerta fechado; o toque abre o site do INMET fora do app |
| Perfil (é o "Sobre/Configurações" do app) | Última linha do menu | Quadro logo abaixo do nome, antes do menu, com o aviso e os quatro links |
| Segurança | Letra pequena no fim | Quadro antes dos alertas e dos telefones; a fonte dos telefones (Anatel) em letra normal |
| Tela do SOS e "Telefones úteis" do roteiro | Sem fonte | Fonte: Anatel, com link, e a frase de app privado |
| Aviso de chuva pela previsão | "Fonte: Open-Meteo" | "Previsão do tempo, não é alerta oficial. Fonte: Open-Meteo (open-meteo.com)", com link, para não parecer alerta de governo |

Os quatro endereços mostrados, conferidos em 19/12 (todos abrem): `avisos.inmet.gov.br`, `gov.br/anatel` (página dos números de emergência), `gov.br/mdr` (Proteção e Defesa Civil) e `gov.br/cemaden`.

**Dois endereços citados na RA-ALE-09 não abrem** e por isso não foram usados: `alertas2.inmet.gov.br` (não responde) e `gov.br/defesacivil` (página não encontrada). Sugestão: trocar na regra por `avisos.inmet.gov.br` e `gov.br/mdr/pt-br/assuntos/protecao-e-defesa-civil`. O Google pede fontes "válidas e funcionais".

### 9.3 Sobre o item (c), página pública do site

Já existe desde 06/12: <https://www.tripsol.com.br/fontes-oficiais> (e <https://painel.tripsol.com.br/fontes-oficiais>, sem login). A regra pode ser marcada como feita.

### 9.4 O que a recusa de 17/12 também pede: a descrição da loja

O texto do Google diz para colocar as fontes e o aviso "na descrição do app". Vale conferir, antes de reenviar, se nas cinco fichas o endereço aparece por extenso (`https://avisos.inmet.gov.br` e `https://www.gov.br/anatel`) e se o aviso de app privado está nas primeiras linhas da descrição completa, não no fim. Os textos prontos estão em `docs/traducoes-loja-play/`.

### 9.5 O que ainda não existe (para não prometer na ficha)

- Alertas de segurança pública por estado e alertas do Cemaden: o app só repassa alertas de tempo do INMET. A ficha não deve citar "secretarias de segurança" nem "Cemaden" como fonte de alerta.
- Tela própria de "detalhe do alerta": o alerta abre no próprio Início (toque no título). A fonte fica visível nas duas situações.

### 9.6 Arquivos novos

- Android **1.15 (código 17)**: links na seção 7.1.
- iPhone **1.15 (17)**: gerado pelo GitHub (Actions "iPhone"). Esta versão também corrige a tela ampliada e cortada no iPhone (seção "Pacote de 19/12" de `docs/REGRAS_STATUS.md`).
- Nada foi enviado para análise: o envio é do David.

