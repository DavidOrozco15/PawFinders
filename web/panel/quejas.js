// Bandeja con los reportes de abuso y los mensajes de "Escríbenos".
import { get, post as send } from './api.js';
import { data, findPost, findUser } from './datos.js';
import { renderPostButtons } from './mascotas.js';
import { caseStatuses, messageKinds, postStatuses, reportKinds, reportReasons } from './textos.js';
import {
  badge,
  card,
  choices,
  count,
  describeDate,
  element,
  facts,
  field,
  link,
  muted,
  notify,
  number,
  photo,
  runButton,
  select,
} from './ui.js';
import { renderUserButtons } from './usuarios.js';

const MAX_TEXT = 1000;
const filters = { status: 'nuevo', type: '' };

const getName = (name) => name || 'alguien sin nombre';

function renderItem(item, openId) {
  const isMessage = item.type === 'mensaje';
  return element(
    'li',
    {},
    element(
      'a',
      {
        className: 'caso',
        href: `#/quejas/${item.id}`,
        ...(item.id === openId && { 'aria-current': 'true' }),
      },
      element(
        'span',
        { className: 'linea' },
        badge(item.status, caseStatuses[item.status]),
        element('span', { className: 'suave', text: describeDate(item.lastAt) }),
      ),
      element('b', {
        text: isMessage
          ? messageKinds[item.kind]
          : `${reportKinds[item.kind]}: ${item.reasons.map((reason) => reportReasons[reason]).join(', ')}`,
      }),
      isMessage && element('span', { className: 'corta', text: item.text }),
      element('span', {
        className: 'suave',
        text: isMessage
          ? `De ${getName(item.person)}${item.replied ? '. Ya respondiste' : ''}`
          : `Contra ${getName(item.person)}. ${count(item.amount, 'persona lo reportó', 'personas lo reportaron')}`,
      }),
    ),
  );
}

function renderPerson(title, person, refresh) {
  const user = findUser(person.id);
  return card(
    title,
    facts([
      ['Nombre', user ? link(`#/usuarios/${person.id}`, person.name || 'Sin nombre') : person.name],
      ['Correo', person.email ?? 'Ya no tiene cuenta'],
      ['Cuenta creada', person.joinedAt && describeDate(person.joinedAt)],
      ['Publicaciones', number(person.posts)],
      ['Veces reportada', number(person.reports)],
    ]),
    user && renderUserButtons(user, refresh),
  );
}

function renderTarget({ kind, target, targetId }, refresh) {
  if (!target) return card('Lo reportado', muted('Ya no existe: se borró o se venció.'));
  const post = kind === 'publicacion' && findPost(targetId);
  return card(
    `Lo reportado: ${reportKinds[kind].toLowerCase()}`,
    element(
      'div',
      { className: `reportado${target.hasPhoto ? ' con-foto' : ''}` },
      target.hasPhoto && photo(kind, targetId, 'Foto reportada'),
      facts([
        ['Mascota', target.name || 'Sin nombre'],
        ['Estado', postStatuses[target.status]],
        ['Raza y color', [target.breed, target.color].filter(Boolean).join(', ')],
        ['Lugar', target.place],
        [kind === 'publicacion' ? 'Descripción' : 'Nota', target.text],
        ['Enviado', describeDate(target.createdAt)],
      ]),
    ),
    kind === 'reclamo' &&
      muted('La seña que escribió es privada entre las dos personas y no se muestra aquí.'),
    post && link(`#/mascotas/${targetId}`, 'Ver todo el caso de esta mascota'),
    post && renderPostButtons(post, refresh),
  );
}

function renderForm(item, refresh, onSaved) {
  const isMessage = item.type === 'mensaje';
  const note = element('textarea', { name: 'note', maxLength: MAX_TEXT, value: item.note });
  const reply =
    isMessage && element('textarea', { name: 'reply', maxLength: MAX_TEXT, value: item.reply });
  const save = element('button', { type: 'submit', text: 'Guardar' });
  const form = element(
    'form',
    { className: 'tarjeta' },
    element('h2', { text: 'Atender' }),
    choices('Estado', 'status', caseStatuses, item.status),
    isMessage && field('Respuesta para la persona', reply),
    isMessage &&
      muted(
        item.repliedAt
          ? `Respondiste el ${describeDate(item.repliedAt)}. La persona la lee en la app, en Escríbenos.`
          : 'La persona la leerá en la app, en Escríbenos. Por ahora no le llega una notificación.',
      ),
    field('Nota interna', note),
    muted('La nota solo se ve en este panel.'),
    element('div', { className: 'acciones' }, save),
  );
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    refresh.run(async () => {
      await runButton(save, async () => {
        await send('caso', item.id, Object.fromEntries(new FormData(form)));
        await refresh.data();
      });
      notify('Guardado.');
      onSaved();
    });
  });
  return form;
}

async function renderCase(root, id, refresh, isCurrent, onSaved) {
  const item = await get('caso', { id });
  if (!isCurrent()) return;
  const isMessage = item.type === 'mensaje';
  const title = element('h2', {
    tabIndex: -1,
    text: isMessage
      ? messageKinds[item.kind]
      : `Reporte de ${reportKinds[item.kind].toLowerCase()}`,
  });
  const parts = isMessage
    ? [
        card(
          'Mensaje',
          element('p', { className: 'mensaje', text: item.text }),
          muted(describeDate(item.createdAt)),
        ),
        renderForm(item, refresh, onSaved),
        renderPerson('Quién escribió', item.person, refresh),
      ]
    : [
        card(
          count(item.reports.length, 'persona lo reportó', 'personas lo reportaron'),
          element(
            'ul',
            { className: 'filas' },
            item.reports.map(({ name, reason, createdAt }) =>
              element(
                'li',
                { className: 'linea' },
                element('b', { text: reportReasons[reason] }),
                element('span', {
                  className: 'suave',
                  text: `${name || 'Sin nombre'}, ${describeDate(createdAt)}`,
                }),
              ),
            ),
          ),
        ),
        renderTarget(item, refresh),
        renderPerson('Persona reportada', item.person, refresh),
        renderForm(item, refresh, onSaved),
      ];
  root.replaceChildren(title, ...parts);
  root.scrollTop = 0;
}

export async function renderCases(root, id, refresh, isCurrent) {
  const list = element('ul', { className: 'casos' });
  const statuses = element('div', { className: 'filtros', role: 'group', 'aria-label': 'Estado' });
  const detail = element(
    'section',
    { className: 'caso-abierto', 'aria-label': 'Caso' },
    element('p', {
      className: 'suave centro',
      text: id ? 'Cargando…' : 'Elige un caso de la lista para verlo completo.',
    }),
  );
  const draw = () => {
    const byType = data.cases.filter(({ type }) => !filters.type || type === filters.type);
    statuses.replaceChildren(
      ...Object.entries({ ...caseStatuses, '': 'Todos' }).map(([value, label]) =>
        element('button', {
          type: 'button',
          text: `${label} (${byType.filter(({ status }) => !value || status === value).length})`,
          'aria-pressed': String(filters.status === value),
          onclick: () => {
            filters.status = value;
            draw();
          },
        }),
      ),
    );
    const shown = byType.filter(({ status }) => !filters.status || status === filters.status);
    list.replaceChildren(
      ...(shown.length
        ? shown.map((item) => renderItem(item, id))
        : [
            element('li', {
              className: 'suave',
              text: data.cases.length ? 'No hay casos con ese filtro.' : 'No ha llegado nada.',
            }),
          ]),
    );
  };
  root.replaceChildren(
    element(
      'div',
      { className: 'bandeja' },
      element(
        'section',
        { className: 'lista' },
        element('h1', { text: 'Quejas y reportes' }),
        statuses,
        select(
          'Mostrar',
          {
            '': 'Mensajes y reportes',
            mensaje: 'Mensajes de Escríbenos',
            reporte: 'Reportes de abuso',
          },
          filters.type,
          (value) => {
            filters.type = value;
            draw();
          },
        ),
        list,
      ),
      detail,
    ),
  );
  draw();
  if (id) await renderCase(detail, id, refresh, isCurrent, draw);
}
