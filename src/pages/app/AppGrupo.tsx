import { useCallback, useEffect, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Car, Check } from "lucide-react";
import { API_URL, useClientAuth } from "@/contexts/ClientAuthContext";
import { Aviso, Carregando, Chip, H2, TopBar, btnPrimario, btnSecundario, cartao, formatarData } from "@/components/app/ui";
import GrupoVotos, { Confirmacao, linkAcao, type AvisoGrupo } from "@/pages/app/AppGrupoVotos";
import { temV2 } from "@/lib/v2";

// V2 · GRU: roteiro em grupo. O dono convida por link; quem entra sugere paradas, vota ("Quero" / "Outra")
// e, com o roteiro fechado, diz se vai. Só o dono inclui no roteiro, fecha, remove gente e encerra.
// Ninguém vê o telefone de ninguém, e a hospedagem do dono não aparece para os participantes.
// Duas telas na mesma página: a do grupo (protótipo V2_GrupoConvidar) e, com ?tela=votos, a de
// "Sugestões e votos" (V2_GrupoVotar, em AppGrupoVotos.tsx).
interface Parada { periodo: string; hora: string; nome: string; deslocamento: string | null; custo: string | null; conferido: boolean }
interface Membro { id: number | null; apelido: string; dono: boolean; eu: boolean; presenca: "vou" | "nao_vou" | null }
interface Sugestao { id: number; nome: string; apelido: string; identificado: boolean; estado: "sugestao" | "incluida" | "recusada"; quero: number; outra: number; meuVoto: "quero" | "outra" | null; minha: boolean }
export interface Grupo {
  codigo: string; url: string; papel: "dono" | "participante" | "visitante"; itineraryId: string | null; destino: string; chegada: string | null; saida: string | null
  dono: string | null; fechado: boolean; cheio: boolean; max: number; roteiro: { numero: number; paradas: Parada[] }[]; membros: Membro[]; sugestoes: Sugestao[]
}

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

const rotuloPequeno = "mt-1 text-xs font-extrabold tracking-[0.04em] uppercase text-sol-texto2";
const marcado = "!border-sol-mar !bg-sol-claro !text-sol-claro-texto";

// Etiqueta de presença de cada pessoa. Quem criou o grupo vai; os outros só respondem depois da versão final fechada.
function EtiquetaPresenca({ m, fechado }: { m: Membro; fechado: boolean }) {
  const chip = m.presenca === "nao_vou" ? <Chip tom="vermelho">Não vai</Chip>
    : m.presenca === "vou" || m.dono ? <Chip tom="verde">Eu vou</Chip>
    : fechado ? <Chip tom="cinza">Não respondeu</Chip> : null;
  return chip && <span className="flex-none flex items-center">{chip}</span>;
}

export default function AppGrupo() {
  const { codigo, id } = useParams<{ codigo?: string; id?: string }>();
  const [params] = useSearchParams();
  const { token, profile } = useClientAuth();
  const navegar = useNavigate();
  const [g, setG] = useState<Grupo | null>(null);
  const [estado, setEstado] = useState<"carregando" | "ok" | "sem-grupo" | "nao" | "erro">("carregando");
  const [aviso, setAviso] = useState<AvisoGrupo | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null); // "fechar" | "encerrar" | "sair" | "rem-<id>"
  const v2 = temV2(profile);
  const emVotos = params.get("tela") === "votos";
  const avisar = useCallback((texto: string, tom: AvisoGrupo["tom"] = "info") => setAviso({ texto, tom }), []);

  const carregar = useCallback(async () => {
    try {
      const r = await fetch(`${API_URL}/api/app/v2/grupo?${codigo ? `codigo=${encodeURIComponent(codigo)}` : `id=${encodeURIComponent(id ?? "")}`}`, { headers: { Authorization: `Bearer ${token}` } });
      if (r.status === 404) { setG(null); setEstado(codigo ? "nao" : "sem-grupo"); return; }
      if (!r.ok) { setEstado("erro"); return; }
      setG((await r.json()) as Grupo); setEstado("ok");
    } catch { setEstado("erro"); }
  }, [codigo, id, token]);
  useEffect(() => { if (v2 && token) void carregar(); }, [v2, token, carregar]);
  // Cada tela começa sem o aviso e sem a confirmação da outra
  useEffect(() => { setAviso(null); setConfirmando(null); }, [emVotos]);

  if (profile && !v2) return <Navigate to="/app/perfil" replace />;
  // Aberto pelo roteiro (dono): quando o grupo já existe, a tela passa a usar o endereço do convite
  if (g && !codigo) return <Navigate to={`/app/v2/grupo/${g.codigo}`} replace />;
  if (!profile || estado === "carregando") return <Carregando />;

  async function chamar(caminho: string, corpo: Record<string, unknown>, chave: string): Promise<boolean> {
    setAviso(null); setOcupado(chave);
    let ok = false;
    try {
      const r = await fetch(`${API_URL}/api/app/v2/grupo/${caminho}`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(corpo) });
      const d = await r.json().catch(() => null);
      ok = r.ok;
      if (!r.ok) avisar(d?.error ?? "Não consegui agora. Tente de novo.", "erro");
      else if (caminho === "criar" && d?.codigo) { navegar(`/app/v2/grupo/${d.codigo}`, { replace: true }); return true; }
      else if (caminho === "denunciar") avisar(`Denúncia recebida${d?.numero ? ` (${d.numero})` : ""}. A equipe Sol analisa em até 2 dias úteis.`, "ok");
      await carregar();
    } catch { avisar("Sem conexão.", "erro"); }
    setOcupado(null);
    return ok;
  }
  async function copiar(url: string) { try { await navigator.clipboard.writeText(url); avisar("Link copiado.", "ok"); } catch { avisar("Não consegui copiar. Segure o dedo sobre o link para copiar."); } }
  async function enviarConvite(url: string, destino: string) {
    try { if (navigator.share) await navigator.share({ title: `Roteiro em grupo: ${destino}`, text: "Entre no meu roteiro na Sol para sugerir e votar nas paradas.", url }); else await copiar(url); } catch { /* a pessoa fechou */ }
  }

  if (estado === "sem-grupo") {
    return (
      <div className="flex flex-col">
        <TopBar title="Viajar em grupo" back="/app/v2" />
        <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
          <H2>Monte este roteiro com quem vai junto</H2>
          <p className="m-0 text-sm leading-[1.45] text-sol-texto2">Você recebe um link de convite. Quem entra sugere paradas e vota. Você decide o que entra, fecha a versão final e vê quem confirmou.</p>
          <div className={`${cartao} flex flex-col gap-1 px-4 py-3.5`}>
            <span className={rotuloPequeno}>O que quem entra vê</span>
            <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2">Destino, datas e paradas do roteiro, e o primeiro nome de cada pessoa. Não vê a sua hospedagem, o seu telefone nem o seu nome completo.</p>
          </div>
          <p className="m-0 text-xs leading-[1.45] text-sol-texto2">A Sol não divide custos nem move dinheiro entre as pessoas.</p>
          {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}
          <button type="button" data-criar-grupo disabled={ocupado === "criar"} onClick={() => chamar("criar", { itineraryId: id }, "criar")} className={`${btnPrimario} mt-1 disabled:opacity-60`}>{ocupado === "criar" ? "Criando..." : "Criar grupo e pegar o link"}</button>
        </div>
      </div>
    );
  }
  if (estado !== "ok" || !g) {
    return (
      <div className="flex flex-col">
        <TopBar title="Viajar em grupo" back="/app/v2" />
        <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4">
          <Aviso tom={estado === "nao" ? "neutro" : "erro"}>{estado === "nao" ? "Este convite não existe mais. Quem convidou pode ter encerrado o grupo." : "Não consegui abrir o grupo agora. Confira a internet e tente de novo."}</Aviso>
          {estado === "erro" && <button type="button" onClick={() => { setEstado("carregando"); void carregar(); }} className={btnSecundario}>Tentar de novo</button>}
        </div>
      </div>
    );
  }

  const dono = g.papel === "dono", dentro = g.papel !== "visitante";
  const caminhoDoGrupo = `/app/v2/grupo/${encodeURIComponent(g.codigo)}`;
  if (emVotos && dentro) return <GrupoVotos g={g} ocupado={ocupado} aviso={aviso} chamar={chamar} avisar={avisar} voltar={caminhoDoGrupo} />;

  const eu = g.membros.find((m) => m.eu);
  const abertas = g.sugestoes.filter((s) => s.estado === "sugestao").length;
  const confirmados = g.membros.filter((m) => !m.dono && m.presenca === "vou").length;
  const responder = (presenca: "vou" | "nao_vou") => chamar("presenca", { codigo: g.codigo, presenca }, "presenca");

  return (
    <div className="flex flex-col">
      <TopBar title="Viajar em grupo" step={g.destino || undefined} back="/app/v2" />
      <div className="flex flex-col gap-2.5 px-5 pt-1 pb-4" data-grupo={g.papel}>
        {dono && <p className="m-0 text-sm leading-[1.45] text-sol-texto2">Convide pessoas por link. Quem tem conta verificada sugere paradas e vota; quem não tem só vê.</p>}
        {g.papel === "participante" && <p className="m-0 text-sm leading-[1.45] text-sol-texto2">Você está no grupo de {g.dono ?? "quem convidou"}. Sugira paradas e vote; quem criou o grupo decide o que entra.</p>}

        <div className="flex items-start gap-2">
          <p className="flex-1 min-w-0 m-0 text-sm leading-[1.45] [overflow-wrap:anywhere]">
            {g.chegada ? `${formatarData(g.chegada)}${g.saida && g.saida !== g.chegada ? ` a ${formatarData(g.saida)}` : ""} · ` : ""}{g.roteiro.length} {g.roteiro.length === 1 ? "dia" : "dias"} · {dono ? "o roteiro é seu" : `roteiro de ${g.dono ?? "quem convidou"}`}
          </p>
          <span data-grupo-estado={g.fechado ? "fechado" : "aberto"} className="flex-none flex">{g.fechado ? <Chip tom="vermelho">Fechado</Chip> : <Chip tom="verde">Aberto a sugestões</Chip>}</span>
        </div>

        {aviso && <Aviso tom={aviso.tom}>{aviso.texto}</Aviso>}

        {!dentro && (
          <div className={`${cartao} flex flex-col gap-2 px-4 py-3.5`}>
            <p className="m-0 text-sm leading-[1.45]">{g.dono ?? "Uma pessoa"} convidou você para montar este roteiro em grupo. {g.membros.length} {g.membros.length === 1 ? "pessoa já está" : "pessoas já estão"} no grupo.</p>
            <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2">Ao entrar, as outras pessoas do grupo veem o seu primeiro nome, as paradas que você sugerir e se você confirmou presença. Elas não veem o seu telefone.</p>
            {g.cheio
              ? <p className="m-0 text-sm font-bold">Grupo cheio.</p>
              : <button type="button" data-entrar-no-grupo disabled={ocupado === "entrar"} onClick={() => chamar("entrar", { codigo: g.codigo }, "entrar")} className={`${btnPrimario} disabled:opacity-60`}>{ocupado === "entrar" ? "Entrando..." : "Entrar no grupo"}</button>}
          </div>
        )}

        {dono && (
          <section className={`${cartao} flex flex-col gap-2 px-4 py-3.5`} aria-label="Link do grupo">
            <span className={rotuloPequeno}>Link do grupo</span>
            <span data-link-do-grupo className="font-mono text-sm font-semibold break-all select-all">{g.url}</span>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" data-copiar-link onClick={() => copiar(g.url)} className={btnSecundario}>Copiar</button>
              <button type="button" data-compartilhar-link onClick={() => enviarConvite(g.url, g.destino)} className={btnPrimario}>Compartilhar</button>
            </div>
            <span className="text-xs leading-[1.45] text-sol-texto2">Quem abre o link vê o roteiro, sem a sua hospedagem. Cabem até {g.max} pessoas, com você.</span>
          </section>
        )}

        {g.fechado && g.papel === "participante" && (
          <section className={`${cartao} flex flex-col gap-2 px-4 py-3.5`} aria-label="Confirmar presença">
            <span className={rotuloPequeno}>Você vai?</span>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" data-presenca="nao_vou" aria-pressed={eu?.presenca === "nao_vou"} disabled={ocupado === "presenca"} onClick={() => responder("nao_vou")}
                className={`${btnSecundario} disabled:opacity-60 ${eu?.presenca === "nao_vou" ? marcado : ""}`}>{eu?.presenca === "nao_vou" && <Check size={16} aria-hidden />} Não vou</button>
              <button type="button" data-presenca="vou" aria-pressed={eu?.presenca === "vou"} disabled={ocupado === "presenca"} onClick={() => responder("vou")}
                className={`${eu?.presenca ? btnSecundario : btnPrimario} disabled:opacity-60 ${eu?.presenca === "vou" ? marcado : ""}`}>{eu?.presenca === "vou" && <Check size={16} aria-hidden />} Eu vou</button>
            </div>
            <span className="text-xs leading-[1.45] text-sol-texto2">Quem criou o grupo vê a sua resposta. Você pode mudar depois.</span>
          </section>
        )}

        {dentro && (
          <section className="flex flex-col gap-2.5" aria-label="Pessoas do grupo">
            <H2>Quem vai</H2>
            <ul className={`${cartao} m-0 list-none flex flex-col gap-0.5 px-4 py-2.5`}>
              {g.membros.map((m, i) => {
                const chave = `rem-${m.id}`;
                const podeRemover = dono && m.id != null;
                const extras = [m.eu && "você", m.dono && "criou o grupo"].filter(Boolean).join(", ");
                return (
                  <li key={m.id ?? `m${i}`} data-membro={m.dono ? "dono" : "participante"} className="flex flex-col">
                    <div className="flex items-center gap-2.5 min-h-[48px]">
                      <span aria-hidden className="flex-none flex items-center justify-center w-[34px] h-[34px] rounded-full bg-sol-claro text-sol-claro-texto font-extrabold">{(m.apelido.trim().charAt(0) || "?").toUpperCase()}</span>
                      <span className="flex-1 min-w-0 font-bold leading-snug [overflow-wrap:anywhere]">{m.apelido}{extras ? ` (${extras})` : ""}</span>
                      <EtiquetaPresenca m={m} fechado={g.fechado} />
                    </div>
                    {podeRemover && confirmando !== chave && (
                      <button type="button" data-remover-membro disabled={ocupado === chave} onClick={() => setConfirmando(chave)} className={`${linkAcao} self-start -mt-1.5 ml-[44px] text-sol-sos`}>Remover</button>
                    )}
                    {podeRemover && confirmando === chave && (
                      <div className="pb-2">
                        <Confirmacao titulo={`Remover ${m.apelido} do grupo?`} texto="A pessoa perde o acesso na hora." confirmar="Remover" perigo ocupado={ocupado === chave}
                          aoManter={() => setConfirmando(null)} aoConfirmar={async () => { await chamar("remover", { codigo: g.codigo, membro: m.id }, chave); setConfirmando(null); }} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="m-0 text-xs leading-[1.45] text-sol-texto2">
              {g.membros.length} {g.membros.length === 1 ? "pessoa" : "pessoas"} no grupo, de até {g.max}. {g.fechado ? `${confirmados} ${confirmados === 1 ? "confirmou" : "confirmaram"} presença. ` : "Cada pessoa diz se vai depois que a versão final for fechada. "}A Sol não divide custos nem move dinheiro entre as pessoas.
            </p>
            <button type="button" data-abrir-votos onClick={() => navegar(`${caminhoDoGrupo}?tela=votos`)} className={`${btnSecundario} mt-1`}>Sugestões e votos{abertas > 0 ? ` · ${abertas}` : ""}</button>
          </section>
        )}

        <section className="flex flex-col gap-2.5" aria-label="Roteiro">
          <H2>O roteiro{g.fechado ? " (versão final)" : ""}</H2>
          <RoteiroDoGrupo roteiro={g.roteiro} />
          {dono && g.itineraryId && <button type="button" onClick={() => navegar(`/app/roteiro?id=${encodeURIComponent(g.itineraryId!)}`)} className={btnSecundario}>Abrir o meu roteiro completo</button>}
        </section>

        {dono && (
          <div className="flex flex-col gap-2 mt-1">
            {confirmando === "fechar" ? (
              <Confirmacao titulo="Fechar a versão final?" texto="As sugestões param e cada pessoa passa a dizer se vai." confirmar={ocupado === "fechar" ? "Fechando..." : "Fechar"} ocupado={ocupado === "fechar"}
                aoManter={() => setConfirmando(null)} aoConfirmar={async () => { await chamar("fechar", { codigo: g.codigo, fechar: true }, "fechar"); setConfirmando(null); }} />
            ) : (
              <button type="button" data-fechar-versao={g.fechado ? "reabrir" : "fechar"} disabled={ocupado === "fechar"} onClick={() => (g.fechado ? void chamar("fechar", { codigo: g.codigo, fechar: false }, "fechar") : setConfirmando("fechar"))}
                className={`${btnSecundario} disabled:opacity-60`}>{g.fechado ? "Reabrir para sugestões" : "Fechar a versão final"}</button>
            )}
            {confirmando === "encerrar" ? (
              <Confirmacao titulo="Encerrar o grupo?" texto="O link do convite para de funcionar e as sugestões são apagadas. O seu roteiro continua com você." manter="Manter" confirmar={ocupado === "encerrar" ? "Encerrando..." : "Encerrar"} perigo ocupado={ocupado === "encerrar"}
                aoManter={() => setConfirmando(null)} aoConfirmar={async () => { if (await chamar("encerrar", { codigo: g.codigo }, "encerrar")) navegar("/app/v2", { replace: true }); else setConfirmando(null); }} />
            ) : (
              <button type="button" data-encerrar-grupo onClick={() => setConfirmando("encerrar")} className={`${linkAcao} self-start text-sol-sos`}>Encerrar o grupo</button>
            )}
          </div>
        )}
        {g.papel === "participante" && (
          confirmando === "sair" ? (
            <Confirmacao titulo="Sair deste grupo?" manter="Ficar" confirmar={ocupado === "sair" ? "Saindo..." : "Sair"} perigo ocupado={ocupado === "sair"}
              aoManter={() => setConfirmando(null)} aoConfirmar={async () => { if (await chamar("sair", { codigo: g.codigo }, "sair")) navegar("/app/v2", { replace: true }); else setConfirmando(null); }} />
          ) : (
            <button type="button" data-sair-do-grupo onClick={() => setConfirmando("sair")} className={`${linkAcao} self-start text-sol-sos`}>Sair do grupo</button>
          )
        )}
      </div>
    </div>
  );
}
