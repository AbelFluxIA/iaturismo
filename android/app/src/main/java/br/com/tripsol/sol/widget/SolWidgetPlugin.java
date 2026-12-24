package br.com.tripsol.sol.widget;

import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Build;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// Ponte entre o app e os widgets da Sol na tela inicial (lado do app: src/lib/widget.ts).
//   atualizar   guarda o retrato (um texto JSON) e redesenha os widgets
//   limpar      sair da conta: apaga o retrato e as miniaturas; os widgets voltam a "Entre na Sol"
//   salvarFoto  guarda uma miniatura do carrossel (só nome simples de arquivo, JPEG pequeno, poucas)
//   apagarFotos apaga as miniaturas
//   temWidget   diz se há algum widget da Sol colocado (e quantos)
//   podeAdicionar  a tela inicial deste celular aceita o pedido "adicionar widget" feito pelo app? (RA-WID-22)
//   adicionar      abre a janela do próprio celular que pergunta se a pessoa quer adicionar o widget
//                  ("tempo", "viagem" ou "medio"); quem confirma é sempre a pessoa
// Evento "toque": a pessoa tocou num widget; leva a tela do app a abrir ({ caminho, origem }).
// O plugin não usa a internet e não pede permissão nenhuma. (Quem busca o tempo de agora, sozinho, é o
// próprio widget na atualização periódica: WidgetTempo.)
@CapacitorPlugin(name = "SolWidget")
public class SolWidgetPlugin extends Plugin {

    @PluginMethod
    public void atualizar(PluginCall call) {
        if (!WidgetDados.gravar(getContext(), call.getString("dados"))) {
            call.reject("Dados do widget inválidos");
            return;
        }
        WidgetDesenho.atualizarTodos(getContext());
        JSObject r = new JSObject();
        r.put("widgets", WidgetDesenho.quantos(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void limpar(PluginCall call) {
        WidgetDados.limpar(getContext());
        WidgetDesenho.atualizarTodos(getContext());
        call.resolve();
    }

    @PluginMethod
    public void salvarFoto(PluginCall call) {
        String nome = call.getString("nome");
        String base64 = call.getString("base64");
        boolean ok = false;
        // O texto em base64 é cerca de 4/3 do arquivo: maior que isso nem é aberto
        if (WidgetDados.nomeDeFotoValido(nome) && base64 != null && base64.length() <= WidgetDados.MAX_FOTO_BYTES / 3 * 4 + 16) {
            try {
                ok = WidgetDados.salvarFoto(getContext(), nome, Base64.decode(base64, Base64.DEFAULT));
            } catch (Exception e) {
                ok = false;
            }
        }
        JSObject r = new JSObject();
        r.put("ok", ok);
        call.resolve(r);
    }

    @PluginMethod
    public void apagarFotos(PluginCall call) {
        WidgetDados.apagarFotos(getContext());
        WidgetDesenho.atualizarTodos(getContext());
        call.resolve();
    }

    @PluginMethod
    public void temWidget(PluginCall call) {
        int quantos = WidgetDesenho.quantos(getContext());
        JSObject r = new JSObject();
        r.put("tem", quantos > 0);
        r.put("quantos", quantos);
        call.resolve(r);
    }

    // ─── Adicionar o widget pelo app (RA-WID-22) ─────────────────────────────────────────────────
    // Do Android 8 em diante o app pode pedir à tela inicial que ofereça um widget. O celular mostra a
    // própria janela de confirmação: nada é colocado sem a pessoa aceitar. Não pede permissão nenhuma.
    // Em celular mais antigo, ou com tela inicial que não aceita o pedido, o app mostra o passo a passo.

    private AppWidgetManager gerenteQueAceitaPedido() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return null;
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(getContext().getApplicationContext());
            return m != null && m.isRequestPinAppWidgetSupported() ? m : null;
        } catch (Exception e) {
            return null;
        }
    }

    private static Class<?> classeDoTipo(String tipo) {
        if ("tempo".equals(tipo)) return SolWidgetTempo.class;
        if ("viagem".equals(tipo)) return SolWidgetViagem.class;
        if ("medio".equals(tipo)) return SolWidgetMedio.class;
        return null;
    }

    @PluginMethod
    public void podeAdicionar(PluginCall call) {
        JSObject r = new JSObject();
        r.put("pode", gerenteQueAceitaPedido() != null);
        call.resolve(r);
    }

    @PluginMethod
    public void adicionar(PluginCall call) {
        boolean pediu = false;
        Class<?> classe = classeDoTipo(call.getString("tipo"));
        AppWidgetManager m = classe == null ? null : gerenteQueAceitaPedido();
        if (m != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                // Sem dados extras e sem aviso de volta: o widget novo é desenhado pelo onUpdate dele
                pediu = m.requestPinAppWidget(new ComponentName(getContext().getApplicationContext(), classe), null, null);
            } catch (Exception e) {
                pediu = false;
            }
        }
        JSObject r = new JSObject();
        r.put("pediu", pediu);
        call.resolve(r);
    }

    // Toque num widget. O Capacitor entrega aqui a intenção que abriu o app, tanto com o app fechado
    // (BridgeActivity repassa a intenção de abertura) quanto com ele já aberto. Só passa adiante
    // caminho de tela do app ("/app/..."); o evento fica guardado até a tela do app começar a ouvir.
    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (intent == null || !WidgetDesenho.ACAO_ABRIR.equals(intent.getAction())) return;
        // App reaberto pela lista de recentes: a intenção antiga volta, mas não houve toque novo
        if ((intent.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        String caminho = intent.getStringExtra(WidgetDesenho.EXTRA_CAMINHO);
        String origem = intent.getStringExtra(WidgetDesenho.EXTRA_ORIGEM);
        // Cada toque vale uma vez só
        intent.removeExtra(WidgetDesenho.EXTRA_CAMINHO);
        if (!WidgetDesenho.caminhoValido(caminho)) return;
        JSObject r = new JSObject();
        r.put("caminho", caminho);
        r.put("origem", origem == null ? "" : origem);
        notifyListeners("toque", r, true);
    }
}
