// Las cuentas de la app y lo que hizo cada persona.
import { eraseUser, resetPassword, restoreUser, suspendUser } from './acciones.js';
import { get, post as send } from './api.js';
import { data, findPost, findUser, getPetName, getPosts } from './datos.js';
import { renderActions } from './historial.js';
import { renderMessages, renderReports } from './mascotas.js';
import { messageKinds, postStatuses, suspensionReasons } from './textos.js';
import {
  avatar,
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
  notify,
  number,
  photo,
  runButton,
  select,
  table,
} from './ui.js';

const filters = { search: '', status: '', order: 'nuevas', page: 0 };
const statuses = {
  activa: 'Activa',
  suspendida: 'Suspendida',
  'sin-confirmar': 'Correo sin confirmar',
  dueno: 'Maneja el panel',
};
const orders = {
  nuevas: 'Más nuevas primero',
  uso: 'Último uso primero',
  publicaciones: 'Con más publicaciones',
};

const getStatus = (user) =>
  user.suspension
    ? 'suspendida'
    : user.admin
      ? 'dueno'
      : user.confirmed
        ? 'activa'
        : 'sin-confirmar';
const statusBadge = (user) => badge(getStatus(user), statuses[getStatus(user)]);

function findUsers() {
  const items = data.users.filter(
    (user) =>
      (!filters.status || getStatus(user) === filters.status) &&
      matches(filters.search, user.name, user.email),
  );
  // Llegan de la más nueva a la más vieja.
  if (filters.order === 'uso') items.sort((a, b) => (b.seenAt ?? 0) - (a.seenAt ?? 0));
  if (filters.order === 'publicaciones') {
    items.sort((a, b) => getPosts(b.id).length - getPosts(a.id).length);
  }
  return items;
}

const columns = [
  {
    title: 'Persona',
    render: (user) =>
      element(
        'div',
        { className: 'quien' },
        avatar(user),
        element(
          'span',
          {},
          link(`#/usuarios/${user.id}`, user.name || 'Sin nombre'),
          element('span', { className: 'suave', text: user.email }),
        ),
      ),
  },
  { title: 'Estado', render: statusBadge },
  { title: 'Publicaciones', render: (user) => number(getPosts(user.id).length) },
  { title: 'Cuenta creada', className: 'fecha', render: (user) => describeDay(user.createdAt) },
  { title: 'Último uso', className: 'fecha', render: (user) => describeDay(user.seenAt) },
];

export function renderUsers(root) {
  const results = element('div');
  const total = element('p', { className: 'suave' });
  const draw = () => {
    const items = findUsers();
    total.textContent = count(items.length, 'cuenta', 'cuentas');
    results.replaceChildren(
      table({
        columns,
        items,
        getHref: ({ id }) => `#/usuarios/${id}`,
        empty: 'No hay cuentas con esos filtros.',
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
    placeholder: 'Nombre o correo',
    'aria-label': 'Buscar usuarios',
    value: filters.search,
    oninput: () => change('search')(search.value),
  });
  const download = () =>
    downloadTable(
      'usuarios',
      ['Nombre', 'Correo', 'Estado', 'Publicaciones', 'Cuenta creada', 'Último uso'],
      findUsers().map((user) => [
        user.name,
        user.email,
        statuses[getStatus(user)],
        getPosts(user.id).length,
        describeDate(user.createdAt),
        describeDate(user.seenAt),
      ]),
    );
  root.replaceChildren(
    element(
      'div',
      { className: 'cabeza' },
      element('h1', { text: 'Usuarios' }),
      button('Descargar para Excel', download, 'contorno'),
    ),
    element(
      'div',
      { className: 'filtros' },
      search,
      select('Estado', { '': 'Todos los estados', ...statuses }, filters.status, change('status')),
      select('Orden', orders, filters.order, change('order')),
    ),
    total,
    results,
  );
  draw();
}

/** Botones de una cuenta. También salen en su queja. */
export function renderUserButtons(user, refresh) {
  if (user.admin)
    return muted('Esta cuenta maneja el panel: desde aquí no se suspende ni se borra.');
  const run = (action) => () => refresh.run(() => action(user, refresh));
  return element(
    'div',
    { className: 'acciones' },
    user.suspension
      ? button('Reactivar cuenta', run(restoreUser))
      : button('Suspender cuenta', run(suspendUser), 'peligro'),
    button('Cambio de contraseña', run(resetPassword), 'contorno'),
    button('Borrar cuenta', run(eraseUser), 'texto rojo'),
  );
}

function renderNote(id, note, refresh) {
  const text = element('textarea', { value: note, maxLength: 1000, 'aria-label': 'Nota interna' });
  const save = button('Guardar nota', () =>
    refresh.run(async () => {
      await runButton(save, () => send('persona', id, { action: 'nota', note: text.value }));
      notify('Nota guardada.');
    }),
  );
  return card('Nota interna', text, muted('Solo se ve en este panel.'), save);
}

export async function renderUser(root, id, refresh, isCurrent) {
  const user = findUser(id);
  const back = link('#/usuarios', 'Volver a Usuarios');
  if (!user) {
    root.replaceChildren(back, element('h1', { text: 'Esta cuenta ya no existe' }));
    return;
  }
  const detail = await get('persona', { id });
  if (!isCurrent()) return;
  const posts = getPosts(id);
  const { suspension } = user;
  root.replaceChildren(
    back,
    element(
      'div',
      { className: 'cabeza' },
      element(
        'div',
        { className: 'quien' },
        avatar(user),
        element('h1', { text: user.name || 'Sin nombre', tabIndex: -1 }),
        statusBadge(user),
      ),
      renderUserButtons(user, refresh),
    ),
    ...(suspension
      ? [
          element(
            'section',
            { className: 'tarjeta aviso' },
            element('b', { text: `Suspendida: ${suspensionReasons[suspension.reason]}` }),
            muted(
              `Desde: ${describeDate(suspension.createdAt)}. Hasta: ${suspension.until ? describeDate(suspension.until) : 'sin fecha de fin'}`,
            ),
            suspension.message && element('p', { className: 'cita', text: suspension.message }),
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
          `Publicaciones (${posts.length})`,
          posts.length === 0
            ? muted('No ha publicado mascotas.')
            : element(
                'ul',
                { className: 'filas' },
                posts.map((post) =>
                  element(
                    'li',
                    {},
                    element(
                      'a',
                      { href: `#/mascotas/${post.id}` },
                      photo('publicacion', post.id, '', 'mini'),
                      element(
                        'span',
                        { className: 'crece' },
                        element('b', { text: getPetName(post) }),
                        element('span', { className: 'suave', text: describeDate(post.createdAt) }),
                      ),
                      badge(post.status, postStatuses[post.status]),
                    ),
                  ),
                ),
              ),
        ),
        card(
          `Avisos, pistas y reclamos que envió (${detail.messages.length})`,
          renderMessages(
            detail.messages,
            ({ postId }) => {
              const post = findPost(postId);
              return post ? link(`#/mascotas/${postId}`, getPetName(post)) : 'publicación borrada';
            },
            refresh,
          ),
        ),
        card(
          `Mensajes de Escríbenos (${detail.complaints.length})`,
          detail.complaints.length === 0
            ? muted('No te ha escrito.')
            : element(
                'ul',
                { className: 'filas' },
                detail.complaints.map(({ caseId, kind, text, createdAt }) =>
                  element(
                    'li',
                    {},
                    element(
                      'div',
                      { className: 'linea' },
                      link(`#/quejas/${caseId}`, messageKinds[kind]),
                      element('span', { className: 'suave', text: describeDate(createdAt) }),
                    ),
                    element('p', { className: 'cita', text }),
                  ),
                ),
              ),
        ),
      ),
      element(
        'div',
        { className: 'pila' },
        card(
          'Cuenta',
          facts([
            ['Correo', user.email],
            ['Correo confirmado', user.confirmed ? 'Sí' : 'No'],
            ['Cuenta creada', describeDate(user.createdAt)],
            ['Último uso', describeDate(user.seenAt)],
            ['Fichas de mascotas', number(detail.pets)],
            ['Reportes que envió', number(detail.reportsSent)],
          ]),
        ),
        card(`Veces que la reportaron (${detail.reports.length})`, renderReports(detail.reports)),
        renderNote(id, detail.note, refresh),
        card('Lo que has hecho', renderActions(detail.actions)),
      ),
    ),
  );
}
