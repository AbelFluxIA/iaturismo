# Sol para iPhone: o que está pronto e como enviar para a App Store

Atualizado em 19/12/2026. Versão do projeto: **1.17 (número 19)**, a mesma do Android. Na App Store está a 1.13 (15). A 1.15 (17) foi enviada ao TestFlight em 19/12 (não enviada para revisão).

**19/12/2026: versão 1.17 (19) preparada.** É a 1.16 com os lembretes da viagem no celular (notificações agendadas no próprio iPhone; a permissão é pedida só quando a pessoa toca em "Ligar avisos"). Não muda nada na ficha da loja nem pede capacidade nova na conta da Apple.

**19/12/2026: versão 1.16 (18).** É a 1.15 com a V2 aberta para todas as contas (diário da viagem, importar de vídeo ou link, criadores) e o botão "Denunciar" nas páginas públicas. Detalhes em `REGRAS_STATUS.md`, seção "V2 liberada para todas as contas".

**19/12/2026: versão 1.15 (17) preparada.** Corrige a tela que ficava ampliada e cortada no iPhone (ao tocar num campo de texto), deixa o aviso de app privado e as fontes oficiais à vista e troca os textos apontados pelo David em 16/12. O envio para análise da Apple é do David; na mesma edição da ficha vale aplicar o texto das fontes oficiais (TODO-707).

**16/12/2026: a versão 1.13 está publicada na App Store** (a Apple registra a publicação em 13/12/2026): <https://apps.apple.com/br/app/sol-sua-viagem-inteligente/id6842696589>. Conferido na consulta pública da Apple. O que vem abaixo descreve o caminho até aqui.

Este guia cobre a parte técnica (compilar e enviar). Os textos da loja, as respostas de privacidade, a classificação etária e as regras de compra já estão no guia do David, `01_Sol_v1/04_Lojas/Sol_Publicacao_nas_Lojas` (seções 5, 7, 8.1, 9, 10 e 11). Aqui eu só aponto onde o app de hoje difere do que aquele guia prevê.

## 1. Situação em uma frase

A versão 1.13 (15) **foi enviada ao TestFlight em 12/12/2026** e a Apple aceitou o arquivo. O envio saiu das máquinas Mac do GitHub (Xcode 26.6), que também compilam o app e o abrem num iPhone simulado a cada mudança. Isso não é envio para revisão: é só a versão disponível para a equipe testar.

O que ainda não foi feito: usar o app por dentro num iPhone (entrar, criar roteiro, localização com o app fechado), agora possível pelo TestFlight, e o cadastro da página da loja (seção 5).

## 2. No Mac: três comandos

É preciso ter o **Xcode** instalado (App Store do Mac, grátis) e aberto uma vez, e o **Node.js** versão 20 ou mais nova (nodejs.org).

Baixe o projeto (`git clone https://github.com/AbelFluxIA/iaturismo.git`), abra o Terminal na pasta dele e use:

| Para quê | Comando |
|---|---|
| **Testar se compila** e ver o app num iPhone simulado. Não precisa de conta Apple. Comece por aqui. | `./scripts/ios/compilar-no-mac.sh simulador` |
| Abrir o projeto no Xcode, com o passo a passo de envio escrito na tela | `./scripts/ios/compilar-no-mac.sh` |
| Gerar a versão assinada da loja | `EQUIPE_APPLE=XXXXXXXXXX ./scripts/ios/compilar-no-mac.sh loja` |

O `EQUIPE_APPLE` é o "Team ID" da conta Apple Developer (10 letras e números, em developer.apple.com/account, "Membership details").

Para o comando `loja` enviar direto ao TestFlight, sem abrir o Xcode, informe também a chave do App Store Connect (as instruções estão no começo do próprio script). **A chave é um arquivo `.p8` e nunca entra neste repositório**, que é público.

Sem a chave, o comando deixa um arquivo `.ipa` em `build/ios/loja/`. Para enviar, abra o app Transporter (grátis na App Store do Mac), arraste o arquivo e clique em Entregar.

## 3. Sem Mac: compilar nas máquinas do GitHub

O GitHub empresta máquinas Mac para compilar, e para repositório público é grátis. **Está ligado desde 10/12/2026** (`.github/workflows/ios.yml`). O resultado aparece na aba "Actions" do repositório, com o nome "iPhone".

Ele faz duas coisas:

1. A cada mudança no app, compila para o iPhone simulado, abre o app e guarda duas fotos da tela e o registro da compilação. Não precisa de conta Apple.
2. Quando alguém aperta "Run workflow" e marca "enviar", assina e manda a versão para o TestFlight. Para isso o repositório precisa de quatro segredos (Settings > Secrets and variables > Actions): `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID` e `ASC_KEY_P8` (o conteúdo do arquivo `.p8`). Quem cadastra é o dono da conta Apple; os valores não passam por conversa nem por documento. **Os quatro estão cadastrados desde 12/12/2026.**

Para enviar uma versão nova, sem depender de ninguém da Flux: aba "Actions" > "iPhone" > "Run workflow" > marcar "Enviar esta versão para o TestFlight" > "Run workflow". Leva uns 20 minutos. Antes, o número da versão precisa ter subido no projeto, porque a Apple recusa número repetido.

O que o primeiro envio ensinou (já resolvido no processo):

- A Apple só recebe app montado com o Xcode 26 ou mais novo; por isso a máquina usada é a `macos-26`. **A partir de abril de 2027** ela vai exigir o Xcode 27 e que o app peça no mínimo o iOS 15 (hoje o projeto pede o iOS 14). É uma troca pequena, a fazer antes dessa data.
- O pacote é montado sem assinatura e recebe a assinatura de loja só na hora do envio. Assim não é preciso cadastrar nenhum iPhone na conta da Apple.
- O texto da chave `.p8` é conferido e arrumado antes do uso (`scripts/ios/arrumar-chave.py`); se estiver errado, o registro diz o motivo sem mostrar o conteúdo.
- Se o repositório virar privado, a compilação deixa de ser grátis sem limite: passa a gastar a cota mensal da conta. Nesse caso, mudar para compilar só quando alguém apertar o botão.

## 4. O que já está pronto no projeto

| Item | Como ficou |
|---|---|
| Identificador | `br.com.tripsol.sol` (o mesmo do Android; TODO-102) |
| Nome na tela do celular | Sol |
| Versão | 1.13 (15) |
| Aparelhos | Só iPhone, só em pé (TODO-103) |
| Idioma | Português (Brasil) |
| Ícone | 1024 × 1024, sem transparência |
| Tela de abertura | Fundo creme com a marca da Sol |
| Topo e rodapé da tela | O app respeita a área do relógio e a barra de baixo do iPhone |
| Criptografia | `ITSAppUsesNonExemptEncryption = NO` já marcado (seção 5.2, item 8, do guia de lojas) |
| Permissões | Localização (durante o uso e sempre), câmera, microfone e fotos, com texto em português |
| Localização com o app fechado | Ligada no projeto (modo "location"), só nos dias de viagem e com aceite, como no Android |
| Textos do app | Onde o Android diz "Permitir o tempo todo", o iPhone diz "Permitir Durante o Uso do App" e depois "Mudar para Permitir Sempre" |
| Servidor | Já aceita os pedidos vindos do app de iPhone |

## 5. Cadastro no App Store Connect

Seguir a seção 5.2 do guia de lojas. O que o projeto exige que bata:

- Identificador `br.com.tripsol.sol`, com o recurso de **localização em segundo plano**. Os recursos de notificações e de compras dentro do app só devem ser marcados quando o app tiver essas funções (ver seção 7).
- Só iPhone. Só Brasil (TODO-100).
- Nome, subtítulo, texto promocional, palavras-chave e descrição: seção 7 do guia de lojas.
- Privacidade do app: seção 8.1 do guia de lojas. **David precisa conferir a tabela contra o app de hoje**: a versão atual não cobra nada (sem dados de pagamento nem histórico de compras enquanto tudo está liberado) e não tem as contas de menores.
- **Notas para a revisão:** usar o mesmo número e o mesmo código de demonstração entregues para o Google Play (seção 7.3 de `GOOGLE_PLAY_RESPOSTAS_DA_FLUX.md`). O código não fica neste repositório. Explicar que a entrada é por código, onde fica "Excluir minha conta" (Perfil) e que a localização com o app fechado só liga com aceite, em dias de viagem.
- A conta de demonstração tem um roteiro de João Pessoa de **10 a 16/12/2026** (refeito em 10/12). **Se a revisão puder passar de 16/12, me avise antes**, para eu refazer o roteiro com datas atuais; senão o revisor encontra uma viagem encerrada.

### Imagens da loja

Oito telas reais do app, no tamanho que a Apple pede para iPhone de 6,7" (1290 × 2796), sem transparência: início, roteiro dia a dia, mapa, criar roteiro, segurança, fontes oficiais, para onde ir e previsão do tempo. Refeitas em 10/12 (TODO-646, 647 e 648 do David): sem o convite de "Adicionar à Tela de Início", sem os cartões "em breve" e com "7 dias". Para baixar: <https://pdrdpzzkxgyiigbclrpj.supabase.co/storage/v1/object/public/app-builds/sol-iphone-fotos-loja-v3.zip>.

Não entraram as telas de conversa (Guia Sol e Sol): o histórico da conta de demonstração mostra o preço da Guia, e imagem de loja não deve mostrar preço de compra feita fora da Apple.

## 6. Onde o app de hoje difere do guia de lojas

| Tema | O guia prevê | O app hoje | O que fazer |
|---|---|---|---|
| Compras (seção 11) | No iPhone, Pix pela AbacatePay **sempre junto** da compra pela Apple | Não existe compra pela Apple. Enquanto roteiros e Guia estão liberados (até 31/12/2026), nenhuma tela de compra aparece | **Decisão do David antes de 31/12**: ou a liberação continua no iPhone, ou a compra pela Apple precisa ser construída antes de a cobrança voltar |
| Preço na conversa | Mesmo tema | A Sol ainda pode citar o preço da Guia numa resposta da conversa | Risco de recusa (Apple 3.1.1). Sugestão: no app de iPhone, a Sol não cita preço enquanto não houver compra pela Apple. Aguardo o David |
| Textos de permissão (seção 10) | Textos escritos antes da regra de localização da viagem | Os textos do app falam do uso atual: avisos, sugestões e estatísticas anônimas, só com aceite | David confere qual texto vale |
| Notificações | Recurso de notificações no identificador | No app, os avisos aparecem no Início com o app aberto. Aviso com o app fechado ainda não existe (nem no Android) | Não marcar o recurso agora |
| SOS por SMS (TODO-104) | Mensagem pronta com um toque | Como no guia | Nada |

## 7. Riscos conhecidos

1. **Ainda não foi usado num iPhone de verdade.** Compila e abre no simulador, mas ninguém percorreu o app por dentro no iPhone. O teste pelo TestFlight, com a equipe, vem antes de mandar para revisão (seção 5.3 do guia de lojas).
2. **Compras** (tabela acima). É o item que mais recusa app na Apple.
3. **Localização com o app fechado.** A Apple pede justificativa. O texto de permissão e as notas para a revisão precisam dizer o mesmo que o app diz na tela de aceite.
4. **Tela de abertura.** Pode haver um pequeno salto entre a tela de abertura e o app (a tela de abertura ocupa a tela toda; o app respeita a área do relógio). É estético; ajusto depois de ver no simulador.
5. **Conta Apple.** Resolvido em 12/12/2026: a conta do Instituto Agilizar está ativa e o envio ao TestFlight funciona.

## 8. Quem faz o quê

| Quem | O quê |
|---|---|
| Quem estiver com o Mac | Rodar `./scripts/ios/compilar-no-mac.sh simulador` e mandar o resultado |
| Abel | Apertar o botão de envio no GitHub quando houver versão nova (seção 3) |
| David | Conta Apple e App Store Connect; decisões da seção 6; nada vai para revisão sem o "sim" dele |
| Flux (eu) | Corrigir o que a compilação apontar; refazer o roteiro de demonstração; trocar as imagens se precisar |
