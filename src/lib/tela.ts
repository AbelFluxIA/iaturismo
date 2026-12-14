import { useEffect, useState } from "react";

// A janela tem pelo menos esta largura? Acompanha o redimensionamento, sem recarregar a tela (RA-NAV-08h).
export function useLarguraMinima(px: number): boolean {
  const consulta = `(min-width: ${px}px)`;
  const [vale, setVale] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.(consulta).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(consulta);
    if (!mq) return;
    const ouvir = () => setVale(mq.matches);
    ouvir();
    mq.addEventListener("change", ouvir);
    return () => mq.removeEventListener("change", ouvir);
  }, [consulta]);
  return vale;
}
