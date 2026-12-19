import { ReactNode, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight, Info, AlertTriangle, CheckCircle2, Shield } from "lucide-react";

// Peças visuais do app do cliente, seguindo o protótipo Sol (185 telas).

export const btnPrimario =
  "flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-[14px] bg-sol-mar text-white text-[15px] font-bold active:scale-[.98] transition-transform disabled:bg-[#DDE2E7] disabled:text-[#44565D]";
export const btnSecundario =
  "flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-[14px] bg-white border-[1.5px] border-sol-borda text-sol-fundo text-[15px] font-bold active:scale-[.98] transition-transform";
export const cartao = "rounded-2xl bg-white border border-sol-linha";

// SOS: círculo vermelho com escudo, só no cabeçalho do Início (RA-SEG-01)
export function BotaoSOS() {
  return (
    <Link
      to="/app/seguranca"
      aria-label="SOS: pedir ajuda e segurança"
      className="flex-none flex items-center justify-center w-11 h-11 no-underline"
    >
      <span className="flex items-center justify-center w-[30px] h-[30px] rounded-full bg-sol-sos text-white"><Shield size={17} strokeWidth={2.4} aria-hidden /></span>
    </Link>
  );
}

export function TopBar({ title, step, back, sos = false, aoVoltar }: { title: string; step?: string; back?: string; sos?: boolean; aoVoltar?: () => void }) {
  const navigate = useNavigate();
  return (
    <div className="flex items-center gap-1 px-4 pt-6 pb-1.5">
      <button
        type="button"
        aria-label="Voltar"
        onClick={() => (aoVoltar ? aoVoltar() : back ? navigate(back) : navigate(-1))}
        className="flex-none flex items-center justify-center w-12 h-12 -ml-2 text-sol-fundo"
      >
        <ChevronLeft size={24} />
      </button>
      <div className="flex-1 min-w-0 flex flex-col">
        {step && <span className="text-xs font-semibold text-sol-texto2">{step}</span>}
        <h1 className="m-0 mt-px font-display font-extrabold text-[21px] leading-[1.15] tracking-[-0.01em]">{title}</h1>
      </div>
      {sos && <BotaoSOS />}
    </div>
  );
}

// Abas em pílula (ex.: Próximos · Já feitos · Álbuns)
export function Segmentos<T extends string>({ opcoes, valor, aoMudar, rotulo }: {
  opcoes: [T, string][];
  valor: T;
  aoMudar: (v: T) => void;
  rotulo: string;
}) {
  return (
    <div role="tablist" aria-label={rotulo} className="flex gap-1 p-1 rounded-[14px] bg-[#EEF1F4]">
      {opcoes.map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={valor === id}
          onClick={() => aoMudar(id)}
          className={`flex-1 min-h-[44px] rounded-[10px] text-sm ${valor === id ? "bg-white font-extrabold text-sol-fundo shadow-[0_1px_2px_rgba(14,47,69,0.12)]" : "font-semibold text-sol-texto2"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

// Linha de menu (Perfil, Informações...)
export function LinhaMenu({ to, href, onClick, titulo, detalhe, selo, emBreve, tom }: {
  to?: string;
  href?: string;
  onClick?: () => void;
  titulo: string;
  detalhe?: string;
  selo?: string;
  emBreve?: boolean;
  tom?: "perigo"; // ação destrutiva (ex.: excluir conta)
}) {
  const conteudo = (
    <>
      <span className={`flex-1 min-w-0 text-base font-semibold ${tom === "perigo" ? "text-sol-sos" : ""}`}>{titulo}</span>
      {detalhe && <span className="flex-none ml-2 text-sm text-sol-texto2 truncate whitespace-nowrap max-w-[55%]">{detalhe}</span>}
      {selo && <span className="flex-none text-xs font-extrabold px-2 py-0.5 rounded-full bg-sol-creme text-sol-creme-texto">{selo}</span>}
      {emBreve ? <span className="flex-none text-xs font-bold px-2 py-0.5 rounded-full bg-[#EEF1F4] text-sol-texto2">Em breve</span> : <ChevronRight size={18} className="flex-none text-sol-texto2" />}
    </>
  );
  const classe = "flex items-center gap-3 min-h-[52px] px-4 border-b border-[#EEF1F4] last:border-b-0 text-sol-fundo no-underline text-left w-full bg-white";
  if (emBreve) return <div className={`${classe} opacity-70`} aria-disabled="true">{conteudo}</div>;
  if (href) return <a href={href} target="_blank" rel="noopener noreferrer" className={classe}>{conteudo}</a>;
  if (to) return <Link to={to} className={classe}>{conteudo}</Link>;
  return <button type="button" onClick={onClick} className={classe}>{conteudo}</button>;
}

export function TituloSecao({ children }: { children: ReactNode }) {
  return <h2 className="m-0 mt-1 text-xs font-extrabold tracking-[0.04em] uppercase text-sol-texto2">{children}</h2>;
}

export function TituloTela({ children }: { children: ReactNode }) {
  return <h1 className="m-0 font-display font-extrabold text-2xl tracking-[-0.02em]">{children}</h1>;
}

type Tom = "info" | "atencao" | "erro" | "ok" | "neutro";

const TONS: Record<Tom, string> = {
  info: "bg-sol-claro text-sol-claro-texto border-[#CDE6F0]",
  atencao: "bg-sol-atencao text-sol-atencao-texto border-sol-atencao-borda",
  erro: "bg-sol-sos-claro text-[#7A1A12] border-[#F1CFCA]",
  ok: "bg-sol-ok-claro text-sol-ok-texto border-[#B9DCCB]",
  neutro: "bg-white text-sol-fundo border-sol-linha",
};

export function Aviso({ tom = "info", children }: { tom?: Tom; children: ReactNode }) {
  const Icone = tom === "atencao" || tom === "erro" ? AlertTriangle : tom === "ok" ? CheckCircle2 : Info;
  return (
    <div role="status" className={`flex gap-2.5 items-start px-3.5 py-3 rounded-[14px] border text-sm leading-snug ${TONS[tom]}`}>
      <Icone size={20} className="flex-none mt-px" />
      <span>{children}</span>
    </div>
  );
}

export function Carregando() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-sol-mar" />
    </div>
  );
}

export function Vazio({ icone, titulo, texto, children }: { icone: ReactNode; titulo: string; texto?: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center gap-3 px-3 pt-9 pb-2">
      <div className="w-[72px] h-[72px] rounded-[22px] bg-sol-creme flex items-center justify-center text-sol-fundo">{icone}</div>
      <h2 className="mt-1 font-display font-extrabold text-[22px] leading-tight">{titulo}</h2>
      {texto && <p className="max-w-[300px] text-sm leading-snug text-sol-texto2">{texto}</p>}
      {children}
    </div>
  );
}

export function Selo({ tom = "info", children }: { tom?: Tom; children: ReactNode }) {
  return <span className={`flex-none text-xs font-extrabold px-2 py-1 rounded-full border-0 ${TONS[tom]}`}>{children}</span>;
}

// Etiqueta de estado do protótipo v2 (12px/800, pílula): verde "Publicado", amarelo "Em análise", cinza "Privado", vermelho "Recusada"
const CHIPS = {
  verde: "bg-[#DCEFE6] text-[#14533C]",
  amarelo: "bg-[#FEF1CC] text-[#5C3D00]",
  cinza: "bg-[#EEF1F4] text-[#44565D]",
  vermelho: "bg-[#FDECEA] text-[#7A1A12]",
  azul: "bg-[#DFF3F7] text-[#0A4A6B]",
  tracejado: "bg-transparent text-[#3D4C52] border-[1.5px] border-dashed border-[#8A9599] !py-[1.5px]", // ainda não liberado
} as const;
export function Chip({ tom = "cinza", children }: { tom?: keyof typeof CHIPS; children: ReactNode }) {
  return <span className={`flex-none self-start text-xs font-extrabold px-[9px] py-[3px] rounded-full whitespace-nowrap ${CHIPS[tom]}`}>{children}</span>;
}

// Título e subtítulo das telas v2 (protótipo: h1 24px/800 e h2 20px/800, na fonte de título)
export function H1({ children }: { children: ReactNode }) {
  return <h1 className="m-0 mt-1 font-display font-extrabold text-[24px] leading-[1.15]">{children}</h1>;
}
export function H2({ children }: { children: ReactNode }) {
  return <h2 className="m-0 mt-1 font-display font-extrabold text-[20px] leading-[1.2]">{children}</h2>;
}

// Linha "rótulo à esquerda, valor à direita" dos cartões de números do protótipo
export function LinhaValor({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3 py-[9px] border-t border-[#EEF1F4] first:border-t-0 text-sm">
      <span className="text-sol-texto2">{rotulo}</span>
      <strong className="text-right [overflow-wrap:anywhere]">{children}</strong>
    </div>
  );
}

// Cabeçalho das páginas que abrem no navegador sem conta (roteiro, diário, vitrine, link privado)
export function CabecalhoWeb({ rotulo }: { rotulo: string }) {
  return (
    <div className="flex items-center gap-2 pt-3 pb-1">
      <span aria-hidden className="w-7 h-7 rounded-full bg-sol-sun shadow-[0_0_0_4px_#FEF1CC]" />
      <span className="font-display font-extrabold text-[20px]">Sol</span>
      <span className="ml-auto text-xs text-sol-texto2">{rotulo}</span>
    </div>
  );
}

export function formatarData(d: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit" }) {
  if (!d) return null;
  const data = new Date(d);
  if (Number.isNaN(data.getTime())) return null;
  // Só a data ("2026-12-14") é um dia do calendário: mostra como está. Data com hora (um momento, como
  // o do cadastro) é mostrada no dia do aparelho: 22h27 de 14/12 no Brasil já é dia 15 no horário universal.
  const soData = /^\d{4}-\d{2}-\d{2}(T00:00:00(\.0+)?Z)?$/.test(d);
  return data.toLocaleDateString("pt-BR", soData ? { timeZone: "UTC", ...opts } : opts);
}

export function mascararTelefone(phone: string | null | undefined) {
  if (!phone) return "";
  const d = phone.replace(/\D/g, "");
  if (d.length < 10) return phone;
  return `+${d.slice(0, 2)} ${d.slice(2, 4)} *****-${d.slice(-4)}`;
}

// Foto de perfil da pessoa; sem foto (ou se ela não carregar), a inicial do nome. Usada no Perfil e no avatar do Início.
export function FotoOuInicial({ foto, nome, className }: { foto?: string | null; nome: string; className: string }) {
  const [falhou, setFalhou] = useState<string | null>(null);
  if (foto && falhou !== foto) return <img src={foto} alt="" onError={() => setFalhou(foto)} className={`${className} rounded-full object-cover`} />;
  return <>{(nome.trim().charAt(0) || "?").toUpperCase()}</>;
}
