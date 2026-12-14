# Respostas da Flux ao pacote de 12/12/2026

Data: 14/12/2026. Responde a `Sol_Respostas_para_a_Flux_2026-12-12`, às observações de 12/12 (TODO-686 a 705) e à seção 12 de `Sol_Pendencias_do_App_para_a_Flux`.

Onde ver: o app do navegador (painel.tripsol.com.br/app) já está com tudo. O Android novo é a versão 1.14 (código 16), ainda não enviada ao Google. O iPhone não foi tocado: continua a 1.13 (15), em análise na Apple.

## 1. O que entrou nesta rodada

| Pedido | Situação | O que foi feito |
|---|---|---|
| Apps de loja sem preço, botão de compra nem Pix (D-393, D-403) | Feito | Vale em duas camadas. No servidor, já vale para a 1.13 que está em análise (Android e iPhone): a tela da Guia, a conversa e o histórico saem sem preço e sem link de pagamento, e um pedido de pagamento vindo do app de loja é recusado. Nas telas, vale a partir da 1.14: "Com e sem a Guia", "Criar roteiro", "Guia Sol" e a tela de pagamento. No navegador nada mudou. |
| App no computador distorcendo dos lados (RA-NAV-08, D-474) | Feito | Ver seção 2. |
| Botões prontos na conversa (RA-SOL-10, D-468) | Feito no app; no WhatsApp, ligado só para a equipe testar | Ver seção 3. |
| Respostas no formato novo (RA-SOL-12, D-470) | Feito, com duas faltas | Ver seção 4. |
| Fotos nas conversas (RA-SOL-09, D-467) | Feito para fotos de lugar no app | Ver seção 4. |
| Ajuste na conversa replicado no app (RA-SOL-11, D-469) | Parcial | Ver seção 5. |
| Mensagem de indicação do WhatsApp igual à do app (D-462) | Feito | Os textos e a contagem do WhatsApp usam a regra do app. Sobrou um ponto para decidir (seção 9). |
| Botão "Reportar" (D-457) | Já existia | Está na resposta da Sol, na foto do álbum e na foto da viagem compartilhada. |
| Texto do SOS (D-459) | Já estava assim | "O SOS prepara a mensagem com a sua localização para seus contatos". |
| Roteiro de exemplo sempre atual (3.3) | Feito | A conta de demonstração das lojas se mantém sozinha: depois de cada visita de avaliador ela volta ao estado de exemplo, e o roteiro de exemplo é refeito, começando no dia, quando o atual tem 3 dias ou mais. |
| `robots.txt` do site (3.4) | Feito, no ar | Entraram `Claude-SearchBot` e `Claude-User`; saiu `anthropic-ai`. |
| Capturas no tamanho aceito (1.3) | Feito para as próximas | O gerador das imagens passa a sair em 1206 × 2622. |
| Cartão de Bananeiras sem foto (1.3) | Corrigido | Ver seção 8. |

## 2. App no computador (RA-NAV-08, TODO-696, TODO-704)

**O que distorcia:** as telas de dentro não tinham layout de computador. O conteúdo esticava de ponta a ponta (1.280 px de largura numa janela de 1.280) e a barra de abas ocupava a largura inteira da janela. Só a tela de entrada ficava numa coluna.

**Como ficou:**

- Até 719 px: layout de celular, com no máximo 480 px, centralizado.
- De 720 a 1023 px: coluna central de até 680 px, com a barra de abas embaixo, também centralizada.
- A partir de 1024 px: menu lateral fixo (logo, Hoje ou Criar roteiro, Início, Roteiros, Guia Sol, Sol), sem barra de abas, conteúdo centralizado com até 760 px.
- A partir de 1200 px: 2 colunas, com até 1120 px, em Início, Perfil, Roteiros (lista), Roteiro (dia a dia e mapa lado a lado), Segurança (SOS), Álbum e Créditos e indicações.
- Entrada e cadastro: cartão central de até 480 px, com o fundo areia em volta.

**Critérios de aceite, conferidos em 14/12 no app no ar:**

| Critério | Resultado |
|---|---|
| a) Sem rolagem para os lados em 1024, 1280, 1440 e 1920 px | Passou: 25 telas nas 4 larguras (100 conferências). |
| b) Nada estica além da largura máxima nem aparece deformado | Passou na medição automática das mesmas 100 telas. |
| c) Conteúdo centralizado | Passou: margens iguais dos dois lados da área de conteúdo. |
| d) Menu lateral a partir de 1024 px, sem a barra de baixo | Passou. |
| e) Telas de painel em 2 colunas a partir de 1200 px | Passou nas telas listadas acima. "Compras" e "Histórico" ainda não existem como tela no app (no Perfil, "Compras" aparece como "em breve"). |
| f) Entrada e cadastro em cartão de até 480 px | Passou. |
| g) Mapas e fotos mantêm a proporção | Passou: nenhuma imagem deformada na medição. |
| h) Redimensionar sem recarregar e sem perder o que foi digitado | Passou: de 1280 para 800, 412 e 1920 px, o texto digitado ficou e a página não recarregou. |
| i) Zoom de 200% sem sobreposição | Passou em 1280 e 1920 px: o layout desce para a faixa mais estreita, sem rolagem para os lados. |
| j) Vale para o app instalado pelo navegador | É o mesmo código. Não foi conferido num computador com o app instalado. |

**Pergunta do David: o app das lojas é o mesmo código do app do navegador?** Sim. O app de loja (Android e iPhone) leva dentro dele o mesmo app do navegador. A correção vale para os dois, mas no app de loja só chega com uma versão nova: entra na 1.14 do Android. No iPhone, entra quando houver uma próxima versão. No celular nada muda; o efeito é em tablet e iPad.

## 3. Botões prontos na conversa (RA-SOL-10, TODO-688, TODO-699)

| Critério | Situação |
|---|---|
| a) 3 a 4 botões de entrada pelo contexto | Feito, com a lista do TODO-688. Sem roteiro em andamento: "Criar um roteiro", "O que tem perto de mim?", "Está aberto agora?", "Como está o tempo?". Com roteiro em andamento: "Próxima parada", "Trocar uma parada", "Onde comer perto?", "Como chegar". O contexto usado hoje é só "tem roteiro em andamento ou não"; hora do dia e localização ainda não mudam a lista. |
| b) Até 3 botões depois de cada resposta | Feito. A própria Sol escreve as opções; quando ela faz uma pergunta de poucas respostas, os botões são as respostas. |
| c) O toque envia o texto e conta no limite | Feito. |
| d) Somem ao digitar ou enviar | Feito. |
| e) Botão de tela abre a tela | Feito: "Criar um roteiro" abre Criar roteiro; depois de uma troca de parada aparece "Abrir o roteiro". |
| f) Nenhum botão de pagamento, compra, cancelamento ou SOS | Feito, com filtro no servidor e outro no app. |
| g) Uma linha, lido pelo leitor de tela | Feito: até 24 letras, botão comum. Não foi testado com VoiceOver nem TalkBack num aparelho. |
| h) Botões de resposta rápida no WhatsApp | Pronto e ligado **só para os números da equipe**, para testar antes. O WhatsApp aceita até 3 botões, com até 20 letras cada; a opção mais longa que isso fica de fora. |

**Uma escolha que fiz e o David confirma:** a regra diz "no início da conversa, sem nenhuma mensagem". Como a conversa com a Sol é uma só e nunca mais fica vazia depois do primeiro uso, os botões de entrada aparecem toda vez que a pessoa abre a tela da conversa, até a primeira mensagem daquela visita.

## 4. Formato das respostas e fotos (RA-SOL-12, RA-SOL-09, TODO-698, TODO-701)

- **Formato:** a Sol começa pela resposta direta em uma ou duas frases, depois itens curtos com o nome do lugar em negrito, parágrafos de até 3 linhas e no máximo 5 itens. Lista com mais de 5 itens aparece no app com os 5 primeiros e o botão "Ver mais".
- **"Conferido em":** só aparece quando a Sol de fato buscou a informação naquela hora (busca de lugares). O que ela responde de memória não leva "conferido".
- **Cartões de lugar no app:** cada lugar citado com link de mapa vira um cartão com foto, nome, crédito da foto e "Como chegar". Foto em no máximo 3 lugares por resposta (regra de partida do TODO-698) e só nas respostas das últimas 12 horas.
- **Falta no cartão:** distância e o selo "aberto agora". Hoje o "aberto agora" vem no texto da resposta. Para pôr os dois no cartão é preciso mais uma consulta paga ao Google por lugar; fica para decidir junto com o TODO-698.
- **Custo da foto (TODO-698, parte da Flux):** as fotos da conversa usam o mesmo serviço e o mesmo teto das fotos do roteiro: 150 fotos por dia no total e 60 por pessoa por dia. Achar o lugar e listar as fotos não é cobrado; cada foto entregue é. O preço por foto deve ser lido na tabela do Google no dia da conta. O tempo de resposta não muda: a foto carrega depois do texto. A foto não é guardada, como o Google exige.
- **WhatsApp:** sai o mesmo texto, com negrito e itens. Foto de lugar ainda não é enviada no WhatsApp.
- **Vídeo:** fica para a v2, como no TODO-687.

## 5. Ajuste na conversa replicado no app (RA-SOL-11, TODO-700)

| Ajuste por conversa | Existe hoje? |
|---|---|
| Criar roteiro | Sim, nos dois canais. Aparece no app. |
| Trocar uma parada | Sim, com a Guia. O roteiro no app muda na hora e a Sol mostra "Abrir o roteiro". |
| Tirar ou incluir parada | Não. |
| Mudar data, hora ou cidade do roteiro | Não (a pessoa cria outro roteiro). |
| Marcar item do checklist | Não. |
| Mudar preferência | Não por comando; as preferências vêm do último roteiro. |
| "Desfazer" por 10 minutos | Não. |
| Histórico com a origem "conversa" | Não. |
| Pagamento, compra, cancelamento, SOS, exclusão de conta | A Sol não executa; indica a tela. |

## 6. TODO-686

- **(a) Texto do preço da Guia no WhatsApp:** corrigido. A Sol responde "R$ 9,90 por dia ou R$ 29,90 por 30 dias corridos", igual nos dois canais, e a oferta da Guia termina com "R$ 9,90 por dia ou R$ 29,90 por 30 dias". O texto "R$ 29,90 para toda a viagem" não existe mais. Conferido em 14/12 perguntando à Sol.
- **(b) Guia comprada num canal aparece no outro:** a conta é uma só por número de WhatsApp, então a Guia ativa vale nos dois canais na hora. A compra de verdade nos dois sentidos não foi testada, porque a cobrança está desligada até 31/12. Fica para testar antes de ligar a cobrança.
- **(c) Contas de 13 a 17 anos, o que está no ar:** menor de 13 anos tem a conta apagada na hora e nada fica guardado. De 13 a 17 anos, o cadastro não conclui: a conta fica restrita e só abre a tela de Segurança (SOS e telefones úteis). O fluxo do responsável não existe ainda.

## 7. China continental (3.1) e acessibilidade (3.2)

**China, o que a Flux sabe informar:**

1. **Modelos por função.** Conversa com a Sol e com a Guia: OpenAI (GPT-4.1 mini). Comentário das fotos do álbum: OpenAI (GPT-4o). Áudio para texto: OpenAI (Whisper). Tradutor: OpenAI. Roteiro, busca de lugares em tempo real, sugestões de destino e eventos: Google (Gemini 2.5 Flash). Fotos de lugar: Google Maps. A Sol não gera imagem nem vídeo.
2. **Registro desses modelos na China.** Nas listas oficiais de países atendidos da OpenAI e da API do Gemini, a China continental não aparece. Ou seja, pelos próprios fornecedores, esses dois serviços não são oferecidos lá. Para o público da China seria preciso outro fornecedor, com registro local. Conferir as duas páginas no dia de declarar: <https://developers.openai.com/api/docs/supported-countries> e <https://ai.google.dev/gemini-api/docs/available-regions>.
3. **Onde os dados ficam.** Banco de dados e arquivos: Supabase, na região us-west-1 da AWS (Estados Unidos). Telas do app e site: Vercel. Servidor da Sol: máquina alugada pela Flux (o Abel informa o país pelo painel do provedor). Não há nada hospedado na China, e hospedar lá exige empresa e registro locais.
4. **Registro de IA e registro ICP na China.** A Flux não fez nenhum dos dois. Se conhece quem faça, o Abel responde.

**Acessibilidade do app para iPhone, o que existe de fato:**

| Recurso | Situação real |
|---|---|
| VoiceOver | Os botões e campos têm nome para o leitor de tela, mas o app nunca foi percorrido com o VoiceOver num iPhone. Não declarar ainda. |
| Controle por Voz | Não testado. Não declarar. |
| Texto maior | Não. O app não acompanha o tamanho de texto escolhido no iPhone. |
| Modo escuro | Não. O app só tem o tema claro ("Aparência" está como "em breve" no Perfil). |
| Contraste suficiente | Os pares de cor principais passam de 4,5 para 1 (medidos: de 6,4 a 13,9 para 1). É uma medição das cores, não uma auditoria tela por tela. |
| Redução de movimento | Não. O app não muda as animações quando essa opção está ligada. |

Recomendação: não marcar nenhum recurso na ficha agora. O primeiro passo é um teste do app com VoiceOver e Controle por Voz num iPhone, pelo TestFlight.

## 8. Cartão de Bananeiras sem foto

**Causa:** a foto dos destinos vem do artigo da cidade na Wikipédia. O artigo de Bananeiras só tem bandeira, brasão e mapa, que o app descarta de propósito; sobrava o fundo liso. O mesmo acontecia com Ingá.

**Correção:** quando o artigo não tem foto, o app procura uma foto do lugar no Wikimedia Commons, com as mesmas exigências (foto deitada, licença livre, com crédito). Bananeiras passa a mostrar o centro histórico. Vale no navegador agora e no Android 1.14.

## 9. O que precisa de decisão

1. **Enviar o Android 1.14 (16) ao Google?** Arquivo pronto e assinado: <https://pdrdpzzkxgyiigbclrpj.supabase.co/storage/v1/object/public/app-builds/sol-android-loja-v16.aab>. Para instalar direto num celular e testar: <https://pdrdpzzkxgyiigbclrpj.supabase.co/storage/v1/object/public/app-builds/sol-android-teste-v16.apk> (a assinatura é diferente da versão baixada pela loja; é preciso desinstalar uma antes de instalar a outra).
2. **Botões no WhatsApp para todo mundo:** a equipe testa no próprio WhatsApp e avisa; ligar é uma chave.
3. **Cobrança nos apps de loja depois de 31/12:** a 1.13 que está em análise esconde preço e compra porque o servidor manda. Quando a liberação da Guia acabar, quem está no app de loja fica sem ter como contratar ali. Antes disso é preciso decidir: estender o período grátis nos apps de loja ou entrar com a compra pela loja (Apple e Google).
4. **Prêmio antigo da indicação:** ainda existe no servidor uma regra anterior: quando um amigo indicado paga um roteiro, quem indicou ganha 1 roteiro grátis. A regra do app (RA-IND) não fala disso. Manter ou tirar?
5. **Botões de entrada:** confirmar a escolha descrita no fim da seção 3.

## 10. O que não entrou nesta rodada

Menores (RA-MEN-16 e 17), entrada por e-mail e por rosto (RA-CAD-16 a 22), vídeo nas conversas, conversa por voz (TODO-690, TODO-702), voos (TODO-703), parcerias (TODO-705), o estudo do diferencial (TODO-697) e os itens da seção 5 marcados com "Não". O encarregado de dados na política (D-461) fica com o David, porque as páginas legais só mudam com a liberação dele.
