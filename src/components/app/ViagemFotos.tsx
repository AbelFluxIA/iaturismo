import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { Link } from "react-router-dom";
import { useClientAuth, API_URL } from "@/contexts/ClientAuthContext";
import { reduzirFoto } from "@/components/app/Album";
import { lerExif } from "@/lib/exif";
import { btnPrimario, btnSecundario } from "@/components/app/ui";

// Envia fotos para o álbum de uma viagem que já aconteceu (RA-VIA-06). Cada foto vai com a data em que foi tirada
// (lida no aparelho), para a marca da foto sair com o dia certo.
export async function enviarFotosDaViagem(
  token: string, viagemId: number, arquivos: File[], aoAndar?: (feitas: number, total: number) => void,
): Promise<{ enviadas: number; erros: number; bloqueio: string | null }> {
  let enviadas = 0, erros = 0;
  for (const [i, arquivo] of arquivos.entries()) {
    try {
      const { data } = await lerExif(arquivo); // antes de reduzir: a foto reduzida perde os metadados
      const foto = await reduzirFoto(arquivo);
      const r = await fetch(`${API_URL}/api/app/viagens/foto?viagem=${viagemId}${data ? `&data=${data}` : ""}`, {
        method: "POST", headers: { "Content-Type": foto.type || "image/jpeg", Authorization: `Bearer ${token}` }, body: foto,
      });
      if (r.status === 403 || r.status === 404 || r.status === 409 || r.status === 429) {
        return { enviadas, erros, bloqueio: (await r.json().catch(() => ({}))).error ?? "Não foi possível enviar as fotos desta viagem." };
      }
      if (r.ok) enviadas++; else erros++;
    } catch { erros++; }
    aoAndar?.(i + 1, arquivos.length);
  }
  return { enviadas, erros, bloqueio: null };
}

export function ViagemFotos({ viagemId, aoTerminar, discreto = false, rotulo = "Adicionar fotos desta viagem" }: { viagemId: number; aoTerminar?: () => void; discreto?: boolean; rotulo?: string }) {
  const { token, isDemo, profile } = useClientAuth();
  const entrada = useRef<HTMLInputElement>(null);
  const [progresso, setProgresso] = useState<{ feitas: number; total: number } | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const semGuia = profile ? !profile.hasCompanion : false;

  async function enviar(arquivos: File[]) {
    if (!arquivos.length || !token) return;
    setAviso(null);
    if (isDemo) { setAviso("No modo demonstração as fotos não são enviadas."); return; }
    setProgresso({ feitas: 0, total: arquivos.length });
    const r = await enviarFotosDaViagem(token, viagemId, arquivos.slice(0, 40), (feitas, total) => setProgresso({ feitas, total }));
    setProgresso(null);
    if (r.bloqueio) setAviso(r.bloqueio);
    else if (r.erros) setAviso(`${r.erros} ${r.erros === 1 ? "foto não foi enviada" : "fotos não foram enviadas"}. Confira a internet e tente de novo.`);
    else if (arquivos.length > 40) setAviso("Enviei as 40 primeiras. Mande o resto em seguida.");
    aoTerminar?.();
  }

  if (semGuia) {
    return (
      <p className="m-0 text-[13px] leading-snug text-sol-texto2">
        Guardar fotos no álbum é um recurso da Guia Sol. <Link to="/app/guia" className="font-bold text-sol-mar underline">Conhecer a Guia Sol</Link>
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <input ref={entrada} type="file" accept="image/*" multiple className="hidden" data-viagem-fotos={viagemId}
        onChange={(e) => { const lista = Array.from(e.target.files ?? []); e.target.value = ""; enviar(lista); }} />
      <button type="button" disabled={!!progresso} onClick={() => entrada.current?.click()} className={`${discreto ? btnSecundario : btnPrimario} ${discreto ? "!text-sm" : ""}`}>
        <Camera size={discreto ? 16 : 18} />
        {progresso ? `Enviando ${Math.min(progresso.feitas + 1, progresso.total)} de ${progresso.total}...` : rotulo}
      </button>
      {aviso && <p role="status" className="m-0 text-xs text-sol-texto2">{aviso}</p>}
    </div>
  );
}
