import Foundation
import ImageIO
import UIKit
import WidgetKit

// O que o widget da Sol lê no iPhone: o "retrato" em texto (tempo, próxima viagem, paradas, eventos
// próximos, alerta severo, escolhas da pessoa) e as miniaturas das fotos que ela escolheu.
// Quem grava é o app (SolWidgetPlugin), na área que o app e o widget dividem (grupo do app).
// O retrato é montado pelo app (src/lib/widget.ts). A única coisa que o widget busca sozinho na
// internet é o tempo da cidade do retrato (SolTempoRede, no fim deste arquivo), para o número não
// ficar velho enquanto o app está fechado. Nessa busca vai só a posição aproximada da cidade.
// O mesmo retrato serve aos widgets da tela de bloqueio (iOS 16 em diante): eles usam também
// "paradaNoBloqueio" e "proximoDestino", que os widgets da tela inicial não leem.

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
    /// Posição aproximada da cidade (para o widget renovar o tempo sozinho); nil = o app não informou
    var lat: Double?
    var lng: Double?

    var temCoordenadas: Bool {
        guard let lat = lat, let lng = lng else { return false }
        return lat.isFinite && lng.isFinite && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
    }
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

/// O próximo destino (cidade) depois da viagem em andamento: só o nome e o dia da chegada
struct SolDestino {
    var destino = ""
    /// AAAA-MM-DD
    var chegada = ""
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

struct SolEvento {
    /// AAAA-MM-DD
    var dia = ""
    /// "HH:MM"; vazio = a fonte não informou a hora
    var hora = ""
    var titulo = ""
    /// Tela do app que o toque abre
    var caminho = ""
}

struct SolRetrato {
    var menor = false
    var blocoTempo = true
    var blocoViagem = true
    var blocoFotos = false
    var blocoEventos = false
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
    /// Eventos dos próximos dias na cidade, já na ordem em que o app mandou
    var eventos: [SolEvento] = []
    /// Tela de bloqueio: a pessoa deixa aparecer ali a próxima parada e a contagem para o próximo
    /// destino. Nasce ligado; retrato de versão antiga do app (sem o campo) também vale como ligado.
    var paradaNoBloqueio = true
    /// Só durante a viagem: a próxima cidade depois desta. nil = não há, ou o app não informou
    var proximoDestino: SolDestino?

    init() {}

    // Lê o retrato com tolerância: campo que falta ou vem com outro tipo vira o valor padrão
    init(json d: [String: Any]) {
        menor = SolLeitura.logico(d, "menor", false)

        let blocos = d["blocos"] as? [String: Any]
        blocoTempo = blocos == nil || SolLeitura.logico(blocos, "tempo", true)
        blocoViagem = blocos == nil || SolLeitura.logico(blocos, "viagem", true)
        blocoFotos = blocos != nil && SolLeitura.logico(blocos, "fotos", false)
        blocoEventos = blocos != nil && SolLeitura.logico(blocos, "eventos", false)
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
            tempo.lat = SolLeitura.numero(t, "lat")
            tempo.lng = SolLeitura.numero(t, "lng")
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

        // Evento sem dia válido ou sem título não entra; hora fora do formato vira "sem hora"
        if let lista = d["eventos"] as? [Any] {
            for item in lista.prefix(24) {
                if eventos.count >= SolWidgetDados.maxEventos { break }
                guard let e = item as? [String: Any] else { continue }
                var evento = SolEvento()
                evento.dia = SolLeitura.texto(e, "dia", 10)
                evento.titulo = SolLeitura.texto(e, "titulo", 60)
                if evento.titulo.isEmpty || !SolLeitura.casaInteiro(evento.dia, "^[0-9]{4}-[0-9]{2}-[0-9]{2}$") { continue }
                let hora = SolLeitura.texto(e, "hora", 5)
                evento.hora = SolLeitura.casaInteiro(hora, "^([01][0-9]|2[0-3]):[0-5][0-9]$") ? hora : ""
                evento.caminho = SolLeitura.texto(e, "caminho", 200)
                eventos.append(evento)
            }
        }

        paradaNoBloqueio = SolLeitura.logico(d, "paradaNoBloqueio", true)
        // Destino sem nome ou sem dia válido não entra
        if let p = d["proximoDestino"] as? [String: Any] {
            var destino = SolDestino()
            destino.destino = SolLeitura.texto(p, "destino", 40)
            destino.chegada = SolLeitura.texto(p, "chegada", 10)
            if !destino.destino.isEmpty && SolLeitura.casaInteiro(destino.chegada, "^[0-9]{4}-[0-9]{2}-[0-9]{2}$") {
                proximoDestino = destino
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

        // Eventos de exemplo (nomes genéricos, sem lugar de verdade)
        var show = SolEvento()
        show.dia = SolLeitura.dataISO(agora.addingTimeInterval(86400))
        show.hora = "19:00"
        show.titulo = "Show na praça"
        show.caminho = "/app/eventos"
        var feira = SolEvento()
        feira.dia = SolLeitura.dataISO(agora.addingTimeInterval(3 * 86400))
        feira.hora = "10:00"
        feira.titulo = "Feira de artesanato"
        feira.caminho = "/app/eventos"
        r.blocoEventos = true
        r.eventos = [show, feira]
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

    /// O momento de um dia ("2026-10-18") e hora ("19:00") no relógio do celular; nil se não forem válidos
    static func instante(dia: String, hora: String) -> Date? {
        guard casaInteiro(dia, "^[0-9]{4}-[0-9]{2}-[0-9]{2}$"), casaInteiro(hora, "^[0-9]{2}:[0-9]{2}$") else { return nil }
        let d = dia.split(separator: "-")
        let h = hora.split(separator: ":")
        guard d.count == 3, h.count == 2,
              let ano = Int(d[0]), let mes = Int(d[1]), let diaDoMes = Int(d[2]),
              let horas = Int(h[0]), let minutos = Int(h[1]), horas <= 23, minutos <= 59 else { return nil }
        return calendario.date(from: DateComponents(year: ano, month: mes, day: diaDoMes, hour: horas, minute: minutos))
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

    // Só do widget (o app não usa): a foto que as setas escolheram e a última busca do tempo
    static let chavePasso = "sol_widget_foto_passo"
    static let chavePassoEm = "sol_widget_foto_passo_em"
    static let chaveTentativa = "sol_widget_tempo_tentativa"

    static let maxDados = 32 * 1024 // tamanho máximo do retrato (caracteres)
    static let maxFotos = 8         // quantas miniaturas, no máximo
    static let maxEventos = 8       // quantos eventos o retrato pode trazer

    /// Nome de cada widget no iPhone (o mesmo que está em SolWidgetBundle)
    static let tipoTempo = "SolWidgetTempo"
    static let tipoMedio = "SolWidgetMedio"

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

    /// Troca só o tempo do retrato guardado (o resto fica como o app gravou, inclusive campos que o
    /// widget não conhece). Não grava se o retrato sumiu (a pessoa saiu da conta) ou se a cidade mudou
    /// enquanto a busca acontecia. Se o app já gravou um tempo mais novo, fica o do app.
    /// Devolve true quando o retrato guardado ficou com um tempo mais novo que o de "antes".
    static func gravarTempo(antes: SolTempo, temp: Double, codigo: Int, chuva: Int?, emMs: Double) -> Bool {
        guard let latAntes = antes.lat, let lngAntes = antes.lng,
              let guardado = UserDefaults(suiteName: grupo),
              let texto = guardado.string(forKey: chaveDados),
              !texto.isEmpty,
              (texto as NSString).length <= maxDados,
              let bytes = texto.data(using: .utf8),
              let json = try? JSONSerialization.jsonObject(with: bytes, options: []),
              var d = json as? [String: Any],
              var t = d["tempo"] as? [String: Any],
              SolLeitura.texto(t, "cidade", 40) == antes.cidade,
              let lat = SolLeitura.numero(t, "lat"),
              let lng = SolLeitura.numero(t, "lng"),
              abs(lat - latAntes) < 0.000001,
              abs(lng - lngAntes) < 0.000001 else { return false }
        if (SolLeitura.numero(t, "em") ?? 0) > antes.em { return true }

        t["temp"] = SolLeitura.inteiro(temp.rounded())
        t["codigo"] = codigo
        if let chuva = chuva {
            t["chuva"] = chuva
        } else {
            t["chuva"] = NSNull()
        }
        t["em"] = emMs.rounded()
        d["tempo"] = t
        guard JSONSerialization.isValidJSONObject(d),
              let novo = try? JSONSerialization.data(withJSONObject: d, options: []),
              let novoTexto = String(data: novo, encoding: .utf8),
              (novoTexto as NSString).length <= maxDados else { return false }
        guardado.set(novoTexto, forKey: chaveDados)
        return true
    }

    // ─── Setas da foto (widget médio, do iOS 17 em diante) ───────────────────────────────────

    // 840 é múltiplo de qualquer quantidade de fotos (1 a 8): o número dá a volta sem pular foto
    private static let voltaDoPasso = 840

    /// Quantas fotos à frente da "foto da vez" a pessoa andou com as setas
    static func passoDaFoto() -> Int {
        guard let guardado = UserDefaults(suiteName: grupo) else { return 0 }
        let n = guardado.integer(forKey: chavePasso)
        return n >= 0 && n < voltaDoPasso ? n : 0
    }

    /// Seta tocada: uma foto para a frente (1) ou para trás (-1)
    static func andarFoto(_ sentido: Int) {
        guard let guardado = UserDefaults(suiteName: grupo) else { return }
        let novo = (passoDaFoto() + (sentido >= 0 ? 1 : -1) + voltaDoPasso) % voltaDoPasso
        guardado.set(novo, forKey: chavePasso)
        guardado.set(Date().timeIntervalSince1970, forKey: chavePassoEm)
    }

    /// Uma seta foi tocada agora há pouco? (o redesenho que vem em seguida não espera a internet)
    static func setaTocadaHaPouco(_ agora: Date) -> Bool {
        guard let guardado = UserDefaults(suiteName: grupo) else { return false }
        let em = guardado.double(forKey: chavePassoEm)
        return em > 0 && abs(agora.timeIntervalSince1970 - em) < 10
    }

    /// Sem retrato (a pessoa saiu da conta): o widget também esquece o que ele mesmo guardou
    static func esquecerAjustes() {
        guard let guardado = UserDefaults(suiteName: grupo) else { return }
        for chave in [chavePasso, chavePassoEm, chaveTentativa] where guardado.object(forKey: chave) != nil {
            guardado.removeObject(forKey: chave)
        }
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

// ─── Tempo renovado pelo próprio widget ──────────────────────────────────────────────────────
// Com o app fechado, o tempo do retrato envelhece. Quando ele passa de 25 minutos e o retrato traz a
// posição aproximada da cidade, o widget consulta a mesma fonte do app (Open-Meteo) e troca só os
// números do tempo. Vai na consulta apenas a latitude e a longitude com duas casas: nenhuma conta,
// nenhum código de acesso. O widget não pede a localização do celular; usa a posição que o app gravou.

enum SolTempoRede {
    private static let validadeS: Double = 25 * 60     // depois disso o tempo é renovado
    private static let esperaS: Double = 10 * 60       // intervalo mínimo entre duas tentativas
    private static let limiteS: TimeInterval = 8       // espera máxima pela resposta
    private static let maxBytes = 64 * 1024

    // Os widgets de Tempo e médio costumam recarregar juntos: a busca é uma só e os dois esperam por ela
    private static let fila = DispatchQueue(label: "br.com.tripsol.sol.widget.tempo")
    private static var buscando = false
    private static var esperando: [(tipo: String, fim: (Bool) -> Void)] = []

    /// O tempo do retrato está velho e dá para renovar?
    static func vencido(_ retrato: SolRetrato, agora: Date) -> Bool {
        guard retrato.blocoTempo, let t = retrato.tempo, t.temCoordenadas else { return false }
        return agora.timeIntervalSince1970 * 1000 - t.em > validadeS * 1000
    }

    /// Busca o tempo e grava no retrato. "fim" é chamado uma vez só: true se o retrato guardado ficou
    /// com tempo novo. "tipo" é o nome do widget que pediu (SolWidgetDados.tipoTempo ou tipoMedio).
    static func renovar(_ retrato: SolRetrato, tipo: String, fim: @escaping (Bool) -> Void) {
        fila.async {
            esperando.append((tipo: tipo, fim: fim))
            if buscando { return }

            let agora = Date().timeIntervalSince1970
            let guardado = UserDefaults(suiteName: SolWidgetDados.grupo)
            let ultima = guardado?.double(forKey: SolWidgetDados.chaveTentativa) ?? 0
            // Tentou há pouco (e não deu): não insiste
            if ultima > 0 && agora >= ultima && agora - ultima < esperaS {
                terminar(false)
                return
            }
            guard let antes = retrato.tempo, antes.temCoordenadas,
                  let lat = antes.lat, let lng = antes.lng,
                  let url = endereco(lat: lat, lng: lng) else {
                terminar(false)
                return
            }
            guardado?.set(agora, forKey: SolWidgetDados.chaveTentativa)
            buscando = true

            let config = URLSessionConfiguration.ephemeral
            config.timeoutIntervalForRequest = limiteS
            config.timeoutIntervalForResource = limiteS
            config.waitsForConnectivity = false
            config.httpShouldSetCookies = false
            config.httpCookieStorage = nil
            config.urlCache = nil
            let sessao = URLSession(configuration: config)
            var pedido = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: limiteS)
            pedido.httpMethod = "GET"
            let tarefa = sessao.dataTask(with: pedido) { dados, resposta, erro in
                var deuCerto = false
                if erro == nil,
                   let http = resposta as? HTTPURLResponse, http.statusCode == 200,
                   let dados = dados, dados.count <= maxBytes,
                   let lido = ler(dados) {
                    deuCerto = SolWidgetDados.gravarTempo(antes: antes, temp: lido.temp, codigo: lido.codigo, chuva: lido.chuva,
                                                          emMs: Date().timeIntervalSince1970 * 1000)
                }
                sessao.finishTasksAndInvalidate()
                fila.async {
                    buscando = false
                    terminar(deuCerto)
                }
            }
            tarefa.resume()
        }
    }

    // Sempre dentro da fila. Avisa quem esperava; o outro widget do tempo, se não estava esperando,
    // é chamado a redesenhar com o tempo novo (para os dois não mostrarem números diferentes).
    private static func terminar(_ deuCerto: Bool) {
        let lista = esperando
        esperando = []
        if deuCerto {
            for tipo in [SolWidgetDados.tipoTempo, SolWidgetDados.tipoMedio] where !lista.contains(where: { $0.tipo == tipo }) {
                WidgetCenter.shared.reloadTimelines(ofKind: tipo)
            }
        }
        for item in lista {
            let fim = item.fim
            DispatchQueue.global(qos: .userInitiated).async { fim(deuCerto) }
        }
    }

    private static func endereco(lat: Double, lng: Double) -> URL? {
        let ponto = Locale(identifier: "en_US_POSIX")
        var partes = URLComponents()
        partes.scheme = "https"
        partes.host = "api.open-meteo.com"
        partes.path = "/v1/forecast"
        partes.queryItems = [
            URLQueryItem(name: "latitude", value: String(format: "%.2f", locale: ponto, lat)),
            URLQueryItem(name: "longitude", value: String(format: "%.2f", locale: ponto, lng)),
            URLQueryItem(name: "current", value: "temperature_2m,weather_code"),
            URLQueryItem(name: "hourly", value: "precipitation_probability"),
            URLQueryItem(name: "forecast_hours", value: "1"),
            URLQueryItem(name: "timezone", value: "auto")
        ]
        return partes.url
    }

    private struct Lido {
        let temp: Double
        let codigo: Int
        let chuva: Int?
    }

    // Resposta fora do esperado (sem temperatura, número absurdo) não é aproveitada
    private static func ler(_ dados: Data) -> Lido? {
        guard let json = try? JSONSerialization.jsonObject(with: dados, options: []),
              let d = json as? [String: Any],
              let atual = d["current"] as? [String: Any],
              let temp = SolLeitura.numero(atual, "temperature_2m"),
              temp >= -90, temp <= 70,
              let codigo = SolLeitura.numero(atual, "weather_code") ?? SolLeitura.numero(atual, "weathercode"),
              codigo >= 0, codigo <= 99 else { return nil }
        var chuva: Int?
        if let horas = d["hourly"] as? [String: Any],
           let lista = horas["precipitation_probability"] as? [Any],
           let primeira = lista.first as? NSNumber,
           primeira.doubleValue.isFinite {
            chuva = max(0, min(100, SolLeitura.inteiro(primeira.doubleValue.rounded())))
        }
        return Lido(temp: temp, codigo: SolLeitura.inteiro(codigo), chuva: chuva)
    }
}
