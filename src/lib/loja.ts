import { ehNativo } from "./nativo";

// Apps baixados da loja (Google Play e App Store): não mostram preço, botão de compra nem Pix (D-393),
// e o pagamento, quando existir, é só o da própria loja (D-403). No navegador nada muda.
// O servidor confirma em ofertas.semCompra (é ele que reconhece o app de loja pelo pedido).
export const semCompraNoApp = (profile?: { ofertas?: { semCompra?: boolean } } | null): boolean =>
  ehNativo || !!profile?.ofertas?.semCompra;

// Enquanto nada é cobrado (até 31/12/2026), nenhum texto do app diz "grátis" (D-326): no navegador o
// preço que vai valer aparece com a palavra "desconto" (RA-CLU-18 e D-352); nos apps de loja, que não
// mostram preço (D-393), a frase só diz que não há cobrança. depois: o preço normal, ex.: "Guia por R$ 9,90/dia".
const COBRANCA_COMECA = "2027-01-01";
const hojeLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const reaisBR = (v: number) => `R$ ${v.toFixed(2).replace(".", ",")}`;
export function textoSemCobranca(semCompra: boolean, depois?: string): string {
  const antes = hojeLocal() < COBRANCA_COMECA;
  if (semCompra) return antes ? "Sem cobrança até 31/12/2026" : "Sem cobrança";
  return `Hoje com desconto: R$ 0,00${antes && depois ? ` · a partir de 01/01/2027: ${depois}` : ""}`;
}

// D-326: até 31/12/2026 nenhum texto do app diz "grátis". Usado onde o protótipo traz a palavra (código promocional).
export const podeDizerGratis = (): boolean => hojeLocal() >= COBRANCA_COMECA;
