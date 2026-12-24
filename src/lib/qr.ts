import createQr from 'qrcode-generator';

/**
 * Código QR como un dibujo de SVG de `size` unidades de lado. Con la corrección Q se lee aunque el
 * cartel tenga una cuarta parte del código sucia o rota.
 */
export function getQrPath(text: string): { path: string; size: number } {
  const qr = createQr(0, 'Q');
  qr.addData(text);
  qr.make();
  const size = qr.getModuleCount();
  let path = '';
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      if (!qr.isDark(row, column)) continue;
      const start = column;
      while (column + 1 < size && qr.isDark(row, column + 1)) column++;
      path += `M${start} ${row}h${column - start + 1}v1H${start}z`;
    }
  }
  return { path, size };
}
