// Todo lo que se hizo desde el panel.
import { get } from './api.js';
import { findAnnouncement, findPost, findUser, getPetName } from './datos.js';
import { actions, caseStatuses, removalNames, suspensionReasons } from './textos.js';
import { describeDate, element, link, muted, select, table } from './ui.js';

const filters = { action: '', page: 0 };
const aboutUsers = ['suspender', 'reactivar', 'borrar-cuenta', 'nota'];
const aboutAnnouncements = ['anunciar', 'corregir-anuncio', 'borrar-anuncio'];

function describe({ action, reason, days, to, replied }) {
  if (action === 'caso') return `Quedó: ${caseStatuses[to]}${replied ? '. Respondiste' : ''}`;
  if (action === 'retirar') return removalNames[reason];
  if (action === 'suspender') {
    return `${suspensionReasons[reason]}, ${days ? `${days} días` : 'sin fecha de fin'}`;
  }
  return '';
}

/** Sobre qué fue. Lo que ya se borró no guarda su nombre. */
function renderTarget({ action, target }) {
  if (action === 'caso') return link(`#/quejas/${target}`, 'Ver caso');
  const [found, href, name] = aboutUsers.includes(action)
    ? [findUser(target), 'usuarios', (user) => user.name || user.email]
    : aboutAnnouncements.includes(action)
      ? [findAnnouncement(target), 'anuncios', ({ title }) => title]
      : [findPost(target), 'mascotas', getPetName];
  return found ? link(`#/${href}/${target}`, name(found)) : 'Ya no existe';
}

/** Lista corta, para el detalle de una publicación o una cuenta. */
export const renderActions = (items) =>
  items.length === 0
    ? muted('Nada todavía.')
    : element(
        'ul',
        { className: 'filas' },
        items.map((item) =>
          element(
            'li',
            {},
            element(
              'div',
              { className: 'linea' },
              element('b', { text: actions[item.action] }),
              element('span', { className: 'suave', text: describeDate(item.createdAt) }),
            ),
            describe(item) && element('span', { className: 'suave', text: describe(item) }),
          ),
        ),
      );

const columns = [
  { title: 'Qué hiciste', render: (item) => element('b', { text: actions[item.action] }) },
  { title: 'Sobre', render: renderTarget },
  { title: 'Detalle', render: describe },
  { title: 'Fecha', className: 'fecha', render: ({ createdAt }) => describeDate(createdAt) },
];

export async function renderHistory(root, isCurrent) {
  const { actions: items } = await get('historial');
  if (!isCurrent()) return;
  const results = element('div');
  const draw = () =>
    results.replaceChildren(
      table({
        columns,
        items: items.filter(({ action }) => !filters.action || action === filters.action),
        empty: items.length ? 'No hay acciones de ese tipo.' : 'Todavía no has hecho cambios.',
        page: filters.page,
        onPage: (page) => {
          filters.page = page;
          draw();
          root.scrollTop = 0;
        },
      }),
    );
  root.replaceChildren(
    element('h1', { text: 'Historial' }),
    muted('Queda anotado cada cambio que haces desde el panel. Nadie lo puede borrar desde aquí.'),
    element(
      'div',
      { className: 'filtros' },
      select('Acción', { '': 'Todas las acciones', ...actions }, filters.action, (value) => {
        filters.action = value;
        filters.page = 0;
        draw();
      }),
    ),
    results,
  );
  draw();
}
