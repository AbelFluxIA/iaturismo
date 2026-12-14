import { ehNativo } from "./nativo";

// Apps baixados da loja (Google Play e App Store): não mostram preço, botão de compra nem Pix (D-393),
// e o pagamento, quando existir, é só o da própria loja (D-403). No navegador nada muda.
// O servidor confirma em ofertas.semCompra (é ele que reconhece o app de loja pelo pedido).
export const semCompraNoApp = (profile?: { ofertas?: { semCompra?: boolean } } | null): boolean =>
  ehNativo || !!profile?.ofertas?.semCompra;
