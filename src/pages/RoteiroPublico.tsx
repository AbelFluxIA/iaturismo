import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, BadgeCheck, Car } from "lucide-react";
import { API_URL } from "@/contexts/ClientAuthContext";
import { guardarConvite } from "@/lib/convite";
import { btnPrimario, Carregando } from "@/components/app/ui";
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

  const dir = idioma === "ar" ? "rtl" : "ltr";
  if (estado === "carregando") return <Carregando />;
  if (estado !== "ok" || !r) {
    const titulo = estado === "fora" ? t.fora : estado === "nao" ? t.naoEncontrado : t.erro;
    return (
      <div dir={dir} lang={LOCALE[idioma]} className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center bg-sol-areia font-corpo text-sol-fundo">
        <img src="/sol-mark.png" alt="Sol" className="w-16 h-16 object-contain" />
        <h1 className="m-0 font-display font-extrabold text-[24px]">{titulo}</h1>
        <p className="m-0 text-[15px] text-sol-texto2">{estado === "erro" ? t.erroTexto : t.foraTexto}</p>
        <Link to="/app/criar" className={`${btnPrimario} no-underline`}>{t.criar}</Link>
      </div>
    );
  }

  const conferido = new Date(r.conferidoEm).toLocaleDateString(LOCALE[idioma]);
  return (
    <div dir={dir} lang={LOCALE[idioma]} className="min-h-screen bg-sol-areia font-corpo text-sol-fundo">
      <div className="w-full max-w-[560px] mx-auto flex flex-col gap-4 px-5 pt-6 pb-[max(112px,env(safe-area-inset-bottom))]">
        {/* Alerta urgente em vigor no destino: sempre no topo (RA-V2-07) */}
        {(r.alertas ?? []).map((a) => (
          <div key={a.titulo} role="alert" lang="pt-BR" dir="ltr" className="flex gap-2.5 p-3.5 rounded-2xl bg-sol-sos-claro border-[1.5px] border-sol-sos text-sol-fundo">
            <AlertTriangle size={20} className="flex-none mt-0.5 text-sol-sos" aria-hidden />
            <span className="flex flex-col gap-0.5 text-sm leading-snug">
              <strong>{t.alerta}: {a.titulo}</strong>
              <span>{a.texto}</span>
              {a.link && /^https:\/\//.test(a.link) && <a href={a.link} target="_blank" rel="noopener noreferrer" className="font-bold text-sol-mar underline">{a.link.replace(/^https:\/\//, "").slice(0, 40)}</a>}
            </span>
          </div>
        ))}
        <header className="flex items-center gap-3">
          <img src="/sol-mark.png" alt="Sol" className="flex-none w-11 h-11 object-contain" />
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-bold text-sol-texto2">{r.criador ? <Link to={`/c/${r.criador.slug}`} className="text-sol-mar underline">{t.feitoNaSol(r.criador.nomePublico)}</Link> : t.feitoNaSol(r.apelido)}</span>
            <h1 className="m-0 font-display font-extrabold text-[24px] leading-tight">{t.titulo(r.destino, r.dias)}</h1>
          </div>
        </header>
        {r.parceriaPaga && <p className="m-0 self-start px-2.5 py-1 rounded-full bg-[#FFF1D6] text-xs font-extrabold text-[#7A4B00]" lang="pt-BR">Publicidade: este roteiro tem parceria paga</p>}
        <p className="m-0 flex items-center gap-1.5 text-[13px] font-bold text-sol-ok"><BadgeCheck size={16} aria-hidden /> {t.conferidoEm(conferido)}</p>
        <p className="m-0 text-[13px] leading-snug text-sol-texto2">{t.mudam} {t.emPortugues}</p>

        {r.roteiro.map((d) => (
          <section key={d.numero} aria-label={t.dia(d.numero)} className="flex flex-col gap-2">
            <h2 className="m-0 text-base font-extrabold">{t.dia(d.numero)}</h2>
            <ol className="m-0 p-0 list-none flex flex-col rounded-[18px] bg-white border border-sol-linha overflow-hidden">
              {d.paradas.map((p, i) => (
                <li key={`${p.hora}-${i}`} className="flex gap-3 px-4 py-3 border-t border-sol-linha first:border-t-0">
                  <span className="flex-none w-12 pt-0.5 text-sm font-extrabold" dir="ltr">{p.hora}</span>
                  <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <strong className="text-[15px] leading-snug [overflow-wrap:anywhere]" lang="pt-BR" dir="auto">{p.nome}</strong>
                    {p.deslocamento && <span className="flex items-start gap-1.5 text-xs text-sol-texto2 [overflow-wrap:anywhere]" lang="pt-BR" dir="auto"><Car size={13} className="flex-none mt-0.5" aria-hidden />{p.deslocamento}</span>}
                    <span className="text-xs text-sol-texto2">{p.conferido && <span className="font-bold text-sol-ok">{t.conferido}</span>}{p.conferido && p.custo ? " · " : ""}<span className="[overflow-wrap:anywhere]" lang="pt-BR" dir="auto">{p.custo}</span></span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        ))}
        <p className="m-0 text-xs leading-snug text-sol-texto2">{t.rodape}</p>
        {/* Todo conteúdo público tem "Denunciar" (RA-V2-04) */}
        <button type="button" data-denunciar onClick={() => setDenunciando(true)} className="self-start min-h-[44px] text-[13px] font-bold text-sol-mar underline">{t.denunciar}</button>
      </div>
      {denunciando && <Reportar alvo="pagina_publica" referencia={{ roteiro: r.codigo, onde: "roteiro público" }} fechar={() => setDenunciando(false)} />}
      <div className="fixed inset-x-0 bottom-0 z-20 bg-white border-t border-sol-linha px-5 pt-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <div className="w-full max-w-[560px] mx-auto flex flex-col gap-1.5">
          <button type="button" onClick={usar} className={btnPrimario}>{t.usar}</button>
          <span className="text-center text-xs text-sol-texto2">{t.refaz}</span>
        </div>
      </div>
    </div>
  );
}
