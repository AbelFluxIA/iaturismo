package br.com.tripsol.sol.widget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.os.Bundle;

// Base dos três widgets da Sol. O Android chama onUpdate quando o widget é colocado e de 30 em 30
// minutos (updatePeriodMillis): aqui ele é redesenhado na hora com o retrato guardado no celular e, nos
// widgets que mostram o tempo, o tempo de agora é buscado se o guardado já está velho (WidgetTempo).
// Nenhum widget pede permissão; a única chamada à internet é essa do tempo.
public abstract class SolWidgetBase extends AppWidgetProvider {
    protected abstract int tipo();

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        WidgetDesenho.atualizar(context, manager, ids, tipo());
        if (tipo() != WidgetDesenho.VIAGEM) WidgetTempo.atualizarSePreciso(context, this);
    }

    // A pessoa mudou o tamanho do widget: redesenha
    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle opcoes) {
        WidgetDesenho.atualizar(context, manager, new int[] { id }, tipo());
    }
}
