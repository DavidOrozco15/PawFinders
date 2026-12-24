// Todas las publicaciones y el caso completo de cada una.
import { closePost, eraseMessage, erasePost, removePost, restorePost } from './acciones.js';
import { get } from './api.js';
import { data, findUser, getPetName, getUserName } from './datos.js';
import { mapLink } from './mapa.js';
import {
  claimAnswers,
  NO_CITY,
  postStatuses,
  removalNames,
  reportKinds,
  reportReasons,
  returns,
  species,
} from './textos.js';
import {
  badge,
  button,
  card,
  count,
  describeDate,
  describeDay,
  downloadTable,
  element,
  facts,
  link,
  matches,
  muted,
  extraPhotos,
  photo,
  select,
  table,
} from './ui.js';
import { renderActions } from './historial.js';

const filters = { search: '', status: '', species: '', city: '', page: 0 };

const findPosts = () =>
  data.posts.filter(
    (post) =>
      (!filters.status || post.status === filters.status) &&
      (!filters.species || post.species === filters.species) &&
      (!filters.city || (post.city || NO_CITY) === filters.city) &&
      matches(
        filters.search,
        post.name,
        post.breed,
        post.color,
        post.place,
        post.city,
        getUserName(post.ownerId),
        findUser(post.ownerId)?.email,
      ),
  );

/** El estado, y si su dueño dejó de responder. */
const renderStatus = (post) =>
  badge(post.status, `${postStatuses[post.status]}${post.offMap ? ', fuera del mapa' : ''}`);

const columns = [
  {
    title: 'Mascota',
    render: (post) =>
      element(
        'div',
        { className: 'quien' },
        photo('publicacion', post.id, '', 'mini'),
        element(
          'span',
          {},
          link(`#/mascotas/${post.id}`, getPetName(post)),
          element('span', {
            className: 'suave',
            text: [species[post.species], post.breed, post.color].filter(Boolean).join(', '),
          }),
        ),
      ),
  },
  { title: 'Estado', render: renderStatus },
  { title: 'Lugar', render: (post) => post.place || post.city || 'Ya no se guarda' },
  { title: 'Publicó', render: (post) => getUserName(post.ownerId) },
  { title: 'Fecha', className: 'fecha', render: (post) => describeDay(post.createdAt) },
];

export function renderPosts(root) {
  const results = element('div');
  const total = element('p', { className: 'suave' });
  const draw = () => {
    const items = findPosts();
    total.textContent = count(items.length, 'publicación', 'publicaciones');
    results.replaceChildren(
      table({
        columns,
        items,
        getHref: ({ id }) => `#/mascotas/${id}`,
        empty: data.posts.length ? 'No hay publicaciones con esos filtros.' : 'Nadie ha publicado.',
        page: filters.page,
        onPage: (page) => {
          filters.page = page;
          draw();
          root.scrollTop = 0;
        },
      }),
    );
  };
  const change = (key) => (value) => {
    filters[key] = value;
    filters.page = 0;
    draw();
  };
  const search = element('input', {
    type: 'search',
    placeholder: 'Nombre, raza, color, barrio o dueño',
    'aria-label': 'Buscar mascotas',
    value: filters.search,
    oninput: () => change('search')(search.value),
  });
  const cities = [...new Set(data.posts.map(({ city }) => city || NO_CITY))].sort();
  const download = () =>
    downloadTable(
      'mascotas',
      ['Nombre', 'Especie', 'Raza', 'Color', 'Estado', 'Municipio', 'Publicada', 'Cerrada'],
      findPosts().map((post) => [
        getPetName(post),
        species[post.species],
        post.breed,
        post.color,
        postStatuses[post.status],
        post.city || NO_CITY,
        describeDate(post.createdAt),
        post.closedAt ? describeDate(post.closedAt) : '',
      ]),
    );
  root.replaceChildren(
    element(
      'div',
      { className: 'cabeza' },
      element('h1', { text: 'Mascotas' }),
      button('Descargar para Excel', download, 'contorno'),
    ),
    element(
      'div',
      { className: 'filtros' },
      search,
      select(
        'Estado',
        { '': 'Todos los estados', ...postStatuses },
        filters.status,
        change('status'),
      ),
      select(
        'Especie',
        { '': 'Todas las especies', ...species },
        filters.species,
        change('species'),
      ),
      select(
        'Zona',
        { '': 'Todas las zonas', ...Object.fromEntries(cities.map((city) => [city, city])) },
        filters.city,
        change('city'),
      ),
    ),
    total,
    results,
  );
  draw();
}

/** Avisos, pistas y reclamos, sin teléfonos ni señas. `getTitle` dice de quién o de qué son. */
export function renderMessages(messages, getTitle, refresh) {
  if (messages.length === 0) return muted('No hay mensajes guardados.');
  return element(
    'ul',
    { className: 'filas' },
    messages.map((message) =>
      element(
        'li',
        { className: 'mensaje-fila' },
        message.hasPhoto && photo(message.kind, message.id, 'Foto que envió', 'mini grande'),
        element(
          'div',
          { className: 'crece' },
          element(
            'div',
            { className: 'linea' },
            element('b', {}, `${reportKinds[message.kind]}: `, getTitle(message)),
            element('span', { className: 'suave', text: describeDate(message.createdAt) }),
          ),
          message.place && element('span', { text: message.place }),
          message.note && element('p', { className: 'cita', text: message.note }),
          element('span', {
            className: 'suave',
            text: [
              message.openedAt ? 'Ya lo abrieron' : 'Sin abrir',
              message.shared && 'compartieron un teléfono',
              message.answer && claimAnswers[message.answer],
            ]
              .filter(Boolean)
              .join('. '),
          }),
        ),
        button('Borrar', () => refresh.run(() => eraseMessage(message, refresh)), 'texto rojo'),
      ),
    ),
  );
}

/** Reportes de abuso, con enlace a su caso. */
export const renderReports = (reports) =>
  reports.length === 0
    ? muted('Nadie lo ha reportado.')
    : element(
        'ul',
        { className: 'filas' },
        reports.map(({ caseId, kind, reason, createdAt }) =>
          element(
            'li',
            { className: 'linea' },
            link(`#/quejas/${caseId}`, `${reportKinds[kind]}: ${reportReasons[reason]}`),
            element('span', { className: 'suave', text: describeDate(createdAt) }),
          ),
        ),
      );

/** Botones de una publicación. También salen en su queja. */
export function renderPostButtons(post, refresh) {
  const run = (action) => () => refresh.run(() => action(post, refresh));
  const active = ['perdida', 'encontrada'].includes(post.status);
  return element(
    'div',
    { className: 'acciones' },
    post.status === 'retirada'
      ? button('Restaurar publicación', run(restorePost))
      : button('Retirar publicación', run(removePost), 'peligro'),
    active && button('Ya está en casa', run(closePost), 'contorno'),
    button('Borrar para siempre', run(erasePost), 'texto rojo'),
  );
}

export async function renderPost(root, id, refresh, isCurrent) {
  const post = await get('publicacion', { id });
  if (!isCurrent()) return;
  const owner = findUser(post.ownerId);
  const visible = post.status !== 'retirada';
  root.replaceChildren(
    link('#/mascotas', 'Volver a Mascotas'),
    element(
      'div',
      { className: 'cabeza' },
      element(
        'div',
        { className: 'linea' },
        element('h1', { text: getPetName(post), tabIndex: -1 }),
        renderStatus(post),
      ),
      renderPostButtons(post, refresh),
    ),
    ...(post.removal
      ? [
          element(
            'section',
            { className: 'tarjeta aviso' },
            element('b', { text: `Retirada: ${removalNames[post.removal.reason]}` }),
            muted(`Solo la ve su dueño. Fecha: ${describeDate(post.removal.at)}`),
            post.removal.message && element('p', { className: 'cita', text: post.removal.message }),
          ),
        ]
      : []),
    element(
      'div',
      { className: 'dos detalle-mascota' },
      element(
        'div',
        { className: 'pila' },
        card(
          'Publicación',
          element(
            'div',
            { className: 'reportado con-foto' },
            photo('publicacion', post.id, `Foto de ${getPetName(post)}`),
            facts([
              ['Especie', species[post.species]],
              ['Raza', post.breed],
              ['Color', post.color],
              ['Sexo', post.sex && post.sex[0].toUpperCase() + post.sex.slice(1)],
              ['Lugar', post.place || post.city || 'Ya no se guarda'],
              ['Mapa', mapLink(post)],
              ['Fecha', describeDate(post.lostAt)],
              ['Publicada', describeDate(post.createdAt)],
              ['Volvió a casa', post.closedAt && describeDate(post.closedAt)],
              ['Cómo volvió', returns[post.returnedBy]],
              ['Avisa hasta', post.alertKm && `${post.alertKm} km`],
            ]),
          ),
          extraPhotos(post.id, post.extraPhotos),
          post.description && element('p', { className: 'cita', text: post.description }),
          visible &&
            element('a', {
              href: `/p/${post.id}`,
              target: '_blank',
              rel: 'noopener',
              text: 'Abrir su página pública',
            }),
        ),
        card(
          `Avisos, pistas y reclamos (${post.messages.length})`,
          renderMessages(
            post.messages,
            ({ personId, person }) =>
              findUser(personId)
                ? link(`#/usuarios/${personId}`, person || getUserName(personId))
                : person || 'Sin cuenta',
            refresh,
          ),
        ),
      ),
      element(
        'div',
        { className: 'pila' },
        card(
          'Quien la publicó',
          owner
            ? facts([
                ['Nombre', link(`#/usuarios/${owner.id}`, owner.name || 'Sin nombre')],
                ['Correo', owner.email],
                ['Estado', owner.suspension && badge('retirada', 'Suspendida')],
              ])
            : muted('Es de prueba o ya no tiene cuenta.'),
        ),
        card(`Reportes de abuso (${post.reports.length})`, renderReports(post.reports)),
        card('Lo que has hecho', renderActions(post.actions)),
      ),
    ),
  );
}
