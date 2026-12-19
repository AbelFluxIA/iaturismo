package br.com.tripsol.sol.widget;

// Widget pequeno "Sol · Próxima viagem": dias que faltam, destino e datas.
// Durante a viagem: a próxima parada de hoje, com a hora.
public class SolWidgetViagem extends SolWidgetBase {
    @Override
    protected int tipo() {
        return WidgetDesenho.VIAGEM;
    }
}
