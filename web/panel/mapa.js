// Mapa con las mascotas activas. Usa los mapas libres de OpenStreetMap: no piden clave ni tarjeta.
import { data, getPetName, getUserName } from './datos.js';
import { postStatuses, species } from './textos.js';
import {
  badge,
  button,
  count,
  describeDate,
  element,
  facts,
  link,
  matches,
  muted,
  photo,
  select,
} from './ui.js';

const { L } = window;
const BUCARAMANGA = [7.1193, -73.1227];
const filters = { status: '', species: '', days: '', search: '' };
const ages = { '': 'Toda fecha', 1: 'Hoy', 7: 'Esta semana', 30: 'Este mes' };
/** Dónde quedó el mapa, para volver al mismo lugar. */
let view = null;
let openId = null;

/** `focusId` es la mascota que se abre al llegar. */
export function renderMap(root, focusId) {
  if (focusId) openId = focusId;
  const list = element('div', { className: 'mapa-lista' });
  const canvas = element('div', { className: 'mapa' });
  const total = element('p', { className: 'suave' });
  const search = element('input', {
    type: 'search',
    placeholder: 'Nombre, barrio o color',
    'aria-label': 'Buscar en el mapa',
    value: filters.search,
    oninput: () => {
      filters.search = search.value;
      draw();
    },
  });
  const pick = (label, key, options) =>
    select(label, options, filters[key], (value) => {
      filters[key] = value;
      draw();
    });

  root.replaceChildren(
    element(
      'div',
      { className: 'con-mapa' },
      element(
        'div',
        { className: 'mapa-panel' },
        element('h1', { text: 'Mapa' }),
        search,
        element(
          'div',
          { className: 'filtros' },
          pick('Estado', 'status', {
            '': 'Perdidas y encontradas',
            perdida: 'Solo perdidas',
            encontrada: 'Solo encontradas',
          }),
          pick('Especie', 'species', { '': 'Especies', ...species }),
          pick('Fecha', 'days', ages),
        ),
        total,
        list,
      ),
      canvas,
    ),
  );

  const map = L.map(canvas, { zoomControl: false }).setView(
    view?.center ?? BUCARAMANGA,
    view?.zoom ?? 13,
  );
  L.control
    .zoom({ position: 'topright', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' })
    .addTo(map);
  map.attributionControl.setPrefix('Leaflet');
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    // OpenStreetMap pide saber qué página usa sus mapas. No recibe la dirección completa.
    referrerPolicy: 'strict-origin-when-cross-origin',
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
  }).addTo(map);
  map.on('moveend', () => {
    view = { center: map.getCenter(), zoom: map.getZoom() };
  });

  const markers = new Map();
  const layer = L.layerGroup().addTo(map);

  const openPost = (post, move) => {
    openId = post?.id ?? null;
    if (post && move) map.setView(post.point, Math.max(map.getZoom(), 16));
    draw();
  };

  const renderOpen = (post) => [
    button('Volver a la lista', () => openPost(null), 'texto'),
    element(
      'article',
      { className: 'tarjeta' },
      photo('publicacion', post.id, `Foto de ${getPetName(post)}`, 'foto ancha'),
      element(
        'div',
        { className: 'cabeza' },
        element('h2', { text: getPetName(post) }),
        badge(post.status, postStatuses[post.status]),
      ),
      facts([
        ['Lugar', post.place || post.city],
        ['Raza y color', [post.breed, post.color].filter(Boolean).join(', ')],
        [post.status === 'encontrada' ? 'Apareció' : 'Se perdió', describeDate(post.lostAt)],
        ['Publicó', getUserName(post.ownerId)],
      ]),
      element('a', {
        className: 'boton',
        href: `#/mascotas/${post.id}`,
        text: 'Ver todo el caso',
      }),
    ),
  ];

  const renderItem = (post) =>
    element(
      'button',
      { type: 'button', className: 'caso con-foto', onclick: () => openPost(post, true) },
      photo('publicacion', post.id, '', 'mini'),
      element(
        'span',
        { className: 'crece' },
        element('b', { text: getPetName(post) }),
        element('span', {
          className: 'suave corta',
          text: post.place || post.city || 'Sin nombre del lugar',
        }),
      ),
      badge(post.status, postStatuses[post.status]),
    );

  function draw() {
    const since = filters.days ? Date.now() - Number(filters.days) * 24 * 60 * 60 * 1000 : 0;
    const shown = data.posts.filter(
      (post) =>
        post.point &&
        ['perdida', 'encontrada'].includes(post.status) &&
        (!filters.status || post.status === filters.status) &&
        (!filters.species || post.species === filters.species) &&
        post.createdAt >= since &&
        matches(filters.search, post.name, post.breed, post.color, post.place, post.city),
    );
    layer.clearLayers();
    markers.clear();
    for (const post of shown) {
      const name = `${getPetName(post)}, ${postStatuses[post.status].toLowerCase()}`;
      const marker = L.marker(post.point, {
        title: name,
        alt: name,
        zIndexOffset: post.id === openId ? 1000 : 0,
        icon: L.divIcon({
          className: `pin ${post.status}${post.id === openId ? ' abierto' : ''}`,
          iconSize: [26, 26],
        }),
      });
      marker.on('click', () => openPost(post)).addTo(layer);
      markers.set(post.id, marker);
    }
    const open = shown.find(({ id }) => id === openId);
    total.textContent = count(shown.length, 'mascota activa', 'mascotas activas');
    list.replaceChildren(
      ...(open
        ? renderOpen(open)
        : shown.length
          ? shown.map(renderItem)
          : [muted('No hay mascotas activas con esos filtros.')]),
    );
    return shown;
  }

  const shown = draw();
  const focused = shown.find(({ id }) => id === focusId);
  if (focused) map.setView(focused.point, 16);
  else if (!view && shown.length) {
    map.fitBounds(L.latLngBounds(shown.map(({ point }) => point)), {
      padding: [40, 40],
      maxZoom: 15,
    });
  }
  /** Al salir de la sección. */
  return () => map.remove();
}

export const mapLink = (post) => post.point && link(`#/mapa/${post.id}`, 'Ver en el mapa');
