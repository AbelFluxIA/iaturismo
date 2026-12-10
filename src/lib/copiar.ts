import { ehNativo } from "@/lib/nativo";

// Copia um texto para a área de transferência e diz se conseguiu.
// Dentro dos apps de loja, o jeito novo do navegador (navigator.clipboard) pode ser recusado
// ("Write permission denied"); por isso lá o jeito antigo vem primeiro. Nunca lança erro.
function copiarPeloJeitoAntigo(texto: string): boolean {
  try {
    const campo = document.createElement("textarea");
    campo.value = texto;
    campo.setAttribute("readonly", "");
    campo.style.position = "fixed";
    campo.style.top = "0";
    campo.style.left = "0";
    campo.style.opacity = "0";
    campo.style.fontSize = "16px"; // evita o zoom do iPhone ao focar
    document.body.appendChild(campo);
    campo.focus();
    campo.select();
    campo.setSelectionRange(0, texto.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(campo);
    return ok;
  } catch {
    return false;
  }
}

async function copiarPeloJeitoNovo(texto: string): Promise<boolean> {
  try {
    if (!navigator.clipboard?.writeText) return false;
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}

export async function copiarTexto(texto: string): Promise<boolean> {
  if (ehNativo) return copiarPeloJeitoAntigo(texto) || (await copiarPeloJeitoNovo(texto));
  return (await copiarPeloJeitoNovo(texto)) || copiarPeloJeitoAntigo(texto);
}
