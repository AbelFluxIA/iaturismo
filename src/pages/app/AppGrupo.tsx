import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { Car, Check, Copy, Share2, ThumbsDown, ThumbsUp, Users } from "lucide-react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Carregando, TopBar, btnPrimario, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import { temV2 } from "@/lib/v2";

// V2 · GRU: roteiro em grupo. O dono convida por link; quem entra sugere paradas, vota ("Quero" / "Prefiro
// outra") e, com o roteiro fechado, diz se vai. Só o dono inclui no roteiro, fecha, remove gente e encerra.
// Ninguém vê o telefone de ninguém, e a hospedagem do dono não aparece para os participantes.
interface Parada { periodo: string; hora: string; nome: string; deslocamento: string | null; custo: string | null; conferido: boolean }
interface Membro { id: number | null; apelido: string; dono: boolean; eu: boolean; presenca: "vou" | "nao_vou" | null }
interface Sugestao { id: number; nome: string; apelido: string; identificado: boolean; estado: "sugestao" | "incluida" | "recusada"; quero: number; outra: number; meuVoto: "quero" | "outra" | null; minha: boolean }
export interface Grupo {
  codigo: string; url: string; papel: "dono" | "participante" | "visitante"; itineraryId: string | null; destino: string; chegada: string | null; saida: string | null
  dono: string | null; fechado: boolean; cheio: boolean; max: number; roteiro: { numero: number; paradas: Parada[] }[]; membros: Membro[]; sugestoes: Sugestao[]
}
const ehPontoDePartida = (s: string) => /^[^\p{L}\d]*ponto de partida/iu.test(s);

export function RoteiroDoGrupo({ roteiro }: { roteiro: Grupo["roteiro"] }) {
  return (
    <>
      {roteiro.map((d) => (
        <section key={d.numero} aria-label={`Dia ${d.numero}`} className="flex flex-col gap-2">
          <h3 className="m-0 text-sm font-extrabold">Dia {d.numero}</h3>
          <ol className={`${cartao} m-0 p-0 list-none flex flex-col overflow-hidden`}>
            {d.paradas.map((p, i) => (
              <li key={`${p.hora}-${i}`} className="flex gap-3 px-4 py-3 border-t border-sol-linha first:border-t-0">
                <span className="flex-none w-12 pt-0.5 text-sm font-extrabold">{p.hora}</span>
                <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                  <strong className="text-[15px] leading-snug [overflow-wrap:anywhere]">{p.nome}</strong>
                  {p.deslocamento && <span className="flex items-start gap-1.5 text-xs text-sol-texto2 [overflow-wrap:anywhere]"><Car size={13} className="flex-none mt-0.5" aria-hidden />{p.deslocamento}</span>}
                </span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </>
  );
}

export default function AppGrupo() {
  const { codigo, id } = useParams<{ codigo?: string; id?: string }>();
  const { token, profile } = useClientAuth();
  const navegar = useNavigate();
  const [g, setG] = useState<Grupo | null>(null);
  const [estado, setEstado] = useState<"carregando" | "ok" | "sem-grupo" | "nao" | "erro">("carregando");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [incluindo, setIncluindo] = useState<Sugestao | null>(null);
  const [alvo, setAlvo] = useState("");
  const v2 = temV2(profile);

  const carregar = useCallback(async () => {
    try {
      const r = await fetch(`${API_URL}/api/app/v2/grupo?${codigo ? `codigo=${encodeURIComponent(codigo)}` : `id=${encodeURIComponent(id ?? "")}`}`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.status === 404) { setG(null); setEstado(codigo ? "nao" : "sem-grupo"); return; }
      if (!r.ok) { setEstado("erro"); return; }
      setG((await r.json()) as Grupo); setEstado("ok");
    } catch { setEstado("erro"); }
  }, [codigo, id, token]);
  useEffect(() => { if (v2 && token) void carregar(); }, [v2, token, carregar]);

  if (profile && !v2) return <Navigate to="/app/perfil" replace />;
  // Aberto pelo roteiro (dono): quando o grupo já existe, a tela passa a usar o endereço do convite
  if (g && !codigo) return <Navigate to={`/app/v2/grupo/${g.codigo}`} replace />;
  if (!profile || estado === "carregando") return <Carregando />;

  async function chamar(caminho: string, corpo: Record<string, unknown>, chave: string): Promise<boolean> {
    setAviso(""); setOcupado(chave);
    let ok = false;
    try {
      const r = await fetch(`${API_URL}/api/app/v2/grupo/${caminho}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) });
      const d = await r.json().catch(() => null);
      ok = r.ok;
      if (!r.ok) setAviso(d?.error ?? "Não consegui agora. Tente de novo.");
      else if (caminho === "criar" && d?.codigo) { navegar(`/app/v2/grupo/${d.codigo}`, { replace: true }); return true; }
      else if (caminho === "denunciar") setAviso(`Denúncia recebida${d?.numero ? ` (${d.numero})` : ""}. A equipe Sol analisa em até 2 dias úteis.`);
      await carregar();
    } catch { setAviso("Sem conexão."); }
    setOcupado(null);
    return ok;
  }
  async function copiar(url: string) { try { await navigator.clipboard.writeText(url); setAviso("Link copiado."); } catch { setAviso(url); } }
  async function enviarConvite(url: string, destino: string) {
    try { if (navigator.share) await navigator.share({ title: `Roteiro em grupo: ${destino}`, text: "Entre no meu roteiro na Sol para sugerir e votar nas paradas.", url }); else await copiar(url); } catch { /* a pessoa fechou */ }
  }

  if (estado === "sem-grupo") {
    return (
      <div className="flex flex-col">
        <TopBar title="Roteiro em grupo" back="/app/v2" />
        <div className="flex flex-col gap-4 px-5">
          <div className={`${cartao} flex flex-col gap-2.5 p-4`}>
            <h2 className="m-0 flex items-center gap-2 text-base font-extrabold"><Users size={20} aria-hidden /> Monte este roteiro com quem vai junto</h2>
            <p className="m-0 text-sm leading-snug">Você recebe um link de convite. Quem entra sugere paradas e vota. Você decide o que entra, fecha a versão final e vê quem confirmou.</p>
            <p className="m-0 text-[13px] leading-snug text-sol-texto2"><strong>Quem entra vê:</strong> destino, datas e paradas do roteiro, e o primeiro nome de cada pessoa. <strong>Não vê:</strong> sua hospedagem, seu telefone nem o seu nome completo.</p>
            <p className="m-0 text-[13px] leading-snug text-sol-texto2">A Sol não divide custos nem move dinheiro entre as pessoas.</p>
          </div>
          {aviso && <p role="status" className="m-0 text-sm font-bold [overflow-wrap:anywhere]">{aviso}</p>}
          <button type="button" disabled={ocupado === "criar"} onClick={() => chamar("criar", { itineraryId: id }, "criar")} className={`${btnPrimario} disabled:opacity-60`}>{ocupado === "criar" ? "Criando..." : "Criar grupo e pegar o link"}</button>
        </div>
      </div>
    );
  }
  if (estado !== "ok" || !g) {
    return (
      <div className="flex flex-col">
        <TopBar title="Roteiro em grupo" back="/app/v2" />
        <div className="flex flex-col gap-3 px-5">
          <p className={`${cartao} m-0 p-4 text-sm`}>{estado === "nao" ? "Este convite não existe mais. Quem convidou pode ter encerrado o grupo." : "Não consegui abrir o grupo agora. Confira a internet e tente de novo."}</p>
          {estado === "erro" && <button type="button" onClick={() => { setEstado("carregando"); void carregar(); }} className={btnSecundario}>Tentar de novo</button>}
        </div>
      </div>
    );
  }

  const dono = g.papel === "dono", dentro = g.papel !== "visitante";
  const eu = g.membros.find((m) => m.eu);
  const abertas = g.sugestoes.filter((s) => s.estado === "sugestao");
  const decididas = g.sugestoes.filter((s) => s.estado !== "sugestao");
  const confirmados = g.membros.filter((m) => !m.dono && m.presenca === "vou").length;
  const paradasParaTrocar = g.roteiro.flatMap((d) => d.paradas.map((p, i) => ({ chave: `${d.numero}|${i}`, dia: d.numero - 1, indice: i, nome: p.nome, rotulo: `Dia ${d.numero}, ${p.hora}: ${p.nome}` }))).filter((p) => !ehPontoDePartida(p.nome));

  async function incluir() {
    const p = paradasParaTrocar.find((x) => x.chave === alvo);
    if (!incluindo || !p) return;
    if (await chamar("incluir", { id: incluindo.id, dia: p.dia, indice: p.indice, parada: p.nome }, `incluir-${incluindo.id}`)) { setIncluindo(null); setAlvo(""); setAviso(`“${incluindo.nome}” entrou no roteiro. A Sol conferiu o lugar e refez os deslocamentos.`); }
  }

  return (
    <div className="flex flex-col">
      <TopBar title="Roteiro em grupo" back="/app/v2" />
      <div className="flex flex-col gap-4 px-5" data-grupo={g.papel}>
        <div className={`${cartao} flex flex-col gap-1.5 p-4`}>
          <h2 className="m-0 font-display font-extrabold text-[22px] leading-tight [overflow-wrap:anywhere]">{g.destino || "Roteiro"}</h2>
          <p className="m-0 text-sm text-sol-texto2">
            {g.chegada ? `${formatarData(g.chegada)}${g.saida && g.saida !== g.chegada ? ` a ${formatarData(g.saida)}` : ""} · ` : ""}{g.roteiro.length} {g.roteiro.length === 1 ? "dia" : "dias"} · {dono ? "o roteiro é seu" : `roteiro de ${g.dono ?? "quem convidou"}`}
          </p>
          <p className="m-0 text-sm font-bold">{g.fechado ? "Versão final fechada pelo dono." : "Aberto para sugestões e votos."}</p>
        </div>

        {aviso && <p role="status" className="m-0 text-sm font-bold [overflow-wrap:anywhere]">{aviso}</p>}

        {!dentro && (
          <div className={`${cartao} flex flex-col gap-2.5 p-4`}>
            <p className="m-0 text-sm leading-snug">{g.dono ?? "Uma pessoa"} convidou você para montar este roteiro em grupo. {g.membros.length} {g.membros.length === 1 ? "pessoa já está" : "pessoas já estão"} no grupo.</p>
            <p className="m-0 text-[13px] leading-snug text-sol-texto2">Ao entrar, as outras pessoas do grupo veem o seu primeiro nome, as paradas que você sugerir e se você confirmou presença. Elas não veem o seu telefone.</p>
            {g.cheio
              ? <p className="m-0 text-sm font-bold">Grupo cheio.</p>
              : <button type="button" data-entrar-no-grupo disabled={ocupado === "entrar"} onClick={() => chamar("entrar", { codigo: g.codigo }, "entrar")} className={`${btnPrimario} disabled:opacity-60`}>{ocupado === "entrar" ? "Entrando..." : "Entrar no grupo"}</button>}
          </div>
        )}

        {dono && (
          <section className={`${cartao} flex flex-col gap-2.5 p-4`} aria-label="Convite">
            <h3 className="m-0 text-[15px] font-extrabold">Convide quem vai junto</h3>
            <p className="m-0 text-[13px] leading-snug text-sol-texto2">Envie o link. Quem abre vê o roteiro (sem a sua hospedagem) e entra no grupo com a conta da Sol. Cabem até {g.max} pessoas, com você.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => enviarConvite(g.url, g.destino)} className={`${btnPrimario} !text-sm`}><Share2 size={16} /> Enviar convite</button>
              <button type="button" onClick={() => copiar(g.url)} className={`${btnSecundario} !text-sm`}><Copy size={16} /> Copiar link</button>
            </div>
          </section>
        )}

        {dentro && (
          <section className="flex flex-col gap-2" aria-label="Pessoas do grupo">
            <h3 className="m-0 text-sm font-extrabold">Quem está no grupo ({g.membros.length}){g.fechado ? ` · ${confirmados} ${confirmados === 1 ? "confirmou" : "confirmaram"}` : ""}</h3>
            <ul className={`${cartao} m-0 p-0 list-none flex flex-col overflow-hidden`}>
              {g.membros.map((m, i) => (
                <li key={m.id ?? `m${i}`} className="flex items-center gap-3 min-h-[48px] px-4 py-2 border-t border-sol-linha first:border-t-0">
                  <span className="flex-1 min-w-0 text-[15px] font-semibold [overflow-wrap:anywhere]">{m.apelido}{m.eu ? " (você)" : ""}</span>
                  <span className="text-xs text-sol-texto2">{m.dono ? "dono do roteiro" : g.fechado ? (m.presenca === "vou" ? "vai" : m.presenca === "nao_vou" ? "não vai" : "não respondeu") : ""}</span>
                  {dono && m.id != null && (
                    <button type="button" disabled={ocupado === `rem-${m.id}`} onClick={() => { if (window.confirm(`Remover ${m.apelido} do grupo? A pessoa perde o acesso na hora.`)) void chamar("remover", { codigo: g.codigo, membro: m.id }, `rem-${m.id}`); }}
                      className="min-h-[36px] text-[13px] font-bold text-sol-sos underline disabled:opacity-50">Remover</button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {g.fechado && g.papel === "participante" && (
          <section className={`${cartao} flex flex-col gap-2.5 p-4`} aria-label="Confirmar presença">
            <h3 className="m-0 text-[15px] font-extrabold">Você vai?</h3>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" aria-pressed={eu?.presenca === "vou"} disabled={ocupado === "presenca"} onClick={() => chamar("presenca", { codigo: g.codigo, presenca: "vou" }, "presenca")}
                className={`${eu?.presenca === "vou" ? btnPrimario : btnSecundario} !text-sm`}>{eu?.presenca === "vou" && <Check size={16} />} Eu vou</button>
              <button type="button" aria-pressed={eu?.presenca === "nao_vou"} disabled={ocupado === "presenca"} onClick={() => chamar("presenca", { codigo: g.codigo, presenca: "nao_vou" }, "presenca")}
                className={`${eu?.presenca === "nao_vou" ? btnPrimario : btnSecundario} !text-sm`}>{eu?.presenca === "nao_vou" && <Check size={16} />} Não vou</button>
            </div>
            <span className="text-xs text-sol-texto2">O dono do roteiro vê a sua resposta. Você pode mudar depois.</span>
          </section>
        )}

        {dentro && (
          <section className="flex flex-col gap-2" aria-label="Paradas sugeridas">
            <h3 className="m-0 text-sm font-extrabold">Paradas sugeridas</h3>
            {abertas.length === 0 && <p className={`${cartao} m-0 p-4 text-sm text-sol-texto2`}>{g.fechado ? "Nenhuma sugestão em aberto." : "Ninguém sugeriu parada ainda. Comece você."}</p>}
            {abertas.map((s) => (
              <article key={s.id} data-sugestao={s.id} className={`${cartao} flex flex-col gap-2 p-4`}>
                <strong className="text-[15px] leading-snug [overflow-wrap:anywhere]">{s.nome}</strong>
                <span className="text-xs text-sol-texto2">{s.minha ? "Sugestão sua" : `Sugestão de ${s.apelido}`}{s.identificado ? "" : " · a Sol não achou este lugar no mapa da cidade"}</span>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" aria-pressed={s.meuVoto === "quero"} onClick={() => chamar("votar", { id: s.id, voto: s.meuVoto === "quero" ? null : "quero" }, `v-${s.id}`)}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full border-[1.5px] text-[13px] font-bold ${s.meuVoto === "quero" ? "bg-sol-mar border-sol-mar text-white" : "bg-white border-sol-borda text-sol-fundo"}`}><ThumbsUp size={14} aria-hidden /> Quero · {s.quero}</button>
                  <button type="button" aria-pressed={s.meuVoto === "outra"} onClick={() => chamar("votar", { id: s.id, voto: s.meuVoto === "outra" ? null : "outra" }, `v-${s.id}`)}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-full border-[1.5px] text-[13px] font-bold ${s.meuVoto === "outra" ? "bg-sol-fundo border-sol-fundo text-white" : "bg-white border-sol-borda text-sol-fundo"}`}><ThumbsDown size={14} aria-hidden /> Prefiro outra · {s.outra}</button>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  {dono && !g.fechado && <button type="button" onClick={() => { setIncluindo(s); setAlvo(""); setAviso(""); }} className="min-h-[36px] text-[13px] font-bold text-sol-mar underline">Incluir no roteiro</button>}
                  {(s.minha || dono) && <button type="button" onClick={() => { if (window.confirm(s.minha ? "Apagar a sua sugestão?" : "Dispensar esta sugestão?")) void chamar("sugestao/apagar", { id: s.id }, `a-${s.id}`); }} className="min-h-[36px] text-[13px] font-bold text-sol-sos underline">{s.minha ? "Apagar" : "Dispensar"}</button>}
                  {!s.minha && <button type="button" onClick={() => { if (window.confirm("Denunciar esta sugestão para a equipe Sol?")) void chamar("denunciar", { id: s.id }, `d-${s.id}`); }} className="min-h-[36px] text-[13px] font-bold text-sol-texto2 underline">Denunciar</button>}
                </div>
                {incluindo?.id === s.id && (
                  <div className="flex flex-col gap-2 p-3 rounded-xl bg-sol-painel">
                    <label className="flex flex-col gap-1.5 text-[13px] font-extrabold">
                      Entra no lugar de qual parada?
                      <select value={alvo} onChange={(e) => setAlvo(e.target.value)} className="min-h-[44px] px-3 rounded-xl border-[1.5px] border-sol-borda bg-white text-sm font-normal text-sol-fundo">
                        <option value="">Escolha a parada</option>
                        {paradasParaTrocar.map((p) => <option key={p.chave} value={p.chave}>{p.rotulo}</option>)}
                      </select>
                    </label>
                    <span className="text-xs text-sol-texto2">A Sol confere o lugar no mapa e refaz os deslocamentos do dia. É a mesma troca de atividade da Guia e leva até um minuto.</span>
                    <div className="grid grid-cols-2 gap-2">
                      <button type="button" onClick={() => setIncluindo(null)} className={`${btnSecundario} !text-sm`}>Cancelar</button>
                      <button type="button" disabled={!alvo || ocupado === `incluir-${s.id}`} onClick={incluir} className={`${btnPrimario} !text-sm disabled:opacity-60`}>{ocupado === `incluir-${s.id}` ? "Incluindo..." : "Incluir"}</button>
                    </div>
                  </div>
                )}
              </article>
            ))}
            {decididas.length > 0 && (
              <ul className="m-0 p-0 list-none flex flex-col gap-1 text-[13px] text-sol-texto2">
                {decididas.map((s) => <li key={s.id} className="[overflow-wrap:anywhere]">{s.estado === "incluida" ? "Entrou no roteiro" : "Dispensada pelo dono"}: {s.nome}</li>)}
              </ul>
            )}
            {!g.fechado && (
              <form onSubmit={async (e) => { e.preventDefault(); if (await chamar("sugerir", { codigo: g.codigo, nome }, "sugerir")) setNome(""); }} className="flex flex-col gap-2">
                <label className="flex flex-col gap-1.5 text-sm font-extrabold">
                  Sugerir uma parada
                  <input value={nome} onChange={(e) => setNome(e.target.value.slice(0, 80))} maxLength={80} placeholder="Nome do lugar. Ex.: Farol do Cabo Branco"
                    className="min-h-[48px] px-3 rounded-xl border-[1.5px] border-sol-borda bg-white text-[15px] font-normal text-sol-fundo" />
                </label>
                <button type="submit" disabled={ocupado === "sugerir" || nome.trim().length < 3} className={`${btnSecundario} !text-sm disabled:opacity-60`}>{ocupado === "sugerir" ? "Conferindo o lugar..." : "Sugerir"}</button>
              </form>
            )}
          </section>
        )}

        <section className="flex flex-col gap-2.5" aria-label="Roteiro">
          <h3 className="m-0 text-sm font-extrabold">O roteiro{g.fechado ? " (versão final)" : ""}</h3>
          <RoteiroDoGrupo roteiro={g.roteiro} />
          {dono && g.itineraryId && <button type="button" onClick={() => navegar(`/app/roteiro?id=${encodeURIComponent(g.itineraryId!)}`)} className={`${btnSecundario} !text-sm`}>Abrir o meu roteiro completo</button>}
        </section>

        {dentro && <p className="m-0 text-xs leading-snug text-sol-texto2">A Sol não divide custos nem move dinheiro entre as pessoas do grupo.</p>}

        {dono && (
          <div className="flex flex-col gap-2 pb-2">
            <button type="button" disabled={ocupado === "fechar"} onClick={() => { if (g.fechado || window.confirm("Fechar a versão final? As sugestões param e cada pessoa passa a dizer se vai.")) void chamar("fechar", { codigo: g.codigo, fechar: !g.fechado }, "fechar"); }}
              className={`${g.fechado ? btnSecundario : btnPrimario} disabled:opacity-60`}>{g.fechado ? "Reabrir para sugestões" : "Fechar a versão final"}</button>
            <button type="button" onClick={async () => { if (window.confirm("Encerrar o grupo? O link do convite para de funcionar e as sugestões são apagadas. O seu roteiro continua com você.") && (await chamar("encerrar", { codigo: g.codigo }, "encerrar"))) navegar("/app/v2", { replace: true }); }}
              className="self-start min-h-[44px] text-[13px] font-bold text-sol-sos underline">Encerrar o grupo</button>
          </div>
        )}
        {g.papel === "participante" && (
          <button type="button" onClick={async () => { if (window.confirm("Sair deste grupo?") && (await chamar("sair", { codigo: g.codigo }, "sair"))) navegar("/app/v2", { replace: true }); }}
            className="self-start min-h-[44px] text-[13px] font-bold text-sol-sos underline">Sair do grupo</button>
        )}
      </div>
    </div>
  );
}
