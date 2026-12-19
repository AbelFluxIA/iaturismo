import Foundation
import ImageIO
import UIKit

// O que o widget da Sol lê no iPhone: o "retrato" em texto (tempo, próxima viagem, paradas, alerta
// severo, escolhas da pessoa) e as miniaturas das fotos que ela escolheu.
// Quem grava é o app (SolWidgetPlugin), na área que o app e o widget dividem (grupo do app).
// Nada aqui usa a internet: o retrato é montado pelo app (src/lib/widget.ts).

// ─── O retrato ───────────────────────────────────────────────────────────────────────────────

struct SolTempo {
    var cidade = ""
    var ondeEstou = false
    /// nil = a fonte não deu a temperatura ("Não há dados disponíveis")
    var temp: Double?
    var codigo = 0
    /// Chance de chuva (%); nil quando a fonte não informou
    var chuva: Int?
    /// Quando esse tempo foi consultado (ms)
    var em: Double = 0
}

struct SolViagem {
    var destino = ""
    var chegada = ""
    var saida = ""
    var datas = ""
    var temRoteiro = false
    var caminho = ""
}

struct SolParada {
    var dia = ""
    var hora = ""
    var nome = ""
}

struct SolAlerta {
    var titulo = ""
    var fonte = ""
    var em: Double = 0
    var ate: Double = 0
    var caminho = ""
}

struct SolFoto {
    var arquivo = ""
    var legenda = ""
}

struct SolRetrato {
    var menor = false
    var blocoTempo = true
    var blocoViagem = true
    var blocoFotos = false
    var ocultarFotosNoBloqueio = true
    /// nil = sem dado do tempo
    var tempo: SolTempo?
    /// false = o app não soube dizer (a lista de viagens não carregou)
    var viagemInformada = false
    /// nil com viagemInformada = sabe que não há viagem marcada
    var viagem: SolViagem?
    var paradas: [SolParada] = []
    var alerta: SolAlerta?
    var fotos: [SolFoto] = []

    init() {}

    // Lê o retrato com tolerância: campo que falta ou vem com outro tipo vira o valor padrão
    init(json d: [String: Any]) {
        menor = SolLeitura.logico(d, "menor", false)

        let blocos = d["blocos"] as? [String: Any]
        blocoTempo = blocos == nil || SolLeitura.logico(blocos, "tempo", true)
        blocoViagem = blocos == nil || SolLeitura.logico(blocos, "viagem", true)
        blocoFotos = blocos != nil && SolLeitura.logico(blocos, "fotos", false)
        ocultarFotosNoBloqueio = SolLeitura.logico(d, "ocultarFotosNoBloqueio", true)

        if let t = d["tempo"] as? [String: Any] {
            var tempo = SolTempo()
            tempo.cidade = SolLeitura.texto(t, "cidade", 40)
            tempo.ondeEstou = SolLeitura.logico(t, "ondeEstou", false)
            tempo.temp = SolLeitura.numero(t, "temp")
            tempo.codigo = SolLeitura.inteiro(SolLeitura.numero(t, "codigo") ?? 0)
            if let chuva = SolLeitura.numero(t, "chuva") {
                tempo.chuva = max(0, min(100, SolLeitura.inteiro(chuva)))
            }
            tempo.em = SolLeitura.numero(t, "em") ?? 0
            self.tempo = tempo
        }

        viagemInformada = d["viagem"] != nil
        if let v = d["viagem"] as? [String: Any] {
            var viagem = SolViagem()
            viagem.destino = SolLeitura.texto(v, "destino", 40)
            viagem.chegada = SolLeitura.texto(v, "chegada", 10)
            viagem.saida = SolLeitura.texto(v, "saida", 10)
            viagem.datas = SolLeitura.texto(v, "datas", 40)
            viagem.temRoteiro = SolLeitura.logico(v, "temRoteiro", false)
            viagem.caminho = SolLeitura.texto(v, "caminho", 200)
            self.viagem = viagem
        }

        if let lista = d["paradas"] as? [Any] {
            for item in lista.prefix(40) {
                guard let p = item as? [String: Any] else { continue }
                var parada = SolParada()
                parada.dia = SolLeitura.texto(p, "dia", 10)
                parada.hora = SolLeitura.texto(p, "hora", 12)
                parada.nome = SolLeitura.texto(p, "nome", 60)
                paradas.append(parada)
            }
        }

        if let a = d["alerta"] as? [String: Any] {
            var alerta = SolAlerta()
            alerta.titulo = SolLeitura.texto(a, "titulo", 160)
            alerta.fonte = SolLeitura.texto(a, "fonte", 40)
            alerta.em = SolLeitura.numero(a, "em") ?? 0
            alerta.ate = SolLeitura.numero(a, "ate") ?? 0
            alerta.caminho = SolLeitura.texto(a, "caminho", 200)
            self.alerta = alerta
        }

        if let lista = d["fotos"] as? [Any] {
            for item in lista {
                if fotos.count >= SolWidgetDados.maxFotos { break }
                guard let f = item as? [String: Any] else { continue }
                let arquivo = (f["arquivo"] as? String) ?? ""
                if !SolWidgetDados.nomeDeFotoValido(arquivo) { continue }
                var foto = SolFoto()
                foto.arquivo = arquivo
                foto.legenda = (f["legenda"] as? String) ?? ""
                fotos.append(foto)
            }
        }
    }

    /// Retrato de exemplo: só para a lista de widgets do iPhone, quando ninguém entrou na conta
    static func exemplo(agora: Date) -> SolRetrato {
        var r = SolRetrato()
        var tempo = SolTempo()
        tempo.cidade = "Sua cidade"
        tempo.ondeEstou = true
        tempo.temp = 27
        tempo.codigo = 0
        tempo.chuva = 10
        tempo.em = agora.timeIntervalSince1970 * 1000
        r.tempo = tempo

        let chegada = agora.addingTimeInterval(14 * 86400)
        let saida = agora.addingTimeInterval(16 * 86400)
        var viagem = SolViagem()
        viagem.destino = "o seu destino"
        viagem.chegada = SolLeitura.dataISO(chegada)
        viagem.saida = SolLeitura.dataISO(saida)
        viagem.datas = "\(SolLeitura.diaCurto(chegada)) a \(SolLeitura.diaCurto(saida))"
        viagem.temRoteiro = false
        viagem.caminho = "/app/roteiro"
        r.viagemInformada = true
        r.viagem = viagem
        return r
    }
}

// ─── Ajudas de leitura ───────────────────────────────────────────────────────────────────────

enum SolLeitura {
    // Texto de um campo: vazio quando falta ou não é texto; sem espaços nas pontas; cortado no máximo
    static func texto(_ o: [String: Any]?, _ chave: String, _ maximo: Int) -> String {
        guard let s = o?[chave] as? String else { return "" }
        let limpo = s.trimmingCharacters(in: .whitespacesAndNewlines)
        return limpo.count > maximo ? String(limpo.prefix(maximo)) : limpo
    }

    static func logico(_ o: [String: Any]?, _ chave: String, _ padrao: Bool) -> Bool {
        guard let v = o?[chave] else { return padrao }
        if let b = v as? Bool { return b }
        if let s = v as? String {
            if s.lowercased() == "true" { return true }
            if s.lowercased() == "false" { return false }
        }
        return padrao
    }

    // Número de um campo: nil quando falta, é nulo ou não é número
    static func numero(_ o: [String: Any]?, _ chave: String) -> Double? {
        guard let v = o?[chave], !(v is NSNull), !(v is String) else { return nil }
        guard let n = v as? NSNumber else { return nil }
        let x = n.doubleValue
        return x.isFinite ? x : nil
    }

    // Número inteiro sem risco de estouro
    static func inteiro(_ x: Double) -> Int {
        if !x.isFinite { return 0 }
        return Int(max(-1_000_000_000, min(1_000_000_000, x.rounded(.towardZero))))
    }

    /// O calendário comum (gregoriano) no fuso do celular
    static var calendario: Calendar {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone.current
        return c
    }

    /// "2026-10-18": o dia do calendário no celular
    static func dataISO(_ quando: Date) -> String {
        let c = calendario.dateComponents([.year, .month, .day], from: quando)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }

    /// "dom 18/10"
    static func diaCurto(_ quando: Date) -> String {
        let nomes = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"]
        let c = calendario.dateComponents([.weekday, .month, .day], from: quando)
        let semana = nomes[max(0, min(6, (c.weekday ?? 1) - 1))]
        return String(format: "%@ %02d/%02d", semana, c.day ?? 0, c.month ?? 0)
    }

    /// O texto inteiro obedece ao padrão (do começo ao fim)?
    static func casaInteiro(_ texto: String, _ padrao: String) -> Bool {
        guard let re = try? NSRegularExpression(pattern: padrao, options: []) else { return false }
        let tudo = NSRange(location: 0, length: (texto as NSString).length)
        guard let achado = re.firstMatch(in: texto, options: [], range: tudo) else { return false }
        return achado.range.location == 0 && achado.range.length == tudo.length
    }
}

// ─── Onde fica guardado ──────────────────────────────────────────────────────────────────────

enum SolWidgetDados {
    // Os mesmos nomes estão no SolWidgetPlugin (lado do app)
    static let grupo = "group.br.com.tripsol.sol"
    static let chaveDados = "sol_widget_dados"
    static let pastaFotos = "sol_widget_fotos"

    static let maxDados = 32 * 1024 // tamanho máximo do retrato (caracteres)
    static let maxFotos = 8         // quantas miniaturas, no máximo

    /// O retrato guardado, ou nil quando não há (ninguém entrou na conta, ou o texto não é válido).
    static func ler() -> SolRetrato? {
        guard let guardado = UserDefaults(suiteName: grupo),
              let texto = guardado.string(forKey: chaveDados),
              !texto.isEmpty,
              (texto as NSString).length <= maxDados,
              let bytes = texto.data(using: .utf8),
              let json = try? JSONSerialization.jsonObject(with: bytes, options: []),
              let d = json as? [String: Any] else { return nil }
        return SolRetrato(json: d)
    }

    // ─── Miniaturas das fotos ────────────────────────────────────────────────────────────────

    // Só nome simples de arquivo: nada de pasta, "..", espaço ou outro tipo de arquivo
    static func nomeDeFotoValido(_ nome: String) -> Bool {
        return SolLeitura.casaInteiro(nome, "^[A-Za-z0-9_-]{1,40}\\.jpg$")
    }

    private static func pastaDasFotos() -> URL? {
        return FileManager.default
            .containerURL(forSecurityApplicationGroupIdentifier: grupo)?
            .appendingPathComponent(pastaFotos, isDirectory: true)
    }

    /// Fotos do retrato que existem mesmo no celular.
    static func fotosNoCelular(_ retrato: SolRetrato) -> [SolFoto] {
        guard let pasta = pastaDasFotos() else { return [] }
        var lista: [SolFoto] = []
        for f in retrato.fotos where nomeDeFotoValido(f.arquivo) {
            if lista.count >= maxFotos { break }
            var ehPasta: ObjCBool = false
            let caminho = pasta.appendingPathComponent(f.arquivo).path
            if FileManager.default.fileExists(atPath: caminho, isDirectory: &ehPasta), !ehPasta.boolValue {
                lista.append(f)
            }
        }
        return lista
    }

    /// Abre a miniatura já reduzida para o tamanho do widget (pouca memória). nil se não der para abrir.
    static func abrirFoto(_ arquivo: String, ladoMaximo: Int) -> UIImage? {
        guard nomeDeFotoValido(arquivo), let pasta = pastaDasFotos() else { return nil }
        let endereco = pasta.appendingPathComponent(arquivo)
        let opcoesDaFonte: [CFString: Any] = [kCGImageSourceShouldCache: false]
        guard let fonte = CGImageSourceCreateWithURL(endereco as CFURL, opcoesDaFonte as CFDictionary) else { return nil }
        let opcoes: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceThumbnailMaxPixelSize: ladoMaximo
        ]
        guard let reduzida = CGImageSourceCreateThumbnailAtIndex(fonte, 0, opcoes as CFDictionary) else { return nil }
        return UIImage(cgImage: reduzida)
    }

    // ─── Toques ──────────────────────────────────────────────────────────────────────────────

    /// Só telas do app: começa com "/app/", sem "//", sem barra invertida, só letras, números e / _ - ? = & % .
    static func caminhoValido(_ caminho: String) -> Bool {
        if (caminho as NSString).length > 200 || !caminho.hasPrefix("/app/") { return false }
        if caminho.contains("//") || caminho.contains("\\") { return false }
        return SolLeitura.casaInteiro(caminho, "^/app/[A-Za-z0-9/_\\-?=&%.]*$")
    }

    /// Endereço que o toque abre: o app recebe a tela ("caminho") e de qual widget veio ("origem").
    /// Caminho que não é tela do app vira o Início.
    static func endereco(_ caminho: String, origem: String) -> URL {
        let destino = caminhoValido(caminho) ? caminho : "/app/"
        let livres = CharacterSet(charactersIn: "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~")
        let codificado = destino.addingPercentEncoding(withAllowedCharacters: livres) ?? "%2Fapp%2F"
        if let url = URL(string: "soltrip://abrir?caminho=\(codificado)&origem=\(origem)") { return url }
        return URL(fileURLWithPath: "/")
    }
}
