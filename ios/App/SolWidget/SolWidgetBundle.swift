import SwiftUI
import WidgetKit

// Os três widgets da Sol na tela inicial do iPhone (os mesmos do Android):
//   Sol · Tempo            pequeno: temperatura, condição, chance de chuva, cidade e hora da última atualização
//   Sol · Próxima viagem   pequeno: dias que faltam, destino e datas; durante a viagem, a próxima parada de hoje
//   Sol · Tempo e viagem   médio: à esquerda o tempo, a próxima cidade e até 2 eventos dos próximos 7 dias;
//                          à direita, a foto (se a pessoa ligou, com setas ‹ › do iOS 17 em diante) ou a viagem
// O desenho está em SolWidgetVisoes.swift e os dados em SolWidgetDados.swift.

@main
struct SolWidgetBundle: WidgetBundle {
    var body: some Widget {
        SolWidgetTempo()
        SolWidgetViagem()
        SolWidgetMedio()
    }
}

struct SolWidgetTempo: Widget {
    let kind = "SolWidgetTempo"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: SolProvedor(tipo: .tempo)) { entrada in
            SolWidgetVisao(tipo: .tempo, entrada: entrada)
        }
        .configurationDisplayName("Sol · Tempo")
        .description("Temperatura, chance de chuva e a hora da última atualização.")
        .supportedFamilies([.systemSmall])
        .solAjustes()
    }
}

struct SolWidgetViagem: Widget {
    let kind = "SolWidgetViagem"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: SolProvedor(tipo: .viagem)) { entrada in
            SolWidgetVisao(tipo: .viagem, entrada: entrada)
        }
        .configurationDisplayName("Sol · Próxima viagem")
        .description("Quantos dias faltam para a próxima viagem. Durante a viagem, a próxima parada de hoje.")
        .supportedFamilies([.systemSmall])
        .solAjustes()
    }
}

struct SolWidgetMedio: Widget {
    let kind = "SolWidgetMedio"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: SolProvedor(tipo: .medio)) { entrada in
            SolWidgetVisao(tipo: .medio, entrada: entrada)
        }
        .configurationDisplayName("Sol · Tempo e viagem")
        .description("O tempo da sua cidade, a próxima viagem e os eventos dos próximos dias. Se você ligar, suas fotos de viagem.")
        .supportedFamilies([.systemMedium])
        .solAjustes()
    }
}
