import { useEffect, useRef, useState, type ReactNode } from "react";
import { ehNativo } from "@/lib/nativo";
import { ModoEquipe } from "@/components/app/ModoEquipe";
import { useNavigate } from "react-router-dom";
import { Camera, Instagram, LogOut, RefreshCw } from "lucide-react";
import { procurarAtualizacao, versaoDoApp } from "@/lib/atualizacao";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { useViagens } from "@/contexts/ViagensContext";
import { LinhaMenu, Selo, TopBar, mascararTelefone, FotoOuInicial } from "@/components/app/ui";
import { Instalar } from "@/components/Instalar";
import { LinhaAppPrivado } from "@/components/app/AvisoAppPrivado";
import { paginaSol } from "@/lib/paginas";
import { lerPreferencias } from "@/pages/app/AppCriar";
import { temV2 } from "@/lib/v2";
import { widgetDisponivel } from "@/lib/widget";

const SOL_WHATSAPP = import.meta.env.VITE_SOL_PHONE as string | undefined;

// Preferências usadas nos roteiros, lidas do último perfil gravado pela Sol
function preferencias(perfil: string | null | undefined, grupo: string | null | undefined) {
  const itens: string[] = [];
  const foco = perfil?.match(/foco em ([^|]+?)(?:, orçamento|\||$)/i)?.[1];
  if (foco) itens.push(...foco.split(/,| e /).map((x) => x.trim()).filter(Boolean).slice(0, 3));
  const orc = perfil?.match(/orçamento ([^,|]+)/i)?.[1]?.trim();
  if (orc) itens.push(orc.charAt(0).toUpperCase() + orc.slice(1));
  if (grupo) itens.push(grupo.charAt(0).toUpperCase() + grupo.slice(1));
  return itens;
}

// Grupo de linhas do Perfil (protótipo v2): título em maiúsculas de 13 px e caixa de raio 18
function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <nav aria-label={titulo} className="flex flex-col gap-1.5">
      <h2 className="m-0 mx-1 text-[13px] font-extrabold tracking-[0.04em] uppercase text-sol-texto2">{titulo}</h2>
      <div className="flex flex-col rounded-[18px] bg-white border border-sol-linha overflow-hidden">{children}</div>
    </nav>
  );
}

export default function AppPerfil() {
  const { profile, name, phone, token, isDemo, logout, refreshProfile } = useClientAuth();
  const { viagens } = useViagens();
  // Estado do pedido de criador, para a linha "Pedido de criador" (protótipo v2)
  const [criador, setCriador] = useState<string | null>(null);
  const v2 = temV2(profile);
  useEffect(() => {
    if (!token || isDemo || !v2) return;
    let vivo = true;
    fetch(`${API_URL}/api/app/v2/criador`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null)).then((d) => { if (vivo) setCriador(d?.estado ?? null); }).catch(() => {});
    return () => { vivo = false; };
  }, [token, isDemo, v2]);
  const navigate = useNavigate();
  const nome = name || profile?.name || "Viajante";
  const creditos = profile?.freeCredits ?? 0;
  const salvas = lerPreferencias();
  const prefs = salvas ? [...salvas.tipos, salvas.custos.charAt(0).toUpperCase() + salvas.custos.slice(1), salvas.quemVai.charAt(0).toUpperCase() + salvas.quemVai.slice(1)] : preferencias(profile?.touristProfile, profile?.groupType);

  const [procurando, setProcurando] = useState(false);
  const [resultado, setResultado] = useState<string | null>(null);

  async function procurar() {
    setProcurando(true);
    setResultado(null);
    try {
      const r = await procurarAtualizacao();
      setResultado(
        r === "nova" ? "Versão nova baixada: toque em Atualizar no aviso do topo."
        : r === "atual" ? "Você já está na versão mais nova."
        : "Este navegador não instala atualizações. Feche e abra o app de novo."
      );
    } catch {
      setResultado("Sem conexão agora. Tente de novo em instantes.");
    } finally {
      setProcurando(false);
    }
  }

  function sair() {
    if (!window.confirm("Sair deste aparelho? Os contatos de emergência e as marcações guardadas neste celular serão apagados. Seus roteiros e fotos continuam na sua conta.")) return;
    logout();
    navigate("/app/entrar", { replace: true });
  }

  // Foto de perfil: manda a imagem como veio; o servidor recorta em quadrado
  const arquivoFoto = useRef<HTMLInputElement>(null);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [erroFoto, setErroFoto] = useState<string | null>(null);
  const fotoUrl = profile?.cadastro?.fotoUrl ?? null;
  async function enviarFoto(arquivo: File) {
    if (!token) return;
    setErroFoto(null);
    if (arquivo.size > 10 * 1024 * 1024) { setErroFoto("Foto grande demais (máximo 10 MB)."); return; }
    setEnviandoFoto(true);
    try {
      const r = await fetch(`${API_URL}/api/app/perfil/foto`, { method: "POST", headers: { "Content-Type": arquivo.type || "image/jpeg", Authorization: `Bearer ${token}` }, body: arquivo });
      if (!r.ok) { setErroFoto((await r.json().catch(() => ({}))).error ?? "Não consegui salvar a foto."); return; }
      await refreshProfile();
    } catch { setErroFoto("Sem conexão. Tente de novo."); }
    finally { setEnviandoFoto(false); }
  }

  return (
    <div className="flex flex-col">
      <TopBar title="Perfil" back="/app" />
      <div className="flex flex-col gap-3 px-5">
<div className="sol-duas">
<div className="sol-col">
        <div className="flex items-center gap-3.5">
          {/* Foto de perfil: toque para trocar (abre a câmera ou a galeria) */}
          <button
            type="button"
            onClick={() => !isDemo && !enviandoFoto && arquivoFoto.current?.click()}
            aria-label={fotoUrl ? "Trocar foto de perfil" : "Adicionar foto de perfil"}
            className="relative flex-none w-16 h-16 rounded-full bg-sol-sun flex items-center justify-center font-display font-extrabold text-2xl overflow-visible"
          >
            <FotoOuInicial foto={fotoUrl} nome={nome} className="w-16 h-16" />
            <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-sol-fundo text-white border-2 border-sol-areia flex items-center justify-center">
              {enviandoFoto ? <span className="w-3 h-3 rounded-full border-2 border-white border-t-transparent animate-spin" /> : <Camera size={14} />}
            </span>
          </button>
          <input ref={arquivoFoto} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) enviarFoto(f); }} />
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-display font-extrabold text-2xl truncate">{nome}</span>
            <span className="flex items-center gap-1.5 text-sm text-sol-texto2">
              {mascararTelefone(profile?.phone || phone)}
              <Selo tom="ok">Verificado</Selo>
            </span>
            {profile?.cadastro?.instagram && (
              <a href={`https://instagram.com/${profile.cadastro.instagram}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-sm font-bold text-sol-mar no-underline">
                <Instagram size={14} /> @{profile.cadastro.instagram}
              </a>
            )}
          </div>
        </div>
        {/* App privado, não é órgão do governo (RA-PRI-13, D-645): logo abaixo do nome, à vista sem rolar e sem como fechar.
            O toque abre o painel com os links das fontes oficiais. Vale igual no navegador e nos apps das lojas. */}
        <LinhaAppPrivado className="-my-1.5" />
        {erroFoto && <p role="alert" className="m-0 text-[13px] font-bold text-sol-sos">{erroFoto}</p>}

        {prefs.length > 0 && (
          <section className="flex flex-col gap-2 p-4 rounded-[18px] bg-sol-claro">
            <h2 className="m-0 text-[15px] font-extrabold">Minhas preferências de viagem</h2>
            <div className="flex flex-wrap gap-1.5">
              {prefs.map((p) => <span key={p} className="px-3 py-1.5 rounded-full bg-white text-[13px] font-bold">{p}</span>)}
            </div>
            <p className="m-0 text-xs text-sol-claro-texto">{salvas ? "Valem para os próximos roteiros. Mude em Criar roteiro, com \"Salvar como preferência\"." : "Do seu último roteiro. Você muda ao criar o próximo."}</p>
          </section>
        )}

        <ModoEquipe />

</div>
<div className="sol-col">
        {/* Grupos do protótipo v2: cada um com o seu título e a sua caixa */}
        <div aria-label="Conta" className="flex flex-col gap-4">
          <Grupo titulo="Viagens">
            <LinhaMenu to="/app/roteiro" titulo="Minhas viagens e álbuns" detalhe={viagens ? `${viagens.length} ${viagens.length === 1 ? "viagem" : "viagens"}` : undefined} />
          </Grupo>
          <Grupo titulo="Guia e pagamentos">
            <LinhaMenu to="/app/guia/comparar" titulo="Com e sem a Guia" />
            {!ehNativo && <LinhaMenu titulo="Compras" emBreve />}
            <LinhaMenu to="/app/creditos" titulo="Créditos e indicações" selo={creditos > 0 ? `${creditos} ${creditos === 1 ? "crédito" : "créditos"}` : undefined} />
            {temV2(profile) && !ehNativo && <LinhaMenu to="/app/v2/codigo" titulo="Tenho um código promocional" />}
          </Grupo>
          <Grupo titulo="Família e segurança">
            <LinhaMenu to="/app/seguranca" titulo="Segurança e contatos de emergência" />
          </Grupo>
          {temV2(profile) && (
            <Grupo titulo="Criador e redes">
              <LinhaMenu to="/app/v2" titulo="Roteiros publicados e diário" detalhe="Links, grupo, importar" />
              <LinhaMenu to="/app/v2/criador" titulo={criador === "aprovado" ? "Painel do criador" : "Pedido de criador"} detalhe={criador === "analise" ? "Em análise" : criador === "aprovado" ? "Aprovado" : criador === "recusado" ? "Recusado" : undefined} />
            </Grupo>
          )}
          <Grupo titulo="Conta e acesso">
            <LinhaMenu to="/app/config" titulo="Minha conta e viagem" detalhe={profile?.destination ?? undefined} />
            {!ehNativo && <LinhaMenu titulo="WhatsApp associado" detalhe={mascararTelefone(profile?.phone || phone)} emBreve />}
            <Instalar>{(instalar, rotulo) => <LinhaMenu onClick={instalar} titulo={rotulo} detalhe="Abre direto pelo ícone" />}</Instalar>
          </Grupo>
          <Grupo titulo="Preferências">
            {temV2(profile) && <LinhaMenu to="/app/v2/padroes" titulo="Padrões da viagem" detalhe="Origem, horários" />}
            {!ehNativo && <LinhaMenu titulo="Idioma" detalhe="Português" emBreve />}
            {!ehNativo && <LinhaMenu titulo="Aparência" detalhe="Automático" emBreve />}
            <LinhaMenu to="/app/notificacoes" titulo="Configurações e notificações" />
            <LinhaMenu to="/app/v2/widget" titulo="Widget da Sol" detalhe={widgetDisponivel ? "Tela inicial do celular" : "Só nos apps da Sol"} />
            <LinhaMenu to="/app/v2/widget/adicionar" titulo="Adicionar widget" detalhe={widgetDisponivel ? undefined : "Só nos apps da Sol"} />
          </Grupo>
          <Grupo titulo="Privacidade e ajuda">
            <LinhaMenu to="/app/localizacao" titulo="Localização durante a viagem" detalhe={profile?.consentimentos?.localizacao_viagem?.aceito ? "Ligada" : "Desligada"} />
            <LinhaMenu to="/app/ia" titulo="IA de terceiros (OpenAI e Google)" detalhe={profile?.consentimentos?.ia_terceiros?.aceito ? "Aceita" : "Desligada"} />
            <LinhaMenu href={paginaSol("privacidade")} titulo="Política de Privacidade" />
            <LinhaMenu href={paginaSol("termos")} titulo="Termos de Uso" />
            <LinhaMenu to="/app/chat" titulo="Ajuda e suporte" detalhe="Pergunte à Sol" />
            <LinhaMenu href={paginaSol("suporte")} titulo="Suporte e contatos" />
            {SOL_WHATSAPP && <LinhaMenu href={`https://wa.me/${SOL_WHATSAPP}`} titulo="Falar com a Sol no WhatsApp" />}
            <LinhaMenu to="/app/fontes" titulo="Sobre a Sol e fontes oficiais" detalhe="App privado, não é órgão do governo" />
            {profile?.admin && <LinhaMenu to="/app/admin" titulo="Administração" selo="interno" />}
          </Grupo>
          <nav aria-label="Excluir conta" className="flex flex-col rounded-[18px] bg-white border border-sol-linha overflow-hidden">
            <LinhaMenu to="/app/perfil/excluir" titulo="Excluir minha conta" tom="perigo" />
          </nav>
        </div>

      <button
        type="button"
        onClick={sair}
        className="flex items-center justify-center gap-2 min-h-[48px] mt-2 rounded-2xl border-[1.5px] border-sol-sos bg-white text-sol-sos text-base font-extrabold"
      >
        <LogOut size={18} /> Sair deste aparelho
      </button>

      <div className="flex flex-col items-center gap-1.5 mt-3 mb-2">
        <span className="text-xs text-sol-texto2">Versão do app: {versaoDoApp() || "local"}</span>
        <button
          type="button"
          onClick={procurar}
          disabled={procurando}
          className="flex items-center gap-1.5 min-h-[44px] px-3 text-sm font-bold text-sol-mar disabled:opacity-60"
        >
          <RefreshCw size={16} className={procurando ? "animate-spin" : ""} />
          {procurando ? "Procurando..." : "Procurar atualização"}
        </button>
        {resultado && <span role="status" className="text-xs text-center text-sol-texto2">{resultado}</span>}
      </div>
</div>
</div>
      </div>
    </div>
  );
}
