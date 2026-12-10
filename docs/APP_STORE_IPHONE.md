# Sol para iPhone: o que está pronto e como enviar para a App Store

Atualizado em 10/12/2026. Versão do app: **1.11 (número 13)**, a mesma do Android.

Este guia cobre a parte técnica (compilar e enviar). Os textos da loja, as respostas de privacidade, a classificação etária e as regras de compra já estão no guia do David, `01_Sol_v1/04_Lojas/Sol_Publicacao_nas_Lojas` (seções 5, 7, 8.1, 9, 10 e 11). Aqui eu só aponto onde o app de hoje difere do que aquele guia prevê.

## 1. Situação em uma frase

O projeto do iPhone está montado e atualizado, mas **ainda não foi compilado nenhuma vez**: compilar app de iPhone só é possível em um Mac, e o servidor onde a Sol é desenvolvida é Linux. O primeiro passo é rodar a compilação de teste da seção 2 (cinco minutos, não precisa de conta Apple). Se aparecer erro, mande a mensagem de erro que eu corrijo.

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

O GitHub empresta máquinas Mac para compilar, e para repositório público é grátis. O roteiro está pronto em `scripts/ios/github-fluxo-ios.yml`, mas **está desligado**: para ligar, o arquivo precisa ficar em `.github/workflows/ios.yml`, e o acesso ao GitHub usado para publicar o código não tem a permissão para isso (permissão "workflow").

Para ligar, uma das duas:

- **Pelo site (mais simples):** no GitHub, abrir o repositório `iaturismo` > "Add file" > "Create new file", dar o nome `.github/workflows/ios.yml`, colar o conteúdo de `scripts/ios/github-fluxo-ios.yml` e salvar.
- **Pelo servidor:** o Abel roda `gh auth refresh -h github.com -s workflow` na conta AbelFluxIA e confirma o código no navegador. Depois disso eu mesmo ligo.

Ligado, ele faz duas coisas:

1. A cada mudança no app, compila para o iPhone simulado e guarda duas fotos da tela (aba "Actions" do repositório). Não precisa de conta Apple.
2. Quando alguém aperta "Run workflow" e marca "enviar", assina e manda a versão para o TestFlight. Para isso o repositório precisa de quatro segredos (Settings > Secrets and variables > Actions): `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID` e `ASC_KEY_P8` (o conteúdo do arquivo `.p8`). Quem cadastra é o dono da conta Apple; os valores não passam por conversa nem por documento.

## 4. O que já está pronto no projeto

| Item | Como ficou |
|---|---|
| Identificador | `br.com.tripsol.sol` (o mesmo do Android; TODO-102) |
| Nome na tela do celular | Sol |
| Versão | 1.11 (13) |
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
- A conta de demonstração tem um roteiro de João Pessoa de 06 a 12/12/2026. **Se o envio for depois de 12/12, me avise antes**, para eu refazer o roteiro com datas atuais; senão o revisor encontra uma viagem encerrada.

### Imagens da loja

Sete telas reais do app, no tamanho que a Apple pede para iPhone de 6,7" (1290 × 2796), sem transparência: início, roteiro dia a dia, mapa, criar roteiro, segurança, fontes oficiais e tradutor. Para baixar: <https://pdrdpzzkxgyiigbclrpj.supabase.co/storage/v1/object/public/app-builds/sol-iphone-fotos-loja.zip>. Foram tiradas do app pelo navegador, com a moldura de um iPhone; quando o app compilar, vale trocar por capturas do simulador se alguma ficar diferente.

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

1. **Nunca compilou.** O código do iPhone foi escrito e conferido à mão, sem Mac. A primeira compilação pode apontar erro; é rápido de corrigir, mas só dá para saber rodando.
2. **Compras** (tabela acima). É o item que mais recusa app na Apple.
3. **Localização com o app fechado.** A Apple pede justificativa. O texto de permissão e as notas para a revisão precisam dizer o mesmo que o app diz na tela de aceite.
4. **Tela de abertura.** Pode haver um pequeno salto entre a tela de abertura e o app (a tela de abertura ocupa a tela toda; o app respeita a área do relógio). É estético; ajusto depois de ver no simulador.
5. **Conta Apple.** Sem a conta de desenvolvedor aprovada (seção 5.1 do guia de lojas) dá para compilar e testar no simulador, mas não para enviar.

## 8. Quem faz o quê

| Quem | O quê |
|---|---|
| Quem estiver com o Mac | Rodar `./scripts/ios/compilar-no-mac.sh simulador` e mandar o resultado |
| Abel | Ligar a compilação no GitHub (seção 3), se preferir não depender do Mac; informar o Team ID |
| David | Conta Apple e App Store Connect; decisões da seção 6; nada vai para revisão sem o "sim" dele |
| Flux (eu) | Corrigir o que a compilação apontar; refazer o roteiro de demonstração; trocar as imagens se precisar |
