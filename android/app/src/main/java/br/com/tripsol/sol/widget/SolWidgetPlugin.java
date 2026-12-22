package br.com.tripsol.sol.widget;

import android.content.Intent;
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
