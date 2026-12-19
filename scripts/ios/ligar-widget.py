#!/usr/bin/env python3
"""Liga a extensão de widget (ios/App/SolWidget) ao projeto do Xcode, sem precisar abrir o Xcode.

Uso: python3 scripts/ios/ligar-widget.py      (rodar na raiz do repositório; pode repetir: se já está ligado, não muda nada)

O que entra no projeto:
- o alvo "SolWidgetExtension" (extensão do WidgetKit) com os arquivos .swift da pasta ios/App/SolWidget;
- a extensão embutida no app (fase "Embed Foundation Extensions") e a dependência do app para ela;
- os arquivos novos do app (plugin do widget e tela que registra o plugin);
- os arquivos de permissão (grupo de apps) dos dois alvos.
"""
import os, re, sys

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'ios', 'App')
PROJ = os.path.join(RAIZ, 'App.xcodeproj', 'project.pbxproj')
ALVO = 'SolWidgetExtension'
PASTA = 'SolWidget'
ID_DO_PACOTE = 'br.com.tripsol.sol.widget'
DO_APP = ['SolWidgetPlugin.swift', 'SolPonteViewController.swift']  # ficam em ios/App/App

s = open(PROJ, encoding='utf-8').read()
if ALVO in s:
    print('O widget já está ligado ao projeto: nada a fazer.')
    sys.exit(0)

fontes = sorted(f for f in os.listdir(os.path.join(RAIZ, PASTA)) if f.endswith('.swift'))
assert fontes, 'não achei os .swift do widget'
for f in DO_APP:
    assert os.path.exists(os.path.join(RAIZ, 'App', f)), f'falta ios/App/App/{f}'
for f in ('Info.plist', 'SolWidget.entitlements'):
    assert os.path.exists(os.path.join(RAIZ, PASTA, f)), f'falta ios/App/{PASTA}/{f}'
assert os.path.exists(os.path.join(RAIZ, 'App', 'App.entitlements')), 'falta ios/App/App/App.entitlements'
for pasta in ('App', PASTA):
    assert os.path.exists(os.path.join(RAIZ, pasta, 'PrivacyInfo.xcprivacy')), f'falta ios/App/{pasta}/PrivacyInfo.xcprivacy'

n = [0]
def novo():
    n[0] += 1
    return '5D01A7E5%016X' % n[0]

versao = re.search(r'MARKETING_VERSION = ([^;]+);', s).group(1)
numero = re.search(r'CURRENT_PROJECT_VERSION = ([^;]+);', s).group(1)

ID = {k: novo() for k in ('priv_app', 'priv_app_b', 'priv_widget', 'priv_widget_b', 'produto', 'grupo', 'plist', 'perm_widget', 'perm_app', 'alvo', 'fontes', 'frameworks', 'recursos',
                          'embutir', 'embutir_arquivo', 'proxy', 'dependencia', 'lista', 'debug', 'release')}
ref = {f: novo() for f in fontes + DO_APP}
build = {f: novo() for f in fontes + DO_APP}

def depois(marca, texto):
    global s
    assert marca in s, marca
    s = s.replace(marca, marca + texto, 1)

def antes(marca, texto):
    global s
    assert marca in s, marca
    s = s.replace(marca, texto + marca, 1)

# ── arquivos ──
antes('/* End PBXBuildFile section */', ''.join(
    f'\t\t{build[f]} /* {f} in Sources */ = {{isa = PBXBuildFile; fileRef = {ref[f]} /* {f} */; }};\n' for f in fontes + DO_APP) +
    f'\t\t{ID["priv_app_b"]} /* PrivacyInfo.xcprivacy in Resources */ = {{isa = PBXBuildFile; fileRef = {ID["priv_app"]} /* PrivacyInfo.xcprivacy */; }};\n'
    f'\t\t{ID["priv_widget_b"]} /* PrivacyInfo.xcprivacy in Resources */ = {{isa = PBXBuildFile; fileRef = {ID["priv_widget"]} /* PrivacyInfo.xcprivacy */; }};\n'
    f'\t\t{ID["embutir_arquivo"]} /* {ALVO}.appex in Embed Foundation Extensions */ = {{isa = PBXBuildFile; fileRef = {ID["produto"]} /* {ALVO}.appex */; settings = {{ATTRIBUTES = (RemoveHeadersOnCopy, ); }}; }};\n')
antes('/* End PBXFileReference section */', ''.join(
    f'\t\t{ref[f]} /* {f} */ = {{isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = {f}; sourceTree = "<group>"; }};\n' for f in fontes + DO_APP) +
    f'\t\t{ID["produto"]} /* {ALVO}.appex */ = {{isa = PBXFileReference; explicitFileType = "wrapper.app-extension"; includeInIndex = 0; path = {ALVO}.appex; sourceTree = BUILT_PRODUCTS_DIR; }};\n'
    f'\t\t{ID["priv_app"]} /* PrivacyInfo.xcprivacy */ = {{isa = PBXFileReference; lastKnownFileType = text.xml; path = PrivacyInfo.xcprivacy; sourceTree = "<group>"; }};\n'
    f'\t\t{ID["priv_widget"]} /* PrivacyInfo.xcprivacy */ = {{isa = PBXFileReference; lastKnownFileType = text.xml; path = PrivacyInfo.xcprivacy; sourceTree = "<group>"; }};\n'
    f'\t\t{ID["plist"]} /* Info.plist */ = {{isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = Info.plist; sourceTree = "<group>"; }};\n'
    f'\t\t{ID["perm_widget"]} /* SolWidget.entitlements */ = {{isa = PBXFileReference; lastKnownFileType = text.plist.entitlements; path = SolWidget.entitlements; sourceTree = "<group>"; }};\n'
    f'\t\t{ID["perm_app"]} /* App.entitlements */ = {{isa = PBXFileReference; lastKnownFileType = text.plist.entitlements; path = App.entitlements; sourceTree = "<group>"; }};\n')

# ── fases ──
antes('/* Begin PBXFrameworksBuildPhase section */', f'''/* Begin PBXContainerItemProxy section */
		{ID["proxy"]} /* PBXContainerItemProxy */ = {{
			isa = PBXContainerItemProxy;
			containerPortal = 504EC2FC1FED79650016851F /* Project object */;
			proxyType = 1;
			remoteGlobalIDString = {ID["alvo"]};
			remoteInfo = {ALVO};
		}};
/* End PBXContainerItemProxy section */

/* Begin PBXCopyFilesBuildPhase section */
		{ID["embutir"]} /* Embed Foundation Extensions */ = {{
			isa = PBXCopyFilesBuildPhase;
			buildActionMask = 2147483647;
			dstPath = "";
			dstSubfolderSpec = 13;
			files = (
				{ID["embutir_arquivo"]} /* {ALVO}.appex in Embed Foundation Extensions */,
			);
			name = "Embed Foundation Extensions";
			runOnlyForDeploymentPostprocessing = 0;
		}};
/* End PBXCopyFilesBuildPhase section */

''')
antes('/* End PBXFrameworksBuildPhase section */', f'''		{ID["frameworks"]} /* Frameworks */ = {{
			isa = PBXFrameworksBuildPhase;
			buildActionMask = 2147483647;
			files = (
			);
			runOnlyForDeploymentPostprocessing = 0;
		}};
''')
antes('/* End PBXResourcesBuildPhase section */', f'''		{ID["recursos"]} /* Resources */ = {{
			isa = PBXResourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
				{ID["priv_widget_b"]} /* PrivacyInfo.xcprivacy in Resources */,
			);
			runOnlyForDeploymentPostprocessing = 0;
		}};
''')
antes('/* End PBXSourcesBuildPhase section */', f'''		{ID["fontes"]} /* Sources */ = {{
			isa = PBXSourcesBuildPhase;
			buildActionMask = 2147483647;
			files = (
''' + ''.join(f'\t\t\t\t{build[f]} /* {f} in Sources */,\n' for f in fontes) + '''			);
			runOnlyForDeploymentPostprocessing = 0;
		};
''')
depois('\t\t\t\t2FAD9763203C412B000D30F8 /* config.xml in Resources */,\n', f'\t\t\t\t{ID["priv_app_b"]} /* PrivacyInfo.xcprivacy in Resources */,\n')
depois('\t\t\t\t504EC3081FED79650016851F /* AppDelegate.swift in Sources */,\n',
       ''.join(f'\t\t\t\t{build[f]} /* {f} in Sources */,\n' for f in DO_APP))

# ── grupos ──
depois('\t\t\t\t504EC3071FED79650016851F /* AppDelegate.swift */,\n',
       ''.join(f'\t\t\t\t{ref[f]} /* {f} */,\n' for f in DO_APP) + f'\t\t\t\t{ID["perm_app"]} /* App.entitlements */,\n\t\t\t\t{ID["priv_app"]} /* PrivacyInfo.xcprivacy */,\n')
depois('\t\t\t\t504EC3061FED79650016851F /* App */,\n', f'\t\t\t\t{ID["grupo"]} /* {PASTA} */,\n')
depois('\t\t\t\t504EC3041FED79650016851F /* App.app */,\n', f'\t\t\t\t{ID["produto"]} /* {ALVO}.appex */,\n')
antes('/* End PBXGroup section */', f'''		{ID["grupo"]} /* {PASTA} */ = {{
			isa = PBXGroup;
			children = (
''' + ''.join(f'\t\t\t\t{ref[f]} /* {f} */,\n' for f in fontes) + f'''				{ID["plist"]} /* Info.plist */,
				{ID["perm_widget"]} /* SolWidget.entitlements */,
				{ID["priv_widget"]} /* PrivacyInfo.xcprivacy */,
			);
			path = {PASTA};
			sourceTree = "<group>";
		}};
''')

# ── alvo ──
# antes da fase de script do CocoaPods: depois dela o Xcode acusa "ciclo" na compilação
antes('\t\t\t\t9592DBEFFC6D2A0C8D5DEB22 /* [CP] Embed Pods Frameworks */,\n', f'\t\t\t\t{ID["embutir"]} /* Embed Foundation Extensions */,\n')
s = s.replace('''			dependencies = (
			);
			name = App;''', f'''			dependencies = (
				{ID["dependencia"]} /* PBXTargetDependency */,
			);
			name = App;''', 1)
assert ID["dependencia"] in s
antes('/* End PBXNativeTarget section */', f'''		{ID["alvo"]} /* {ALVO} */ = {{
			isa = PBXNativeTarget;
			buildConfigurationList = {ID["lista"]} /* Build configuration list for PBXNativeTarget "{ALVO}" */;
			buildPhases = (
				{ID["fontes"]} /* Sources */,
				{ID["frameworks"]} /* Frameworks */,
				{ID["recursos"]} /* Resources */,
			);
			buildRules = (
			);
			dependencies = (
			);
			name = {ALVO};
			productName = {ALVO};
			productReference = {ID["produto"]} /* {ALVO}.appex */;
			productType = "com.apple.product-type.app-extension";
		}};
''')
s = s.replace('\t\t\t\t504EC3031FED79650016851F /* App */,\n\t\t\t);\n\t\t};\n/* End PBXProject section */',
              f'\t\t\t\t504EC3031FED79650016851F /* App */,\n\t\t\t\t{ID["alvo"]} /* {ALVO} */,\n\t\t\t);\n\t\t}};\n/* End PBXProject section */', 1)
depois('''						ProvisioningStyle = Automatic;
					};
''', f'''					{ID["alvo"]} = {{
						CreatedOnToolsVersion = 15.0;
						ProvisioningStyle = Automatic;
					}};
''')
antes('/* Begin PBXVariantGroup section */', f'''/* Begin PBXTargetDependency section */
		{ID["dependencia"]} /* PBXTargetDependency */ = {{
			isa = PBXTargetDependency;
			target = {ID["alvo"]} /* {ALVO} */;
			targetProxy = {ID["proxy"]} /* PBXContainerItemProxy */;
		}};
/* End PBXTargetDependency section */

''')

# ── configurações ──
def config(nome, extra):
    return f'''		{ID[nome.lower()]} /* {nome} */ = {{
			isa = XCBuildConfiguration;
			buildSettings = {{
				APPLICATION_EXTENSION_API_ONLY = YES;
				CODE_SIGN_ENTITLEMENTS = {PASTA}/SolWidget.entitlements;
				CODE_SIGN_STYLE = Automatic;
				CURRENT_PROJECT_VERSION = {numero};
				GENERATE_INFOPLIST_FILE = NO;
				INFOPLIST_FILE = {PASTA}/Info.plist;
				IPHONEOS_DEPLOYMENT_TARGET = 15.0;
				LD_RUNPATH_SEARCH_PATHS = "$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks";
				MARKETING_VERSION = {versao};
				PRODUCT_BUNDLE_IDENTIFIER = {ID_DO_PACOTE};
				PRODUCT_NAME = "$(TARGET_NAME)";
				SKIP_INSTALL = YES;
{extra}				SWIFT_VERSION = 5.0;
				TARGETED_DEVICE_FAMILY = 1;
			}};
			name = {nome};
		}};
'''
antes('/* End XCBuildConfiguration section */',
      config('Debug', '\t\t\t\tSWIFT_ACTIVE_COMPILATION_CONDITIONS = DEBUG;\n') + config('Release', ''))
antes('/* End XCConfigurationList section */', f'''		{ID["lista"]} /* Build configuration list for PBXNativeTarget "{ALVO}" */ = {{
			isa = XCConfigurationList;
			buildConfigurations = (
				{ID["debug"]} /* Debug */,
				{ID["release"]} /* Release */,
			);
			defaultConfigurationIsVisible = 0;
			defaultConfigurationName = Release;
		}};
''')
# permissões do app (grupo de apps), nas duas configurações do alvo App
antes_n = s.count('\t\t\t\tASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;\n')
assert antes_n == 2, antes_n
s = s.replace('\t\t\t\tASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;\n',
              '\t\t\t\tASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;\n\t\t\t\tCODE_SIGN_ENTITLEMENTS = App/App.entitlements;\n')

open(PROJ, 'w', encoding='utf-8').write(s)
print(f'Widget ligado: {len(fontes)} arquivos na extensão, {len(DO_APP)} no app.')
