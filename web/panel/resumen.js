// Cifras de la app y lo que está por atender.
import { data, getPending, getPetName, getUserName, isOnMap } from './datos.js';
import { barChart, timeChart } from './graficas.js';
import { messageKinds, NO_CITY, postStatuses, reportKinds, returns, species } from './textos.js';
import {
  badge,
  card,
  describeDate,
  element,
  icon,
  link,
  muted,
  number,
  photo,
  select,
} from './ui.js';

const DAY = 24 * 60 * 60 * 1000;
/** Colombia no cambia de hora: el día empieza a las 5:00 UTC. */
const OFFSET = 5 * 60 * 60 * 1000;
const getDay = (time) => Math.floor((time - OFFSET) / DAY);

const periods = { 7: 'Últimos 7 días', 30: 'Últimos 30 días', 90: 'Últimos 90 días' };
const filters = { days: '30', city: '' };

const shortDay = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
});

function tile(name, value, detail, href) {
  return element(
    'a',
    { className: 'dato', href },
    element('span', { text: name }),
    element('strong', { text: value }),
    element('span', { className: 'suave', text: detail }),
  );
}

/** "Lo normal es 3 días", con la mitad de los casos por debajo. */
function describeWait(posts) {
  const waits = posts.map(({ createdAt, closedAt }) => closedAt - createdAt).sort((a, b) => a - b);
  if (waits.length === 0) return 'Todavía no hay reencuentros';
  const middle = waits[Math.floor(waits.length / 2)] / DAY;
  if (middle < 1) return 'Lo normal es menos de 1 día';
  const rounded = Math.round(middle);
  return `Lo normal es ${rounded} ${rounded === 1 ? 'día' : 'días'}`;
}

const tally = (items, names, getKey) =>
  Object.entries(names).map(([key, name]) => [
    name,
    items.filter((item) => getKey(item) === key).length,
  ]);

export function renderSummary(root) {
  const days = Number(filters.days);
  const today = getDay(Date.now());
  const first = today - days + 1;
  const isRecent = (time) => time !== null && getDay(time) >= first;
  // Lo retirado no cuenta: casi siempre era falso.
  const posts = data.posts.filter(
    ({ status, city }) =>
      status !== 'retirada' && (!filters.city || (city || NO_CITY) === filters.city),
  );
  const active = (status) => posts.filter((post) => post.status === status && isOnMap(post)).length;
  const created = posts.filter(({ createdAt }) => isRecent(createdAt));
  const home = posts.filter(({ closedAt }) => isRecent(closedAt));
  const closed = posts.filter(({ closedAt }) => closedAt);
  const newUsers = data.users.filter(({ createdAt }) => isRecent(createdAt));
  const pending = getPending();
  const period = periods[days].toLowerCase();

  // Con 90 días, un punto por semana.
  const size = days > 31 ? 7 : 1;
  const starts = Array.from({ length: Math.ceil(days / size) }, (_, index) => first + index * size);
  const group = (times) =>
    starts.map(
      (start) =>
        times.filter((time) => getDay(time) >= start && getDay(time) < start + size).length,
    );
  const labels = starts.map((start) => shortDay.format(start * DAY));
  const each = size === 7 ? 'por semana' : 'por día';

  const cities = [...new Set(data.posts.map(({ city }) => city || NO_CITY))].sort();
  const rerender = (key) => (value) => {
    filters[key] = value;
    renderSummary(root);
  };

  const recent = [
    ...data.posts.map((post) => ({
      time: post.closedAt ?? post.createdAt,
      href: `#/mascotas/${post.id}`,
      picture: photo('publicacion', post.id, '', 'mini'),
      title: getPetName(post),
      detail: post.closedAt ? 'Volvió a casa' : `La publicó ${getUserName(post.ownerId)}`,
      state: badge(post.status, postStatuses[post.status]),
    })),
    ...data.users.map((user) => ({
      time: user.createdAt,
      href: `#/usuarios/${user.id}`,
      picture: element('span', { className: 'mini' }, icon('usuarios')),
      title: user.name || user.email,
      detail: 'Creó su cuenta',
    })),
  ]
    .sort((a, b) => b.time - a.time)
    .slice(0, 7);

  root.replaceChildren(
    element(
      'div',
      { className: 'cabeza' },
      element('h1', { text: 'Resumen' }),
      element(
        'div',
        { className: 'filtros' },
        select('Periodo', periods, filters.days, rerender('days')),
        select(
          'Zona',
          { '': 'Todas las zonas', ...Object.fromEntries(cities.map((city) => [city, city])) },
          filters.city,
          rerender('city'),
        ),
      ),
    ),
    element(
      'div',
      { className: 'datos' },
      tile('Perdidas ahora', number(active('perdida')), 'Siguen buscándolas', '#/mapa'),
      tile('Encontradas ahora', number(active('encontrada')), 'Buscan a su familia', '#/mapa'),
      tile('Volvieron a casa', number(home.length), describeWait(closed), '#/mascotas'),
      tile(
        'Cuentas',
        number(data.users.length),
        `${number(newUsers.length)} nuevas, ${period}`,
        '#/usuarios',
      ),
      tile(
        'Quejas sin atender',
        number(pending.length),
        pending.length ? 'Te están esperando' : 'Estás al día',
        '#/quejas',
      ),
    ),
    element(
      'div',
      { className: 'dos' },
      timeChart(`Mascotas ${each}`, labels, [
        {
          name: 'Perdidas nuevas',
          className: 'serie-perdidas',
          values: group(
            created
              .filter(
                ({ status, returnedBy }) => status !== 'encontrada' && returnedBy !== 'familia',
              )
              .map(({ createdAt }) => createdAt),
          ),
        },
        {
          name: 'Volvieron a casa',
          className: 'serie-casa',
          values: group(home.map(({ closedAt }) => closedAt)),
        },
      ]),
      timeChart(`Cuentas nuevas ${each}, en todas las zonas`, labels, [
        {
          name: 'Cuentas nuevas',
          className: 'serie-cuentas',
          values: group(newUsers.map(({ createdAt }) => createdAt)),
        },
      ]),
    ),
    element(
      'div',
      { className: 'tres' },
      barChart(
        `Publicaciones por zona, ${period}`,
        cities.map((city) => [
          city,
          created.filter((post) => (post.city || NO_CITY) === city).length,
        ]),
        'No hay publicaciones en este periodo.',
      ),
      barChart(
        `Por especie, ${period}`,
        tally(created, species, (post) => post.species),
        'No hay publicaciones en este periodo.',
      ),
      barChart(
        `Cómo volvieron, ${period}`,
        tally(home, { ...returns, null: 'No lo dijeron' }, ({ returnedBy }) => String(returnedBy)),
        'No hay reencuentros en este periodo.',
      ),
    ),
    element(
      'div',
      { className: 'dos' },
      card(
        'Por atender',
        pending.length === 0
          ? muted('No hay quejas ni reportes nuevos.')
          : element(
              'ul',
              { className: 'filas' },
              pending.slice(0, 6).map((item) =>
                element(
                  'li',
                  {},
                  element(
                    'a',
                    { href: `#/quejas/${item.id}` },
                    element(
                      'span',
                      { className: 'crece' },
                      element('b', {
                        text:
                          item.type === 'mensaje'
                            ? messageKinds[item.kind]
                            : `Reporte de ${reportKinds[item.kind].toLowerCase()}`,
                      }),
                      element('span', { className: 'suave', text: describeDate(item.lastAt) }),
                    ),
                    icon('flecha'),
                  ),
                ),
              ),
            ),
        pending.length > 6 && link('#/quejas', `Ver las ${number(pending.length)}`),
      ),
      card(
        'Lo más reciente',
        recent.length === 0
          ? muted('Todavía no hay movimiento.')
          : element(
              'ul',
              { className: 'filas' },
              recent.map(({ href, picture, title, detail, time, state }) =>
                element(
                  'li',
                  {},
                  element(
                    'a',
                    { href },
                    picture,
                    element(
                      'span',
                      { className: 'crece' },
                      element('b', { text: title }),
                      element('span', {
                        className: 'suave',
                        text: `${detail}, ${describeDate(time)}`,
                      }),
                    ),
                    state,
                  ),
                ),
              ),
            ),
      ),
    ),
    element('p', {
      className: 'suave',
      text: `En total la gente ha enviado ${number(data.totals.notices)} avisos, ${number(data.totals.sightings)} pistas y ${number(data.totals.claims)} reclamos que siguen guardados. Las cifras no cuentan las publicaciones retiradas.`,
    }),
  );
}
