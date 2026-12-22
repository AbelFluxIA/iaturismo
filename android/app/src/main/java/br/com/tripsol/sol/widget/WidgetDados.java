package br.com.tripsol.sol.widget;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

// O que o widget da Sol guarda no celular (RA-WID-13): um "retrato" em texto (tempo, próxima viagem,
// paradas, alerta severo, escolhas da pessoa) e as miniaturas das fotos que ela escolheu.
// Tudo fica na área privada do app (outros apps não leem) e sai ao sair da conta (limpar).
// Nada aqui usa a internet: quem monta o retrato é o app (src/lib/widget.ts). A única parte que o widget
// troca sozinho é o tempo de agora (trocarTempo, chamado por WidgetTempo na atualização periódica).
final class WidgetDados {
    private static final String ARQUIVO = "sol_widget";
    private static final String CHAVE_DADOS = "dados";
    private static final String CHAVE_FOTO = "foto_indice";
    private static final String CHAVE_TENTATIVA_TEMPO = "tempo_tentativa";
    private static final String PASTA_FOTOS = "sol_widget_fotos";

    static final int MAX_DADOS = 32 * 1024;       // tamanho máximo do retrato (caracteres)
    static final int MAX_FOTOS = 8;               // quantas miniaturas, no máximo
    static final int MAX_FOTO_BYTES = 300 * 1024; // tamanho máximo de cada miniatura
    private static final int MAX_LADO_FOTO = 1200; // maior lado aceito, em pontos
    // Só nome simples de arquivo: nada de pasta, "..", espaço ou outro tipo de arquivo
    private static final Pattern NOME_FOTO = Pattern.compile("^[A-Za-z0-9_-]{1,40}\\.jpg$");

    private WidgetDados() {}

    private static SharedPreferences guardado(Context c) {
        return c.getApplicationContext().getSharedPreferences(ARQUIVO, Context.MODE_PRIVATE);
    }

    /** O retrato guardado, ou null quando não há (ninguém entrou na conta, ou o texto não é válido). */
    static JSONObject ler(Context c) {
        try {
            String texto = guardado(c).getString(CHAVE_DADOS, null);
            if (texto == null || texto.isEmpty()) return null;
            return new JSONObject(texto);
        } catch (Exception e) {
            return null;
        }
    }

    /** Guarda o retrato. Devolve false se o texto não for um objeto JSON ou for grande demais. */
    static synchronized boolean gravar(Context c, String texto) {
        if (texto == null || texto.isEmpty() || texto.length() > MAX_DADOS) return false;
        try {
            new JSONObject(texto);
        } catch (Exception e) {
            return false;
        }
        return guardado(c).edit().putString(CHAVE_DADOS, texto).commit();
    }

    /** Sair da conta: apaga o retrato e as miniaturas. */
    static synchronized void limpar(Context c) {
        guardado(c).edit().clear().commit();
        apagarFotos(c);
    }

    // ─── Tempo buscado pelo próprio widget ───────────────────────────────────────────────────────

    /** Latitude e longitude da cidade do tempo ({ lat, lng }), ou null quando o retrato não as traz ou não valem. */
    static double[] coordenadas(JSONObject tempo) {
        if (tempo == null || !tempo.has("lat") || !tempo.has("lng") || tempo.isNull("lat") || tempo.isNull("lng")) return null;
        double lat = tempo.optDouble("lat", Double.NaN);
        double lng = tempo.optDouble("lng", Double.NaN);
        if (Double.isNaN(lat) || Double.isInfinite(lat) || Double.isNaN(lng) || Double.isInfinite(lng)) return null;
        if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
        return new double[] { lat, lng };
    }

    /**
     * Troca no retrato guardado só o tempo de agora (temperatura, código, chuva e a hora da consulta).
     * Relê o retrato antes: se a pessoa saiu da conta, desligou o bloco Tempo ou a cidade mudou enquanto a
     * busca acontecia, nada é gravado. "chuva" nulo = a fonte não informou. Devolve true se gravou.
     */
    static synchronized boolean trocarTempo(Context c, String cidade, double lat, double lng, long temp, int codigo, Integer chuva, long em) {
        try {
            JSONObject d = ler(c);
            if (d == null) return false;
            JSONObject blocos = d.optJSONObject("blocos");
            if (blocos != null && !blocos.optBoolean("tempo", true)) return false;
            JSONObject t = d.optJSONObject("tempo");
            double[] onde = coordenadas(t);
            if (onde == null || Double.compare(onde[0], lat) != 0 || Double.compare(onde[1], lng) != 0) return false;
            if (!t.optString("cidade", "").equals(cidade)) return false;
            t.put("temp", temp);
            t.put("codigo", codigo);
            t.put("chuva", chuva == null ? JSONObject.NULL : chuva);
            t.put("em", em);
            return gravar(c, d.toString());
        } catch (Exception e) {
            return false;
        }
    }

    /** Quando foi a última tentativa de buscar o tempo (ms); 0 se nunca. */
    static long tentativaDoTempo(Context c) {
        return guardado(c).getLong(CHAVE_TENTATIVA_TEMPO, 0);
    }

    static void marcarTentativaDoTempo(Context c, long quando) {
        guardado(c).edit().putLong(CHAVE_TENTATIVA_TEMPO, quando).commit();
    }

    // ─── Miniaturas das fotos ─────────────────────────────────────────────────────────────────

    private static File pastaFotos(Context c) {
        return new File(c.getApplicationContext().getFilesDir(), PASTA_FOTOS);
    }

    static boolean nomeDeFotoValido(String nome) {
        return nome != null && NOME_FOTO.matcher(nome).matches();
    }

    /** Guarda uma miniatura. Recusa nome que não seja simples, arquivo grande, o que não for foto JPEG e o que passar do limite. */
    static boolean salvarFoto(Context c, String nome, byte[] bytes) {
        if (!nomeDeFotoValido(nome) || bytes == null || bytes.length < 4 || bytes.length > MAX_FOTO_BYTES) return false;
        // Começo de arquivo JPEG
        if ((bytes[0] & 0xFF) != 0xFF || (bytes[1] & 0xFF) != 0xD8 || (bytes[2] & 0xFF) != 0xFF) return false;
        try {
            BitmapFactory.Options medida = new BitmapFactory.Options();
            medida.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(bytes, 0, bytes.length, medida);
            if (medida.outWidth <= 0 || medida.outHeight <= 0 || medida.outWidth > MAX_LADO_FOTO || medida.outHeight > MAX_LADO_FOTO) return false;

            File pasta = pastaFotos(c);
            if (!pasta.isDirectory() && !pasta.mkdirs()) return false;
            File destino = new File(pasta, nome);
            if (!destino.exists()) {
                String[] ja = pasta.list();
                if (ja != null && ja.length >= MAX_FOTOS) return false;
            }
            File provisorio = new File(pasta, nome + ".tmp");
            FileOutputStream saida = new FileOutputStream(provisorio);
            try {
                saida.write(bytes);
            } finally {
                saida.close();
            }
            if (destino.exists() && !destino.delete()) { provisorio.delete(); return false; }
            if (!provisorio.renameTo(destino)) { provisorio.delete(); return false; }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    static void apagarFotos(Context c) {
        try {
            File pasta = pastaFotos(c);
            File[] arquivos = pasta.listFiles();
            if (arquivos != null) for (File f : arquivos) f.delete();
            pasta.delete();
        } catch (Exception e) { /* nada a apagar */ }
        guardado(c).edit().remove(CHAVE_FOTO).apply();
    }

    /** Fotos do retrato que existem mesmo no celular: cada item é { arquivo, legenda }. */
    static List<String[]> fotos(Context c, JSONObject dados) {
        List<String[]> lista = new ArrayList<>();
        JSONArray fotos = dados == null ? null : dados.optJSONArray("fotos");
        if (fotos == null) return lista;
        File pasta = pastaFotos(c);
        for (int i = 0; i < fotos.length() && lista.size() < MAX_FOTOS; i++) {
            JSONObject f = fotos.optJSONObject(i);
            if (f == null) continue;
            String arquivo = f.optString("arquivo", "");
            if (!nomeDeFotoValido(arquivo) || !new File(pasta, arquivo).isFile()) continue;
            lista.add(new String[] { arquivo, f.optString("legenda", "") });
        }
        return lista;
    }

    /** Abre a miniatura já reduzida para o tamanho do widget (pouca memória). null se não der para abrir. */
    static Bitmap abrirFoto(Context c, String arquivo, int ladoMaximo) {
        if (!nomeDeFotoValido(arquivo)) return null;
        try {
            String caminho = new File(pastaFotos(c), arquivo).getAbsolutePath();
            BitmapFactory.Options medida = new BitmapFactory.Options();
            medida.inJustDecodeBounds = true;
            BitmapFactory.decodeFile(caminho, medida);
            if (medida.outWidth <= 0 || medida.outHeight <= 0) return null;
            int reducao = 1;
            while (Math.max(medida.outWidth, medida.outHeight) / (reducao * 2) >= ladoMaximo) reducao *= 2;
            BitmapFactory.Options opcoes = new BitmapFactory.Options();
            opcoes.inSampleSize = reducao;
            opcoes.inPreferredConfig = Bitmap.Config.RGB_565;
            return BitmapFactory.decodeFile(caminho, opcoes);
        } catch (Throwable e) {
            return null;
        }
    }

    // ─── Qual foto está à mostra ─────────────────────────────────────────────────────────────────

    static int indiceDaFoto(Context c) {
        return guardado(c).getInt(CHAVE_FOTO, 0);
    }

    /** Anda uma foto para a frente (+1) ou para trás (-1), dando a volta no fim da lista. */
    static void mudarFoto(Context c, int passo) {
        int total = fotos(c, ler(c)).size();
        int atual = 0;
        if (total > 0) atual = (((guardado(c).getInt(CHAVE_FOTO, 0) + passo) % total) + total) % total;
        guardado(c).edit().putInt(CHAVE_FOTO, atual).apply();
    }
}
