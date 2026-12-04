import { useCallback, useEffect, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { Eye, EyeOff } from "lucide-react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Aviso, Carregando, TopBar, btnPrimario, btnSecundario, cartao } from "@/components/app/ui";

// V2 · Diário da viagem (DIA-01 e DIA-02): junta o roteiro com as fotos do álbum e uma nota curta por parada.
// Nasce privado; publicar é escolha do dono e a equipe aprova antes de o link funcionar. Só para a equipe por enquanto.
interface Foto { url: string; legenda: string | null; oculta: boolean }
interface Parada { chave: string; hora: string; nome: string; nota: string; fotos: Foto[] }
interface Diario { itineraryId: string; destino: string | null; estado: "privado" | "analise" | "publico" | "recusado"; url: string | null; motivo: string | null; desatualizado?: boolean; noAr?: boolean; totalFotos: number; dias: { numero: number; data: string | null; paradas: Parada[] }[] }

const ESTADO: Record<Diario["estado"], string> = { privado: "Privado: só você vê", analise: "Em análise pela equipe", publico: "Publicado", recusado: "A equipe não aprovou" };

export default function AppDiario() {
  const { id } = useParams<{ id: string }>();
  const { profile, token } = useClientAuth();
  const [d, setD] = useState<Diario | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [notas, setNotas] = useState<Record<string, string>>({});
  const [ocultas, setOcultas] = useState<Set<string>>(new Set());
  const [mudou, setMudou] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [confirmar, setConfirmar] = useState(false);

  const carregar = useCallback(async () => {
    try {
      const r = await fetch(`${API_URL}/api/app/v2/diario?id=${encodeURIComponent(id ?? "")}`, { headers: { Authorization: `Bearer ${token}` } });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j) { setErro(j?.error ?? "Não consegui montar o diário."); return; }
      const dia = j as Diario;
      setD(dia);
      setNotas(Object.fromEntries(dia.dias.flatMap((x) => x.paradas.filter((p) => p.nota).map((p) => [p.chave, p.nota]))));
      setOcultas(new Set(dia.dias.flatMap((x) => x.paradas.flatMap((p) => p.fotos.filter((f) => f.oculta).map((f) => f.url)))));
      setMudou(false);
    } catch { setErro("Sem conexão."); }
  }, [id, token]);
  useEffect(() => { if (profile?.equipe?.v2) void carregar(); }, [profile?.equipe?.v2, carregar]);

  if (profile && !profile.equipe?.v2) return <Navigate to="/app/perfil" replace />;
  if (erro) return <div className="flex flex-col"><TopBar title="Diário da viagem" back="/app/v2" /><p role="alert" className="mx-5 text-sm font-bold text-sol-sos">{erro}</p></div>;
  if (!d) return <Carregando />;

  async function chamar(caminho: string, corpo: Record<string, unknown>) {
    setOcupado(true); setAviso("");
    try {
      const r = await fetch(`${API_URL}/api/app/v2/diario/${caminho}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ itineraryId: d!.itineraryId, ...corpo }) });
      const j = await r.json().catch(() => null);
      if (!r.ok) { setAviso(j?.error ?? "Não consegui agora. Tente de novo."); setOcupado(false); return false; }
    } catch { setAviso("Sem conexão."); setOcupado(false); return false; }
    await carregar(); setOcupado(false); return true;
  }
  const salvar = () => chamar("salvar", { notas, ocultas: [...ocultas] });
  async function publicar() {
    const jaNoAr = !!d?.noAr;
    setConfirmar(false); if (mudou && !(await salvar())) return;
    if (await chamar("publicar", {})) setAviso(jaNoAr ? "Nova versão enviada. A versão anterior segue no ar até a equipe aprovar a nova." : "Pedido enviado. O link passa a funcionar quando a equipe aprovar.");
  }
  const alternar = (url: string) => { setOcultas((s) => { const n = new Set(s); if (n.has(url)) n.delete(url); else n.add(url); return n; }); setMudou(true); };
  async function copiar() { if (!d?.url) return; try { await navigator.clipboard.writeText(d.url); setAviso("Link copiado."); } catch { setAviso(d.url); } }

  return (
    <div className="flex flex-col">
      <TopBar title="Diário da viagem" step={d.destino ?? undefined} back="/app/v2" />
      <div className="flex flex-col gap-4 px-5 pb-28">
        <div className={`${cartao} flex flex-col gap-2 p-4`}>
          <strong className="text-[15px]">{d.estado === "analise" && d.noAr ? "Nova versão em análise (a anterior segue no ar)" : ESTADO[d.estado]}</strong>
          {d.estado === "recusado" && d.motivo && <span className="text-sm text-sol-texto2">Motivo: {d.motivo}</span>}
          {d.estado === "publico" && d.motivo && <span className="text-sm text-sol-texto2">A última atualização não foi aprovada: {d.motivo}. A versão anterior segue no ar.</span>}
          {(d.desatualizado || (mudou && d.estado !== "privado" && d.estado !== "recusado")) && (
            <span className="p-2.5 rounded-xl bg-sol-areia text-[13px] leading-snug">Você mudou o diário depois de enviar. A página pública continua com a versão enviada; para atualizar, envie de novo. Foto que você oculta ou apaga sai da página na hora.</span>
          )}
          {d.url && d.estado !== "privado" && <span className="text-xs break-all text-sol-texto2">{d.url}</span>}
          <span className="text-xs text-sol-texto2">{d.totalFotos} {d.totalFotos === 1 ? "foto" : "fotos"} desta viagem no álbum. Quando o álbum expira, o diário continua, sem as fotos.</span>
          <div className="flex flex-wrap gap-2 pt-1">
            {d.estado === "privado" || d.estado === "recusado"
              ? <button type="button" disabled={ocupado} onClick={() => setConfirmar(true)} className={`${btnPrimario} !text-sm`}>Publicar</button>
              : <>
                  {(d.desatualizado || mudou) && <button type="button" disabled={ocupado} onClick={() => setConfirmar(true)} className={`${btnPrimario} !text-sm`}>Enviar nova versão</button>}
                  <button type="button" disabled={ocupado} onClick={() => { if (window.confirm("Despublicar o diário? O link sai do ar na hora.")) void chamar("despublicar", {}); }} className={`${btnSecundario} !text-sm`}>Despublicar</button>
                </>}
            {d.url && d.estado !== "privado" && <button type="button" onClick={copiar} className={`${btnSecundario} !text-sm`}>Copiar link</button>}
          </div>
          {confirmar && (
            <div className="flex flex-col gap-2 p-3 rounded-xl bg-sol-areia text-[13px] leading-snug">
              <strong>Publicar o diário na internet?</strong>
              <span><strong>Aparece:</strong> destino, as paradas com foto ou nota, as fotos que você deixou visíveis, as suas notas e o seu primeiro nome.</span>
              <span><strong>Não aparece:</strong> localização exata, hospedagem, nome completo e telefone. As fotos ocultas ficam de fora.</span>
              <span>{d.noAr ? "A equipe Sol confere antes: até lá a versão anterior segue no ar." : 'A equipe Sol confere antes: até lá o link mostra "Em análise".'}</span>
              <span>Vai a público exatamente o que está aqui agora. O que você mudar depois só aparece quando enviar de novo.</span>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button type="button" onClick={() => setConfirmar(false)} className={`${btnSecundario} !text-sm`}>Agora não</button>
                <button type="button" disabled={ocupado} onClick={publicar} className={`${btnPrimario} !text-sm`}>Pedir publicação</button>
              </div>
            </div>
          )}
        </div>
        {aviso && <p role="status" className="m-0 text-sm font-bold break-all">{aviso}</p>}
        {d.totalFotos === 0 && <Aviso tom="neutro">Ainda não há fotos desta viagem no álbum. O diário funciona só com as paradas e as suas notas, e as fotos entram sozinhas quando você enviar.</Aviso>}

        {d.dias.map((dia) => (
          <section key={dia.numero} aria-label={`Dia ${dia.numero}`} className="flex flex-col gap-2">
            <h2 className="m-0 text-base font-extrabold">Dia {dia.numero}{dia.data ? ` · ${dia.data.slice(8, 10)}/${dia.data.slice(5, 7)}` : ""}</h2>
            {dia.paradas.map((p) => (
              <div key={p.chave} className={`${cartao} flex flex-col gap-2 p-3.5`}>
                <span className="text-[15px] font-extrabold leading-snug"><span className="text-sol-texto2">{p.hora}</span> {p.nome}</span>
                {p.fotos.length > 0 && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {p.fotos.map((f) => {
                      const fora = ocultas.has(f.url);
                      return (
                        <button key={f.url} type="button" onClick={() => alternar(f.url)} aria-pressed={!fora} aria-label={fora ? "Foto oculta: tocar para mostrar no diário" : "Foto visível: tocar para ocultar do diário"} className="relative aspect-square rounded-xl overflow-hidden">
                          <img src={f.url} alt={f.legenda ?? "Foto da viagem"} loading="lazy" className={`w-full h-full object-cover ${fora ? "opacity-30" : ""}`} />
                          <span className="absolute right-1 bottom-1 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center">{fora ? <EyeOff size={14} /> : <Eye size={14} />}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
                <label className="flex flex-col gap-1 text-xs font-bold text-sol-texto2">
                  Nota desta parada (opcional)
                  <textarea rows={2} maxLength={300} value={notas[p.chave] ?? ""} onChange={(e) => { setNotas((n) => ({ ...n, [p.chave]: e.target.value })); setMudou(true); }}
                    placeholder="O que você achou?" className="px-3 py-2 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] font-normal text-sol-fundo" />
                </label>
              </div>
            ))}
          </section>
        ))}
      </div>
      {mudou && (
        <div className="fixed inset-x-0 bottom-[var(--sol-nav,88px)] z-20 px-5 pb-3">
          <button type="button" disabled={ocupado} onClick={salvar} className={`${btnPrimario} w-full max-w-[430px] mx-auto shadow-lg`}>{ocupado ? "Salvando..." : "Salvar diário"}</button>
        </div>
      )}
    </div>
  );
}
