// Piezas que comparten las secciones. Todo lo que escriben las personas entra como texto, nunca como HTML.
import { describeError, getPhoto, SessionError } from './api.js';

const SVG = 'http://www.w3.org/2000/svg';

/** Los trazos de `src/components/icon.tsx`. */
const icons = {
  resumen: 'M4 11l8-7 8 7v9h-5.5v-5.5h-5V20H4z',
  mapa: 'M4 6.5l5-2.5 6 2.5 5-2.5v13.5l-5 2.5-6-2.5-5 2.5zM9 4v13.5M15 6.5V20',
  mascotas:
    'M12 12c-3 0-5.5 2.7-5.5 5.2 0 1.8 1.5 2.8 3 2.8 1 0 1.5-.5 2.5-.5s1.5.5 2.5.5c1.5 0 3-1 3-2.8C17.5 14.7 15 12 12 12zM5 9.5v1M9 5v1.5M15 5v1.5M19 9.5v1',
  usuarios: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5',
  quejas: 'M4 5h16v11H11l-4.5 4V16H4z',
  anuncios: 'M4 10v4h3l9 4.500V5.500L7 10zM8 14l1.500 5H12l-1-4M19 9.500a3.500 3.500 0 010 5',
  historial: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3.5 2',
  buscar: 'M11 17a6 6 0 100-12 6 6 0 000 12zM15.5 15.5L20 20',
  escudo: 'M12 3l7 3v5.5c0 4.5-3 7.8-7 9.5-4-1.7-7-5-7-9.5V6z',
  flecha: 'M9 5l7 7-7 7',
};

export function svg(tag, attributes = {}, ...children) {
  const node = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children.filter((child) => child !== null && child !== undefined));
  return node;
}

export const icon = (name) =>
  svg(
    'svg',
    { viewBox: '0 0 24 24', class: 'icono', 'aria-hidden': 'true' },
    svg('path', { d: icons[name] }),
  );

export function element(tag, { text, ...properties } = {}, ...children) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  for (const [name, value] of Object.entries(properties)) {
    if (name === 'role' || name.startsWith('aria-')) node.setAttribute(name, value);
    else node[name] = value;
  }
  node.append(...children.flat().filter(Boolean));
  return node;
}

export const muted = (text) => element('p', { className: 'suave', text });

const dayFormat = { timeZone: 'America/Bogota', day: 'numeric', month: 'short', year: 'numeric' };
const days = new Intl.DateTimeFormat('es-CO', dayFormat);
const dates = new Intl.DateTimeFormat('es-CO', {
  ...dayFormat,
  hour: 'numeric',
  minute: '2-digit',
});
export const describeDay = (time) => (time ? days.format(time) : 'Sin fecha');
export const describeDate = (time) => (time ? dates.format(time) : 'Sin fecha');
const ago = new Intl.RelativeTimeFormat('es-CO', { numeric: 'auto' });
/** "hace 2 horas", "ayer". */
export function describeAgo(time) {
  const minutes = Math.round((Date.now() - time) / 60_000);
  if (minutes < 1) return 'ahora';
  if (minutes < 60) return ago.format(-minutes, 'minute');
  if (minutes < 24 * 60) return ago.format(-Math.round(minutes / 60), 'hour');
  const spent = Math.round(minutes / (24 * 60));
  return spent < 30 ? ago.format(-spent, 'day') : describeDay(time);
}
export const number = (value) => value.toLocaleString('es-CO');
export const count = (amount, one, many) => `${number(amount)} ${amount === 1 ? one : many}`;

export const badge = (kind, text) => element('span', { className: `estado ${kind}`, text });

export const facts = (entries) =>
  element(
    'dl',
    {},
    entries
      .filter(([, value]) => value)
      .flatMap(([name, value]) => [
        element('dt', { text: name }),
        value instanceof Node ? element('dd', {}, value) : element('dd', { text: value }),
      ]),
  );

export const card = (title, ...children) =>
  element('section', { className: 'tarjeta' }, element('h2', { text: title }), ...children);

export const link = (href, text) => element('a', { href, text });

export const button = (text, onclick, className = '') =>
  element('button', { type: 'button', text, onclick, className });

export function showError(node, text = '') {
  node.textContent = text;
  node.hidden = !text;
}

/** Evita que se envíe dos veces. */
export async function runButton(node, action) {
  const label = node.textContent;
  node.disabled = true;
  node.textContent = 'Un momento…';
  try {
    await action();
  } finally {
    node.disabled = false;
    node.textContent = label;
  }
}

/** La pide solo cuando se va a ver. */
const visible = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    visible.unobserve(target);
    getPhoto(target.dataset.kind, target.dataset.id, target.dataset.index).then(
      (url) => {
        target.src = url;
      },
      () => target.classList.add('sin-foto'),
    );
  }
});

export function photo(kind, id, alt, className = 'foto', index = 0) {
  const image = element('img', { className, alt });
  image.dataset.kind = kind;
  image.dataset.id = id;
  image.dataset.index = index;
  visible.observe(image);
  return image;
}

/** Las demás fotos de una publicación, o `false` si solo tiene la principal. */
export const extraPhotos = (id, amount) =>
  amount > 0 &&
  element(
    'div',
    { className: 'mas-fotos' },
    Array.from({ length: amount }, (_, index) =>
      photo('publicacion', id, `Foto ${index + 2}`, 'foto', index + 1),
    ),
  );

/** Círculo con la foto de la persona o su inicial. */
export const avatar = (user) =>
  user?.hasPhoto
    ? photo('persona', user.id, '', 'mini redonda')
    : element('span', {
        className: 'mini redonda inicial',
        'aria-hidden': 'true',
        text: (user?.name || user?.email || '?').charAt(0).toUpperCase(),
      });

export function select(label, options, value, onChange) {
  const node = element(
    'select',
    { 'aria-label': label, onchange: () => onChange(node.value) },
    Object.entries(options).map(([key, text]) => element('option', { value: key, text })),
  );
  node.value = value;
  return node;
}

/** Sin tildes ni mayúsculas, para buscar. */
export const plain = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();

export const matches = (search, ...values) => {
  const all = plain(values.join(' '));
  return plain(search)
    .split(/\s+/)
    .every((word) => all.includes(word));
};

const PAGE = 25;

/**
 * Tabla con páginas. `columns` es `{ title, render, className }` y cada fila abre `getHref(item)`: el
 * enlace está en la primera columna y la fila entera también responde al clic.
 */
export function table({ columns, items, getHref, empty, page = 0, onPage }) {
  if (items.length === 0) return element('p', { className: 'suave vacio', text: empty });
  const last = Math.ceil(items.length / PAGE) - 1;
  const current = Math.min(page, last);
  const rows = items.slice(current * PAGE, (current + 1) * PAGE).map((item) => {
    const row = element(
      'tr',
      {},
      columns.map(({ render, className = '' }) => element('td', { className }, render(item))),
    );
    if (getHref) {
      row.className = 'abre';
      row.addEventListener('click', (event) => {
        if (!event.target.closest('a, button')) location.hash = getHref(item);
      });
    }
    return row;
  });
  const go = (text, to, enabled) => {
    const node = button(text, () => onPage(to), 'contorno');
    node.disabled = !enabled;
    return node;
  };
  return element(
    'div',
    { className: 'tarjeta sin-borde' },
    element(
      'table',
      {},
      element(
        'thead',
        {},
        element(
          'tr',
          {},
          columns.map(({ title, className = '' }) =>
            element('th', { scope: 'col', text: title, className }),
          ),
        ),
      ),
      element('tbody', {}, rows),
    ),
    last > 0 &&
      element(
        'div',
        { className: 'paginas' },
        go('Anterior', current - 1, current > 0),
        element('span', {
          text: `${number(current * PAGE + 1)} a ${number(Math.min((current + 1) * PAGE, items.length))} de ${number(items.length)}`,
        }),
        go('Siguiente', current + 1, current < last),
      ),
  );
}

/** Mensaje corto que se quita solo. */
export function notify(text) {
  const node = document.getElementById('mensaje');
  node.textContent = text;
  node.hidden = false;
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => {
    node.hidden = true;
  }, 5000);
}

/**
 * Pregunta antes de hacer algo. `fields` son nodos con `name`, y `action` recibe sus valores. Devuelve
 * `true` si se hizo.
 */
export function ask({ title, detail, fields = [], confirm, danger = false, action }) {
  return new Promise((resolve, reject) => {
    const error = element('p', { className: 'error', role: 'alert', hidden: true });
    const submit = element('button', {
      type: 'submit',
      text: confirm,
      className: danger ? 'peligro' : '',
    });
    const form = element(
      'form',
      { method: 'dialog' },
      element('h2', { text: title }),
      detail && muted(detail),
      fields,
      error,
      element(
        'div',
        { className: 'acciones' },
        submit,
        button('Cancelar', () => dialog.close(), 'texto'),
      ),
    );
    const dialog = element('dialog', { 'aria-label': title }, form);
    let done = false;
    let busy = false;
    dialog.addEventListener('cancel', (event) => busy && event.preventDefault());
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(done);
    });
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (busy) return;
      busy = true;
      showError(error);
      try {
        const values = Object.fromEntries(new FormData(form));
        await runButton(submit, () => action(values));
        done = true;
        dialog.close();
      } catch (cause) {
        if (cause instanceof SessionError) {
          reject(cause);
          dialog.close();
        } else showError(error, describeError(cause));
      } finally {
        busy = false;
      }
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

export const field = (label, node) => element('label', { className: 'pila' }, label, node);

export function choice(name, options, value) {
  return Object.entries(options).map(([key, text]) =>
    element(
      'label',
      { className: 'opcion' },
      element('input', { type: 'radio', name, value: key, checked: key === value, required: true }),
      text,
    ),
  );
}

export const choices = (legend, ...args) =>
  element('fieldset', {}, element('legend', { text: legend }), choice(...args));

/** Baja una lista para abrirla en Excel. */
export function downloadTable(name, titles, rows) {
  const clean = (value) => {
    const text = String(value ?? '');
    // Excel ejecuta lo que empieza por estos signos como si fuera una fórmula.
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const content = [titles, ...rows].map((row) => row.map(clean).join(';')).join('\r\n');
  // Con esta marca, Excel lee bien las tildes.
  const url = URL.createObjectURL(new Blob([`\ufeff${content}`], { type: 'text/csv' }));
  element('a', { href: url, download: `${name}.csv` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
