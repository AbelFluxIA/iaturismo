package br.com.tripsol.sol.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProviderInfo;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import br.com.tripsol.sol.MainActivity;
import br.com.tripsol.sol.R;

// Desenha os widgets da Sol a partir do retrato guardado (WidgetDados). O desenho não usa a internet:
// quem monta o retrato é o app; só o tempo de agora é buscado pelo próprio widget (WidgetTempo), que
// troca o número no retrato e manda redesenhar.
//
// Ordem do que aparece (igual nos três widgets):
//   1. sem retrato (ninguém entrou na conta)  → "Entre na Sol"; o toque abre o app (RA-WID-10)
//   2. alerta severo oficial ainda em vigor    → o alerta ocupa o widget inteiro (RA-WID-05)
//   3. o conteúdo normal do widget; bloco sem dado → "Não há dados disponíveis"; dado antigo →
//      o último dado com "atualizado há <tempo>"
//
// Os toques abrem a MainActivity levando uma tela do app (só caminhos que começam com "/app/").
// O widget nunca pede permissão de localização.
//
// Eventos próximos (RA-WID-09): o widget médio mostra até 2 eventos dos próximos 7 dias, vindos no
// retrato ("eventos"), num modelo compacto (widget_medio_eventos). Sem evento a mostrar fica o modelo
// simples (widget_medio), sem nenhum aviso de "sem eventos". Conta de menor não vê eventos (RA-WID-15).
// A faixa de parceiros (RA-WID-19) não existe: o app não tem essa lista.
final class WidgetDesenho {
    static final int TEMPO = 1;
    static final int VIAGEM = 2;
    static final int MEDIO = 3;

    static final String ACAO_ABRIR = "br.com.tripsol.sol.widget.ABRIR";
    static final String ACAO_FOTO_PROXIMA = "br.com.tripsol.sol.widget.FOTO_PROXIMA";
    static final String ACAO_FOTO_ANTERIOR = "br.com.tripsol.sol.widget.FOTO_ANTERIOR";
    static final String EXTRA_CAMINHO = "sol_widget_caminho";
    static final String EXTRA_ORIGEM = "sol_widget_origem";

    private static final String TELA_INICIO = "/app/";
    private static final String TELA_TEMPO = "/app/tempo";
    private static final String TELA_ROTEIROS = "/app/roteiro";
    private static final String TELA_HOJE = "/app/hoje";
    private static final String TELA_ALBUM = "/app/mural";
    private static final String TELA_EVENTOS = "/app/eventos";
    private static final String TELA_WIDGET = "/app/v2/widget";
    private static final String TELA_CONFIGURAR = "/app/v2/widget?tela=configurar";

    // Depois de quanto tempo o dado do tempo passa a mostrar "atualizado há ..." no lugar da hora
    // (o parâmetro WIDGET_STALE_AFTER_HOURS da especificação ainda está vazio)
    private static final long DADO_ANTIGO_MIN = 90;
    // Parada que começou há mais tempo que isto já não é "a próxima"
    private static final int TOLERANCIA_PARADA_MIN = 60;
    private static final int LADO_FOTO = 480;
    // Evento de hoje continua à mostra até este tempo depois de começar
    private static final int TOLERANCIA_EVENTO_MIN = 60;
    private static final int EVENTOS_NO_WIDGET = 2;
    private static final int EVENTOS_LIDOS = 8;

    // Onde preencherTempo escreve: widget pequeno, médio simples ou médio compacto (com eventos)
    private static final int PEQUENO = 0;
    private static final int MEDIO_SIMPLES = 1;
    private static final int MEDIO_COMPACTO = 2;

    private static final Class<?>[] CLASSES = { SolWidgetTempo.class, SolWidgetViagem.class, SolWidgetMedio.class };
    private static final int[] TIPOS = { TEMPO, VIAGEM, MEDIO };
    private static final Pattern HORA = Pattern.compile("^(\\d{1,2})[:h](\\d{2})");
    private static final Pattern DATA = Pattern.compile("^\\d{4}-\\d{2}-\\d{2}$");
    private static final Pattern HORA_DO_EVENTO = Pattern.compile("^(\\d{2}):(\\d{2})$");

    private WidgetDesenho() {}

    // ─── Entradas ────────────────────────────────────────────────────────────────────────────────

    /** Quantos widgets da Sol estão colocados na tela inicial. */
    static int quantos(Context c) {
        int n = 0;
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c.getApplicationContext());
            if (m == null) return 0;
            for (Class<?> classe : CLASSES) {
                int[] ids = m.getAppWidgetIds(new ComponentName(c.getApplicationContext(), classe));
                if (ids != null) n += ids.length;
            }
        } catch (Exception e) { /* celular sem widgets */ }
        return n;
    }

    /** Redesenha todos os widgets da Sol. */
    static void atualizarTodos(Context c) {
        for (int tipo : TIPOS) atualizarTipo(c, tipo);
    }

    /** Redesenha todos os widgets de um tipo. */
    static void atualizarTipo(Context c, int tipo) {
        try {
            Context app = c.getApplicationContext();
            AppWidgetManager m = AppWidgetManager.getInstance(app);
            if (m == null) return;
            for (int i = 0; i < TIPOS.length; i++) {
                if (TIPOS[i] == tipo) atualizar(app, m, m.getAppWidgetIds(new ComponentName(app, CLASSES[i])), tipo);
            }
        } catch (Exception e) { /* celular sem widgets */ }
    }

    static void atualizar(Context c, AppWidgetManager m, int[] ids, int tipo) {
        if (m == null || ids == null || ids.length == 0) return;
        JSONObject dados = WidgetDados.ler(c);
        for (int id : ids) {
            try {
                m.updateAppWidget(id, montar(c, tipo, dados, m.getAppWidgetOptions(id)));
            } catch (Exception e) {
                // Qualquer problema ao desenhar: fica a mensagem neutra, que abre o app
                try {
                    m.updateAppWidget(id, mensagem(c, c.getString(R.string.widget_marca), c.getString(R.string.widget_abrir), TELA_INICIO, origem(tipo)));
                } catch (Exception e2) { /* nada a fazer */ }
            }
        }
    }

    /** Só telas do app: começa com "/app/", sem "//", sem barra invertida e sem caracteres de controle. */
    static boolean caminhoValido(String caminho) {
        if (caminho == null || caminho.length() > 200 || !caminho.startsWith("/app/")) return false;
        if (caminho.contains("//") || caminho.contains("\\")) return false;
        for (int i = 0; i < caminho.length(); i++) if (caminho.charAt(i) < 0x20) return false;
        return true;
    }

    private static String origem(int tipo) {
        return tipo == TEMPO ? "tempo" : tipo == VIAGEM ? "viagem" : "medio";
    }

    // ─── O que desenhar ────────────────────────────────────────────────────────────────────────

    private static RemoteViews montar(Context c, int tipo, JSONObject d, Bundle opcoes) {
        String origem = origem(tipo);
        if (d == null) {
            return mensagem(c, c.getString(R.string.widget_entrar_titulo), c.getString(R.string.widget_entrar_texto), TELA_INICIO, origem);
        }
        long agora = System.currentTimeMillis();

        // Alerta vencido sai sozinho: a validade ("ate") vem no retrato e é conferida a cada desenho
        JSONObject aviso = d.optJSONObject("alerta");
        if (aviso != null && aviso.optLong("ate", 0) > agora && !texto(aviso, "titulo", 160).isEmpty()) {
            return alerta(c, tipo, aviso, origem);
        }

        boolean menor = d.optBoolean("menor", false);
        JSONObject blocos = d.optJSONObject("blocos");
        boolean comTempo = blocos == null || blocos.optBoolean("tempo", true);
        // Conta de menor: só tempo e alerta severo (RA-WID-15)
        boolean comViagem = !menor && (blocos == null || blocos.optBoolean("viagem", true));
        boolean comFotos = !menor && blocos != null && blocos.optBoolean("fotos", false);
        // Retrato de app antigo não traz "eventos": fica desligado
        boolean comEventos = !menor && blocos != null && blocos.optBoolean("eventos", false);

        if (tipo == TEMPO) {
            if (!comTempo) {
                return mensagem(c, c.getString(R.string.widget_tempo_desligado), c.getString(R.string.widget_configurar), TELA_CONFIGURAR, origem);
            }
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_tempo);
            preencherTempo(c, v, d.optJSONObject("tempo"), agora, PEQUENO);
            v.setOnClickPendingIntent(R.id.widget_raiz, abrir(c, TELA_TEMPO, origem));
            return v;
        }

        if (tipo == VIAGEM) {
            if (menor) {
                return mensagem(c, c.getString(R.string.widget_menor_titulo), c.getString(R.string.widget_menor_texto), TELA_WIDGET, origem);
            }
            if (!comViagem) {
                return mensagem(c, c.getString(R.string.widget_viagem_desligada), c.getString(R.string.widget_configurar), TELA_CONFIGURAR, origem);
            }
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_viagem);
            Painel p = painel(c, d);
            preencherPainel(v, p, 40f, 30f);
            v.setOnClickPendingIntent(R.id.widget_raiz, abrir(c, p.caminho, origem));
            return v;
        }

        return medio(c, d, menor, comTempo, comViagem, comFotos, comEventos, agora, opcoes, origem);
    }

    private static RemoteViews mensagem(Context c, String titulo, String texto, String caminho, String origem) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_entrar);
        v.setTextViewText(R.id.widget_msg_titulo, titulo);
        v.setTextViewText(R.id.widget_msg_texto, texto);
        v.setOnClickPendingIntent(R.id.widget_raiz, abrir(c, caminho, origem));
        return v;
    }

    // Alerta severo oficial: título como veio da fonte, nome da fonte e a hora em que a Sol o registrou
    private static RemoteViews alerta(Context c, int tipo, JSONObject a, String origem) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_alerta);
        String fonte = texto(a, "fonte", 40);
        if (fonte.isEmpty()) fonte = c.getString(R.string.widget_alerta_fonte_generica);
        v.setTextViewText(R.id.widget_alerta_rotulo, c.getString(R.string.widget_alerta_rotulo, fonte.toUpperCase(new Locale("pt", "BR"))));
        v.setTextViewText(R.id.widget_alerta_titulo, texto(a, "titulo", 160));
        v.setTextViewTextSize(R.id.widget_alerta_titulo, TypedValue.COMPLEX_UNIT_SP, tipo == MEDIO ? 17f : 14f);
        long em = a.optLong("em", 0);
        v.setTextViewText(R.id.widget_alerta_fonte, tipo == MEDIO && em > 0
            ? c.getString(R.string.widget_alerta_fonte_hora, fonte, hora(em))
            : c.getString(R.string.widget_alerta_fonte, fonte));
        v.setTextViewText(R.id.widget_alerta_toque, c.getString(R.string.widget_alerta_toque));
        String caminho = texto(a, "caminho", 200);
        v.setOnClickPendingIntent(R.id.widget_raiz, abrir(c, caminhoValido(caminho) ? caminho : TELA_INICIO, origem));
        return v;
    }

    // ─── Tempo ─────────────────────────────────────────────────────────────────────────────────────

    // Preenche temperatura, condição, chuva, figura da Sol, cidade e a hora da última atualização.
    // "modelo": no widget pequeno a cidade vai no rodapé, com a hora; no médio simples a cidade tem linha
    // própria e a hora fica no rodapé; no médio compacto (com eventos) não há rodapé e a hora vai ao lado
    // da cidade ("Cabedelo · 17:40").
    private static void preencherTempo(Context c, RemoteViews v, JSONObject t, long agora, int modelo) {
        boolean noite = ehNoite();
        String cidade = t == null ? "" : texto(t, "cidade", 40);
        double temp = t == null || t.isNull("temp") ? Double.NaN : t.optDouble("temp", Double.NaN);

        if (Double.isNaN(temp)) {
            // Sem dado da fonte: nenhum número inventado (RA-WID-10)
            v.setViewVisibility(R.id.widget_temp, View.GONE);
            v.setImageViewResource(R.id.widget_humor, noite ? R.drawable.widget_humor_noite : R.drawable.widget_humor_sol);
            if (modelo == MEDIO_COMPACTO) {
                v.setTextViewText(R.id.widget_condicao, c.getString(R.string.widget_sem_dados_linha1));
                v.setViewVisibility(R.id.widget_chuva, View.VISIBLE);
                v.setTextViewText(R.id.widget_chuva, c.getString(R.string.widget_sem_dados_linha2));
                v.setTextViewText(R.id.widget_cidade, cidade.isEmpty() ? c.getString(R.string.widget_tempo_titulo) : cidade);
                v.setViewVisibility(R.id.widget_cidade_quando, View.GONE);
                return;
            }
            v.setViewVisibility(R.id.widget_chuva, View.GONE);
            v.setTextViewText(R.id.widget_condicao, c.getString(R.string.widget_sem_dados));
            if (modelo == MEDIO_SIMPLES) {
                v.setTextViewText(R.id.widget_cidade, cidade.isEmpty() ? c.getString(R.string.widget_tempo_titulo) : cidade);
                v.setViewVisibility(R.id.widget_rodape, View.GONE);
            } else if (cidade.isEmpty()) {
                v.setViewVisibility(R.id.widget_rodape, View.GONE);
            } else {
                v.setViewVisibility(R.id.widget_rodape, View.VISIBLE);
                v.setTextViewText(R.id.widget_rodape, cidade);
            }
            return;
        }

        int tipoTempo = tipoDeTempo(t.optInt("codigo", 0));
        v.setViewVisibility(R.id.widget_temp, View.VISIBLE);
        v.setTextViewText(R.id.widget_temp, Math.round(temp) + "°");
        v.setTextViewText(R.id.widget_condicao, condicao(c, tipoTempo, noite));
        v.setImageViewResource(R.id.widget_humor, humor(tipoTempo, noite));
        if (t.has("chuva") && !t.isNull("chuva")) {
            v.setViewVisibility(R.id.widget_chuva, View.VISIBLE);
            v.setTextViewText(R.id.widget_chuva, c.getString(R.string.widget_chuva, Math.max(0, Math.min(100, t.optInt("chuva", 0)))));
        } else {
            v.setViewVisibility(R.id.widget_chuva, View.GONE);
        }

        long em = t.optLong("em", 0);
        long minutos = em > 0 ? (agora - em) / 60000L : -1;
        boolean antigo = minutos >= DADO_ANTIGO_MIN;
        String quando = em <= 0 ? "" : antigo ? haQuanto(c, minutos) : hora(em);
        if (modelo == MEDIO_COMPACTO) {
            v.setTextViewText(R.id.widget_cidade, cidade);
            if (quando.isEmpty()) {
                v.setViewVisibility(R.id.widget_cidade_quando, View.GONE);
            } else {
                v.setViewVisibility(R.id.widget_cidade_quando, View.VISIBLE);
                v.setTextViewText(R.id.widget_cidade_quando, cidade.isEmpty() ? maiuscula(quando) : " · " + quando);
            }
            return;
        }
        v.setViewVisibility(R.id.widget_rodape, View.VISIBLE);
        if (modelo == MEDIO_SIMPLES) {
            v.setTextViewText(R.id.widget_cidade, t.optBoolean("ondeEstou", false) && !cidade.isEmpty() ? c.getString(R.string.widget_onde_estou, cidade) : cidade);
            if (quando.isEmpty()) v.setViewVisibility(R.id.widget_rodape, View.GONE);
            else v.setTextViewText(R.id.widget_rodape, antigo ? maiuscula(quando) : c.getString(R.string.widget_atualizado_as, quando));
        } else {
            v.setTextViewText(R.id.widget_rodape, cidade.isEmpty() ? quando : quando.isEmpty() ? cidade : cidade + " · " + quando);
        }
    }

    private static boolean ehNoite() {
        int h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        return h < 6 || h >= 18;
    }

    // Mesma divisão do app (tipoDeTempo): 0 sol, 1 poucas nuvens, 2 nublado, 3 chuva, 4 trovoada
    private static int tipoDeTempo(int codigo) {
        if (codigo == 0) return 0;
        if (codigo <= 3) return 1;
        if (codigo <= 48) return 2;
        if (codigo >= 95) return 4;
        return 3;
    }

    private static String condicao(Context c, int tipoTempo, boolean noite) {
        switch (tipoTempo) {
            case 0: return c.getString(noite ? R.string.widget_cond_limpo : R.string.widget_cond_sol);
            case 1: return c.getString(R.string.widget_cond_nuvens);
            case 2: return c.getString(R.string.widget_cond_nublado);
            case 4: return c.getString(R.string.widget_cond_trovoada);
            default: return c.getString(R.string.widget_cond_chuva);
        }
    }

    // Humor da Sol (RA-WID-12): chuva quando chove, noite à noite, sol no resto. Sem sequência, sem cobrança.
    private static int humor(int tipoTempo, boolean noite) {
        if (tipoTempo >= 3) return R.drawable.widget_humor_chuva;
        return noite ? R.drawable.widget_humor_noite : R.drawable.widget_humor_sol;
    }

    private static int humorDoRetrato(JSONObject d, boolean comTempo) {
        JSONObject t = comTempo ? d.optJSONObject("tempo") : null;
        boolean temDado = t != null && !t.isNull("temp") && !Double.isNaN(t.optDouble("temp", Double.NaN));
        return humor(temDado ? tipoDeTempo(t.optInt("codigo", 0)) : 0, ehNoite());
    }

    private static String haQuanto(Context c, long minutos) {
        if (minutos < 24 * 60) return c.getString(R.string.widget_atualizado_horas, (int) Math.max(1, Math.round(minutos / 60.0)));
        long dias = minutos / (24 * 60);
        return dias <= 1 ? c.getString(R.string.widget_atualizado_dia) : c.getString(R.string.widget_atualizado_dias, (int) dias);
    }

    // ─── Próxima viagem e próxima parada ─────────────────────────────────────────────────────────

    private static final class Painel {
        String rotulo = "";
        String numero = "";
        String linha = "";
        String rodape = "";
        String pilula = "";       // texto da linha "Próx." do widget médio (vazio = não mostrar)
        String caminho = TELA_ROTEIROS;
        boolean ehHora = false;   // o número é uma hora ("19:00"), e não a contagem de dias
    }

    private static Painel painel(Context c, JSONObject d) {
        Painel p = new Painel();
        p.rotulo = c.getString(R.string.widget_proxima_viagem);

        // O app não soube dizer (a lista de viagens não carregou): não afirma "sem viagem"
        if (!d.has("viagem")) return semDados(c, p);
        JSONObject vg = d.optJSONObject("viagem");
        if (vg == null) {
            p.linha = c.getString(R.string.widget_sem_viagem);
            p.rodape = c.getString(R.string.widget_planejar);
            return p;
        }

        String destino = texto(vg, "destino", 40);
        if (destino.isEmpty()) return semDados(c, p);
        String chegada = texto(vg, "chegada", 10);
        String saida = texto(vg, "saida", 10);
        boolean temRoteiro = vg.optBoolean("temRoteiro", false);
        String caminho = texto(vg, "caminho", 200);
        if (caminhoValido(caminho)) p.caminho = caminho;

        String hoje = hoje();
        long diaHoje = dia(hoje);
        long diaChegada = dia(chegada);
        long diaSaida = dia(saida);
        if (diaSaida < diaChegada) diaSaida = diaChegada;

        if (diaChegada < 0) {
            // Roteiro sem datas: não há contagem a fazer
            p.rotulo = c.getString(R.string.widget_seu_roteiro);
            p.linha = destino;
            p.rodape = c.getString(R.string.widget_abrir_roteiro);
            p.pilula = destino;
            return p;
        }
        if (diaSaida < diaHoje) {
            // A viagem do retrato já terminou e o app não foi aberto depois: não há o que afirmar
            p.caminho = TELA_ROTEIROS;
            return semDados(c, p);
        }
        if (diaChegada > diaHoje) {
            long faltam = diaChegada - diaHoje;
            p.numero = String.valueOf(faltam);
            p.linha = c.getString(faltam == 1 ? R.string.widget_dia_para : R.string.widget_dias_para, destino);
            p.rodape = texto(vg, "datas", 40);
            p.pilula = c.getString(R.string.widget_prox, destino, chegada.substring(8, 10) + "/" + chegada.substring(5, 7));
            return p;
        }

        // Viagem em andamento: a próxima parada de hoje, com a hora, e "Abrir o roteiro" (sem mapa)
        if (temRoteiro) p.caminho = TELA_HOJE;
        String[] parada = temRoteiro ? proximaParada(d, hoje) : null;
        if (parada != null) {
            p.rotulo = c.getString(R.string.widget_proxima_parada);
            p.numero = parada[0];
            p.ehHora = true;
            p.linha = parada[1];
            p.rodape = c.getString(R.string.widget_abrir_roteiro);
            p.pilula = parada[0].isEmpty() ? parada[1] : parada[0] + " · " + parada[1];
        } else {
            p.rotulo = c.getString(R.string.widget_em_andamento);
            p.linha = destino;
            p.rodape = temRoteiro ? c.getString(R.string.widget_abrir_roteiro) : texto(vg, "datas", 40);
            p.pilula = c.getString(R.string.widget_hoje_em, destino);
        }
        return p;
    }

    private static Painel semDados(Context c, Painel p) {
        p.linha = c.getString(R.string.widget_sem_dados);
        p.rodape = c.getString(R.string.widget_abrir_sol);
        return p;
    }

    // Próxima parada de hoje: a primeira da lista (na ordem do roteiro) que ainda não ficou para trás.
    // Devolve { hora ("19:00" ou vazio), nome } ou null se não há parada de hoje a mostrar.
    private static String[] proximaParada(JSONObject d, String hoje) {
        JSONArray paradas = d.optJSONArray("paradas");
        if (paradas == null) return null;
        Calendar agora = Calendar.getInstance();
        int minutosAgora = agora.get(Calendar.HOUR_OF_DAY) * 60 + agora.get(Calendar.MINUTE);
        for (int i = 0; i < paradas.length() && i < 40; i++) {
            JSONObject p = paradas.optJSONObject(i);
            if (p == null || !hoje.equals(texto(p, "dia", 10))) continue;
            String nome = texto(p, "nome", 60);
            if (nome.isEmpty()) continue;
            Matcher m = HORA.matcher(texto(p, "hora", 12));
            if (!m.find()) return new String[] { "", nome };
            int h = Integer.parseInt(m.group(1));
            int min = Integer.parseInt(m.group(2));
            if (h > 23 || min > 59) return new String[] { "", nome };
            if (h * 60 + min >= minutosAgora - TOLERANCIA_PARADA_MIN) {
                return new String[] { String.format(Locale.US, "%02d:%02d", h, min), nome };
            }
        }
        return null;
    }

    private static void preencherPainel(RemoteViews v, Painel p, float tamanhoDias, float tamanhoHora) {
        v.setTextViewText(R.id.widget_p_rotulo, p.rotulo);
        if (p.numero.isEmpty()) {
            v.setViewVisibility(R.id.widget_p_numero, View.GONE);
        } else {
            v.setViewVisibility(R.id.widget_p_numero, View.VISIBLE);
            v.setTextViewText(R.id.widget_p_numero, p.numero);
            v.setTextViewTextSize(R.id.widget_p_numero, TypedValue.COMPLEX_UNIT_SP, p.ehHora ? tamanhoHora : tamanhoDias);
        }
        v.setTextViewText(R.id.widget_p_linha, p.linha);
        if (p.rodape.isEmpty()) {
            v.setViewVisibility(R.id.widget_p_rodape, View.GONE);
        } else {
            v.setViewVisibility(R.id.widget_p_rodape, View.VISIBLE);
            v.setTextViewText(R.id.widget_p_rodape, p.rodape);
        }
    }

    // ─── Widget médio ────────────────────────────────────────────────────────────────────────────

    private static RemoteViews medio(Context c, JSONObject d, boolean menor, boolean comTempo, boolean comViagem, boolean comFotos, boolean comEventos, long agora, Bundle opcoes, String origem) {
        // Direita: foto (se ligada e houver miniatura); senão a viagem; senão a figura da Sol
        Painel p = comViagem ? painel(c, d) : null;
        List<String[]> fotos = comFotos ? WidgetDados.fotos(c, d) : null;
        // "Ocultar fotos com o celular bloqueado": quando o celular mostra este widget na tela de bloqueio
        boolean naTelaDeBloqueio = opcoes != null
            && opcoes.getInt(AppWidgetManager.OPTION_APPWIDGET_HOST_CATEGORY, -1) == AppWidgetProviderInfo.WIDGET_CATEGORY_KEYGUARD;
        boolean ocultar = naTelaDeBloqueio && d.optBoolean("ocultarFotosNoBloqueio", true);

        Bitmap foto = null;
        String legenda = "";
        if (fotos != null && !fotos.isEmpty() && !ocultar) {
            int total = fotos.size();
            int primeira = ((WidgetDados.indiceDaFoto(c) % total) + total) % total;
            for (int k = 0; k < total && foto == null; k++) {
                String[] f = fotos.get((primeira + k) % total);
                foto = WidgetDados.abrirFoto(c, f[0], LADO_FOTO);
                legenda = f[1];
            }
        }

        boolean mostraFoto = foto != null;
        boolean mostraPainel = !mostraFoto && p != null;
        boolean mostraFigura = !mostraFoto && !mostraPainel;
        // Linha "Próx.": só quando a viagem não está no cartão da direita (para não repetir)
        boolean comPilula = !mostraPainel && p != null && !p.pilula.isEmpty();

        // Eventos dos próximos 7 dias: havendo algum, o lado esquerdo usa o modelo compacto; sem nenhum,
        // fica o modelo simples de sempre, sem aviso de "sem eventos"
        List<String[]> eventos = comEventos ? eventos(c, d) : new ArrayList<String[]>();
        if (eventos.size() > 1 && !cabemDoisEventos(c, opcoes, comPilula)) eventos = eventos.subList(0, 1);
        boolean compacto = !eventos.isEmpty();
        RemoteViews v = new RemoteViews(c.getPackageName(), compacto ? R.layout.widget_medio_eventos : R.layout.widget_medio);

        // Esquerda: tempo da cidade atual
        if (comTempo) {
            preencherTempo(c, v, d.optJSONObject("tempo"), agora, compacto ? MEDIO_COMPACTO : MEDIO_SIMPLES);
            v.setOnClickPendingIntent(R.id.widget_esquerda, abrir(c, TELA_TEMPO, origem));
        } else {
            v.setTextViewText(R.id.widget_cidade, c.getString(R.string.widget_tempo_desligado));
            v.setViewVisibility(R.id.widget_temp, View.GONE);
            v.setImageViewResource(R.id.widget_humor, humorDoRetrato(d, false));
            if (compacto) {
                v.setViewVisibility(R.id.widget_cidade_quando, View.GONE);
                v.setTextViewText(R.id.widget_condicao, c.getString(R.string.widget_configurar_linha1));
                v.setViewVisibility(R.id.widget_chuva, View.VISIBLE);
                v.setTextViewText(R.id.widget_chuva, c.getString(R.string.widget_configurar_linha2));
            } else {
                v.setViewVisibility(R.id.widget_chuva, View.GONE);
                v.setViewVisibility(R.id.widget_rodape, View.GONE);
                v.setTextViewText(R.id.widget_condicao, c.getString(R.string.widget_configurar));
            }
            v.setOnClickPendingIntent(R.id.widget_esquerda, abrir(c, TELA_CONFIGURAR, origem));
        }

        // Eventos (só existem no modelo compacto): rótulo do dia e da hora + nome; o toque abre o evento no app
        if (compacto) {
            int[][] linhas = {
                { R.id.widget_evento1, R.id.widget_evento1_rotulo, R.id.widget_evento1_titulo },
                { R.id.widget_evento2, R.id.widget_evento2_rotulo, R.id.widget_evento2_titulo },
            };
            for (int i = 0; i < linhas.length; i++) {
                if (i >= eventos.size()) {
                    v.setViewVisibility(linhas[i][0], View.GONE);
                    continue;
                }
                String[] e = eventos.get(i);
                v.setViewVisibility(linhas[i][0], View.VISIBLE);
                v.setTextViewText(linhas[i][1], e[0]);
                v.setTextViewText(linhas[i][2], e[1]);
                v.setOnClickPendingIntent(linhas[i][0], abrir(c, e[2], origem));
            }
        }

        v.setViewVisibility(R.id.widget_foto_area, mostraFoto ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.widget_painel, mostraPainel ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.widget_figura_area, mostraFigura ? View.VISIBLE : View.GONE);

        if (mostraFoto) {
            v.setImageViewBitmap(R.id.widget_foto, foto);
            v.setTextViewText(R.id.widget_foto_legenda, legenda);
            v.setOnClickPendingIntent(R.id.widget_foto, abrir(c, TELA_ALBUM, origem));
            boolean varias = fotos.size() > 1;
            v.setViewVisibility(R.id.widget_foto_ant, varias ? View.VISIBLE : View.GONE);
            v.setViewVisibility(R.id.widget_foto_prox, varias ? View.VISIBLE : View.GONE);
            if (varias) {
                v.setOnClickPendingIntent(R.id.widget_foto_ant, trocarFoto(c, -1));
                v.setOnClickPendingIntent(R.id.widget_foto_prox, trocarFoto(c, 1));
            }
        } else if (mostraPainel) {
            preencherPainel(v, p, 32f, 26f);
            v.setOnClickPendingIntent(R.id.widget_painel, abrir(c, p.caminho, origem));
        } else {
            v.setImageViewResource(R.id.widget_figura, humorDoRetrato(d, comTempo));
            String frase = "";
            String caminho = TELA_WIDGET;
            if (menor) {
                frase = c.getString(R.string.widget_menor_titulo);
            } else if (fotos != null && fotos.isEmpty()) {
                frase = c.getString(R.string.widget_fotos_vazio);
                caminho = TELA_ALBUM;
            }
            if (frase.isEmpty()) {
                v.setViewVisibility(R.id.widget_figura_texto, View.GONE);
            } else {
                v.setViewVisibility(R.id.widget_figura_texto, View.VISIBLE);
                v.setTextViewText(R.id.widget_figura_texto, frase);
            }
            v.setOnClickPendingIntent(R.id.widget_figura_area, abrir(c, caminho, origem));
        }

        v.setViewVisibility(R.id.widget_prox, comPilula ? View.VISIBLE : View.GONE);
        if (comPilula) {
            v.setTextViewText(R.id.widget_prox, p.pilula + "  ›");
            v.setOnClickPendingIntent(R.id.widget_prox, abrir(c, p.caminho, origem));
        }
        return v;
    }

    // ─── Eventos próximos (RA-WID-09) ────────────────────────────────────────────────────────────

    // Os eventos que o widget médio mostra agora: cada item é { rótulo ("HOJE 19h"), nome, tela do app }.
    // Ficam os que caem de hoje até daqui a 6 dias (pela data do celular), na ordem em que o app mandou;
    // evento de hoje com hora sai 60 minutos depois de começar; sem hora, fica o dia todo. No máximo 2.
    // Entrada fora do combinado (sem nome, data ou hora que não são data e hora) é ignorada.
    private static List<String[]> eventos(Context c, JSONObject d) {
        List<String[]> lista = new ArrayList<>();
        JSONArray eventos = d.optJSONArray("eventos");
        if (eventos == null) return lista;
        long diaHoje = dia(hoje());
        if (diaHoje < 0) return lista;
        Calendar agora = Calendar.getInstance();
        int minutosAgora = agora.get(Calendar.HOUR_OF_DAY) * 60 + agora.get(Calendar.MINUTE);
        String[] semana = c.getResources().getStringArray(R.array.widget_dias_da_semana);

        for (int i = 0; i < eventos.length() && i < EVENTOS_LIDOS && lista.size() < EVENTOS_NO_WIDGET; i++) {
            JSONObject e = eventos.optJSONObject(i);
            if (e == null) continue;
            String data = texto(e, "dia", 12);
            long diaDoEvento = dia(data);
            if (diaDoEvento < diaHoje || diaDoEvento > diaHoje + 6) continue;
            String nome = texto(e, "titulo", 60);
            if (nome.isEmpty()) continue;

            String hora = texto(e, "hora", 12);
            int h = -1;
            int min = 0;
            if (!hora.isEmpty()) {
                Matcher m = HORA_DO_EVENTO.matcher(hora);
                if (!m.matches()) continue;
                h = Integer.parseInt(m.group(1));
                min = Integer.parseInt(m.group(2));
                if (h > 23 || min > 59) continue;
            }
            if (diaDoEvento == diaHoje && h >= 0 && h * 60 + min < minutosAgora - TOLERANCIA_EVENTO_MIN) continue;

            String rotulo;
            if (diaDoEvento == diaHoje) {
                rotulo = c.getString(R.string.widget_evento_hoje);
            } else if (diaDoEvento == diaHoje + 1) {
                rotulo = c.getString(R.string.widget_evento_amanha);
            } else {
                // 1º de janeiro de 1970 (dia 0) foi uma quinta-feira; a lista começa no domingo
                int diaDaSemana = (int) ((diaDoEvento + 4) % 7);
                String nomeDoDia = semana.length == 7 ? semana[diaDaSemana] + " " : "";
                rotulo = nomeDoDia + data.substring(8, 10) + "/" + data.substring(5, 7);
            }
            if (h >= 0) rotulo += " " + h + "h" + (min == 0 ? "" : String.format(Locale.US, "%02d", min));

            String caminho = texto(e, "caminho", 200);
            lista.add(new String[] { rotulo, nome, caminhoValido(caminho) ? caminho : TELA_EVENTOS });
        }
        return lista;
    }

    // O widget médio não cresce: as 2 linhas de evento só entram se couberem na altura que o celular
    // informou para ele (com letra aumentada nas configurações do celular pode caber só 1). Conta do modelo
    // compacto, em dp: 16 de margens + (14 cidade + 26 tempo + 20 "Próx." + 15 por evento) x tamanho da letra.
    // Sem a altura informada, mostra as 2.
    private static boolean cabemDoisEventos(Context c, Bundle opcoes, boolean comPilula) {
        try {
            if (opcoes == null) return true;
            Configuration conf = c.getResources().getConfiguration();
            boolean deitado = conf.orientation == Configuration.ORIENTATION_LANDSCAPE;
            // Em pé o widget tem a largura mínima e a altura máxima informadas; deitado, o contrário
            int altura = opcoes.getInt(deitado ? AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT : AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
            if (altura <= 0) return true;
            float letra = Math.max(1f, conf.fontScale);
            float precisa = 16f + (14f + 26f + (comPilula ? 20f : 0f) + 2 * 15f) * letra;
            return altura >= precisa;
        } catch (Exception e) {
            return true;
        }
    }

    // ─── Toques ────────────────────────────────────────────────────────────────────────────────

    // Abre o app numa tela. Intenção explícita para a MainActivity deste pacote e imutável:
    // outro app não consegue trocar o destino. O caminho é conferido aqui e de novo ao chegar.
    private static PendingIntent abrir(Context c, String caminho, String origem) {
        String destino = caminhoValido(caminho) ? caminho : TELA_INICIO;
        Intent i = new Intent(c, MainActivity.class);
        i.setAction(ACAO_ABRIR);
        // O endereço só serve para o Android não confundir um toque com outro (os extras não contam para isso)
        i.setData(Uri.parse("solwidget://abrir/" + origem + "?c=" + Uri.encode(destino)));
        i.putExtra(EXTRA_CAMINHO, destino);
        i.putExtra(EXTRA_ORIGEM, origem);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    // Setas da foto: avisam o próprio widget (sem abrir o app). Explícita para este pacote e imutável.
    private static PendingIntent trocarFoto(Context c, int passo) {
        Intent i = new Intent(c, SolWidgetMedio.class);
        i.setAction(passo > 0 ? ACAO_FOTO_PROXIMA : ACAO_FOTO_ANTERIOR);
        return PendingIntent.getBroadcast(c, passo > 0 ? 1 : 2, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    // ─── Ajudas ────────────────────────────────────────────────────────────────────────────────

    // Texto de um campo do retrato: vazio quando falta ou é nulo; cortado no tamanho máximo
    private static String texto(JSONObject o, String chave, int maximo) {
        if (o == null || !o.has(chave) || o.isNull(chave)) return "";
        String s = o.optString(chave, "").trim();
        return s.length() > maximo ? s.substring(0, maximo) : s;
    }

    private static String maiuscula(String s) {
        return s.isEmpty() ? s : s.substring(0, 1).toUpperCase(new Locale("pt", "BR")) + s.substring(1);
    }

    private static String hora(long quando) {
        return new SimpleDateFormat("HH:mm", Locale.US).format(new Date(quando));
    }

    private static String hoje() {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    }

    // "2026-10-18" → número do dia (para contar dias sem depender de fuso); -1 se não for uma data
    private static long dia(String iso) {
        if (iso == null || !DATA.matcher(iso).matches()) return -1;
        try {
            Calendar cal = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
            cal.clear();
            cal.set(Integer.parseInt(iso.substring(0, 4)), Integer.parseInt(iso.substring(5, 7)) - 1, Integer.parseInt(iso.substring(8, 10)));
            return cal.getTimeInMillis() / 86400000L;
        } catch (Exception e) {
            return -1;
        }
    }
}
