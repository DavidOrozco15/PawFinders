import { describePublicPost } from './public-post.js';

const LOGO =
  '<svg role="img" aria-label="Logo de PawFinders" width="28" height="32" viewBox="40 44 430 496" fill="#19887F"><path fill-rule="evenodd" d="M260 215a138 138 0 0 0-98 235l84 78q14 10 28 0l84-78a138 138 0 0 0-98-235zM260 277a75 75 0 1 1 0 150a75 75 0 1 1 0-150z"/><ellipse cx="91" cy="229" rx="38" ry="54" transform="rotate(-22 91 229)"/><ellipse cx="174" cy="127" rx="43" ry="60" transform="rotate(-10 174 127)"/><ellipse cx="302" cy="114" rx="43" ry="61" transform="rotate(6 302 114)"/><ellipse cx="408" cy="187" rx="42" ry="58" transform="rotate(14 408 187)"/></svg>';

const STYLE = `
@font-face{font-family:Fredoka;font-weight:600;font-display:swap;src:url(/letras/Fredoka_600SemiBold.woff2) format("woff2")}
@font-face{font-family:Nunito;font-weight:600;font-display:swap;src:url(/letras/Nunito_600SemiBold.woff2) format("woff2")}
@font-face{font-family:Nunito;font-weight:800;font-display:swap;src:url(/letras/Nunito_800ExtraBold.woff2) format("woff2")}
*{box-sizing:border-box}
body{margin:0;background:#F1EDE2;color:#12302E;font:600 17px/1.45 Nunito,Roboto,Arial,sans-serif}
main{max-width:480px;margin:0 auto;padding:16px;display:grid;gap:12px}
header{display:flex;align-items:center;gap:10px;font:600 20px Fredoka,Roboto,sans-serif;color:#0E6B64}
h1,h2,p{margin:0;overflow-wrap:anywhere}
h1{font:600 38px/1.08 Fredoka,Roboto,sans-serif}
h2{font:600 23px/1.15 Fredoka,Roboto,sans-serif}
img{display:block;width:100%;aspect-ratio:1;object-fit:cover;border-radius:32px;background:#CFF1EF}
.estado{justify-self:start;padding:6px 14px;border-radius:17px;background:#F2BB16;font-weight:800}
.verde{background:#0E6B64;color:#fff}
.bloque{padding:16px;border-radius:28px;background:#fff;display:grid;gap:6px}
.suave{color:#4A605D;font-size:15px}
.zona{font:600 21px/1.2 Fredoka,Roboto,sans-serif}
.boton{margin-top:6px;min-height:56px;padding:12px 20px;border-radius:28px;display:grid;place-items:center;background:#0E6B64;color:#fff;font-weight:800;text-align:center;text-decoration:none}
.claro{background:#CFF1EF;color:#12302E}
.boton:focus-visible{outline:3px solid #12302E;outline-offset:2px}
`;

const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Los textos los escribe cualquier persona: ninguno puede agregar código a la página. */
const escape = (text) => text.replace(/[&<>"']/g, (character) => entities[character]);

const renderDocument = ({ title, head = '', body }) => `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#F1EDE2">
<title>${escape(title)}</title>
${head}<style>${STYLE}</style>
</head>
<body>
<main>
<header>${LOGO}PawFinders</header>
${body}
</main>
</body>
</html>
`;

/**
 * Página de una publicación activa: foto, zona y cómo avisar.
 * `links.app` abre la app en esta publicación y `links.store` la descarga, si ya está en la tienda.
 */
export function renderPost(post, { url, photoUrl, links }) {
  const text = describePublicPost(post);
  const summary = [`${text.pet}.`, `${text.when}.`, text.area && `Zona: ${text.area}.`]
    .filter(Boolean)
    .join(' ');
  const title = text.found
    ? `Mascota encontrada: ¿${text.pronoun} conoces?`
    : `Se busca a ${text.subject}`;
  const ask = text.found
    ? {
        title: '¿Es tu mascota?',
        text: 'Reclámala desde la app PawFinders. Quien la cuida te pedirá una seña para entregártela.',
      }
    : {
        title: `¿${text.pronoun === 'lo' ? 'Lo' : 'La'} viste o está contigo?`,
        text: 'Avísale a su familia desde la app PawFinders. Los teléfonos no se muestran.',
      };
  const meta = {
    'og:type': 'website',
    'og:site_name': 'PawFinders',
    'og:locale': 'es_CO',
    'og:title': title,
    'og:description': summary,
    'og:url': url,
    'og:image': photoUrl,
    'og:image:alt': text.photoLabel,
  };
  return renderDocument({
    title: `${title} | PawFinders`,
    head: Object.entries(meta)
      .map(([name, content]) => `<meta property="${name}" content="${escape(content)}">\n`)
      .join(''),
    body: `<img src="${escape(photoUrl)}" alt="${escape(text.photoLabel)}">
<p class="estado${text.found ? ' verde' : ''}">${text.found ? 'Encontrada' : 'Se busca'}</p>
<h1>${escape(text.title)}</h1>
<p>${escape(text.pet)}</p>
<section class="bloque">
<p class="suave">${escape(text.when)}${text.area ? ' en esta zona:' : '.'}</p>
${text.area ? `<p class="zona">${escape(text.area)}</p>` : ''}
</section>
<section class="bloque">
<h2>${ask.title}</h2>
<p>${ask.text}</p>
${links.store ? `<a class="boton" href="${escape(links.store)}">Descargar la app</a>` : ''}
<a class="boton${links.store ? ' claro' : ''}" href="${escape(links.app)}">Abrir en la app</a>
${links.store ? '' : '<p class="suave">¿No la tienes? Muy pronto estará en Google Play.</p>'}
</section>`,
  });
}

/** Ya volvió: la página no muestra la foto ni la zona. */
export function renderClosed({ name, returnedBy }) {
  const title =
    returnedBy === 'familia'
      ? 'Ya está con su familia'
      : `${name || 'Esta mascota'} ya está en casa`;
  return renderDocument({
    title: `${title} | PawFinders`,
    body: `<p class="estado verde">En casa</p>
<h1>${escape(title)}</h1>
<p>Esta búsqueda ya terminó. Gracias por estar pendiente.</p>`,
  });
}

export const renderMissing = () =>
  renderDocument({
    title: 'Publicación no encontrada | PawFinders',
    body: `<h1>Esta publicación ya no existe</h1>
<p>Quien la publicó la borró, o el enlace está incompleto.</p>`,
  });

export const renderError = () =>
  renderDocument({
    title: 'Algo falló | PawFinders',
    body: `<h1>No pudimos abrir la publicación</h1>
<p>Espera un momento y vuelve a cargar la página.</p>`,
  });
