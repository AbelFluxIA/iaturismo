package br.com.tripsol.sol.widget;

// Widget pequeno "Sol · Tempo": temperatura, condição, chance de chuva, cidade e hora da última atualização.
public class SolWidgetTempo extends SolWidgetBase {
    @Override
    protected int tipo() {
        return WidgetDesenho.TEMPO;
    }
}
