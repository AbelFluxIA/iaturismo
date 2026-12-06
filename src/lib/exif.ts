// Lê a data e o lugar em que uma foto foi tirada (metadados Exif do JPEG), sem biblioteca.
// Serve para sugerir a cidade e as datas de uma viagem que já aconteceu (RA-VIA-06, D-365).
// A leitura é feita no aparelho; a foto só sai dele quando a pessoa confirma o envio.
// Fotos sem esses dados (prints, fotos recebidas pelo WhatsApp, HEIC) devolvem vazio.
export interface DadosDaFoto { data?: string; lat?: number; lng?: number }

export async function lerExif(arquivo: Blob): Promise<DadosDaFoto> {
  try {
    const v = new DataView(await arquivo.slice(0, 262144).arrayBuffer());
    if (v.byteLength < 12 || v.getUint16(0) !== 0xffd8) return {};
    let p = 2;
    while (p + 4 <= v.byteLength) {
      if (v.getUint8(p) !== 0xff) return {};
      const marca = v.getUint8(p + 1);
      const tamanho = v.getUint16(p + 2);
      // APP1 que começa com "Exif\0\0"
      if (marca === 0xe1 && p + 10 <= v.byteLength && v.getUint32(p + 4) === 0x45786966 && v.getUint16(p + 8) === 0) return lerTiff(v, p + 10, Math.min(v.byteLength, p + 2 + tamanho));
      if (marca === 0xda || tamanho < 2) return {}; // começou a imagem: não há mais metadados
      p += 2 + tamanho;
    }
  } catch { /* arquivo fora do padrão: segue sem sugestão */ }
  return {};
}

function lerTiff(v: DataView, base: number, fim: number): DadosDaFoto {
  if (base + 8 > fim) return {};
  const le = v.getUint16(base) === 0x4949;
  const u16 = (o: number) => v.getUint16(o, le);
  const u32 = (o: number) => v.getUint32(o, le);
  const dentro = (o: number, n: number) => o >= base && o + n <= fim;
  // Entradas de um diretório: etiqueta → [tipo, quantidade, posição do valor]
  const diretorio = (pos: number) => {
    const e = new Map<number, [number, number, number]>();
    if (!dentro(pos, 2)) return e;
    const n = Math.min(u16(pos), 200);
    for (let i = 0; i < n; i++) {
      const o = pos + 2 + i * 12;
      if (!dentro(o, 12)) break;
      const tipo = u16(o + 2), qtd = u32(o + 4);
      const bytes = ([0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8][tipo] ?? 0) * qtd;
      e.set(u16(o), [tipo, qtd, bytes <= 4 ? o + 8 : base + u32(o + 8)]);
    }
    return e;
  };
  const texto = (x?: [number, number, number]) => {
    if (!x || x[0] !== 2 || x[1] > 64 || !dentro(x[2], x[1])) return "";
    let s = "";
    for (let i = 0; i < x[1]; i++) { const c = v.getUint8(x[2] + i); if (!c) break; s += String.fromCharCode(c); }
    return s;
  };
  // Três frações (graus, minutos, segundos) → graus decimais
  const graus = (x?: [number, number, number]) => {
    if (!x || x[0] !== 5 || x[1] !== 3 || !dentro(x[2], 24)) return null;
    let g = 0;
    for (let i = 0; i < 3; i++) { const den = u32(x[2] + i * 8 + 4); if (!den) return null; g += u32(x[2] + i * 8) / den / 60 ** i; }
    return g;
  };

  const r: DadosDaFoto = {};
  const ifd0 = diretorio(base + u32(base + 4));
  const exif = ifd0.get(0x8769);
  const sub = exif && dentro(exif[2], 4) ? diretorio(base + u32(exif[2])) : new Map<number, [number, number, number]>();
  // DateTimeOriginal ("2025:07:11 14:03:22"); sem ele, a data de gravação do arquivo
  const m = (texto(sub.get(0x9003)) || texto(sub.get(0x9004)) || texto(ifd0.get(0x0132))).match(/^(\d{4}):(\d{2}):(\d{2})/);
  if (m && Number(m[1]) >= 1990 && Number(m[2]) >= 1 && Number(m[2]) <= 12 && Number(m[3]) >= 1 && Number(m[3]) <= 31) r.data = `${m[1]}-${m[2]}-${m[3]}`;

  const gpsPtr = ifd0.get(0x8825);
  if (gpsPtr && dentro(gpsPtr[2], 4)) {
    const gps = diretorio(base + u32(gpsPtr[2]));
    const lat = graus(gps.get(2)), lng = graus(gps.get(4));
    if (lat !== null && lng !== null && lat <= 90 && lng <= 180 && (lat !== 0 || lng !== 0)) {
      r.lat = texto(gps.get(1)).toUpperCase() === "S" ? -lat : lat;
      r.lng = texto(gps.get(3)).toUpperCase() === "W" ? -lng : lng;
    }
  }
  return r;
}

// Resumo de várias fotos: primeiro e último dia e o ponto da primeira foto com lugar
export async function resumoDasFotos(arquivos: Blob[]): Promise<{ de?: string; ate?: string; ponto?: { lat: number; lng: number }; datas: (string | undefined)[] }> {
  const dados = await Promise.all(arquivos.map(lerExif));
  const dias = dados.map((d) => d.data).filter((d): d is string => !!d).sort();
  const comLugar = dados.find((d) => d.lat !== undefined && d.lng !== undefined);
  return { de: dias[0], ate: dias[dias.length - 1], ponto: comLugar ? { lat: comLugar.lat!, lng: comLugar.lng! } : undefined, datas: dados.map((d) => d.data) };
}
