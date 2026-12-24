import AppIntents
import SwiftUI
import UIKit
import WidgetKit

// Desenha os widgets da Sol no iPhone a partir do retrato guardado (SolWidgetDados). O desenho não usa
// a internet; quem renova o tempo, de meia em meia hora, é o provedor (SolProvedor, com SolTempoRede).
//
// Ordem do que aparece (igual nos três widgets e igual ao Android):
//   1. sem retrato (ninguém entrou na conta)  → "Entre na Sol"; o toque abre o app
//   2. alerta severo oficial ainda em vigor    → o alerta ocupa o widget inteiro
//   3. o conteúdo normal do widget; bloco sem dado → "Não há dados disponíveis"; dado antigo →
//      o último dado com "atualizado há <tempo>"
//
// Widget médio: à esquerda o tempo, a linha "Próx." e até 2 eventos dos próximos 7 dias; sem evento, o
// modelo simples (sem nenhum aviso de "sem eventos"). À direita, a foto da viagem.
//
// Os toques abrem o app levando uma tela (só caminhos que começam com "/app/").
// O widget nunca pede permissão de localização.
//
// Tela de bloqueio (iOS 16 em diante): o widget "Tempo" também vai lá, em círculo, retângulo ou linha
// de texto. O conteúdo é reduzido e de uma cor só (SolDesenho.bloqueio e as visões "SolBloqueio...",
// mais abaixo). Sem fotos, sem nome de pessoa e sem endereço: a tela de bloqueio fica à vista de quem
// pegar o celular. O alerta severo continua na frente de tudo.
//
// Fotos do widget médio: trocam sozinhas a cada meia hora. Do iOS 17 em diante há as setas ‹ › sobre a
// foto, que trocam na hora sem abrir o app; no iOS 15 e 16 o sistema não permite botão no widget.

// ─── Tipos e telas ───────────────────────────────────────────────────────────────────────────

enum SolTipo {
    case tempo, viagem, medio

    var origem: String {
        switch self {
        case .tempo: return "tempo"
        case .viagem: return "viagem"
        case .medio: return "medio"
        }
    }
}

enum SolTelas {
    static let inicio = "/app/"
    static let tempo = "/app/tempo"
    static let roteiros = "/app/roteiro"
    static let hoje = "/app/hoje"
    static let album = "/app/mural"
    static let eventos = "/app/eventos"
    static let widget = "/app/v2/widget"
    static let configurar = "/app/v2/widget?tela=configurar"
}

enum SolHumor {
    case sol, chuva, noite
}

// ─── O que desenhar ──────────────────────────────────────────────────────────────────────────

struct SolTempoTexto {
    var temp = ""       // "27°"; vazio = sem dado
    var condicao = ""
    var chuva = ""      // vazio = não mostrar
    var humor = SolHumor.sol
    var cidade = ""     // linha própria no widget médio
    var rodape = ""
    // Só no widget médio com eventos (modelo compacto): a cidade sem "onde você está" e a hora da
    // última atualização em poucas letras ("17:40" ou "há 2 h"), para caberem na mesma linha
    var cidadeCurta = ""
    var quando = ""
}

struct SolEventoTexto {
    var rotulo = ""     // "HOJE 19h", "AMANHÃ", "SÁB 26/12 19h30"
    var titulo = ""
    var caminho = SolTelas.eventos
}

struct SolPainel {
    var rotulo = ""
    var numero = ""
    var linha = ""
    var rodape = ""
    var pilula = ""     // texto da linha "Próx." do widget médio (vazio = não mostrar)
    var caminho = SolTelas.roteiros
    var ehHora = false  // o número é uma hora ("19:00"), e não a contagem de dias
}

struct SolMedio {
    var tempo = SolTempoTexto()
    var caminhoEsquerda = SolTelas.tempo
    var painel: SolPainel?
    var foto: UIImage?
    var legenda = ""
    /// Quantas fotos há no carrossel (as setas só aparecem com mais de uma)
    var quantasFotos = 0
    /// Até 2 eventos dos próximos 7 dias; vazio = modelo simples
    var eventos: [SolEventoTexto] = []
    var ocultarFotosNoBloqueio = true
    var humorDaFigura = SolHumor.sol
    var fraseDaFigura = ""
    var caminhoDaFigura = SolTelas.widget
}

enum SolConteudo {
    case mensagem(titulo: String, texto: String, caminho: String)
    case alerta(rotulo: String, titulo: String, fonte: String, caminho: String)
    case tempo(SolTempoTexto)
    case viagem(SolPainel)
    case medio(SolMedio)
}

enum SolDesenho {
    // Depois de quanto tempo o dado do tempo passa a mostrar "atualizado há ..." no lugar da hora
    private static let dadoAntigoMin: Double = 90
    // Parada que começou há mais tempo que isto já não é "a próxima"
    private static let toleranciaParadaMin = 60

    static func montar(tipo: SolTipo, entrada: SolEntrada) -> SolConteudo {
        guard let d = entrada.retrato else {
            return .mensagem(titulo: "Entre na Sol", texto: "Toque para abrir", caminho: SolTelas.inicio)
        }
        let agora = entrada.date
        let agoraMs = agora.timeIntervalSince1970 * 1000

        // Alerta vencido sai sozinho: a validade ("ate") vem no retrato e é conferida a cada desenho
        if let a = d.alerta, a.ate > agoraMs, !a.titulo.isEmpty {
            let fonte = a.fonte.isEmpty ? "fonte oficial" : a.fonte
            let rotulo = "ALERTA SEVERO · \(fonte.uppercased(with: Locale(identifier: "pt_BR")))"
            let linhaDaFonte = tipo == .medio && a.em > 0
                ? "Fonte oficial: \(fonte) · registrado às \(hora(a.em))"
                : "Fonte oficial: \(fonte)"
            let caminho = SolWidgetDados.caminhoValido(a.caminho) ? a.caminho : SolTelas.inicio
            return .alerta(rotulo: rotulo, titulo: a.titulo, fonte: linhaDaFonte, caminho: caminho)
        }

        let comTempo = d.blocoTempo
        // Conta de menor: só tempo e alerta severo
        let comViagem = !d.menor && d.blocoViagem
        let comFotos = !d.menor && d.blocoFotos

        switch tipo {
        case .tempo:
            if !comTempo {
                return .mensagem(titulo: "Tempo desligado", texto: "Toque para configurar", caminho: SolTelas.configurar)
            }
            return .tempo(tempoTexto(d.tempo, agora: agora, medio: false))

        case .viagem:
            if d.menor {
                return .mensagem(titulo: "Só tempo e alertas", texto: "Nesta conta, o widget mostra o tempo e os alertas severos.", caminho: SolTelas.widget)
            }
            if !comViagem {
                return .mensagem(titulo: "Viagem desligada", texto: "Toque para configurar", caminho: SolTelas.configurar)
            }
            return .viagem(painel(d, agora: agora))

        case .medio:
            var m = SolMedio()
            // Esquerda: tempo da cidade atual
            if comTempo {
                m.tempo = tempoTexto(d.tempo, agora: agora, medio: true)
                m.caminhoEsquerda = SolTelas.tempo
            } else {
                var t = SolTempoTexto()
                t.cidade = "Tempo desligado"
                t.cidadeCurta = "Tempo desligado"
                t.condicao = "Toque para configurar"
                t.humor = humor(0, noite: ehNoite(agora))
                m.tempo = t
                m.caminhoEsquerda = SolTelas.configurar
            }
            // Direita: foto (se ligada e houver miniatura); senão a viagem; senão a figura da Sol
            m.painel = comViagem ? painel(d, agora: agora) : nil
            m.ocultarFotosNoBloqueio = d.ocultarFotosNoBloqueio
            if comFotos {
                m.foto = entrada.foto
                m.legenda = entrada.legenda
                m.quantasFotos = entrada.fotosNoCelular
            }
            m.eventos = eventos(d, agora: agora)
            m.humorDaFigura = humorDoRetrato(d, comTempo: comTempo, agora: agora)
            if d.menor {
                m.fraseDaFigura = "Só tempo e alertas"
            } else if comFotos && entrada.fotosNoCelular == 0 {
                m.fraseDaFigura = "Suas fotos de viagem aparecem aqui"
                m.caminhoDaFigura = SolTelas.album
            }
            return .medio(m)
        }
    }

    // ─── Tempo ───────────────────────────────────────────────────────────────────────────────

    // Temperatura, condição, chuva, figura da Sol, cidade e a hora da última atualização.
    // "medio": no widget médio a cidade tem linha própria; no pequeno ela vai no rodapé, com a hora.
    static func tempoTexto(_ t: SolTempo?, agora: Date, medio: Bool) -> SolTempoTexto {
        var r = SolTempoTexto()
        let noite = ehNoite(agora)
        let cidade = t?.cidade ?? ""

        guard let tempo = t, let temp = tempo.temp else {
            // Sem dado da fonte: nenhum número inventado
            r.condicao = "Não há dados disponíveis"
            r.humor = noite ? .noite : .sol
            if medio {
                r.cidade = cidade.isEmpty ? "Tempo" : cidade
                r.cidadeCurta = r.cidade
            } else {
                r.rodape = cidade
            }
            return r
        }

        let tipoTempo = tipoDeTempo(tempo.codigo)
        r.temp = "\(SolLeitura.inteiro(max(-999, min(999, temp)).rounded()))°"
        r.condicao = condicao(tipoTempo, noite: noite)
        r.humor = humor(tipoTempo, noite: noite)
        if let chuva = tempo.chuva {
            r.chuva = "chuva \(chuva)%"
        }

        let agoraMs = agora.timeIntervalSince1970 * 1000
        let minutos = tempo.em > 0 ? ((agoraMs - tempo.em) / 60000).rounded(.down) : -1
        let antigo = minutos >= dadoAntigoMin
        let quando = tempo.em <= 0 ? "" : antigo ? "atualizado \(haQuanto(minutos))" : hora(tempo.em)
        if medio {
            r.cidade = tempo.ondeEstou && !cidade.isEmpty ? "\(cidade) · onde você está" : cidade
            if !quando.isEmpty {
                r.rodape = antigo ? maiuscula(quando) : "Atualizado às \(quando)"
            }
            r.cidadeCurta = cidade
            r.quando = tempo.em <= 0 ? "" : antigo ? haQuanto(minutos) : hora(tempo.em)
        } else {
            r.rodape = cidade.isEmpty ? quando : quando.isEmpty ? cidade : "\(cidade) · \(quando)"
        }
        return r
    }

    static func ehNoite(_ agora: Date) -> Bool {
        let h = SolLeitura.calendario.component(.hour, from: agora)
        return h < 6 || h >= 18
    }

    // Mesma divisão do app: 0 sol, 1 poucas nuvens, 2 nublado, 3 chuva, 4 trovoada
    private static func tipoDeTempo(_ codigo: Int) -> Int {
        if codigo == 0 { return 0 }
        if codigo <= 3 { return 1 }
        if codigo <= 48 { return 2 }
        if codigo >= 95 { return 4 }
        return 3
    }

    private static func condicao(_ tipoTempo: Int, noite: Bool) -> String {
        switch tipoTempo {
        case 0: return noite ? "Céu limpo" : "Sol"
        case 1: return "Parcialmente nublado"
        case 2: return "Nublado"
        case 4: return "Trovoadas"
        default: return "Chuva"
        }
    }

    // Humor da Sol: chuva quando chove, noite à noite, sol no resto. Sem sequência, sem cobrança.
    private static func humor(_ tipoTempo: Int, noite: Bool) -> SolHumor {
        if tipoTempo >= 3 { return .chuva }
        return noite ? .noite : .sol
    }

    private static func humorDoRetrato(_ d: SolRetrato, comTempo: Bool, agora: Date) -> SolHumor {
        var tipoTempo = 0
        if comTempo, let t = d.tempo, t.temp != nil { tipoTempo = tipoDeTempo(t.codigo) }
        return humor(tipoTempo, noite: ehNoite(agora))
    }

    // "há 2 h", "há 3 dias"
    private static func haQuanto(_ minutos: Double) -> String {
        if minutos < 24 * 60 {
            return "há \(max(1, SolLeitura.inteiro((minutos / 60).rounded()))) h"
        }
        let dias = SolLeitura.inteiro((minutos / (24 * 60)).rounded(.down))
        return dias <= 1 ? "há 1 dia" : "há \(dias) dias"
    }

    // ─── Eventos próximos (widget médio) ─────────────────────────────────────────────────────

    // Quantos dias à frente o widget mostra (hoje + 6 = 7 dias) e por quanto tempo depois do começo
    // um evento de hoje ainda aparece
    private static let diasDeEventos = 6
    private static let eventoComecadoMin = 60
    private static let maxEventosNaTela = 2

    // Os 2 primeiros eventos que ainda valem, na ordem em que o app mandou. Conta de menor não vê
    // eventos. Lista vazia = o widget fica no modelo simples, sem aviso de "sem eventos".
    static func eventos(_ d: SolRetrato, agora: Date) -> [SolEventoTexto] {
        if d.menor || !d.blocoEventos || d.eventos.isEmpty { return [] }
        let diaHoje = dia(SolLeitura.dataISO(agora))
        if diaHoje < 0 { return [] }
        let c = SolLeitura.calendario.dateComponents([.hour, .minute], from: agora)
        let minutosAgora = (c.hour ?? 0) * 60 + (c.minute ?? 0)

        var lista: [SolEventoTexto] = []
        for e in d.eventos {
            if lista.count >= maxEventosNaTela { break }
            let diaDoEvento = dia(e.dia)
            if e.titulo.isEmpty || diaDoEvento < diaHoje || diaDoEvento > diaHoje + diasDeEventos { continue }
            let hm = horaDaParada(e.hora)
            if diaDoEvento == diaHoje, let hm = hm, hm.hora * 60 + hm.minuto + eventoComecadoMin < minutosAgora { continue }

            var texto = SolEventoTexto()
            texto.rotulo = rotuloDoEvento(e, faltam: diaDoEvento - diaHoje, diaDoEvento: diaDoEvento, hm: hm)
            texto.titulo = e.titulo
            texto.caminho = SolWidgetDados.caminhoValido(e.caminho) ? e.caminho : SolTelas.eventos
            lista.append(texto)
        }
        return lista
    }

    // "HOJE 19h", "AMANHÃ 19h30", "SÁB 26/12"
    private static func rotuloDoEvento(_ e: SolEvento, faltam: Int, diaDoEvento: Int, hm: HoraMinuto?) -> String {
        var rotulo: String
        if faltam == 0 {
            rotulo = "HOJE"
        } else if faltam == 1 {
            rotulo = "AMANHÃ"
        } else {
            // O dia 0 da contagem (01/01/1970) foi uma quinta-feira
            let nomes = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"]
            let semana = nomes[((diaDoEvento + 4) % 7 + 7) % 7]
            let partes = e.dia.split(separator: "-")
            rotulo = partes.count == 3 ? "\(semana) \(partes[2])/\(partes[1])" : semana
        }
        if let hm = hm, hm.hora <= 23, hm.minuto <= 59 {
            rotulo += hm.minuto == 0 ? " \(hm.hora)h" : String(format: " %dh%02d", hm.hora, hm.minuto)
        }
        return rotulo
    }

    // ─── Próxima viagem e próxima parada ─────────────────────────────────────────────────────

    static func painel(_ d: SolRetrato, agora: Date) -> SolPainel {
        var p = SolPainel()
        p.rotulo = "PRÓXIMA VIAGEM"

        // O app não soube dizer (a lista de viagens não carregou): não afirma "sem viagem"
        if !d.viagemInformada { return semDados(p) }
        guard let vg = d.viagem else {
            p.linha = "Sem viagem marcada"
            p.rodape = "Toque para planejar"
            return p
        }
        if vg.destino.isEmpty { return semDados(p) }
        if SolWidgetDados.caminhoValido(vg.caminho) { p.caminho = vg.caminho }

        let hoje = SolLeitura.dataISO(agora)
        let diaHoje = dia(hoje)
        let diaChegada = dia(vg.chegada)
        var diaSaida = dia(vg.saida)
        if diaSaida < diaChegada { diaSaida = diaChegada }

        if diaChegada < 0 {
            // Roteiro sem datas: não há contagem a fazer
            p.rotulo = "SEU ROTEIRO"
            p.linha = vg.destino
            p.rodape = "Abrir o roteiro"
            p.pilula = vg.destino
            return p
        }
        if diaSaida < diaHoje {
            // A viagem do retrato já terminou e o app não foi aberto depois: não há o que afirmar
            p.caminho = SolTelas.roteiros
            return semDados(p)
        }
        if diaChegada > diaHoje {
            let faltam = diaChegada - diaHoje
            p.numero = "\(faltam)"
            p.linha = faltam == 1 ? "dia para \(vg.destino)" : "dias para \(vg.destino)"
            p.rodape = vg.datas
            let partes = vg.chegada.split(separator: "-")
            let diaMes = partes.count == 3 ? "\(partes[2])/\(partes[1])" : ""
            p.pilula = "Próx. \(vg.destino) · \(diaMes)"
            return p
        }

        // Viagem em andamento: a próxima parada de hoje, com a hora, e "Abrir o roteiro" (sem mapa)
        if vg.temRoteiro { p.caminho = SolTelas.hoje }
        if vg.temRoteiro, let parada = proximaParada(d, hoje: hoje, agora: agora) {
            p.rotulo = "PRÓXIMA PARADA"
            p.numero = parada.hora
            p.ehHora = true
            p.linha = parada.nome
            p.rodape = "Abrir o roteiro"
            p.pilula = parada.hora.isEmpty ? parada.nome : "\(parada.hora) · \(parada.nome)"
        } else {
            p.rotulo = "VIAGEM EM ANDAMENTO"
            p.linha = vg.destino
            p.rodape = vg.temRoteiro ? "Abrir o roteiro" : vg.datas
            p.pilula = "Hoje em \(vg.destino)"
        }
        return p
    }

    private static func semDados(_ painel: SolPainel) -> SolPainel {
        var p = painel
        p.linha = "Não há dados disponíveis"
        p.rodape = "Toque para abrir a Sol"
        return p
    }

    private struct ProximaParada {
        let hora: String
        let nome: String
    }

    // Próxima parada de hoje: a primeira da lista (na ordem do roteiro) que ainda não ficou para trás.
    private static func proximaParada(_ d: SolRetrato, hoje: String, agora: Date) -> ProximaParada? {
        let c = SolLeitura.calendario.dateComponents([.hour, .minute], from: agora)
        let minutosAgora = (c.hour ?? 0) * 60 + (c.minute ?? 0)
        for parada in d.paradas {
            if parada.dia != hoje || parada.nome.isEmpty { continue }
            guard let hm = horaDaParada(parada.hora), hm.hora <= 23, hm.minuto <= 59 else {
                return ProximaParada(hora: "", nome: parada.nome)
            }
            if hm.hora * 60 + hm.minuto >= minutosAgora - toleranciaParadaMin {
                return ProximaParada(hora: String(format: "%02d:%02d", hm.hora, hm.minuto), nome: parada.nome)
            }
        }
        return nil
    }

    private struct HoraMinuto {
        let hora: Int
        let minuto: Int
    }

    // "19:00" ou "19h00" no começo do texto
    private static func horaDaParada(_ texto: String) -> HoraMinuto? {
        guard let re = try? NSRegularExpression(pattern: "^([0-9]{1,2})[:h]([0-9]{2})", options: []) else { return nil }
        let ns = texto as NSString
        guard let achado = re.firstMatch(in: texto, options: [], range: NSRange(location: 0, length: ns.length)),
              achado.numberOfRanges == 3,
              let h = Int(ns.substring(with: achado.range(at: 1))),
              let m = Int(ns.substring(with: achado.range(at: 2))) else { return nil }
        return HoraMinuto(hora: h, minuto: m)
    }

    // ─── Ajudas ──────────────────────────────────────────────────────────────────────────────

    private static func maiuscula(_ s: String) -> String {
        guard let primeira = s.first else { return s }
        return String(primeira).uppercased(with: Locale(identifier: "pt_BR")) + String(s.dropFirst())
    }

    // "17:40" no relógio do celular
    private static func hora(_ ms: Double) -> String {
        let c = SolLeitura.calendario.dateComponents([.hour, .minute], from: Date(timeIntervalSince1970: ms / 1000))
        return String(format: "%02d:%02d", c.hour ?? 0, c.minute ?? 0)
    }

    // "2026-10-18" → número do dia (para contar dias sem depender de fuso); -1 se não for uma data
    private static func dia(_ iso: String) -> Int {
        guard SolLeitura.casaInteiro(iso, "^[0-9]{4}-[0-9]{2}-[0-9]{2}$") else { return -1 }
        let partes = iso.split(separator: "-")
        guard partes.count == 3, let ano = Int(partes[0]), let mes = Int(partes[1]), let diaDoMes = Int(partes[2]) else { return -1 }
        var utc = Calendar(identifier: .gregorian)
        utc.timeZone = TimeZone(secondsFromGMT: 0) ?? TimeZone.current
        guard let data = utc.date(from: DateComponents(year: ano, month: mes, day: diaDoMes)) else { return -1 }
        return SolLeitura.inteiro((data.timeIntervalSince1970 / 86400).rounded(.down))
    }
}

// ─── Tela de bloqueio: o que desenhar ────────────────────────────────────────────────────────
// Círculo: símbolo do tempo e temperatura. Retângulo: o tempo e mais duas linhas. Linha: um texto só.
// Ordem do que aparece (igual nos três formatos):
//   1. sem retrato (ninguém entrou na conta)  → "Entre na Sol"
//   2. alerta severo oficial em vigor          → o alerta no lugar do resto
//   3. em viagem com roteiro: a próxima parada de hoje e quantos dias faltam para o próximo destino
//      (só se a pessoa não desligou isso em Configurar widget)
//   4. o próximo evento
// Fora de viagem, com a mesma escolha ligada, entra depois do evento a contagem para a próxima viagem.
// Conta de menor: só tempo e alerta severo.

struct SolBloqueioLinha {
    var simbolo = ""    // nome do símbolo do sistema
    var destaque = ""   // a parte em negrito: "19:00", "HOJE 19h", "3 dias"
    var texto = ""
    var caminho = SolTelas.inicio
}

struct SolBloqueio {
    /// Ninguém entrou na conta
    var semConta = false
    /// Alerta severo em vigor: toma o lugar do resto
    var alerta = false
    var tituloDoAlerta = ""
    var fonteDoAlerta = ""
    /// Bloco Tempo ligado
    var comTempo = true
    var simboloDoTempo = "sun.max.fill"
    var temp = ""       // "27°"; vazio = sem dado
    var condicao = ""
    var chuva = ""      // "10%"; vazio = a fonte não informou
    var haQuanto = ""   // "há 2 h" quando o dado é antigo; vazio = dado recente
    /// O que vem depois do tempo, já na ordem em que deve aparecer
    var linhas: [SolBloqueioLinha] = []
    /// Tela que o toque no círculo abre (tempo, alerta, configurar ou o Início)
    var caminho = SolTelas.tempo

    /// Tela que o toque no retângulo e na linha abre: a do primeiro item; sem item, a do círculo
    var caminhoPrincipal: String {
        if semConta || alerta { return caminho }
        return linhas.first?.caminho ?? caminho
    }

    // ─── Círculo ─────────────────────────────────────────────────────────────────────────────

    var simboloDoCirculo: String {
        return alerta ? "exclamationmark.triangle.fill" : simboloDoTempo
    }

    var textoDoCirculo: String {
        if alerta { return "Alerta" }
        if semConta || !comTempo { return "Sol" }
        return temp.isEmpty ? "–" : temp
    }

    /// O que o leitor de tela fala no círculo
    var leituraDoCirculo: String {
        if semConta { return "Sol. Entre na Sol. Toque para abrir" }
        if alerta { return "Alerta severo. \(tituloDoAlerta). Toque para ver o aviso" }
        if !comTempo { return "Sol. Tempo desligado. Toque para configurar" }
        if temp.isEmpty { return "Tempo: não há dados disponíveis" }
        if haQuanto.isEmpty { return "Tempo: \(temp), \(condicao)" }
        return "Tempo: \(temp), \(condicao), atualizado \(haQuanto)"
    }

    // ─── Retângulo ───────────────────────────────────────────────────────────────────────────

    /// O que vem depois da temperatura na linha do tempo: a condição ou, com dado antigo, "· há 2 h"
    var depoisDaTemperatura: String {
        return haQuanto.isEmpty ? " \(condicao)" : " · \(haQuanto)"
    }

    /// Com a linha do tempo cabem mais duas; sem ela, três
    var linhasDoRetangulo: [SolBloqueioLinha] {
        return Array(linhas.prefix(comTempo ? 2 : 3))
    }

    // ─── Linha de texto ──────────────────────────────────────────────────────────────────────

    var simboloDaLinha: String {
        if alerta { return "exclamationmark.triangle.fill" }
        if !temp.isEmpty { return simboloDoTempo }
        return linhas.first?.simbolo ?? simboloDoTempo
    }

    var textoDaLinha: String {
        if semConta { return "Entre na Sol" }
        if alerta { return "Alerta severo · \(fonteDoAlerta)" }
        var partes: [String] = []
        if !temp.isEmpty { partes.append(temp) }
        if let primeira = linhas.first {
            partes.append(primeira.destaque.isEmpty ? primeira.texto : "\(primeira.destaque) \(primeira.texto)")
        } else if !temp.isEmpty {
            partes.append(condicao)
            if !haQuanto.isEmpty {
                partes.append(haQuanto)
            } else if !chuva.isEmpty {
                partes.append("chuva \(chuva)")
            }
        }
        if partes.isEmpty { return comTempo ? "Não há dados disponíveis" : "Sol · tempo desligado" }
        return partes.joined(separator: " · ")
    }
}

extension SolDesenho {
    static func bloqueio(_ entrada: SolEntrada) -> SolBloqueio {
        var b = SolBloqueio()
        guard let d = entrada.retrato else {
            b.semConta = true
            b.caminho = SolTelas.inicio
            return b
        }
        let agora = entrada.date
        let agoraMs = agora.timeIntervalSince1970 * 1000

        // Alerta severo: a mesma conferência de validade dos widgets da tela inicial
        if let a = d.alerta, a.ate > agoraMs, !a.titulo.isEmpty {
            b.alerta = true
            b.tituloDoAlerta = a.titulo
            b.fonteDoAlerta = a.fonte.isEmpty ? "fonte oficial" : a.fonte
            b.caminho = SolWidgetDados.caminhoValido(a.caminho) ? a.caminho : SolTelas.inicio
            return b
        }

        // Tempo
        let noite = ehNoite(agora)
        b.comTempo = d.blocoTempo
        b.simboloDoTempo = noite ? "moon.stars.fill" : "sun.max.fill"
        b.caminho = d.blocoTempo ? SolTelas.tempo : SolTelas.configurar
        if d.blocoTempo, let tempo = d.tempo, let temp = tempo.temp {
            let tipoTempo = tipoDeTempo(tempo.codigo)
            b.temp = "\(SolLeitura.inteiro(max(-999, min(999, temp)).rounded()))°"
            b.condicao = condicao(tipoTempo, noite: noite)
            b.simboloDoTempo = simboloDoTempo(tipoTempo, noite: noite)
            if let chuva = tempo.chuva {
                b.chuva = "\(chuva)%"
            }
            let minutos = tempo.em > 0 ? ((agoraMs - tempo.em) / 60000).rounded(.down) : -1
            if minutos >= dadoAntigoMin {
                b.haQuanto = haQuanto(minutos)
            }
        }

        // Conta de menor: só tempo e alerta severo
        if d.menor { return b }

        let hoje = SolLeitura.dataISO(agora)
        let diaHoje = dia(hoje)
        var parada: SolBloqueioLinha?
        var contagem: SolBloqueioLinha?
        var emViagem = false

        // Próxima parada e contagem: só com o bloco da viagem ligado e sem a pessoa ter desligado na tela de bloqueio
        if d.blocoViagem, d.paradaNoBloqueio, diaHoje >= 0, let vg = d.viagem, !vg.destino.isEmpty {
            let diaChegada = dia(vg.chegada)
            var diaSaida = dia(vg.saida)
            if diaSaida < diaChegada { diaSaida = diaChegada }
            let caminhoDaViagem = SolWidgetDados.caminhoValido(vg.caminho) ? vg.caminho : SolTelas.roteiros

            if diaChegada > diaHoje {
                // Viagem que ainda vai começar
                contagem = linhaDaContagem(vg.destino, faltam: diaChegada - diaHoje, caminho: caminhoDaViagem)
            } else if diaChegada >= 0, diaSaida >= diaHoje {
                // Viagem em andamento
                emViagem = true
                if vg.temRoteiro, let proxima = proximaParada(d, hoje: hoje, agora: agora) {
                    var linha = SolBloqueioLinha()
                    linha.simbolo = "mappin.and.ellipse"
                    linha.destaque = proxima.hora
                    linha.texto = proxima.nome
                    linha.caminho = SolTelas.hoje
                    parada = linha
                }
                if let destino = d.proximoDestino {
                    let diaDoDestino = dia(destino.chegada)
                    if diaDoDestino > diaHoje {
                        contagem = linhaDaContagem(destino.destino, faltam: diaDoDestino - diaHoje, caminho: SolTelas.roteiros)
                    }
                }
            }
        }

        // Eventos: os mesmos que o widget médio mostraria (a função já tira os vencidos e respeita o bloco)
        var linhasDosEventos: [SolBloqueioLinha] = []
        for e in eventos(d, agora: agora) {
            var linha = SolBloqueioLinha()
            linha.simbolo = "calendar"
            linha.destaque = e.rotulo
            linha.texto = e.titulo
            linha.caminho = e.caminho
            linhasDosEventos.append(linha)
        }

        if emViagem {
            if let parada = parada { b.linhas.append(parada) }
            if let contagem = contagem { b.linhas.append(contagem) }
            b.linhas.append(contentsOf: linhasDosEventos)
        } else {
            if let primeiro = linhasDosEventos.first { b.linhas.append(primeiro) }
            if let contagem = contagem { b.linhas.append(contagem) }
            b.linhas.append(contentsOf: linhasDosEventos.dropFirst())
        }
        return b
    }

    // "3 dias até Bananeiras", "1 dia até Bananeiras"
    private static func linhaDaContagem(_ destino: String, faltam: Int, caminho: String) -> SolBloqueioLinha {
        var linha = SolBloqueioLinha()
        linha.simbolo = "signpost.right.fill"
        linha.destaque = faltam == 1 ? "1 dia" : "\(faltam) dias"
        linha.texto = "até \(destino)"
        linha.caminho = caminho
        return linha
    }

    // Símbolo do sistema para o tempo (a mesma divisão de tipoDeTempo); de uma cor só
    private static func simboloDoTempo(_ tipoTempo: Int, noite: Bool) -> String {
        switch tipoTempo {
        case 0: return noite ? "moon.stars.fill" : "sun.max.fill"
        case 1: return noite ? "cloud.moon.fill" : "cloud.sun.fill"
        case 2: return "cloud.fill"
        case 4: return "cloud.bolt.rain.fill"
        default: return "cloud.rain.fill"
        }
    }
}

// ─── Quando redesenhar ───────────────────────────────────────────────────────────────────────

struct SolEntrada: TimelineEntry {
    let date: Date
    let retrato: SolRetrato?
    /// Foto do carrossel para este momento (só no widget médio, com o bloco Fotos ligado)
    let foto: UIImage?
    let legenda: String
    /// Quantas miniaturas do retrato existem no celular
    let fotosNoCelular: Int
}

// Relê o retrato guardado e deixa prontos os desenhos das próximas 24 horas, de meia em meia hora
// (para "atualizado há ...", o dia/noite, a próxima parada e os eventos continuarem certos), e os das
// próximas viradas de dia (para a contagem "faltam N dias").
// Antes disso, nos widgets que mostram o tempo, renova o tempo quando ele está velho (SolTempoRede):
// é a única coisa que o widget busca na internet. Com a posição da cidade no retrato, o iPhone é
// chamado a recarregar em cerca de meia hora; os desenhos já prontos valem se ele atrasar.
struct SolProvedor: TimelineProvider {
    let tipo: SolTipo

    private static let ladoDaFoto = 360
    private static let meiaHora: TimeInterval = 1800

    func placeholder(in context: Context) -> SolEntrada {
        let agora = Date()
        return SolEntrada(date: agora, retrato: SolRetrato.exemplo(agora: agora), foto: nil, legenda: "", fotosNoCelular: 0)
    }

    func getSnapshot(in context: Context, completion: @escaping (SolEntrada) -> Void) {
        let agora = Date()
        let retrato = SolWidgetDados.ler()
        // Na lista de widgets do iPhone, sem conta: mostra o exemplo
        if retrato == nil && context.isPreview {
            completion(SolEntrada(date: agora, retrato: SolRetrato.exemplo(agora: agora), foto: nil, legenda: "", fotosNoCelular: 0))
            return
        }
        completion(entradas(retrato, datas: [agora]).first
            ?? SolEntrada(date: agora, retrato: retrato, foto: nil, legenda: "", fotosNoCelular: 0))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<SolEntrada>) -> Void) {
        let agora = Date()
        guard let retrato = SolWidgetDados.ler() else {
            SolWidgetDados.esquecerAjustes()
            completion(linhaDoTempo(nil, agora: agora, novaTentativaEm: nil))
            return
        }

        // O widget "Próxima viagem" não mostra o tempo: nunca usa a internet
        let velho = tipo != .viagem && SolTempoRede.vencido(retrato, agora: agora)
        if !velho {
            completion(linhaDoTempo(retrato, agora: agora, novaTentativaEm: nil))
            return
        }
        // Seta da foto tocada agora: troca a foto na hora e deixa o tempo para daqui a pouco
        if SolWidgetDados.setaTocadaHaPouco(agora) {
            completion(linhaDoTempo(retrato, agora: agora, novaTentativaEm: 3 * 60))
            return
        }

        let provedor = self
        let nome = tipo == .tempo ? SolWidgetDados.tipoTempo : SolWidgetDados.tipoMedio
        SolTempoRede.renovar(retrato, tipo: nome) { deuCerto in
            // Relê: o retrato pode ter mudado (ou sumido, se a pessoa saiu da conta) durante a busca
            let depois = Date()
            completion(provedor.linhaDoTempo(SolWidgetDados.ler(), agora: depois, novaTentativaEm: deuCerto ? nil : 15 * 60))
        }
    }

    // "novaTentativaEm": o tempo está velho e não foi renovado agora; pede nova recarga nesse prazo (s)
    private func linhaDoTempo(_ lido: SolRetrato?, agora: Date, novaTentativaEm: TimeInterval?) -> Timeline<SolEntrada> {
        guard let retrato = lido else {
            // Ninguém entrou na conta: o app pede novo desenho quando alguém entrar
            let unica = SolEntrada(date: agora, retrato: nil, foto: nil, legenda: "", fotosNoCelular: 0)
            return Timeline(entries: [unica], policy: .after(agora.addingTimeInterval(6 * 3600)))
        }

        var momentos: [TimeInterval] = []
        // Próximas viradas de meia hora, por 24 horas
        var t = ((agora.timeIntervalSince1970 / SolProvedor.meiaHora).rounded(.down) + 1) * SolProvedor.meiaHora
        for _ in 0..<48 {
            momentos.append(t)
            t += SolProvedor.meiaHora
        }
        let fim = t - SolProvedor.meiaHora
        // Próximas viradas de dia (as que passam de 24 horas ficam de reserva, se o iPhone atrasar)
        let calendario = SolLeitura.calendario
        let inicioDeHoje = calendario.startOfDay(for: agora)
        for n in 1...4 {
            if let virada = calendario.date(byAdding: .day, value: n, to: inicioDeHoje) {
                momentos.append(virada.timeIntervalSince1970)
            }
        }
        // Fim do alerta severo: o widget volta ao normal na hora
        if let alerta = retrato.alerta, alerta.ate.isFinite {
            momentos.append(alerta.ate / 1000 + 1)
        }
        // Evento com hora sai do widget 1 hora depois de começar
        if tipo == .medio, retrato.blocoEventos, !retrato.menor {
            for evento in retrato.eventos {
                if let comeco = SolLeitura.instante(dia: evento.dia, hora: evento.hora) {
                    momentos.append(comeco.timeIntervalSince1970 + 3600 + 60)
                }
            }
        }

        let agoraS = agora.timeIntervalSince1970
        var datas: [Date] = [agora]
        var ultimo = agoraS
        for momento in momentos.sorted() where momento > agoraS && momento <= agoraS + 5 * 86400 {
            if momento - ultimo < 1 { continue }
            datas.append(Date(timeIntervalSince1970: momento))
            ultimo = momento
        }

        // Quando o iPhone deve recarregar: sem a posição da cidade, só no fim dos desenhos prontos; com
        // ela, quando o tempo completar meia hora (no mínimo daqui a 5 minutos, no máximo daqui a 30)
        var recarga = fim
        if tipo != .viagem, retrato.blocoTempo, let tempo = retrato.tempo, tempo.temCoordenadas {
            if let prazo = novaTentativaEm {
                recarga = agoraS + prazo
            } else {
                recarga = min(max(tempo.em / 1000 + SolProvedor.meiaHora, agoraS + 300), agoraS + SolProvedor.meiaHora)
            }
        }
        return Timeline(entries: entradas(retrato, datas: datas), policy: .after(Date(timeIntervalSince1970: recarga)))
    }

    // Um desenho por momento. As fotos são abertas uma vez só e reaproveitadas.
    private func entradas(_ retrato: SolRetrato?, datas: [Date]) -> [SolEntrada] {
        var fotos: [SolFoto] = []
        if tipo == .medio, let r = retrato, !r.menor, r.blocoFotos {
            fotos = SolWidgetDados.fotosNoCelular(r)
        }
        // As setas ‹ › andam a partir da "foto da vez"
        let passo = fotos.count > 1 ? SolWidgetDados.passoDaFoto() : 0
        var abertas: [String: UIImage] = [:]
        var falharam = Set<String>()

        var lista: [SolEntrada] = []
        for data in datas {
            var foto: UIImage?
            var legenda = ""
            if !fotos.isEmpty {
                // A foto muda a cada meia hora, dando a volta no fim da lista
                let vez = SolLeitura.inteiro((data.timeIntervalSince1970 / SolProvedor.meiaHora).rounded(.down))
                let primeira = (((vez % fotos.count) + passo) % fotos.count + fotos.count) % fotos.count
                for k in 0..<fotos.count {
                    let f = fotos[(primeira + k) % fotos.count]
                    if falharam.contains(f.arquivo) { continue }
                    if abertas[f.arquivo] == nil {
                        if let imagem = SolWidgetDados.abrirFoto(f.arquivo, ladoMaximo: SolProvedor.ladoDaFoto) {
                            abertas[f.arquivo] = imagem
                        } else {
                            falharam.insert(f.arquivo)
                            continue
                        }
                    }
                    foto = abertas[f.arquivo]
                    legenda = f.legenda
                    break
                }
            }
            lista.append(SolEntrada(date: data, retrato: retrato, foto: foto, legenda: legenda, fotosNoCelular: fotos.count))
        }
        return lista
    }
}

// ─── Cores (as mesmas do Android; alerta e cartão da viagem não mudam no tema escuro) ────────────

private func solCor(_ hex: UInt32) -> Color {
    return Color(
        red: Double((hex >> 16) & 0xFF) / 255,
        green: Double((hex >> 8) & 0xFF) / 255,
        blue: Double(hex & 0xFF) / 255
    )
}

struct SolCores {
    let escuro: Bool

    var fundo: Color { escuro ? solCor(0x12222E) : solCor(0xFFFFFF) }
    var fundoTempoInicio: Color { escuro ? solCor(0x173F58) : solCor(0xE8F6FB) }
    var fundoTempoFim: Color { escuro ? solCor(0x12222E) : solCor(0xFFFFFF) }
    var texto: Color { escuro ? solCor(0xFFFFFF) : solCor(0x0E2F45) }
    var texto2: Color { escuro ? solCor(0xC4D3DC) : solCor(0x44565D) }
    var destaque: Color { escuro ? solCor(0x8FD0E8) : solCor(0x0B5F8A) }
    var painel: Color { escuro ? solCor(0x1C3345) : solCor(0xF3F5F7) }
    var linha: Color { escuro ? solCor(0x2A4558) : solCor(0xE6EAEE) }

    var fundoTempo: LinearGradient { SolCores.degrade(fundoTempoInicio, fundoTempoFim) }
    static let fundoViagem = degrade(solCor(0x0B5F8A), solCor(0x0E2F45))
    static let fundoAlerta = degrade(solCor(0xC4321F), solCor(0x8A1C1C))
    static let fundoFoto = degrade(solCor(0xB5E2EC), solCor(0x0B5F8A))

    // Do canto de cima à esquerda para o canto de baixo à direita
    static func degrade(_ inicio: Color, _ fim: Color) -> LinearGradient {
        return LinearGradient(gradient: Gradient(colors: [inicio, fim]), startPoint: .topLeading, endPoint: .bottomTrailing)
    }
}

private func solFonte(_ tamanho: CGFloat, _ peso: Font.Weight = .regular) -> Font {
    return Font.system(size: tamanho, weight: peso)
}

// ─── Ajustes que dependem da versão do iPhone ─────────────────────────────────────────────────

extension View {
    // Fundo do widget: do iPhone 17 (iOS 17) em diante o fundo é entregue ao sistema
    @ViewBuilder
    func solFundo<Fundo: View>(_ fundo: Fundo) -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            self.containerBackground(for: .widget) { fundo }
        } else {
            self.background(fundo)
        }
    }

    // Olhos e boca da figura continuam visíveis quando o iPhone pinta o widget de uma cor só
    @ViewBuilder
    func solRealce() -> some View {
        if #available(iOSApplicationExtension 16.0, *) {
            self.widgetAccentable()
        } else {
            self
        }
    }
}

extension WidgetConfiguration {
    // As margens e o fundo são os do próprio desenho, em qualquer versão do iPhone
    func solAjustes() -> some WidgetConfiguration {
        if #available(iOSApplicationExtension 17.0, *) {
            return self.contentMarginsDisabled().containerBackgroundRemovable(false)
        } else {
            return self
        }
    }
}

// ─── A tela de cada widget ───────────────────────────────────────────────────────────────────

struct SolWidgetVisao: View {
    let tipo: SolTipo
    let entrada: SolEntrada

    @Environment(\.colorScheme) private var esquema
    @Environment(\.redactionReasons) private var motivos

    var body: some View {
        let cores = SolCores(escuro: esquema == .dark)
        let origem = tipo.origem
        switch SolDesenho.montar(tipo: tipo, entrada: entrada) {
        case .mensagem(let titulo, let texto, let caminho):
            SolVisaoMensagem(titulo: titulo, texto: texto, cores: cores)
                .widgetURL(SolWidgetDados.endereco(caminho, origem: origem))
                .solFundo(cores.fundo)

        case .alerta(let rotulo, let titulo, let fonte, let caminho):
            SolVisaoAlerta(rotulo: rotulo, titulo: titulo, fonte: fonte, medio: tipo == .medio)
                .widgetURL(SolWidgetDados.endereco(caminho, origem: origem))
                .solFundo(SolCores.fundoAlerta)

        case .tempo(let t):
            SolVisaoTempo(t: t, cores: cores)
                .widgetURL(SolWidgetDados.endereco(SolTelas.tempo, origem: origem))
                .solFundo(cores.fundoTempo)

        case .viagem(let p):
            SolVisaoPainel(p: p, tamanhoDias: 40, tamanhoHora: 30, tamanhoLinha: 13, linhasDoRotulo: 1,
                           margens: EdgeInsets(top: 12, leading: 14, bottom: 12, trailing: 12))
                .widgetURL(SolWidgetDados.endereco(p.caminho, origem: origem))
                .solFundo(SolCores.fundoViagem)

        case .medio(let m):
            // "Ocultar fotos com o celular bloqueado": o iPhone avisa quando o widget aparece bloqueado
            SolVisaoMedio(m: m, origem: origem, cores: cores,
                          ocultarFoto: m.ocultarFotosNoBloqueio && motivos.contains(.privacy))
                .widgetURL(SolWidgetDados.endereco(m.caminhoEsquerda, origem: origem))
                .solFundo(cores.fundo)
        }
    }
}

// ─── Tela de bloqueio (iOS 16 em diante) ─────────────────────────────────────────────────────
// O widget "Tempo" escolhe o desenho pelo formato em que foi colocado: na tela inicial, o de sempre
// (SolWidgetVisao, sem mudança nenhuma); na tela de bloqueio, o reduzido. No iOS 15 os formatos da
// tela de bloqueio não existem, e o caminho é sempre o de sempre.

struct SolWidgetTempoVisao: View {
    let entrada: SolEntrada

    @Environment(\.widgetFamily) private var formato

    var body: some View {
        if #available(iOS 16.0, *) {
            switch formato {
            case .accessoryCircular, .accessoryRectangular, .accessoryInline:
                SolVisaoBloqueio(entrada: entrada, formato: formato)
            default:
                SolWidgetVisao(tipo: .tempo, entrada: entrada)
            }
        } else {
            SolWidgetVisao(tipo: .tempo, entrada: entrada)
        }
    }
}

// Tudo aqui é de uma cor só: o iPhone pinta os widgets da tela de bloqueio com a cor do relógio.
// Por isso só há texto e símbolos do sistema, sem as cores e as figuras da tela inicial, e sem fotos.
@available(iOS 16.0, *)
private struct SolVisaoBloqueio: View {
    let entrada: SolEntrada
    let formato: WidgetFamily

    var body: some View {
        let b = SolDesenho.bloqueio(entrada)
        switch formato {
        case .accessoryCircular:
            SolBloqueioCirculo(b: b)
                .widgetURL(SolWidgetDados.endereco(b.caminho, origem: "bloqueio"))
                .solFundo(Color.clear)
        case .accessoryRectangular:
            SolBloqueioRetangulo(b: b)
                .widgetURL(SolWidgetDados.endereco(b.caminhoPrincipal, origem: "bloqueio"))
                .solFundo(Color.clear)
        default:
            SolBloqueioTexto(b: b)
                .widgetURL(SolWidgetDados.endereco(b.caminhoPrincipal, origem: "bloqueio"))
                .solFundo(Color.clear)
        }
    }
}

// Círculo: o símbolo do tempo e a temperatura. Com alerta severo, o triângulo e "Alerta".
@available(iOS 16.0, *)
private struct SolBloqueioCirculo: View {
    let b: SolBloqueio

    var body: some View {
        ZStack {
            AccessoryWidgetBackground()
            VStack(alignment: .center, spacing: 0) {
                Image(systemName: b.simboloDoCirculo)
                    .font(Font.system(size: 17, weight: .semibold))
                    .widgetAccentable()
                Text(b.textoDoCirculo)
                    .font(Font.system(size: 15, weight: .bold))
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
            }
            .padding(5)
            // Dado antigo do tempo: o número fica mais apagado (no círculo não cabe "há 2 h")
            .opacity(b.haQuanto.isEmpty ? 1 : 0.6)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(b.leituraDoCirculo))
    }
}

// Retângulo: até três linhas. A do tempo e mais duas (alerta, parada, contagem ou evento).
@available(iOS 16.0, *)
private struct SolBloqueioRetangulo: View {
    let b: SolBloqueio

    var body: some View {
        VStack(alignment: .leading, spacing: 1) {
            if b.semConta {
                cabecalho(simbolo: "sun.max.fill", texto: "Sol")
                frase("Entre na Sol")
                frase("Toque para abrir")
            } else if b.alerta {
                cabecalho(simbolo: "exclamationmark.triangle.fill", texto: "ALERTA SEVERO · \(b.fonteDoAlerta.uppercased(with: Locale(identifier: "pt_BR")))")
                Text(b.tituloDoAlerta)
                    .font(Font.system(size: 13, weight: .semibold))
                    .lineLimit(2)
                    .minimumScaleFactor(0.8)
            } else {
                if b.comTempo {
                    linhaDoTempo
                } else if b.linhas.isEmpty {
                    cabecalho(simbolo: "sun.max.fill", texto: "Sol")
                    frase("Tempo desligado")
                    frase("Toque para configurar")
                }
                ForEach(0..<b.linhasDoRetangulo.count, id: \.self) { i in
                    linha(b.linhasDoRetangulo[i])
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }

    // "☀ 27° Sol" e, à direita, a chance de chuva
    private var linhaDoTempo: some View {
        HStack(alignment: .center, spacing: 4) {
            Image(systemName: b.simboloDoTempo)
                .font(Font.system(size: 13, weight: .semibold))
                .frame(width: 17, alignment: .center)
                .widgetAccentable()
                .accessibilityHidden(true)
            if b.temp.isEmpty {
                Text("Não há dados disponíveis")
                    .font(Font.system(size: 13, weight: .semibold))
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            } else {
                (Text(b.temp).fontWeight(.heavy) + Text(b.depoisDaTemperatura))
                    .font(Font.system(size: 15, weight: .semibold))
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            }
            Spacer(minLength: 2)
            if !b.temp.isEmpty && b.haQuanto.isEmpty && !b.chuva.isEmpty {
                HStack(alignment: .center, spacing: 1) {
                    Image(systemName: "drop.fill")
                        .font(Font.system(size: 9, weight: .semibold))
                    Text(b.chuva)
                        .font(Font.system(size: 12, weight: .semibold))
                        .lineLimit(1)
                }
                .fixedSize()
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(Text("chance de chuva \(b.chuva)"))
            }
        }
    }

    // "19:00 Jantar no centro", "HOJE 19h Show na praça", "3 dias até Bananeiras"
    private func linha(_ l: SolBloqueioLinha) -> some View {
        let destaque: String = l.destaque.isEmpty ? "" : l.destaque + " "
        return HStack(alignment: .center, spacing: 4) {
            Image(systemName: l.simbolo)
                .font(Font.system(size: 11, weight: .semibold))
                .frame(width: 17, alignment: .center)
                .accessibilityHidden(true)
            (Text(destaque).fontWeight(.bold) + Text(l.texto))
                .font(Font.system(size: 13))
                .lineLimit(1)
                .truncationMode(.tail)
            Spacer(minLength: 0)
        }
    }

    private func cabecalho(simbolo: String, texto: String) -> some View {
        HStack(alignment: .center, spacing: 4) {
            Image(systemName: simbolo)
                .font(Font.system(size: 12, weight: .bold))
                .accessibilityHidden(true)
            Text(texto)
                .font(Font.system(size: 12, weight: .bold))
                .lineLimit(1)
                .minimumScaleFactor(0.7)
            Spacer(minLength: 0)
        }
        .widgetAccentable()
    }

    private func frase(_ texto: String) -> some View {
        Text(texto)
            .font(Font.system(size: 13))
            .lineLimit(1)
            .minimumScaleFactor(0.7)
    }
}

// Linha de texto ao lado da data: um símbolo e uma frase curta
@available(iOS 16.0, *)
private struct SolBloqueioTexto: View {
    let b: SolBloqueio

    var body: some View {
        Label {
            Text(b.textoDaLinha)
        } icon: {
            Image(systemName: b.simboloDaLinha)
        }
    }
}

// Mensagem simples: "Entre na Sol", bloco desligado, conta de menor
private struct SolVisaoMensagem: View {
    let titulo: String
    let texto: String
    let cores: SolCores

    var body: some View {
        VStack(alignment: .center, spacing: 0) {
            SolFigura(humor: .sol, lado: 40)
            Text(titulo)
                .font(solFonte(16, .black))
                .foregroundColor(cores.texto)
                .multilineTextAlignment(.center)
                .lineLimit(2)
                .minimumScaleFactor(0.7)
                .padding(.top, 6)
            Text(texto)
                .font(solFonte(12))
                .foregroundColor(cores.texto2)
                .multilineTextAlignment(.center)
                .lineLimit(3)
                .minimumScaleFactor(0.7)
                .padding(.top, 2)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .center)
        .padding(12)
    }
}

// Alerta severo oficial: título como veio da fonte, nome da fonte e a hora em que a Sol o registrou
private struct SolVisaoAlerta: View {
    let rotulo: String
    let titulo: String
    let fonte: String
    let medio: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .center, spacing: 8) {
                SolIconeAlerta()
                Text(rotulo)
                    .font(solFonte(12, .bold))
                    .foregroundColor(.white)
                    .lineLimit(2)
                    .minimumScaleFactor(0.7)
                Spacer(minLength: 0)
            }
            Text(titulo)
                .font(solFonte(medio ? 17 : 14, .black))
                .foregroundColor(.white)
                .lineLimit(3)
                .minimumScaleFactor(0.7)
                .padding(.top, 4)
            Text(fonte)
                .font(solFonte(12))
                .foregroundColor(.white)
                .lineLimit(2)
                .minimumScaleFactor(0.7)
                .padding(.top, 2)
            Spacer(minLength: 0)
            Text("Toque para ver o aviso")
                .font(solFonte(12, .bold))
                .foregroundColor(.white)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .padding(EdgeInsets(top: 12, leading: 14, bottom: 12, trailing: 14))
    }
}

// Widget pequeno "Tempo"
private struct SolVisaoTempo: View {
    let t: SolTempoTexto
    let cores: SolCores

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .center, spacing: 6) {
                if !t.temp.isEmpty {
                    Text(t.temp)
                        .font(solFonte(32, .black))
                        .foregroundColor(cores.texto)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                }
                Spacer(minLength: 0)
                SolFigura(humor: t.humor, lado: 40)
            }
            Text(t.condicao)
                .font(solFonte(13, .bold))
                .foregroundColor(cores.texto)
                .lineLimit(2)
                .minimumScaleFactor(0.7)
                .padding(.top, 2)
            if !t.chuva.isEmpty {
                Text(t.chuva)
                    .font(solFonte(12, .bold))
                    .foregroundColor(cores.texto2)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
            Spacer(minLength: 0)
            if !t.rodape.isEmpty {
                Text(t.rodape)
                    .font(solFonte(12))
                    .foregroundColor(cores.texto2)
                    .lineLimit(2)
                    .minimumScaleFactor(0.7)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .padding(EdgeInsets(top: 12, leading: 14, bottom: 12, trailing: 12))
    }
}

// Próxima viagem ou próxima parada: o widget pequeno inteiro e o cartão da direita do médio
private struct SolVisaoPainel: View {
    let p: SolPainel
    let tamanhoDias: CGFloat
    let tamanhoHora: CGFloat
    let tamanhoLinha: CGFloat
    let linhasDoRotulo: Int
    let margens: EdgeInsets

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(p.rotulo)
                .font(solFonte(12, .bold))
                .foregroundColor(Color.white.opacity(0.9))
                .lineLimit(linhasDoRotulo)
                .minimumScaleFactor(0.7)
            if !p.numero.isEmpty {
                Text(p.numero)
                    .font(solFonte(p.ehHora ? tamanhoHora : tamanhoDias, .black))
                    .foregroundColor(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.5)
                    .padding(.top, 2)
            }
            Text(p.linha)
                .font(solFonte(tamanhoLinha, .bold))
                .foregroundColor(.white)
                .lineLimit(2)
                .minimumScaleFactor(0.7)
            Spacer(minLength: 0)
            if !p.rodape.isEmpty {
                Text(p.rodape)
                    .font(solFonte(12))
                    .foregroundColor(Color.white.opacity(0.9))
                    .lineLimit(2)
                    .minimumScaleFactor(0.7)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .padding(margens)
    }
}

// Widget médio: à esquerda o tempo da cidade atual, a linha da próxima cidade/parada e, quando há,
// até 2 eventos dos próximos 7 dias; à direita, a foto da viagem (com as setas ‹ ›), ou a próxima
// viagem, ou a figura da Sol
private struct SolVisaoMedio: View {
    let m: SolMedio
    let origem: String
    let cores: SolCores
    let ocultarFoto: Bool

    private var mostraFoto: Bool { m.foto != nil && !ocultarFoto }
    private var mostraPainel: Bool { !mostraFoto && m.painel != nil }
    // Linha "Próx.": só quando a viagem não está no cartão da direita (para não repetir)
    private var pilula: String { mostraPainel ? "" : (m.painel?.pilula ?? "") }

    var body: some View {
        HStack(alignment: .top, spacing: 0) {
            esquerda
            direita
                .frame(width: 118)
                .frame(maxHeight: .infinity)
                .padding(EdgeInsets(top: 8, leading: 0, bottom: 8, trailing: 8))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    @ViewBuilder
    private var esquerda: some View {
        if m.eventos.isEmpty {
            esquerdaSimples
        } else {
            esquerdaComEventos
        }
    }

    // Modelo compacto (há eventos): tudo um pouco menor, a hora da atualização ao lado da cidade e
    // os eventos embaixo. Cabe no widget médio do menor iPhone (141 pt de altura).
    private var esquerdaComEventos: some View {
        VStack(alignment: .leading, spacing: 0) {
            linhaDaCidade
            HStack(alignment: .center, spacing: 5) {
                if !m.tempo.temp.isEmpty {
                    Text(m.tempo.temp)
                        .font(solFonte(26, .black))
                        .foregroundColor(cores.texto)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                }
                SolFigura(humor: m.tempo.humor, lado: 24)
                VStack(alignment: .leading, spacing: 0) {
                    Text(m.tempo.condicao)
                        .font(solFonte(12, .bold))
                        .foregroundColor(cores.texto)
                        .lineLimit(m.tempo.chuva.isEmpty ? 2 : 1)
                        .minimumScaleFactor(0.7)
                    if !m.tempo.chuva.isEmpty {
                        Text(m.tempo.chuva)
                            .font(solFonte(11, .bold))
                            .foregroundColor(cores.texto2)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                    }
                }
                Spacer(minLength: 0)
            }
            .frame(height: 32)
            .padding(.top, 1)

            if !pilula.isEmpty {
                linhaProxima(altura: 24)
                    .padding(.top, 3)
            }

            Spacer(minLength: 2)

            VStack(alignment: .leading, spacing: 0) {
                ForEach(0..<m.eventos.count, id: \.self) { i in
                    linhaDoEvento(m.eventos[i])
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .padding(EdgeInsets(top: 8, leading: 14, bottom: 7, trailing: 8))
    }

    // "Cabedelo · 17:40" (a cidade em destaque; a hora da última atualização mais discreta)
    private var linhaDaCidade: some View {
        let cidade = m.tempo.cidadeCurta.isEmpty ? m.tempo.cidade : m.tempo.cidadeCurta
        let quando = m.tempo.quando.isEmpty ? "" : (cidade.isEmpty ? m.tempo.quando : " · \(m.tempo.quando)")
        return (Text(cidade).font(solFonte(12, .bold)).foregroundColor(cores.texto)
            + Text(quando).font(solFonte(11)).foregroundColor(cores.texto2))
            .lineLimit(1)
            .minimumScaleFactor(0.7)
    }

    // Um evento: "HOJE 19h" em destaque e o nome. O toque abre o evento no app.
    private func linhaDoEvento(_ e: SolEventoTexto) -> some View {
        Link(destination: SolWidgetDados.endereco(e.caminho, origem: origem)) {
            HStack(alignment: .center, spacing: 4) {
                Text(e.rotulo)
                    .font(solFonte(10, .heavy))
                    .foregroundColor(cores.destaque)
                    .lineLimit(1)
                    .fixedSize(horizontal: true, vertical: false)
                Text(e.titulo)
                    .font(solFonte(12, .semibold))
                    .foregroundColor(cores.texto)
                    .lineLimit(1)
                    .truncationMode(.tail)
                Spacer(minLength: 0)
            }
            .frame(maxWidth: .infinity, minHeight: 18, maxHeight: 18, alignment: .leading)
            .contentShape(Rectangle())
        }
        .accessibilityLabel(Text("Evento: \(e.rotulo), \(e.titulo). Toque para abrir"))
    }

    // Próxima cidade (ou, em viagem, a próxima parada). O toque abre o roteiro.
    private func linhaProxima(altura: CGFloat) -> some View {
        Link(destination: SolWidgetDados.endereco(m.painel?.caminho ?? SolTelas.roteiros, origem: origem)) {
            Text("\(pilula)  ›")
                .font(solFonte(12, .bold))
                .foregroundColor(cores.texto)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .padding(.horizontal, 8)
                .frame(maxWidth: .infinity, minHeight: altura, alignment: .leading)
                .background(RoundedRectangle(cornerRadius: 8, style: .continuous).fill(cores.painel))
                .overlay(RoundedRectangle(cornerRadius: 8, style: .continuous).stroke(cores.linha, lineWidth: 1))
        }
    }

    // Modelo simples (sem eventos): o desenho de sempre
    private var esquerdaSimples: some View {
        VStack(alignment: .leading, spacing: 0) {
            if !m.tempo.cidade.isEmpty {
                Text(m.tempo.cidade)
                    .font(solFonte(12, .bold))
                    .foregroundColor(cores.texto)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
            HStack(alignment: .center, spacing: 6) {
                if !m.tempo.temp.isEmpty {
                    Text(m.tempo.temp)
                        .font(solFonte(32, .black))
                        .foregroundColor(cores.texto)
                        .lineLimit(1)
                        .minimumScaleFactor(0.6)
                }
                SolFigura(humor: m.tempo.humor, lado: 30)
                VStack(alignment: .leading, spacing: 0) {
                    Text(m.tempo.condicao)
                        .font(solFonte(12, .bold))
                        .foregroundColor(cores.texto)
                        .lineLimit(2)
                        .minimumScaleFactor(0.7)
                    if !m.tempo.chuva.isEmpty {
                        Text(m.tempo.chuva)
                            .font(solFonte(12, .bold))
                            .foregroundColor(cores.texto2)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                    }
                }
                Spacer(minLength: 0)
            }
            .padding(.top, 3)

            if !pilula.isEmpty {
                linhaProxima(altura: 28)
                    .padding(.top, 5)
            }

            Spacer(minLength: 0)

            if !m.tempo.rodape.isEmpty {
                Text(m.tempo.rodape)
                    .font(solFonte(12))
                    .foregroundColor(cores.texto2)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .padding(EdgeInsets(top: 10, leading: 14, bottom: 10, trailing: 8))
    }

    @ViewBuilder
    private var direita: some View {
        if mostraFoto, let foto = m.foto {
            ZStack {
                Link(destination: SolWidgetDados.endereco(SolTelas.album, origem: origem)) {
                    SolVisaoFoto(foto: foto, legenda: m.legenda, sensivel: m.ocultarFotosNoBloqueio)
                }
                // Setas ‹ ›: só com mais de uma foto (com a foto oculta no bloqueio este ramo nem aparece)
                if m.quantasFotos > 1 {
                    SolSetas()
                }
            }
        } else if mostraPainel, let p = m.painel {
            Link(destination: SolWidgetDados.endereco(p.caminho, origem: origem)) {
                SolVisaoPainel(p: p, tamanhoDias: 32, tamanhoHora: 26, tamanhoLinha: 12, linhasDoRotulo: 2,
                               margens: EdgeInsets(top: 9, leading: 10, bottom: 9, trailing: 8))
                    .background(SolCores.fundoViagem)
                    .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            }
        } else {
            Link(destination: SolWidgetDados.endereco(m.caminhoDaFigura, origem: origem)) {
                VStack(alignment: .center, spacing: 0) {
                    SolFigura(humor: m.humorDaFigura, lado: 56)
                    if !m.fraseDaFigura.isEmpty {
                        Text(m.fraseDaFigura)
                            .font(solFonte(12))
                            .foregroundColor(cores.texto2)
                            .multilineTextAlignment(.center)
                            .lineLimit(3)
                            .minimumScaleFactor(0.7)
                            .padding(.top, 4)
                    }
                }
                .padding(8)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .center)
                .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(cores.painel))
                .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).stroke(cores.linha, lineWidth: 1))
            }
        }
    }
}

// Foto da viagem (só fotos do álbum da própria pessoa), com a legenda embaixo
private struct SolVisaoFoto: View {
    let foto: UIImage
    let legenda: String
    let sensivel: Bool

    var body: some View {
        ZStack(alignment: .bottomLeading) {
            SolCores.fundoFoto
            Color.clear
                .overlay(imagem)
                .clipped()
            // Sombra embaixo da foto, para a legenda branca ficar legível
            LinearGradient(gradient: Gradient(colors: [Color.black.opacity(0), Color.black.opacity(0.6)]), startPoint: .top, endPoint: .bottom)
                .frame(height: 48)
            if !legenda.isEmpty {
                Text(legenda)
                    .font(solFonte(12, .bold))
                    .foregroundColor(.white)
                    .lineLimit(2)
                    .minimumScaleFactor(0.7)
                    .padding(EdgeInsets(top: 0, leading: 9, bottom: 7, trailing: 6))
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
        .privacySensitive(sensivel)
        .accessibilityLabel(Text("Foto da sua viagem. Toque para abrir o álbum"))
    }

    // A foto continua colorida quando o iPhone pinta os widgets de uma cor só
    @ViewBuilder
    private var imagem: some View {
        if #available(iOSApplicationExtension 18.0, *) {
            Image(uiImage: foto)
                .resizable()
                .widgetAccentedRenderingMode(.fullColor)
                .aspectRatio(contentMode: .fill)
        } else {
            Image(uiImage: foto)
                .resizable()
                .aspectRatio(contentMode: .fill)
        }
    }
}

// ─── Setas da foto (do iOS 17 em diante) ──────────────────────────────────────────────────────
// O iPhone só aceita botão dentro de widget a partir do iOS 17. Cada seta chama uma ação pequena, que
// roda sem abrir o app: guarda "uma foto para a frente" (ou para trás) e o widget é redesenhado.
// No iOS 15 e 16 não há setas: a foto continua trocando sozinha.

private struct SolSetas: View {
    var body: some View {
        if #available(iOS 17.0, *) {
            SolSetasDaFoto()
        } else {
            EmptyView()
        }
    }
}

@available(iOS 17.0, *)
private struct SolSetasDaFoto: View {
    var body: some View {
        HStack(alignment: .center, spacing: 0) {
            Button(intent: SolFotoAnteriorIntent()) {
                SolSeta(simbolo: "chevron.left")
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text("Foto anterior"))
            Spacer(minLength: 0)
            Button(intent: SolProximaFotoIntent()) {
                SolSeta(simbolo: "chevron.right")
            }
            .buttonStyle(.plain)
            .accessibilityLabel(Text("Próxima foto"))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .center)
    }
}

// A bolinha escura com a seta; a área de toque é maior que o desenho (32 x 44)
private struct SolSeta: View {
    let simbolo: String

    var body: some View {
        Image(systemName: simbolo)
            .font(Font.system(size: 11, weight: .bold))
            .foregroundColor(.white)
            .frame(width: 22, height: 22)
            .background(Circle().fill(Color.black.opacity(0.45)))
            .frame(width: 32, height: 44)
            .contentShape(Rectangle())
    }
}

@available(iOS 17.0, *)
struct SolProximaFotoIntent: AppIntent {
    static var title: LocalizedStringResource = "Próxima foto"
    static var description = IntentDescription("Mostra a próxima foto no widget da Sol.")
    static var isDiscoverable: Bool = false

    func perform() async throws -> some IntentResult {
        SolWidgetDados.andarFoto(1)
        WidgetCenter.shared.reloadTimelines(ofKind: SolWidgetDados.tipoMedio)
        return .result()
    }
}

@available(iOS 17.0, *)
struct SolFotoAnteriorIntent: AppIntent {
    static var title: LocalizedStringResource = "Foto anterior"
    static var description = IntentDescription("Mostra a foto anterior no widget da Sol.")
    static var isDiscoverable: Bool = false

    func perform() async throws -> some IntentResult {
        SolWidgetDados.andarFoto(-1)
        WidgetCenter.shared.reloadTimelines(ofKind: SolWidgetDados.tipoMedio)
        return .result()
    }
}

// ─── Figuras (os mesmos desenhos do Android, numa área de 48 x 48) ────────────────────────────

private func solLinhas(_ linhas: [[CGFloat]]) -> Path {
    var p = Path()
    for l in linhas where l.count == 4 {
        p.move(to: CGPoint(x: l[0], y: l[1]))
        p.addLine(to: CGPoint(x: l[2], y: l[3]))
    }
    return p
}

private func solCirculos(_ circulos: [[CGFloat]]) -> Path {
    var p = Path()
    for c in circulos where c.count == 3 {
        p.addEllipse(in: CGRect(x: c[0] - c[2], y: c[1] - c[2], width: c[2] * 2, height: c[2] * 2))
    }
    return p
}

private func solCurvas(_ curvas: [[CGFloat]]) -> Path {
    var p = Path()
    for c in curvas where c.count == 6 {
        p.move(to: CGPoint(x: c[0], y: c[1]))
        p.addQuadCurve(to: CGPoint(x: c[4], y: c[5]), control: CGPoint(x: c[2], y: c[3]))
    }
    return p
}

private func solPoligono(_ pontos: [CGPoint]) -> Path {
    var p = Path()
    p.addLines(pontos)
    p.closeSubpath()
    return p
}

// Lua crescente: o arco de fora (círculo de raio 15) e o arco de dentro (círculo de raio 12)
private func solLua() -> Path {
    var pontos: [CGPoint] = []
    let passos = 40
    for i in 0...passos {
        let angulo = (-74.6 - 270.0 * Double(i) / Double(passos)) * Double.pi / 180
        pontos.append(CGPoint(x: 24 + 15 * cos(angulo), y: 24 + 15 * sin(angulo)))
    }
    for i in 0...passos {
        let angulo = (88.0 + 124.9 * Double(i) / Double(passos)) * Double.pi / 180
        pontos.append(CGPoint(x: 38.08 + 12 * cos(angulo), y: 16.01 + 12 * sin(angulo)))
    }
    return solPoligono(pontos)
}

// Figura da Sol: muda com o tempo e a hora (sol, chuva, noite)
struct SolFigura: View {
    let humor: SolHumor
    let lado: CGFloat

    private static let amarelo = solCor(0xF5B40F)
    private static let amareloLua = solCor(0xF7C948)
    private static let nuvem = solCor(0xB7C6D1)
    private static let gota = solCor(0x4FA8D1)
    private static let traco = solCor(0x0E2F45)

    var body: some View {
        ZStack {
            switch humor {
            case .sol: sol
            case .chuva: chuva
            case .noite: noite
            }
        }
        .frame(width: 48, height: 48)
        .scaleEffect(lado / 48)
        .frame(width: lado, height: lado)
        .accessibilityHidden(true)
    }

    // Sol sorrindo
    private var sol: some View {
        ZStack {
            solLinhas([
                [24, 4, 24, 9], [24, 39, 24, 44], [4, 24, 9, 24], [39, 24, 44, 24],
                [9.9, 9.9, 13.4, 13.4], [34.6, 34.6, 38.1, 38.1], [9.9, 38.1, 13.4, 34.6], [34.6, 13.4, 38.1, 9.9]
            ])
            .stroke(SolFigura.amarelo, style: StrokeStyle(lineWidth: 3, lineCap: .round))
            solCirculos([[24, 24, 11]]).fill(SolFigura.amarelo)
            solCirculos([[20, 22, 1.4], [28, 22, 1.4]]).fill(SolFigura.traco).solRealce()
            solCurvas([[19.5, 26.5, 24, 31, 28.5, 26.5]])
                .stroke(SolFigura.traco, style: StrokeStyle(lineWidth: 1.6, lineCap: .round))
                .solRealce()
        }
    }

    // Nuvem com gotas
    private var chuva: some View {
        ZStack {
            solCirculos([[17, 24, 7], [25, 20, 9], [33, 25, 6]]).fill(SolFigura.nuvem)
            Path(CGRect(x: 17, y: 24, width: 16, height: 7)).fill(SolFigura.nuvem)
            solCirculos([[22, 23, 1.3], [29, 23, 1.3]]).fill(SolFigura.traco).solRealce()
            solCurvas([[23, 27, 25.5, 29, 28, 27]])
                .stroke(SolFigura.traco, style: StrokeStyle(lineWidth: 1.5, lineCap: .round))
                .solRealce()
            solLinhas([[18, 35, 16.5, 39], [25.5, 35, 24, 39], [33, 35, 31.5, 39], [21.5, 41, 20.5, 44], [29, 41, 28, 44]])
                .stroke(SolFigura.gota, style: StrokeStyle(lineWidth: 2.4, lineCap: .round))
        }
    }

    // Lua dormindo, com estrelas
    private var noite: some View {
        ZStack {
            solLua().fill(SolFigura.amareloLua)
            solCurvas([[15, 23.5, 17, 25.5, 19, 23.5], [16, 29.5, 18.5, 31.5, 21, 29.5]])
                .stroke(SolFigura.traco, style: StrokeStyle(lineWidth: 1.5, lineCap: .round))
                .solRealce()
            solPoligono([
                CGPoint(x: 37, y: 8), CGPoint(x: 38.2, y: 10.8), CGPoint(x: 41, y: 12), CGPoint(x: 38.2, y: 13.2),
                CGPoint(x: 37, y: 16), CGPoint(x: 35.8, y: 13.2), CGPoint(x: 33, y: 12), CGPoint(x: 35.8, y: 10.8)
            ])
            .fill(SolFigura.amareloLua)
            solPoligono([
                CGPoint(x: 42, y: 20), CGPoint(x: 42.8, y: 21.9), CGPoint(x: 44.7, y: 22.7), CGPoint(x: 42.8, y: 23.5),
                CGPoint(x: 42, y: 25.4), CGPoint(x: 41.2, y: 23.5), CGPoint(x: 39.3, y: 22.7), CGPoint(x: 41.2, y: 21.9)
            ])
            .fill(SolFigura.amareloLua)
        }
    }
}

// Triângulo de alerta (branco, com a exclamação vermelha) num quadrado arredondado
private struct SolIconeAlerta: View {
    var body: some View {
        ZStack {
            solPoligono([CGPoint(x: 12, y: 3), CGPoint(x: 22, y: 20), CGPoint(x: 2, y: 20)]).fill(Color.white)
            Path { p in
                p.addRect(CGRect(x: 11, y: 9, width: 2, height: 6))
                p.addRect(CGRect(x: 11, y: 16.5, width: 2, height: 2))
            }
            .fill(solCor(0xB42318))
            .solRealce()
        }
        .frame(width: 24, height: 24)
        .scaleEffect(18.0 / 24.0)
        .frame(width: 26, height: 26)
        .background(RoundedRectangle(cornerRadius: 8, style: .continuous).fill(Color.white.opacity(0.2)))
        .accessibilityHidden(true)
    }
}
