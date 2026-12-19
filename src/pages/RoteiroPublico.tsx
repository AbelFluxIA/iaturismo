import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { API_URL } from "@/contexts/ClientAuthContext";
import { guardarConvite } from "@/lib/convite";
import { btnPrimario, btnSecundario, CabecalhoWeb, Carregando, Chip, H1 } from "@/components/app/ui";
import { Reportar } from "@/components/app/Reportar";

// V2 · Roteiro público compartilhável (RPU-02 e RPU-03): quem recebe o link vê o roteiro sem instalar nada
// e pode levá-lo para as próprias datas. Não mostra hospedagem, nome completo nem contato do dono.
// A moldura da página segue o idioma do aparelho (RPU-02.2); o conteúdo do roteiro fica como foi escrito.
// Se a pessoa estiver logada, o servidor sabe quando é o próprio dono abrindo o link (e não conta como abertura)
function quemSou(): Record<string, string> {
  try { const t = localStorage.getItem("sol_client_token"); return t ? { Authorization: `Bearer ${t}` } : {}; } catch { return {}; }
}

interface Parada { periodo: string; hora: string; nome: string; deslocamento: string | null; custo: string | null; conferido: boolean }
interface Dados {
  codigo: string; destino: string; dias: number; apelido: string | null; conferidoEm: string; convite: string | null
  roteiro: { numero: number; paradas: Parada[] }[]
  alertas?: { titulo: string; texto: string; link: string | null }[]
  criador?: { nomePublico: string; slug: string } | null
  parceriaPaga?: boolean
}

type Idioma = "pt" | "en" | "es" | "ar" | "zh";
const TEXTOS: Record<Idioma, {
  feitoNaSol: (apelido: string | null) => string; titulo: (destino: string, dias: number) => string; conferidoEm: (data: string) => string
  mudam: string; dia: (n: number) => string; conferido: string; rodape: string; usar: string; refaz: string; alerta: string; emPortugues: string
  fora: string; naoEncontrado: string; erro: string; erroTexto: string; foraTexto: string; criar: string; denunciar: string
}> = {
  pt: {
    feitoNaSol: (a) => `Roteiro feito na Sol${a ? ` por ${a}` : ""}`,
    titulo: (d, n) => `${d} em ${n} ${n === 1 ? "dia" : "dias"}`,
    conferidoEm: (d) => `Lugares conferidos em ${d}`,
    mudam: "Horários e preços mudam. Ao usar este roteiro, a Sol confere tudo de novo para as suas datas.",
    dia: (n) => `Dia ${n}`, conferido: "Conferido",
    rodape: "Esta página não mostra a hospedagem, o nome completo nem o contato de quem compartilhou. O roteiro foi montado por inteligência artificial e pode conter erros.",
    usar: "Usar este roteiro", refaz: "A Sol refaz o roteiro para as suas datas.", denunciar: "Denunciar este roteiro", alerta: "Alerta", emPortugues: "",
    fora: "Este roteiro não está mais disponível", naoEncontrado: "Roteiro não encontrado", erro: "Não consegui abrir o roteiro",
    erroTexto: "Confira a internet e tente de novo.", foraTexto: "Quem compartilhou pode ter tirado o link do ar. Que tal montar o seu?", criar: "Criar o meu roteiro na Sol",
  },
  en: {
    feitoNaSol: (a) => `Itinerary made with Sol${a ? ` by ${a}` : ""}`,
    titulo: (d, n) => `${d} in ${n} ${n === 1 ? "day" : "days"}`,
    conferidoEm: (d) => `Places verified on ${d}`,
    mudam: "Opening hours and prices change. When you use this itinerary, Sol checks everything again for your dates.",
    dia: (n) => `Day ${n}`, conferido: "Verified",
    rodape: "This page does not show the accommodation, full name or contact of the person who shared it. The itinerary was built by artificial intelligence and may contain errors.",
    usar: "Use this itinerary", refaz: "Sol rebuilds the itinerary for your dates.", denunciar: "Report this itinerary", alerta: "Alert", emPortugues: "The details of each stop are in Portuguese.",
    fora: "This itinerary is no longer available", naoEncontrado: "Itinerary not found", erro: "Could not open the itinerary",
    erroTexto: "Check your connection and try again.", foraTexto: "The person who shared it may have taken the link down. How about building your own?", criar: "Create my itinerary with Sol",
  },
  es: {
    feitoNaSol: (a) => `Itinerario hecho en Sol${a ? ` por ${a}` : ""}`,
    titulo: (d, n) => `${d} en ${n} ${n === 1 ? "día" : "días"}`,
    conferidoEm: (d) => `Lugares verificados el ${d}`,
    mudam: "Los horarios y los precios cambian. Al usar este itinerario, Sol lo verifica todo de nuevo para tus fechas.",
    dia: (n) => `Día ${n}`, conferido: "Verificado",
    rodape: "Esta página no muestra el alojamiento, el nombre completo ni el contacto de quien lo compartió. El itinerario fue creado por inteligencia artificial y puede contener errores.",
    usar: "Usar este itinerario", refaz: "Sol rehace el itinerario para tus fechas.", denunciar: "Denunciar este itinerario", alerta: "Alerta", emPortugues: "Los detalles de cada parada están en portugués.",
    fora: "Este itinerario ya no está disponible", naoEncontrado: "Itinerario no encontrado", erro: "No se pudo abrir el itinerario",
    erroTexto: "Revisa tu conexión e inténtalo de nuevo.", foraTexto: "Quien lo compartió puede haber retirado el enlace. ¿Qué tal crear el tuyo?", criar: "Crear mi itinerario en Sol",
  },
  ar: {
    feitoNaSol: (a) => `برنامج رحلة من إعداد Sol${a ? ` بواسطة ${a}` : ""}`,
    titulo: (d, n) => `${d} في ${n} ${n === 1 ? "يوم" : "أيام"}`,
    conferidoEm: (d) => `تم التحقق من الأماكن في ${d}`,
    mudam: "مواعيد العمل والأسعار تتغير. عند استخدام هذا البرنامج، تتحقق Sol من كل شيء مجددًا وفق تواريخك.",
    dia: (n) => `اليوم ${n}`, conferido: "تم التحقق",
    rodape: "لا تعرض هذه الصفحة مكان الإقامة ولا الاسم الكامل ولا وسيلة الاتصال لمن شارك البرنامج. أُعدّ البرنامج بالذكاء الاصطناعي وقد يحتوي على أخطاء.",
    usar: "استخدم هذا البرنامج", refaz: "تعيد Sol إعداد البرنامج وفق تواريخك.", denunciar: "الإبلاغ عن هذا البرنامج", alerta: "تنبيه", emPortugues: "تفاصيل كل محطة مكتوبة بالبرتغالية.",
    fora: "هذا البرنامج لم يعد متاحًا", naoEncontrado: "البرنامج غير موجود", erro: "تعذّر فتح البرنامج",
    erroTexto: "تحقق من الاتصال وحاول مرة أخرى.", foraTexto: "ربما أزال صاحب البرنامج الرابط. ما رأيك في إعداد برنامجك؟", criar: "أنشئ برنامج رحلتي على Sol",
  },
  zh: {
    feitoNaSol: (a) => `由 Sol 制作的行程${a ? `，分享者：${a}` : ""}`,
    titulo: (d, n) => `${d} ${n} 日游`,
    conferidoEm: (d) => `地点核实日期：${d}`,
    mudam: "营业时间和价格会变动。使用此行程时，Sol 会按您的日期重新核实全部内容。",
    dia: (n) => `第 ${n} 天`, conferido: "已核实",
    rodape: "本页面不显示分享者的住宿、全名或联系方式。行程由人工智能生成，可能存在错误。",
    usar: "使用此行程", refaz: "Sol 会按您的日期重新制作行程。", denunciar: "举报此行程", alerta: "警报", emPortugues: "各站点的详细信息为葡萄牙语。",
    fora: "此行程已不可用", naoEncontrado: "未找到行程", erro: "无法打开行程",
    erroTexto: "请检查网络后重试。", foraTexto: "分享者可能已撤下链接。不如创建您自己的行程？", criar: "在 Sol 创建我的行程",
  },
};
// Textos da moldura no desenho do protótipo v2 (cabeçalho "Página pública", botões no corpo da página)
const EXTRA: Record<Idioma, { pagina: string; usarNasDatas: string; jaTenho: string; nDias: (n: number) => string; vitrine: (nome: string) => string; vitrineSub: string; semContato: string; denunciarCurto: string; roteiroDe: (a: string | null, d: string) => string }> = {
  pt: { pagina: "Página pública", usarNasDatas: "Usar este roteiro nas minhas datas", jaTenho: "Já tenho a Sol: abrir no app", nDias: (n) => `${n} ${n === 1 ? "dia" : "dias"}`, vitrine: (n) => `Ver a vitrine de ${n}`, vitrineSub: "Roteiros e produtos", semContato: "Hospedagem e dados de contato não aparecem nesta página. O roteiro foi montado por inteligência artificial e pode conter erros.", denunciarCurto: "Denunciar", roteiroDe: (a, d) => `Roteiro${a ? ` de ${a}` : ""} · conferido em ${d}` },
  en: { pagina: "Public page", usarNasDatas: "Use this itinerary on my dates", jaTenho: "I already have Sol: open in the app", nDias: (n) => `${n} ${n === 1 ? "day" : "days"}`, vitrine: (n) => `See ${n}'s page`, vitrineSub: "Itineraries and products", semContato: "Accommodation and contact details are not shown on this page. The itinerary was built by artificial intelligence and may contain errors.", denunciarCurto: "Report", roteiroDe: (a, d) => `Itinerary${a ? ` by ${a}` : ""} · verified on ${d}` },
  es: { pagina: "Página pública", usarNasDatas: "Usar este itinerario en mis fechas", jaTenho: "Ya tengo Sol: abrir en la app", nDias: (n) => `${n} ${n === 1 ? "día" : "días"}`, vitrine: (n) => `Ver la página de ${n}`, vitrineSub: "Itinerarios y productos", semContato: "El alojamiento y los datos de contacto no aparecen en esta página. El itinerario fue creado por inteligencia artificial y puede contener errores.", denunciarCurto: "Denunciar", roteiroDe: (a, d) => `Itinerario${a ? ` de ${a}` : ""} · verificado el ${d}` },
  ar: { pagina: "صفحة عامة", usarNasDatas: "استخدم هذا البرنامج في تواريخي", jaTenho: "لدي Sol: افتح في التطبيق", nDias: (n) => `${n} ${n === 1 ? "يوم" : "أيام"}`, vitrine: (n) => `عرض صفحة ${n}`, vitrineSub: "برامج ومنتجات", semContato: "لا تظهر في هذه الصفحة الإقامة ولا بيانات الاتصال. أُعدّ البرنامج بالذكاء الاصطناعي وقد يحتوي على أخطاء.", denunciarCurto: "إبلاغ", roteiroDe: (a, d) => `برنامج${a ? ` ${a}` : ""} · تم التحقق في ${d}` },
  zh: { pagina: "公开页面", usarNasDatas: "按我的日期使用此行程", jaTenho: "我已有 Sol：在应用中打开", nDias: (n) => `${n} 天`, vitrine: (n) => `查看 ${n} 的主页`, vitrineSub: "行程和产品", semContato: "本页面不显示住宿和联系方式。行程由人工智能生成，可能存在错误。", denunciarCurto: "举报", roteiroDe: (a, d) => `${a ? `${a} 的` : ""}行程 · 核实日期：${d}` },
};
const LOCALE: Record<Idioma, string> = { pt: "pt-BR", en: "en-US", es: "es", ar: "ar", zh: "zh-CN" };

function idiomaDoAparelho(): Idioma {
  const forcado = new URLSearchParams(window.location.search).get("lang");
  for (const l of [forcado, ...(navigator.languages ?? [navigator.language])]) {
    const c = String(l || "").slice(0, 2).toLowerCase();
    if (c in TEXTOS) return c as Idioma;
  }
  return "pt";
}

export default function RoteiroPublico() {
  const { codigo } = useParams<{ codigo: string }>();
  const navegar = useNavigate();
  const [estado, setEstado] = useState<"carregando" | "ok" | "fora" | "nao" | "erro">("carregando");
  const [r, setR] = useState<Dados | null>(null);
  const [idioma] = useState<Idioma>(idiomaDoAparelho);
  const [denunciando, setDenunciando] = useState(false);
  const t = TEXTOS[idioma];

  useEffect(() => {
    let vivo = true;
    // A página é de quem recebeu o link: buscadores não a indexam no início (RA-RPU-06)
    const meta = document.createElement("meta"); meta.name = "robots"; meta.content = "noindex, nofollow"; document.head.appendChild(meta);
    (async () => {
      try {
        const res = await fetch(`${API_URL}/api/app/publico/roteiro/${encodeURIComponent(codigo ?? "")}`, { headers: quemSou() });
        if (!vivo) return;
        if (res.status === 410) { setEstado("fora"); return; }
        if (!res.ok) { setEstado(res.status === 404 ? "nao" : "erro"); return; }
        const d = (await res.json()) as Dados;
        setR(d); setEstado("ok");
        document.title = `${TEXTOS[idioma].titulo(d.destino, d.dias)} | Sol`;
      } catch { if (vivo) setEstado("erro"); }
    })();
    return () => { vivo = false; meta.remove(); };
  }, [codigo, idioma]);

  function usar() {
    if (!r) return;
    if (r.convite) guardarConvite(r.convite); // quem se cadastra por aqui fica ligado ao dono do roteiro (RA-RPU-04)
    void fetch(`${API_URL}/api/app/publico/roteiro/${encodeURIComponent(r.codigo)}/usar`, { method: "POST", headers: quemSou() }).catch(() => {});
    navegar(`/app/criar?destino=${encodeURIComponent(r.destino)}&modelo=${encodeURIComponent(r.codigo)}`);
  }

  // Quem já tem a Sol escolhe as datas na tela "Usar este roteiro" do app (a contagem do uso acontece lá, ao montar).
  // Sem conta aberta neste aparelho, o app pede a entrada e volta para essa mesma tela.
  function abrirNoApp() {
    if (!r) return;
    if (r.convite) guardarConvite(r.convite);
    navegar(`/app/v2/usar/${encodeURIComponent(r.codigo)}`, { state: { roteiro: r } });
  }

  const dir = idioma === "ar" ? "rtl" : "ltr";
  const x = EXTRA[idioma];
  const moldura = "min-h-screen bg-sol-areia font-corpo text-sol-fundo";
  const coluna = "w-full max-w-[560px] mx-auto flex flex-col gap-3 px-5 pb-[max(24px,env(safe-area-inset-bottom))]";
  if (estado === "carregando") return <Carregando />;
  if (estado !== "ok" || !r) {
    const titulo = estado === "fora" ? t.fora : estado === "nao" ? t.naoEncontrado : t.erro;
    return (
      <div dir={dir} lang={LOCALE[idioma]} className={moldura}>
        <div className={coluna}>
          <CabecalhoWeb rotulo={x.pagina} />
          <H1>{titulo}</H1>
          <p className="m-0 text-[15px] leading-snug text-sol-texto2">{estado === "erro" ? t.erroTexto : t.foraTexto}</p>
          <Link to="/app/criar" className={`${btnPrimario} no-underline mt-1`}>{t.criar}</Link>
        </div>
      </div>
    );
  }

  const conferido = new Date(r.conferidoEm).toLocaleDateString(LOCALE[idioma]);
  const logado = Object.keys(quemSou()).length > 0;
  return (
    <div dir={dir} lang={LOCALE[idioma]} className={moldura}>
      <div className={coluna}>
        <CabecalhoWeb rotulo={x.pagina} />
        {/* Alerta urgente em vigor no destino: sempre no topo (RA-V2-07) */}
        {(r.alertas ?? []).map((a) => (
          <div key={a.titulo} role="alert" lang="pt-BR" dir="ltr" className="px-3.5 py-3 rounded-[14px] bg-[#FDECEA] text-[#7A1A12] text-sm leading-snug">
            <strong>{t.alerta}: {a.titulo}</strong><br />{a.texto}{" "}
            {a.link && /^https:\/\//.test(a.link) && <a href={a.link} target="_blank" rel="noopener noreferrer" className="font-extrabold text-[#7A1A12] underline">{a.link.replace(/^https:\/\//, "").slice(0, 40)}</a>}
          </div>
        ))}
        <span className="text-[13px] text-sol-texto2">
          {/* o caminho para a vitrine é o cartão "Ver a vitrine de …", mais abaixo (toque de 44 px) */}
          {x.roteiroDe(r.criador ? r.criador.nomePublico : r.apelido, conferido)}
        </span>
        <H1>{t.titulo(r.destino, r.dias)}</H1>
        <div className="flex flex-wrap gap-1.5">
          <Chip tom="azul">{x.nDias(r.dias)}</Chip>
          {r.parceriaPaga && <span lang="pt-BR"><Chip tom="amarelo">Publicidade: parceria paga</Chip></span>}
        </div>
        <div className="flex flex-col gap-2 mt-1">
          <button type="button" data-usar onClick={logado ? abrirNoApp : usar} className={btnPrimario}>{x.usarNasDatas}</button>
          {!logado && <button type="button" data-abrir-no-app onClick={abrirNoApp} className={btnSecundario}>{x.jaTenho}</button>}
          <span className="text-[13px] leading-snug text-sol-texto2">{t.mudam} {t.emPortugues}</span>
        </div>

        {r.roteiro.map((d) => (
          <section key={d.numero} aria-label={t.dia(d.numero)} className="flex flex-col px-4 pt-3.5 pb-1 rounded-2xl bg-white border border-sol-linha">
            <h2 className="m-0 pb-2 text-base font-bold">{t.dia(d.numero)}</h2>
            {d.paradas.map((p, i) => (
              <div key={`${p.hora}-${i}`} className="flex gap-2.5 items-start py-2.5 border-t border-sol-linha">
                <span className="flex-none w-[46px] text-sm font-extrabold" dir="ltr">{p.hora}</span>
                <span className="flex-1 min-w-0 flex flex-col">
                  <span className="text-[15px] font-bold leading-snug [overflow-wrap:anywhere]" lang="pt-BR" dir="auto">{p.nome}</span>
                  <span className="text-xs text-sol-texto2 [overflow-wrap:anywhere]" lang="pt-BR" dir="auto">
                    {[p.deslocamento, p.custo].filter(Boolean).join(" · ")}
                    {p.conferido && <span className="font-bold text-sol-ok">{p.deslocamento || p.custo ? " · " : ""}{t.conferido}</span>}
                  </span>
                </span>
              </div>
            ))}
          </section>
        ))}
        {r.criador && (
          <Link to={`/c/${r.criador.slug}`} className="flex items-center gap-3 min-h-[56px] px-4 py-2.5 rounded-2xl bg-white border border-sol-linha text-sol-fundo no-underline">
            <span className="flex-1 min-w-0 flex flex-col"><strong className="text-[15px] [overflow-wrap:anywhere]">{x.vitrine(r.criador.nomePublico)}</strong><span className="text-xs text-sol-texto2">{x.vitrineSub}</span></span>
            <ChevronRight size={18} className="flex-none text-sol-texto2" aria-hidden />
          </Link>
        )}
        {/* Todo conteúdo público tem "Denunciar" (RA-V2-04) */}
        <p className="m-0 text-[13px] leading-snug text-sol-texto2">
          {x.semContato}
        </p>
        <button type="button" data-denunciar onClick={() => setDenunciando(true)} className="self-start -mt-2 min-h-[44px] text-[13px] font-bold text-sol-mar underline">{x.denunciarCurto}</button>
      </div>
      {denunciando && <Reportar alvo="pagina_publica" referencia={{ roteiro: r.codigo, onde: "roteiro público" }} fechar={() => setDenunciando(false)} />}
    </div>
  );
}
