#!/bin/bash
# Sol para iPhone: prepara, compila e (se você quiser) envia para a App Store.
# Roda só em Mac, com o Xcode instalado. Sempre a partir da pasta do projeto:
#
#   ./scripts/ios/compilar-no-mac.sh              prepara tudo e abre o Xcode
#   ./scripts/ios/compilar-no-mac.sh simulador    compila e abre o app num iPhone simulado (não precisa de conta Apple)
#   ./scripts/ios/compilar-no-mac.sh loja         gera o arquivo assinado para a App Store
#
# Para o modo "loja" é preciso dizer qual é a equipe da conta Apple Developer:
#   EQUIPE_APPLE=ABCDE12345 ./scripts/ios/compilar-no-mac.sh loja
# (o código de 10 letras e números aparece em developer.apple.com/account, em "Membership details", como "Team ID")
#
# Para enviar direto ao TestFlight, sem abrir o Xcode, informe também a chave do App Store Connect
# (appstoreconnect.apple.com > Usuários e acessos > Integrações > Chaves; papel "Gerente do app"):
#   EQUIPE_APPLE=ABCDE12345 CHAVE_ID=XXXXXXXXXX CHAVE_EMISSOR=xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx \
#   CHAVE_ARQUIVO=/caminho/AuthKey_XXXXXXXXXX.p8 ./scripts/ios/compilar-no-mac.sh loja
#
# A chave (.p8) nunca entra no repositório: guarde fora da pasta do projeto.

set -euo pipefail
MODO="${1:-xcode}"
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$RAIZ"
SAIDA="$RAIZ/build/ios"
AREA="ios/App/App.xcworkspace"

dizer() { printf '\n\033[1m%s\033[0m\n' "$*"; }
parar() { printf '\n\033[31mParei: %s\033[0m\n' "$*" >&2; exit 1; }

# ── 1. O que precisa estar instalado ─────────────────────────────────────────
[ "$(uname)" = "Darwin" ] || parar "este script só roda em Mac (aqui é $(uname))."
command -v xcodebuild >/dev/null || parar "instale o Xcode pela App Store e abra uma vez para aceitar a licença."
xcodebuild -version >/dev/null 2>&1 || parar "o Xcode está instalado mas não foi aberto. Abra o Xcode uma vez, aceite a licença e rode: sudo xcode-select -s /Applications/Xcode.app"
command -v node >/dev/null || parar "falta o Node.js. Instale a versão LTS em https://nodejs.org e rode de novo."
NODE_MAIOR="$(node -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAIOR" -ge 20 ] || parar "o Node.js instalado é antigo ($(node -v)). Instale a versão 20 ou mais nova."
if ! command -v pod >/dev/null; then
  dizer "Instalando o CocoaPods (o Mac pode pedir a sua senha)..."
  if command -v brew >/dev/null; then brew install cocoapods; else sudo gem install cocoapods; fi
fi
dizer "Xcode: $(xcodebuild -version | head -1) · Node: $(node -v) · CocoaPods: $(pod --version)"

# ── 2. Monta o app (a mesma base do site e do Android) e leva para o projeto do iPhone ──
dizer "1/3 Instalando as bibliotecas..."
npm ci --no-audit --no-fund
dizer "2/3 Montando o app..."
npm run build
dizer "3/3 Levando para o projeto do iPhone..."
npx cap sync ios

VERSAO="$(sed -n 's/.*MARKETING_VERSION = \([^;]*\);.*/\1/p' ios/App/App.xcodeproj/project.pbxproj | head -1)"
NUMERO="$(sed -n 's/.*CURRENT_PROJECT_VERSION = \([^;]*\);.*/\1/p' ios/App/App.xcodeproj/project.pbxproj | head -1)"
dizer "Sol para iPhone, versão $VERSAO (número $NUMERO)"

# ── 3. Conforme o modo ───────────────────────────────────────────────────────
case "$MODO" in
  xcode)
    open "$AREA"
    cat <<'FIM'

Pronto. O Xcode abriu com o projeto. Para enviar à App Store por ele:
  1. Clique em "App" (ícone azul, no alto da coluna da esquerda) > aba "Signing & Capabilities".
  2. Em "Team", escolha a conta Apple Developer. Deixe "Automatically manage signing" marcado.
  3. No alto da janela, onde aparece o nome de um aparelho, escolha "Any iOS Device (arm64)".
  4. Menu Product > Archive. Espere terminar (alguns minutos).
  5. Na janela que abre: "Distribute App" > "App Store Connect" > "Upload".
O app aparece no App Store Connect, em TestFlight, uns 15 minutos depois.
FIM
    ;;

  simulador)
    dizer "Compilando para o simulador (não precisa de conta Apple)..."
    xcodebuild -workspace "$AREA" -scheme App -configuration Debug -sdk iphonesimulator \
      -destination 'generic/platform=iOS Simulator' -derivedDataPath "$SAIDA/simulador" \
      CODE_SIGNING_ALLOWED=NO build | tail -3
    APP="$SAIDA/simulador/Build/Products/Debug-iphonesimulator/App.app"
    [ -d "$APP" ] || parar "a compilação não gerou o app. Role para cima e veja a primeira linha com 'error:'."
    APARELHO="$(xcrun simctl list devices available | grep -E '^ +iPhone' | head -1 | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')"
    [ -n "$APARELHO" ] || parar "não achei nenhum iPhone simulado. Abra o Xcode > Settings > Components e baixe um iOS."
    xcrun simctl boot "$APARELHO" 2>/dev/null || true
    open -a Simulator
    xcrun simctl install "$APARELHO" "$APP"
    xcrun simctl launch "$APARELHO" br.com.tripsol.sol
    dizer "O app abriu no iPhone simulado. Compilou sem erro."
    ;;

  loja)
    [ -n "${EQUIPE_APPLE:-}" ] || parar "informe a equipe da conta Apple: EQUIPE_APPLE=ABCDE12345 ./scripts/ios/compilar-no-mac.sh loja"
    CHAVE=()
    if [ -n "${CHAVE_ID:-}" ] && [ -n "${CHAVE_EMISSOR:-}" ] && [ -n "${CHAVE_ARQUIVO:-}" ]; then
      [ -f "$CHAVE_ARQUIVO" ] || parar "não achei o arquivo da chave em $CHAVE_ARQUIVO"
      CHAVE=(-authenticationKeyPath "$CHAVE_ARQUIVO" -authenticationKeyID "$CHAVE_ID" -authenticationKeyIssuerID "$CHAVE_EMISSOR")
      DESTINO="upload"
    else
      DESTINO="export"
    fi
    rm -rf "$SAIDA/Sol.xcarchive" "$SAIDA/loja"
    dizer "Compilando a versão da loja (alguns minutos)..."
    xcodebuild -workspace "$AREA" -scheme App -configuration Release \
      -destination 'generic/platform=iOS' -archivePath "$SAIDA/Sol.xcarchive" \
      DEVELOPMENT_TEAM="$EQUIPE_APPLE" CODE_SIGN_STYLE=Automatic \
      -allowProvisioningUpdates ${CHAVE[@]+"${CHAVE[@]}"} archive | tail -3
    [ -d "$SAIDA/Sol.xcarchive" ] || parar "a compilação não gerou o arquivo. Role para cima e veja a primeira linha com 'error:'."

    OPCOES="$SAIDA/ExportOptions.plist"
    sed -e "s/__EQUIPE__/$EQUIPE_APPLE/" -e "s/__DESTINO__/$DESTINO/" scripts/ios/ExportOptions.plist > "$OPCOES"
    dizer "$([ "$DESTINO" = upload ] && echo 'Enviando para o App Store Connect...' || echo 'Gerando o arquivo .ipa...')"
    xcodebuild -exportArchive -archivePath "$SAIDA/Sol.xcarchive" -exportOptionsPlist "$OPCOES" \
      -exportPath "$SAIDA/loja" -allowProvisioningUpdates ${CHAVE[@]+"${CHAVE[@]}"} | tail -3
    if [ "$DESTINO" = upload ]; then
      dizer "Enviado. Em uns 15 minutos a versão $VERSAO ($NUMERO) aparece em App Store Connect > TestFlight."
    else
      dizer "Arquivo pronto em: $SAIDA/loja"
      echo "Para enviar: abra o app Transporter (grátis na App Store do Mac), arraste o arquivo .ipa e clique em Entregar."
    fi
    ;;

  *) parar "modo desconhecido: $MODO. Use sem nada, 'simulador' ou 'loja'." ;;
esac
