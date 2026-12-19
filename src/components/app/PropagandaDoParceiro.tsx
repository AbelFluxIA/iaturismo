import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { temV2 } from "@/lib/v2";

// Faixa "Patrocinado" no Início: aparece para quem ganhou a Guia com o código de um parceiro, enquanto o prazo
// da propaganda não acaba. O "×" fecha de vez para esta conta. A faixa é sempre marcada como patrocinada e o
// endereço do parceiro só abre se for https, em outra aba.
type Propaganda = { id: number; parceiro: string; titulo: string | null; imagem: string | null; video: string | null; link: string | null; ate: string };

const soHttps = (u: string | null) => {
  if (!u) return null;
  try { const x = new URL(u); return x.protocol === "https:" ? x.href : null; } catch { return null; }
};

export default function PropagandaDoParceiro() {
  const { token, profile } = useClientAuth();
  const [p, setP] = useState<Propaganda | null>(null);
  const [semImagem, setSemImagem] = useState(false);
  const liberado = !!token && !!profile && temV2(profile);

  useEffect(() => {
    if (!liberado) return;
    let vivo = true;
    fetch(`${API_URL}/api/app/v2/codigo/propaganda`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (vivo && d?.propaganda?.id && d.propaganda.parceiro) setP(d.propaganda as Propaganda); })
      .catch(() => {});
    return () => { vivo = false; };
  }, [liberado, token]);

  if (!liberado || !p) return null;

  function fechar() {
    const id = p!.id;
    setP(null); // some na hora; se a gravação falhar, a faixa volta na próxima visita
    fetch(`${API_URL}/api/app/v2/codigo/propaganda/fechar`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ id }),
    }).catch(() => {});
  }

  const link = soHttps(p.link) ?? soHttps(p.video);
  const imagem = semImagem ? null : soHttps(p.imagem);
  const miolo = (
    <>
      <span className="text-xs font-extrabold tracking-[0.04em] uppercase text-sol-texto2 break-words">
        <span className="inline-block mr-1.5 px-1.5 py-px rounded border border-sol-texto2">Patrocinado</span>{p.parceiro}
      </span>
      {p.titulo && <strong className="text-[15px] leading-snug break-words line-clamp-2">{p.titulo}</strong>}
      <span className="text-xs text-sol-texto2 break-words">Sua Guia veio de {p.parceiro}</span>
    </>
  );
  const caixa = "flex-1 min-w-0 flex flex-col justify-center gap-0.5 min-h-[52px] text-sol-fundo no-underline";

  return (
    <section data-propaganda={p.id} aria-label={`Patrocinado por ${p.parceiro}`} className="relative flex items-center gap-3 py-3 pl-3 pr-11 rounded-2xl bg-sol-painel border border-sol-borda">
      <span aria-hidden className="flex-none w-[52px] h-[52px] rounded-xl bg-white border border-sol-borda overflow-hidden flex items-center justify-center font-display font-extrabold text-xl text-sol-texto2">
        {imagem
          ? <img src={imagem} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setSemImagem(true)} className="w-full h-full object-contain" />
          : p.parceiro.trim().charAt(0).toUpperCase()}
      </span>
      {link
        ? <a href={link} target="_blank" rel="noopener noreferrer sponsored" data-propaganda-link className={caixa}>{miolo}</a>
        : <div className={caixa}>{miolo}</div>}
      <button type="button" aria-label="Fechar a propaganda" data-propaganda-fechar onClick={fechar} className="absolute top-1 right-1 w-11 h-11 flex items-center justify-center text-sol-texto2">
        <X size={18} aria-hidden />
      </button>
    </section>
  );
}
