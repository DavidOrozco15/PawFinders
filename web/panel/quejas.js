// Tablero con los reportes de abuso y los mensajes de "Escríbenos", y la página de cada caso.
import { get, post as send } from './api.js';
import { data, findPost, findUser, getPetName } from './datos.js';
import { renderPostButtons } from './mascotas.js';
import { caseStatuses, messageKinds, postStatuses, reportKinds, reportReasons } from './textos.js';
import {
  avatar,
  badge,
  button,
  card,
  count,
  describeAgo,
  describeDate,
  element,
  facts,
  field,
  icon,
  link,
  matches,
  muted,
  notify,
  number,
  extraPhotos,
  photo,
  runButton,
  select,
} from './ui.js';
import { renderUserButtons } from './usuarios.js';

const MAX_TEXT = 1000;
const PAGE = 12;
const types = {
  '': 'Todo',
  dinero: 'Pidieron dinero',
  reporte: 'Reportes de abuso',
  mensaje: 'Mensajes',
};
const orders = {
  recientes: 'Más recientes primero',
  antiguos: 'Más antiguos primero',
  reportados: 'Más reportados primero',
};
/** El paso que sigue en cada estado: a dónde va y qué dice el botón. */
const nextSteps = {
  nuevo: ['revision', 'Empezar a revisar'],
  revision: ['resuelto', 'Marcar resuelto'],
  resuelto: ['revision', 'Abrir otra vez'],
};
const emptyColumns = {
  nuevo: 'Nada nuevo por atender.',
  revision: 'Arrastra aquí lo que estés revisando.',
  resuelto: 'Aquí quedan los casos terminados.',
};
const filters = { type: '', order: 'recientes', search: '' };

const isMessage = ({ type }) => type === 'mensaje';
const asksMoney = ({ reasons }) => Boolean(reasons?.includes('dinero'));
/** La publicación de un caso, si sigue en el panel. */
const findCasePost = ({ id }) => findPost(id.replace('reporte_publicacion_', ''));

function getTitle(item) {
  if (isMessage(item)) return messageKinds[item.kind];
  const reported = item.kind === 'publicacion' && findCasePost(item);
  return reported
    ? getPetName(reported)
    : `${reportKinds[item.kind]} de ${item.person || 'alguien'}`;
}

const renderSign = (name, className = '') =>
  element('span', { className: `mini ${className}` }, icon(name));

/** La foto de la mascota reportada, o un dibujo según el tipo de caso. */
function renderPicture(item, className = '') {
  if (isMessage(item)) return renderSign('quejas', className);
  const reported = item.kind === 'publicacion' && findCasePost(item);
  return reported
    ? photo('publicacion', reported.id, '', `mini ${className}`)
    : renderSign('escudo', `signo ${className}`);
}

function listCases(status) {
  const { type, order, search } = filters;
  const found = data.cases.filter(
    (item) =>
      item.status === status &&
      (!type || item.type === type || (type === 'dinero' && asksMoney(item))) &&
      matches(
        search,
        getTitle(item),
        item.person,
        item.text,
        item.reasons?.map((reason) => reportReasons[reason]).join(' '),
      ),
  );
  if (order === 'antiguos') found.sort((a, b) => a.lastAt - b.lastAt);
  if (order === 'reportados') found.sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0));
  return found;
}

/** Guarda un cambio del caso y lo pone también en lo que ya está cargado. */
async function saveCase(id, changes, refresh) {
  const saved = await send('caso', id, changes);
  const item = data.cases.find((other) => other.id === id);
  if (item) {
    item.status = saved.status;
    item.replied = Boolean(saved.repliedAt);
  }
  refresh.menu();
  return saved;
}

function renderCard(item, { move, arrivedId }) {
  const [next, label] = nextSteps[item.status];
  const node = element(
    'li',
    { className: `ficha${item.id === arrivedId ? ' llega' : ''}`, draggable: true },
    element(
      'div',
      { className: 'quien' },
      renderPicture(item),
      element(
        'div',
        { className: 'crece' },
        // Se arrastra la ficha, no el enlace.
        element('a', { href: `#/quejas/${item.id}`, text: getTitle(item), draggable: false }),
        element('span', {
          className: 'suave',
          title: describeDate(item.lastAt),
          text: `${isMessage(item) ? 'Mensaje' : `Reporte de ${reportKinds[item.kind].toLowerCase()}`}, ${describeAgo(item.lastAt)}`,
        }),
      ),
    ),
    element('p', {
      className: 'resumen-caso',
      text: isMessage(item)
        ? item.text
        : item.reasons.map((reason) => reportReasons[reason]).join(', '),
    }),
    element(
      'div',
      { className: 'linea' },
      isMessage(item)
        ? element('span', {
            className: 'suave',
            text: item.replied
              ? 'Ya respondiste'
              : item.person
                ? `De ${item.person}`
                : 'Sin nombre',
          })
        : badge(
            item.amount > 1 || asksMoney(item) ? 'suspendida' : '',
            count(item.amount, 'reporte', 'reportes'),
          ),
      button(label, () => move(item.id, next)),
    ),
  );
  node.addEventListener('dragstart', (event) => {
    event.dataTransfer.setData('text/plain', item.id);
    event.dataTransfer.effectAllowed = 'move';
    node.classList.add('arrastrada');
  });
  node.addEventListener('dragend', () => node.classList.remove('arrastrada'));
  return node;
}

function renderColumn(status, limits, options) {
  const items = listCases(status);
  const shown = items.slice(0, limits[status]);
  const node = element(
    'section',
    { className: `columna ${status}`, 'aria-label': caseStatuses[status] },
    element(
      'h2',
      {},
      element('i'),
      caseStatuses[status],
      element('span', { text: number(items.length) }),
    ),
    items.length
      ? element(
          'ul',
          { className: 'fichas' },
          shown.map((item) => renderCard(item, options)),
        )
      : element('p', {
          className: 'suave centro',
          text: filters.type || filters.search ? 'Nada con ese filtro.' : emptyColumns[status],
        }),
    items.length > shown.length &&
      button(
        `Ver más (${number(items.length - shown.length)})`,
        () => {
          limits[status] += PAGE;
          options.draw();
        },
        'texto',
      ),
  );
  node.addEventListener('dragover', (event) => {
    event.preventDefault();
    node.classList.add('encima');
  });
  node.addEventListener('dragleave', (event) => {
    if (!node.contains(event.relatedTarget)) node.classList.remove('encima');
  });
  node.addEventListener('drop', (event) => {
    event.preventDefault();
    node.classList.remove('encima');
    options.move(event.dataTransfer.getData('text/plain'), status);
  });
  return node;
}

/** Botones de los que solo uno queda marcado. */
function renderSegments(label, options, value, onChange) {
  return element(
    'div',
    { className: 'segmentos', role: 'group', 'aria-label': label },
    Object.entries(options).map(([key, text]) =>
      element('button', {
        type: 'button',
        text,
        'aria-pressed': String(key === value),
        onclick: () => key !== value && onChange(key),
      }),
    ),
  );
}

function renderBoard(root, refresh, isCurrent) {
  const board = element('div', { className: 'tablero' });
  const kinds = element('div');
  const limits = { nuevo: PAGE, revision: PAGE, resuelto: PAGE };
  const draw = (arrivedId) => {
    kinds.replaceChildren(
      renderSegments('Qué mostrar', types, filters.type, (type) => {
        filters.type = type;
        draw();
        kinds.querySelector('[aria-pressed="true"]').focus();
      }),
    );
    board.replaceChildren(
      ...Object.keys(caseStatuses).map((status) =>
        renderColumn(status, limits, { move, arrivedId, draw: () => draw() }),
      ),
    );
  };
  /** La ficha cambia de columna de una vez, y vuelve si no se pudo guardar. */
  const move = (id, status) => {
    const item = data.cases.find((other) => other.id === id);
    if (!item || item.status === status) return;
    const before = item.status;
    item.status = status;
    draw(id);
    board.querySelector(`a[href="#/quejas/${id}"]`)?.focus({ preventScroll: true });
    refresh.run(async () => {
      try {
        await saveCase(id, { status }, refresh);
        notify(`Pasó a "${caseStatuses[status]}".`);
      } catch (error) {
        item.status = before;
        if (isCurrent()) draw(id);
        throw error;
      }
    });
  };
  root.replaceChildren(
    element('div', { className: 'cabeza' }, element('h1', { text: 'Quejas y reportes' }), kinds),
    element(
      'div',
      { className: 'filtros' },
      element('input', {
        type: 'search',
        placeholder: 'Buscar por mascota, persona o texto',
        'aria-label': 'Buscar un caso',
        value: filters.search,
        oninput: ({ target }) => {
          filters.search = target.value;
          draw();
        },
      }),
      select('Orden', orders, filters.order, (order) => {
        filters.order = order;
        draw();
      }),
    ),
    muted('Arrastra un caso a otra columna para cambiar su estado, o ábrelo para verlo completo.'),
    board,
  );
  draw();
}

/** Área de texto que conserva lo escrito aunque se cambie de caso o de sección. */
function renderDraft(key, saved) {
  return element('textarea', {
    maxLength: MAX_TEXT,
    value: data.drafts[key] ?? saved,
    oninput: ({ target }) => {
      data.drafts[key] = target.value;
    },
  });
}

function renderPerson(item, refresh) {
  const { person } = item;
  const user = findUser(person.id);
  return card(
    isMessage(item) ? 'Quién escribió' : 'Persona reportada',
    element(
      'div',
      { className: 'quien' },
      avatar(user ?? person),
      element(
        'div',
        { className: 'crece' },
        user
          ? link(`#/usuarios/${person.id}`, person.name || 'Sin nombre')
          : element('b', { text: person.name || 'Sin nombre' }),
        element('span', {
          className: 'suave',
          text: person.email ?? 'Ya no tiene cuenta',
        }),
      ),
    ),
    element(
      'div',
      { className: 'pares' },
      element('div', {}, element('strong', { text: number(person.posts) }), 'Publicaciones'),
      element('div', {}, element('strong', { text: number(person.reports) }), 'Veces reportada'),
    ),
    person.joinedAt && muted(`Tiene cuenta desde el ${describeDate(person.joinedAt)}`),
    user &&
      (isMessage(item)
        ? element(
            'details',
            {},
            element('summary', { text: 'Acciones sobre la cuenta' }),
            renderUserButtons(user, refresh),
          )
        : renderUserButtons(user, refresh)),
  );
}

function renderReasons({ reports }) {
  const amounts = new Map();
  for (const { reason } of reports) amounts.set(reason, (amounts.get(reason) ?? 0) + 1);
  return card(
    count(reports.length, 'persona lo reportó', 'personas lo reportaron'),
    element(
      'ul',
      { className: 'motivos' },
      [...amounts].map(([reason, amount]) =>
        element('li', {
          text: `${reportReasons[reason]}${amount > 1 ? ` (${number(amount)})` : ''}`,
        }),
      ),
    ),
    reports
      .filter(({ detail }) => detail)
      .map(({ detail }) => element('p', { className: 'cita', text: detail })),
    element(
      'details',
      {},
      element('summary', { text: 'Ver quién lo reportó' }),
      element(
        'ul',
        { className: 'filas' },
        reports.map(({ name, reason, createdAt }) =>
          element(
            'li',
            { className: 'linea' },
            element('span', { text: `${name || 'Sin nombre'}: ${reportReasons[reason]}` }),
            element('span', { className: 'suave', text: describeDate(createdAt) }),
          ),
        ),
      ),
    ),
  );
}

function renderTarget({ kind, target, targetId }, refresh) {
  if (!target) return card('Lo reportado', muted('Ya no existe: se borró o se venció.'));
  const reported = kind === 'publicacion' && findPost(targetId);
  return card(
    'Lo reportado',
    element(
      'div',
      { className: `reportado${target.hasPhoto ? ' con-foto' : ''}` },
      target.hasPhoto && photo(kind, targetId, 'Foto reportada'),
      facts([
        ['Mascota', target.name || 'Sin nombre'],
        ['Estado', target.status && badge(target.status, postStatuses[target.status])],
        ['Raza y color', [target.breed, target.color].filter(Boolean).join(', ')],
        ['Lugar', target.place],
        ['Enviado', describeDate(target.createdAt)],
      ]),
    ),
    kind === 'publicacion' && extraPhotos(targetId, target.extraPhotos),
    target.text && element('p', { className: 'cita', text: target.text }),
    kind === 'reclamo' &&
      muted('La seña que escribió es privada entre las dos personas y no se muestra aquí.'),
    reported && link(`#/mascotas/${targetId}`, 'Ver todo el caso de esta mascota'),
    reported && renderPostButtons(reported, refresh),
  );
}

/** El mensaje, la respuesta que ya tiene y dónde escribir otra. */
function renderConversation(item, { save, setStatus }) {
  const node = card('Conversación');
  const key = `${item.id}:respuesta`;
  const draw = ({ reply, repliedAt }) => {
    const text = renderDraft(key, reply);
    const submit = (label, changes, className) => {
      const action = button(
        label,
        () => {
          // Vacía solo sirve para quitar una respuesta que ya se dio.
          if (!text.value.trim() && !reply) {
            text.focus();
            notify('Escribe primero la respuesta.');
            return;
          }
          save(action, { reply: text.value, ...changes }, (saved) => {
            delete data.drafts[key];
            draw(saved);
            setStatus(saved.status);
            notify(text.value.trim() ? 'Respuesta guardada.' : 'Quitaste la respuesta.');
          });
        },
        className,
      );
      return action;
    };
    node.replaceChildren(
      element('h2', { text: 'Conversación' }),
      element(
        'div',
        { className: 'globo-mensaje' },
        element('p', { className: 'mensaje', text: item.text }),
        element('span', {
          className: 'suave',
          text: `${item.person.name || 'Sin nombre'}, ${describeDate(item.createdAt)}`,
        }),
      ),
      reply
        ? element(
            'div',
            { className: 'globo-mensaje propio' },
            element('p', { className: 'mensaje', text: reply }),
            element('span', { className: 'suave', text: `Tú, ${describeDate(repliedAt)}` }),
          )
        : '',
      field(reply ? 'Cambiar la respuesta' : 'Tu respuesta', text),
      muted('La persona la lee en la app, en Escríbenos. Por ahora no le llega una notificación.'),
      element(
        'div',
        { className: 'acciones' },
        submit('Responder y resolver', { status: 'resuelto' }),
        submit('Solo responder', {}, 'contorno'),
      ),
    );
  };
  draw(item);
  return node;
}

function renderNote(item, { save }) {
  const key = `${item.id}:nota`;
  const text = renderDraft(key, item.note);
  const action = button(
    'Guardar nota',
    () =>
      save(action, { note: text.value }, () => {
        delete data.drafts[key];
        notify('Nota guardada.');
      }),
    'contorno',
  );
  return card(
    'Nota interna',
    field('Solo se ve en este panel', text),
    element('div', { className: 'acciones' }, action),
  );
}

/** Pasa al caso anterior o al siguiente de la misma columna. */
function renderNavigation(id, status) {
  const items = listCases(status);
  const position = items.findIndex((item) => item.id === id);
  const go = (item, text) =>
    item && element('a', { className: 'boton contorno', href: `#/quejas/${item.id}`, text });
  return element(
    'div',
    { className: 'linea' },
    link('#/quejas', 'Volver a Quejas y reportes'),
    position >= 0 &&
      items.length > 1 &&
      element(
        'div',
        { className: 'acciones' },
        element('span', {
          className: 'suave',
          text: `${number(position + 1)} de ${number(items.length)} en "${caseStatuses[status]}"`,
        }),
        go(items[position - 1], 'Anterior'),
        go(items[position + 1], 'Siguiente'),
      ),
  );
}

async function renderCase(root, id, refresh, isCurrent) {
  const item = await get('caso', { id });
  if (!isCurrent()) return;
  const steps = element('div');
  const setStatus = (status) => {
    steps.replaceChildren(
      renderSegments('Estado del caso', caseStatuses, status, (next) => {
        const pressed = [...steps.querySelectorAll('button')].find(
          (node) => node.textContent === caseStatuses[next],
        );
        save(pressed, { status: next }, (saved) => {
          setStatus(saved.status);
          steps.querySelector('[aria-pressed="true"]').focus();
          notify(`Pasó a "${caseStatuses[saved.status]}".`);
        });
      }),
    );
  };
  const save = (node, changes, onSaved) =>
    refresh.run(async () => {
      let saved;
      await runButton(node, async () => {
        saved = await saveCase(id, changes, refresh);
      });
      if (isCurrent()) onSaved(saved);
    });
  const tools = { save, setStatus };
  const summary = { ...item, person: item.person.name };
  setStatus(item.status);
  root.replaceChildren(
    renderNavigation(id, item.status),
    element(
      'header',
      { className: 'cabeza cabeza-caso' },
      element(
        'div',
        { className: 'quien' },
        renderPicture(summary, 'grande'),
        element(
          'div',
          {},
          element('h1', { text: getTitle(summary) }),
          muted(
            isMessage(item)
              ? `De ${item.person.name || 'alguien sin nombre'}, ${describeAgo(item.createdAt)}`
              : `Reporte de ${reportKinds[item.kind].toLowerCase()}, ${describeAgo(item.reports[0].createdAt)}`,
          ),
        ),
      ),
      steps,
    ),
    element(
      'div',
      { className: 'caso-completo' },
      element(
        'div',
        { className: 'pila' },
        isMessage(item)
          ? renderConversation(item, tools)
          : [renderReasons(item), renderTarget(item, refresh)],
      ),
      element('div', { className: 'pila' }, renderPerson(item, refresh), renderNote(item, tools)),
    ),
  );
}

export const renderCases = (root, id, refresh, isCurrent) =>
  id ? renderCase(root, id, refresh, isCurrent) : renderBoard(root, refresh, isCurrent);
