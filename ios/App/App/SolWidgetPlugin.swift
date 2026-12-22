import Foundation
import UIKit
import Capacitor
import WidgetKit

// Ponte entre o app e os widgets da Sol na tela inicial do iPhone (lado do app: src/lib/widget.ts).
// Mesmo nome e mesmos pedidos do plugin do Android:
//   atualizar   guarda o retrato (um texto JSON) e redesenha os widgets
//   limpar      sair da conta: apaga o retrato e as miniaturas; os widgets voltam a "Entre na Sol"
//   salvarFoto  guarda uma miniatura do carrossel (só nome simples de arquivo, JPEG pequeno, poucas)
//   apagarFotos apaga as miniaturas
//   temWidget   diz se há algum widget da Sol colocado (e quantos)
// Evento "toque": a pessoa tocou num widget; leva a tela do app a abrir ({ caminho, origem }).
// O retrato e as miniaturas ficam na área que só o app e o widget da Sol dividem (grupo do app).
// O plugin não usa a internet e não pede permissão nenhuma.
@objc(SolWidgetPlugin)
public class SolWidgetPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "SolWidgetPlugin"
    public let jsName = "SolWidget"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "atualizar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "limpar", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "salvarFoto", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "apagarFotos", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "temWidget", returnType: CAPPluginReturnPromise)
    ]

    // Os mesmos nomes estão no widget (SolWidget/SolWidgetDados.swift)
    private static let grupo = "group.br.com.tripsol.sol"
    private static let chaveDados = "sol_widget_dados"
    private static let pastaFotos = "sol_widget_fotos"
    private static let tipos = ["SolWidgetTempo", "SolWidgetViagem", "SolWidgetMedio"]

    private static let maxDados = 32 * 1024       // tamanho máximo do retrato (caracteres)
    private static let maxFotos = 8               // quantas miniaturas, no máximo
    private static let maxFotoBytes = 300 * 1024  // tamanho máximo de cada miniatura
    private static let maxLadoFoto = 1200         // maior lado aceito, em pontos

    // ─── Toques ──────────────────────────────────────────────────────────────────────────────

    override public func load() {
        NotificationCenter.default.addObserver(self, selector: #selector(aoAbrirEndereco(_:)), name: .capacitorOpenURL, object: nil)
        // App aberto pelo toque antes de a página existir: o endereço ficou guardado
        if let url = ApplicationDelegateProxy.shared.lastURL {
            tratarEndereco(url)
        }
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
    }

    @objc private func aoAbrirEndereco(_ aviso: Notification) {
        guard let objeto = aviso.object as? [String: Any], let url = objeto["url"] as? URL else { return }
        tratarEndereco(url)
    }

    // Toque num widget: chega como soltrip://abrir?caminho=<tela>&origem=<widget>. Só passa adiante
    // caminho de tela do app ("/app/..."); o evento fica guardado até a tela do app começar a ouvir.
    private func tratarEndereco(_ url: URL) {
        guard url.scheme?.lowercased() == "soltrip", url.host?.lowercased() == "abrir",
              let partes = URLComponents(url: url, resolvingAgainstBaseURL: false),
              let itens = partes.queryItems,
              let caminho = itens.first(where: { $0.name == "caminho" })?.value,
              SolWidgetPlugin.caminhoValido(caminho) else { return }
        let informada = itens.first(where: { $0.name == "origem" })?.value ?? ""
        let origem = ["tempo", "viagem", "medio"].contains(informada) ? informada : ""
        notifyListeners("toque", data: ["caminho": caminho, "origem": origem], retainUntilConsumed: true)
    }

    /// Só telas do app: começa com "/app/", sem "//", sem barra invertida, só letras, números e / _ - ? = & % .
    private static func caminhoValido(_ caminho: String) -> Bool {
        if (caminho as NSString).length > 200 || !caminho.hasPrefix("/app/") { return false }
        if caminho.contains("//") || caminho.contains("\\") { return false }
        return casaInteiro(caminho, "^/app/[A-Za-z0-9/_\\-?=&%.]*$")
    }

    /// O texto inteiro obedece ao padrão (do começo ao fim)?
    private static func casaInteiro(_ texto: String, _ padrao: String) -> Bool {
        guard let re = try? NSRegularExpression(pattern: padrao, options: []) else { return false }
        let tudo = NSRange(location: 0, length: (texto as NSString).length)
        guard let achado = re.firstMatch(in: texto, options: [], range: tudo) else { return false }
        return achado.range.location == 0 && achado.range.length == tudo.length
    }

    // ─── Pedidos do app ──────────────────────────────────────────────────────────────────────

    @objc func atualizar(_ call: CAPPluginCall) {
        guard SolWidgetPlugin.gravar(call.getString("dados")) else {
            call.reject("Dados do widget inválidos")
            return
        }
        redesenhar()
        contar { quantos in
            call.resolve(["widgets": quantos])
        }
    }

    @objc func limpar(_ call: CAPPluginCall) {
        UserDefaults(suiteName: SolWidgetPlugin.grupo)?.removeObject(forKey: SolWidgetPlugin.chaveDados)
        // O que o próprio widget guarda (foto da vez nas setas, última busca do tempo) também sai com a conta
        for chave in ["sol_widget_foto_passo", "sol_widget_foto_passo_em", "sol_widget_tempo_tentativa"] {
            UserDefaults(suiteName: SolWidgetPlugin.grupo)?.removeObject(forKey: chave)
        }
        SolWidgetPlugin.removerFotos()
        redesenhar()
        call.resolve()
    }

    @objc func salvarFoto(_ call: CAPPluginCall) {
        var ok = false
        // O texto em base64 é cerca de 4/3 do arquivo: maior que isso nem é aberto
        if let nome = call.getString("nome"), SolWidgetPlugin.nomeDeFotoValido(nome),
           let base64 = call.getString("base64"),
           (base64 as NSString).length <= SolWidgetPlugin.maxFotoBytes / 3 * 4 + 16,
           let bytes = Data(base64Encoded: base64, options: .ignoreUnknownCharacters) {
            ok = SolWidgetPlugin.guardarFoto(nome, bytes)
        }
        call.resolve(["ok": ok])
    }

    @objc func apagarFotos(_ call: CAPPluginCall) {
        SolWidgetPlugin.removerFotos()
        redesenhar()
        call.resolve()
    }

    @objc func temWidget(_ call: CAPPluginCall) {
        contar { quantos in
            call.resolve(["tem": quantos > 0, "quantos": quantos])
        }
    }

    // ─── O retrato ───────────────────────────────────────────────────────────────────────────

    /// Guarda o retrato. Devolve false se o texto não for um objeto JSON, for grande demais ou
    /// se a área dividida com o widget não existir neste aparelho.
    private static func gravar(_ texto: String?) -> Bool {
        guard let texto = texto, !texto.isEmpty, (texto as NSString).length <= maxDados,
              let bytes = texto.data(using: .utf8),
              let json = try? JSONSerialization.jsonObject(with: bytes, options: []),
              json is [String: Any],
              FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: grupo) != nil,
              let guardado = UserDefaults(suiteName: grupo) else { return false }
        guardado.set(texto, forKey: chaveDados)
        return true
    }

    private func redesenhar() {
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
    }

    /// Quantos widgets da Sol estão colocados no iPhone.
    private func contar(_ fim: @escaping (Int) -> Void) {
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.getCurrentConfigurations { resultado in
                switch resultado {
                case .success(let colocados):
                    fim(colocados.filter { SolWidgetPlugin.tipos.contains($0.kind) }.count)
                case .failure:
                    fim(0)
                }
            }
        } else {
            fim(0)
        }
    }

    // ─── Miniaturas das fotos ────────────────────────────────────────────────────────────────

    // Só nome simples de arquivo: nada de pasta, "..", espaço ou outro tipo de arquivo
    private static func nomeDeFotoValido(_ nome: String) -> Bool {
        return casaInteiro(nome, "^[A-Za-z0-9_-]{1,40}\\.jpg$")
    }

    private static func pastaDasFotos() -> URL? {
        return FileManager.default
            .containerURL(forSecurityApplicationGroupIdentifier: grupo)?
            .appendingPathComponent(pastaFotos, isDirectory: true)
    }

    /// Guarda uma miniatura. Recusa nome que não seja simples, arquivo grande, o que não for foto JPEG e o que passar do limite.
    private static func guardarFoto(_ nome: String, _ bytes: Data) -> Bool {
        guard nomeDeFotoValido(nome), bytes.count >= 4, bytes.count <= maxFotoBytes else { return false }
        // Começo de arquivo JPEG
        let comeco = [UInt8](bytes.prefix(3))
        guard comeco.count == 3, comeco[0] == 0xFF, comeco[1] == 0xD8, comeco[2] == 0xFF else { return false }
        guard let imagem = UIImage(data: bytes), let pontos = imagem.cgImage,
              pontos.width > 0, pontos.height > 0,
              pontos.width <= maxLadoFoto, pontos.height <= maxLadoFoto else { return false }
        guard let pasta = pastaDasFotos() else { return false }
        do {
            let arquivos = FileManager.default
            try arquivos.createDirectory(at: pasta, withIntermediateDirectories: true, attributes: nil)
            let destino = pasta.appendingPathComponent(nome)
            if !arquivos.fileExists(atPath: destino.path) {
                let ja = try arquivos.contentsOfDirectory(atPath: pasta.path)
                if ja.count >= maxFotos { return false }
            }
            try bytes.write(to: destino, options: .atomic)
            return true
        } catch {
            return false
        }
    }

    private static func removerFotos() {
        guard let pasta = pastaDasFotos() else { return }
        try? FileManager.default.removeItem(at: pasta)
    }
}
