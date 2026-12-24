import type { describePublicPost } from '../../functions/public-post.js';

import { colors } from '@/constants/theme';

type PosterParts = {
  /** La foto dentro de un `data:`. */
  photo: string;
  qr: { path: string; size: number };
  /** Letras en base64, o `null` para usar las del teléfono. */
  fonts: { title: string | null; text: string | null };
};

const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escape = (text: string) => text.replace(/[&<>"]/g, (character) => entities[character]);

const getFontFace = (name: string, data: string | null) =>
  data ? `@font-face{font-family:${name};src:url(data:font/ttf;base64,${data})}` : '';

/** BUS-05: cartel de una sola hoja, carta o A4. */
export function renderPoster(
  post: ReturnType<typeof describePublicPost>,
  { photo, qr, fonts }: PosterParts,
): string {
  const [band, ink] = post.found
    ? [colors.verdeProfundo, colors.blanco]
    : [colors.amarillo, colors.tinta];
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Cartel de PawFinders</title>
<style>
${getFontFace('Titulo', fonts.title)}
${getFontFace('Texto', fonts.text)}
@page{margin:10mm}
*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;color:${colors.tinta};font:700 17pt/1.3 Texto,Roboto,Arial,sans-serif}
.cartel{height:250mm;display:flex;flex-direction:column;border:1mm solid ${colors.tinta};overflow:hidden}
.titulo{padding:5mm;background:${band};color:${ink};text-align:center;font:600 58pt/1 Titulo,Roboto,sans-serif;text-transform:uppercase}
.foto{flex:1;min-height:70mm;position:relative}
.foto img{position:absolute;width:100%;height:100%;object-fit:cover}
.datos{padding:7mm;display:flex;gap:7mm;align-items:center}
.textos{flex:1;min-width:0;overflow-wrap:anywhere}
.nombre{margin-bottom:3mm;font:600 42pt/1 Titulo,Roboto,sans-serif}
.pide{margin-top:3mm;color:${colors.verdeProfundo}}
.codigo{flex:none;width:58mm;height:58mm}
.marca{padding:0 7mm 6mm;font:600 18pt Titulo,Roboto,sans-serif;color:${colors.verdeProfundo}}
</style>
</head>
<body>
<div class="cartel">
<div class="titulo">${escape(post.headline)}</div>
<div class="foto"><img src="${photo}" alt=""></div>
<div class="datos">
<div class="textos">
<div class="nombre">${escape(post.title)}</div>
<div>${escape(post.pet)}.</div>
<div>${escape(post.when)}.</div>
${post.area ? `<div>Zona: ${escape(post.area)}.</div>` : ''}
<div class="pide">${escape(post.ask)}</div>
</div>
<svg class="codigo" viewBox="0 0 ${qr.size} ${qr.size}" shape-rendering="crispEdges"><path fill="${colors.tinta}" d="${qr.path}"/></svg>
</div>
<div class="marca">PawFinders</div>
</div>
</body>
</html>`;
}
