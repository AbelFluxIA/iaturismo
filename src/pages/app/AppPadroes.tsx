import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useClientAuth } from "@/contexts/ClientAuthContext";
import { temV2 } from "@/lib/v2";
import { TopBar, Carregando, Aviso, btnPrimario } from "@/components/app/ui";
import { BuscaCidade } from "@/components/app/BuscaCidade";
import { buscarPadroes, padroesGuardados, salvarPadroes, type Padroes, type QuemVaiPadrao } from "@/lib/padroes";

// "Padrões da viagem" (protótipo PadroesViagem): os valores que a Sol já deixa preenchidos em cada viagem nova.
// Mudar aqui vale para as próximas viagens; as viagens e os roteiros já feitos não mudam.
const campo = "h-12 w-full box-border px-3.5 rounded-xl border-[1.5px] border-sol-borda bg-white text-base text-sol-fundo focus:outline-none focus:border-sol-mar";
const rotulo = "text-sm font-bold text-sol-fundo";
const QUEM: [QuemVaiPadrao, string][] = [["sozinho", "Sozinho"], ["casal", "Casal"], ["família", "Família"]];
const VAZIO: Padroes = { origem: null, horaChegada: null, horaPartida: null, quemVai: null };

export default function AppPadroes() {
  const { token, profile } = useClientAuth();
  const [p, setP] = useState<Padroes | null>(() => padroesGuardados());
  const [carregou, setCarregou] = useState(false);
  const [estado, setEstado] = useState<{ salvando?: boolean; salvo?: boolean; erro?: string }>({});
  const [mexeu, setMexeu] = useState(false);

  useEffect(() => {
    if (!token) return;
    let vivo = true;
    buscarPadroes(token).then((d) => { if (!vivo) return; if (d) setP((atual) => (mexeu ? atual : d)); setCarregou(true); });
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (profile && !temV2(profile)) return <Navigate to="/app/perfil" replace />;

  const v = p ?? VAZIO;
  const mudar = (parte: Partial<Padroes>) => { setP({ ...v, ...parte }); setMexeu(true); setEstado({}); };

  async function salvar() {
    if (!token || estado.salvando) return;
    setEstado({ salvando: true });
    const r = await salvarPadroes(token, { ...v, origem: v.origem?.trim() || null });
    if ("erro" in r) setEstado({ erro: r.erro }); else { setP(r.padroes); setMexeu(false); setEstado({ salvo: true }); }
  }

  return (
    <div data-tela="padroes-da-viagem" className="flex flex-col pb-6">
      <TopBar title="Padrões da viagem" back="/app/perfil" />
      <div className="flex flex-col gap-4 px-5 pt-1">
        <p className="m-0 text-[15px] leading-[1.45] text-sol-texto2">São os valores que a Sol já preenche em cada viagem nova. A cada viagem você pode mudar só ali, se precisar.</p>

        {!carregou && !p ? <Carregando /> : (
          <>
            <label className="flex flex-col gap-1.5">
              <span className={rotulo}>Cidade de origem</span>
              <BuscaCidade className={campo} value={v.origem ?? ""} placeholder="De onde você costuma sair" onChange={(origem) => mudar({ origem })} />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="flex flex-col gap-1.5 min-w-0">
                <span className={rotulo}>Horário de chegada</span>
                <input type="time" data-hora-chegada className={campo} value={v.horaChegada ?? ""} onChange={(e) => mudar({ horaChegada: e.target.value || null })} />
              </label>
              <label className="flex flex-col gap-1.5 min-w-0">
                <span className={rotulo}>Horário de partida</span>
                <input type="time" data-hora-partida className={campo} value={v.horaPartida ?? ""} onChange={(e) => mudar({ horaPartida: e.target.value || null })} />
              </label>
            </div>

            <div className="flex flex-col gap-1.5">
              <span id="padroes-quem-vai" className={rotulo}>Quem vai</span>
              <div role="radiogroup" aria-labelledby="padroes-quem-vai" className="grid grid-cols-3 gap-2">
                {QUEM.map(([chave, nome]) => (
                  <button key={chave} type="button" role="radio" aria-checked={v.quemVai === chave} data-quem-vai={chave} onClick={() => mudar({ quemVai: v.quemVai === chave ? null : chave })}
                    className={`min-h-[48px] px-2 rounded-[14px] border-2 text-sm font-bold ${v.quemVai === chave ? "border-sol-mar bg-sol-claro text-sol-claro-texto" : "border-sol-borda bg-white text-sol-fundo"}`}>
                    {nome}
                  </button>
                ))}
              </div>
            </div>

            <p className="m-0 text-[13px] leading-[1.45] text-sol-texto2">
              Tipos de roteiro e perfil de custos ficam nas suas preferências de viagem, na hora de criar o roteiro. A mudança vale para as próximas viagens; as viagens e os roteiros já feitos não mudam.
            </p>

            {estado.erro && <Aviso tom="erro"><span role="alert" data-padroes-erro>{estado.erro}</span></Aviso>}
            {estado.salvo && <Aviso tom="ok"><span role="status" data-padroes-salvo>Padrões salvos. Eles já entram na sua próxima viagem.</span></Aviso>}

            <button type="button" data-salvar-padroes disabled={estado.salvando || !mexeu} onClick={salvar} className={`${btnPrimario} disabled:opacity-60`}>{estado.salvando ? "Salvando…" : "Salvar"}</button>
            <Link to="/app/config" className="self-center flex items-center min-h-[44px] text-sm font-bold text-sol-mar no-underline">Nome, Instagram e dados da conta</Link>
          </>
        )}
      </div>
    </div>
  );
}
