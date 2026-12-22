package br.com.tripsol.sol.widget;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.os.Handler;
import android.os.Looper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.URL;
import java.net.URLConnection;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.atomic.AtomicBoolean;

import javax.net.ssl.HttpsURLConnection;

// O tempo do widget se atualiza sozinho (pedido de 21/12; RA-WID-04 e RA-WID-14).
//
// Na atualização periódica do Android (de 30 em 30 minutos), se o tempo guardado no retrato já tem mais de
// 25 minutos e o retrato traz a latitude e a longitude da cidade, o widget busca só o tempo de agora no
// Open-Meteo (a mesma fonte que o app usa) e troca no retrato a temperatura, o código do tempo, a chance de
// chuva e a hora da consulta. Todo o resto do retrato continua sendo montado pelo app.
//
// O que vai na chamada: só a latitude e a longitude da cidade que o app já tinha guardado. Não vai conta,
// código de acesso nem cabeçalho próprio, e o widget não lê a posição do celular nem pede permissão.
// Se a busca falhar (sem internet, economia de bateria), nada muda: o widget segue com o último dado e o
// "atualizado há ...".
final class WidgetTempo {
    private static final String ENDERECO = "https://api.open-meteo.com/v1/forecast";
    private static final String SERVIDOR = "api.open-meteo.com";

    private static final long DADO_VELHO_MS = 25 * 60 * 1000L;        // só busca se o tempo guardado passou disto
    private static final long ENTRE_TENTATIVAS_MS = 10 * 60 * 1000L;  // uma busca por rodada, mesmo com vários widgets
    private static final int ESPERA_CONEXAO_MS = 3500;
    private static final int ESPERA_LEITURA_MS = 3500;
    private static final long LIMITE_TOTAL_MS = 8000;                 // o Android dá cerca de 10 s a quem usa goAsync()
    private static final int MAX_RESPOSTA = 64 * 1024;

    private WidgetTempo() {}

    /**
     * Chamado no onUpdate dos widgets que mostram o tempo. Confere se há o que buscar e, havendo, busca fora
     * da linha principal, segurando o aviso do Android (goAsync) só até a busca terminar ou o limite vencer.
     */
    static void atualizarSePreciso(Context contexto, BroadcastReceiver quemRecebeu) {
        final Context c = contexto.getApplicationContext();
        final String cidade;
        final double lat;
        final double lng;
        try {
            long agora = System.currentTimeMillis();
            JSONObject d = WidgetDados.ler(c);
            if (d == null) return;
            JSONObject blocos = d.optJSONObject("blocos");
            if (blocos != null && !blocos.optBoolean("tempo", true)) return;
            JSONObject t = d.optJSONObject("tempo");
            double[] onde = WidgetDados.coordenadas(t);
            if (onde == null) return;
            long em = t.optLong("em", 0);
            // Hora no futuro (relógio do celular mudou) conta como dado velho
            if (em > 0 && agora >= em && agora - em <= DADO_VELHO_MS) return;
            // Os widgets Tempo e médio são avisados quase juntos: o segundo encontra a marca do primeiro
            long tentativa = WidgetDados.tentativaDoTempo(c);
            if (tentativa > 0 && tentativa <= agora && agora - tentativa < ENTRE_TENTATIVAS_MS) return;
            WidgetDados.marcarTentativaDoTempo(c, agora);
            cidade = t.optString("cidade", "");
            lat = onde[0];
            lng = onde[1];
        } catch (Exception e) {
            return;
        }

        final BroadcastReceiver.PendingResult pendente;
        try {
            pendente = quemRecebeu.goAsync();
        } catch (Exception e) {
            return;
        }
        if (pendente == null) return;

        // finish() uma vez só, aconteça o que acontecer: ao terminar a busca ou quando o limite vencer
        final AtomicBoolean terminou = new AtomicBoolean(false);
        final HttpsURLConnection[] conexao = new HttpsURLConnection[1];
        final Runnable fim = new Runnable() {
            @Override
            public void run() {
                if (!terminou.compareAndSet(false, true)) return;
                try { pendente.finish(); } catch (Exception e) { /* já encerrado */ }
            }
        };
        final Handler principal = new Handler(Looper.getMainLooper());
        final Runnable limite = new Runnable() {
            @Override
            public void run() {
                // Passou do limite: solta o aviso do Android e derruba a conexão; o que chegar depois é descartado
                fim.run();
                final HttpsURLConnection aberta;
                synchronized (conexao) { aberta = conexao[0]; }
                if (aberta != null) {
                    new Thread(new Runnable() {
                        @Override
                        public void run() {
                            try { aberta.disconnect(); } catch (Exception e) { /* já fechada */ }
                        }
                    }, "sol-widget-tempo-fim").start();
                }
            }
        };
        principal.postDelayed(limite, LIMITE_TOTAL_MS);

        try {
            new Thread(new Runnable() {
                @Override
                public void run() {
                    try {
                        Object[] tempo = buscar(lat, lng, conexao);
                        // Depois do limite o resultado não entra: o Android já foi liberado
                        if (tempo != null && !terminou.get()
                            && WidgetDados.trocarTempo(c, cidade, lat, lng, (Long) tempo[0], (Integer) tempo[1], (Integer) tempo[2], System.currentTimeMillis())) {
                            WidgetDesenho.atualizarTodos(c);
                        }
                    } catch (Throwable e) {
                        /* sem tempo novo: fica o último dado */
                    } finally {
                        principal.removeCallbacks(limite);
                        fim.run();
                    }
                }
            }, "sol-widget-tempo").start();
        } catch (Throwable e) {
            principal.removeCallbacks(limite);
            fim.run();
        }
    }

    // Devolve { temperatura arredondada (Long), código do tempo (Integer), chance de chuva (Integer ou null) },
    // ou null se a fonte não respondeu como esperado.
    private static Object[] buscar(double lat, double lng, HttpsURLConnection[] guardar) throws Exception {
        long inicio = System.currentTimeMillis();
        String endereco = ENDERECO
            + "?latitude=" + String.format(Locale.US, "%.4f", lat)
            + "&longitude=" + String.format(Locale.US, "%.4f", lng)
            + "&current=temperature_2m,weather_code&hourly=precipitation_probability&forecast_hours=1&timezone=auto";
        URL url = new URL(endereco);
        if (!"https".equals(url.getProtocol()) || !SERVIDOR.equals(url.getHost())) return null;
        URLConnection aberta = url.openConnection();
        if (!(aberta instanceof HttpsURLConnection)) return null;
        HttpsURLConnection con = (HttpsURLConnection) aberta;
        synchronized (guardar) { guardar[0] = con; }
        try {
            // Sem seguir para outro endereço: resposta que não for 200 deste servidor é descartada
            con.setInstanceFollowRedirects(false);
            con.setConnectTimeout(ESPERA_CONEXAO_MS);
            con.setReadTimeout(ESPERA_LEITURA_MS);
            con.setUseCaches(false);
            con.setRequestMethod("GET");
            if (con.getResponseCode() != 200) return null;

            ByteArrayOutputStream lido = new ByteArrayOutputStream();
            InputStream entrada = con.getInputStream();
            try {
                byte[] pedaco = new byte[4096];
                int n;
                while ((n = entrada.read(pedaco)) != -1) {
                    if (lido.size() + n > MAX_RESPOSTA) return null;
                    if (System.currentTimeMillis() - inicio > LIMITE_TOTAL_MS) return null;
                    lido.write(pedaco, 0, n);
                }
            } finally {
                try { entrada.close(); } catch (Exception e) { /* já fechada */ }
            }

            JSONObject resposta = new JSONObject(new String(lido.toByteArray(), StandardCharsets.UTF_8));
            JSONObject agora = resposta.optJSONObject("current");
            if (agora == null || !agora.has("temperature_2m") || agora.isNull("temperature_2m")) return null;
            double temp = agora.optDouble("temperature_2m", Double.NaN);
            // Fora do que existe na Terra: resposta estranha, não entra
            if (Double.isNaN(temp) || Double.isInfinite(temp) || temp < -90 || temp > 65) return null;
            if (!agora.has("weather_code") || agora.isNull("weather_code")) return null;
            int codigo = agora.optInt("weather_code", -1);
            if (codigo < 0 || codigo > 99) return null;

            Integer chuva = null;
            JSONObject horas = resposta.optJSONObject("hourly");
            JSONArray chances = horas == null ? null : horas.optJSONArray("precipitation_probability");
            if (chances != null && chances.length() > 0 && !chances.isNull(0)) {
                double chance = chances.optDouble(0, Double.NaN);
                if (!Double.isNaN(chance) && !Double.isInfinite(chance)) chuva = (int) Math.max(0, Math.min(100, Math.round(chance)));
            }
            return new Object[] { Math.round(temp), codigo, chuva };
        } finally {
            try { con.disconnect(); } catch (Exception e) { /* já fechada */ }
            synchronized (guardar) { guardar[0] = null; }
        }
    }
}
