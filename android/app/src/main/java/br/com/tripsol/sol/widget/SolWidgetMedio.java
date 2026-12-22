package br.com.tripsol.sol.widget;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;

// Widget médio "Sol · Tempo e viagem": à esquerda o tempo e, havendo, até 2 eventos dos próximos 7 dias;
// à direita, a foto (se a pessoa ligou) ou a viagem.
// A foto troca a cada redesenho do Android (30 minutos) e pelas setas, sem abrir o app (RA-WID-06).
public class SolWidgetMedio extends SolWidgetBase {
    @Override
    protected int tipo() {
        return WidgetDesenho.MEDIO;
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        WidgetDados.mudarFoto(context, 1);
        super.onUpdate(context, manager, ids);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        String acao = intent == null ? null : intent.getAction();
        boolean proxima = WidgetDesenho.ACAO_FOTO_PROXIMA.equals(acao);
        if (proxima || WidgetDesenho.ACAO_FOTO_ANTERIOR.equals(acao)) {
            WidgetDados.mudarFoto(context, proxima ? 1 : -1);
            WidgetDesenho.atualizarTipo(context, WidgetDesenho.MEDIO);
            return;
        }
        super.onReceive(context, intent);
    }
}
