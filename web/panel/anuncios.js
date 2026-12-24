// Eventos, noticias y consejos que ven todas las cuentas de la app.
import { forgetPhotos, getPhoto, post as send } from './api.js';
import { data, findAnnouncement } from './datos.js';
import { announcementKinds } from './textos.js';
import {
  ask,
  badge,
  button,
  card,
  choices,
  count,
  describeDate,
  describeDay,
  element,
  field,
  icon,
  link,
  muted,
  notify,
  photo,
  showError,
  table,
} from './ui.js';

const DAY = 24 * 60 * 60 * 1000;
/** Cuánto se ve una noticia o un consejo si no se cambia la fecha. */
const DEFAULT_DAYS = 30;
/** Los mismos máximos están en `functions/announcements.js`. */
const MAX_TITLE = 80;
const MAX_TEXT = 2000;
const MAX_PLACE = 120;
const MAX_LINK = 500;
/** Igual que las fotos que suben las personas. */
const MAX_SIDE = 1600;

/** Texto listo para cada diciembre. Se puede cambiar antes de publicarlo. */
const fireworks = {
  kind: 'consejo',
  title: 'Temporada de pólvora: cuida a tu mascota',
  text: `El ruido de la pólvora asusta a muchas mascotas, y algunas se escapan. Antes de que empiece:

• Paséala temprano y siempre con correa.
• Cierra bien puertas, ventanas y balcones.
• Revisa que tenga puesto el collar, con un teléfono que contestes.
• Déjala en un cuarto tranquilo, con agua y su cama. Si puedes, acompáñala.
• Mira en Mis mascotas que su foto y sus datos estén al día.

Si se escapa, publícala en PawFinders cuanto antes.`,
};

const isLive = ({ until }) => until >= Date.now();
const statusBadge = (item) =>
  isLive(item) ? badge('activa', 'Se ve en la app') : badge('terminado', 'Terminó');

// El panel usa siempre la hora de Colombia, sin importar la del computador.
const COLOMBIA = 5 * 60 * 60 * 1000;
const toDay = (time) => new Date(time - COLOMBIA).toISOString().slice(0, 10);
const toHour = (time) => new Date(time - COLOMBIA).toISOString().slice(11, 16);
const toTime = (day, hour) => Date.parse(`${day}T${hour}:00-05:00`);
/** Se ve hasta que termina ese día. */
const endOfDay = (day) => toTime(day, '00:00') + DAY - 1;

const createId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(10)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

/** `photo` es una foto nueva, `null` para quitarla o `undefined` si no cambia. */
const createDraft = (item) =>
  item
    ? {
        id: item.id,
        kind: item.kind,
        title: item.title,
        text: item.text,
        place: item.place,
        day: item.startsAt ? toDay(item.startsAt) : '',
        hour: item.startsAt ? toHour(item.startsAt) : '',
        until: toDay(item.until),
        link: item.link,
        photo: undefined,
        notify: false,
      }
    : {
        id: createId(),
        kind: 'evento',
        title: '',
        text: '',
        place: '',
        day: '',
        hour: '',
        // Vacía sigue sola el tipo de anuncio, hasta que se escriba una.
        until: '',
        link: '',
        photo: null,
        notify: true,
      };

const getUntil = ({ kind, until, day }) =>
  until || (kind === 'evento' ? day : toDay(Date.now() + DEFAULT_DAYS * DAY));

/** Achica la foto y la convierte en JPG. Así también pierde el lugar donde se tomó. */
async function readPhoto(file) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = element('canvas', {
    width: Math.round(image.width * scale),
    height: Math.round(image.height * scale),
  });
  const context = canvas.getContext('2d');
  // Un PNG transparente quedaría con el fondo negro.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL('image/jpeg', 0.8);
}

/** Cómo se verá en el teléfono. */
function renderPreview(draft, saved) {
  const isEvent = draft.kind === 'evento';
  const picture = element('img', { className: 'vista-foto', alt: '', hidden: true });
  const show = (url) => {
    picture.src = url;
    picture.hidden = false;
  };
  if (draft.photo) show(draft.photo);
  else if (draft.photo === undefined && saved?.hasPhoto) {
    getPhoto('anuncio', saved.id).then(show, () => {});
  }
  const when =
    isEvent && draft.day ? describeDate(toTime(draft.day, draft.hour || '00:00')) : 'Día y hora';
  return element(
    'div',
    { className: 'vista' },
    picture,
    element('span', { className: `estado ${draft.kind}`, text: announcementKinds[draft.kind] }),
    element('h3', { text: draft.title || 'Título del anuncio' }),
    isEvent &&
      element(
        'p',
        { className: 'vista-datos' },
        element('b', { text: when }),
        draft.place && element('span', { text: draft.place }),
      ),
    element('p', { className: 'mensaje-vista', text: draft.text || 'Aquí se verá el texto.' }),
    draft.link && element('span', { className: 'vista-boton', text: 'Abrir enlace' }),
  );
}

function renderForm(root, saved, refresh) {
  const key = `anuncio:${saved?.id ?? 'nuevo'}`;
  const draft = (data.drafts[key] ??= createDraft(saved));
  const error = element('p', { className: 'error', role: 'alert', hidden: true });
  const preview = element('div');
  const today = toDay(Date.now());

  const input = (name, properties) => {
    const node = element(properties.rows ? 'textarea' : 'input', {
      ...properties,
      name,
      value: draft[name],
      oninput: () => {
        draft[name] = node.value;
        update();
      },
    });
    return node;
  };
  const day = input('day', { type: 'date' });
  const hour = input('hour', { type: 'time' });
  const place = input('place', { type: 'text', maxLength: MAX_PLACE });
  const until = input('until', { type: 'date', required: true });
  const eventFields = element(
    'div',
    { className: 'tres' },
    field('Día', day),
    field('Hora', hour),
    field('Lugar (opcional)', place),
  );

  const file = element('input', {
    type: 'file',
    accept: 'image/jpeg,image/png,image/webp',
    'aria-label': 'Foto o afiche',
    onchange: async () => {
      if (!file.files[0]) return;
      showError(error);
      try {
        draft.photo = await readPhoto(file.files[0]);
      } catch {
        showError(error, 'No pudimos abrir esa foto. Elige otra en JPG o PNG.');
      }
      file.value = '';
      update();
    },
  });
  const removePhoto = button(
    'Quitar foto',
    () => {
      draft.photo = null;
      update();
    },
    'texto rojo',
  );

  /** Pone al día la vista y lo que depende del tipo de anuncio. */
  function update() {
    const isEvent = draft.kind === 'evento';
    eventFields.hidden = !isEvent;
    day.required = isEvent;
    hour.required = isEvent;
    if (!saved) day.min = today;
    until.min = isEvent ? draft.day : '';
    if (!saved && (!isEvent || !draft.day)) until.min = today;
    if (!draft.until) until.value = getUntil(draft);
    removePhoto.hidden = !(draft.photo || (draft.photo === undefined && saved?.hasPhoto));
    preview.replaceChildren(renderPreview(draft, saved));
  }

  const submit = element('button', {
    type: 'submit',
    text: saved ? 'Guardar cambios' : 'Publicar para todos',
  });
  const save = () => {
    const isEvent = draft.kind === 'evento';
    return send('anuncio', draft.id, {
      action: saved ? 'corregir' : 'publicar',
      kind: draft.kind,
      title: draft.title,
      text: draft.text,
      place: isEvent ? draft.place : '',
      startsAt: isEvent ? toTime(draft.day, draft.hour) : null,
      until: endOfDay(until.value),
      link: draft.link,
      ...(draft.photo !== undefined && { photo: draft.photo && draft.photo.split(',')[1] }),
      ...(!saved && { notify: draft.notify }),
    });
  };
  const form = element(
    'form',
    {
      className: 'pila',
      onsubmit: (event) => {
        event.preventDefault();
        showError(error);
        if (!draft.title.trim() || !draft.text.trim()) {
          showError(error, 'Escribe el título y el texto.');
          return;
        }
        refresh.run(async () => {
          const done = await ask({
            title: saved ? 'Guardar los cambios' : 'Publicar para todos',
            detail: saved
              ? 'Se corrige en la app para todos. No se envía otra notificación.'
              : `Lo verán todas las cuentas de la app (hoy son ${count(data.users.length, 'cuenta', 'cuentas')}).${
                  draft.notify
                    ? ' También llega una notificación, que no se puede devolver.'
                    : ' No se envía notificación.'
                }`,
            confirm: saved ? 'Guardar cambios' : 'Sí, publicar',
            action: save,
          });
          if (!done) return;
          delete data.drafts[key];
          forgetPhotos('anuncio', draft.id);
          notify(saved ? 'Cambios guardados.' : 'Anuncio publicado.');
          await refresh.data();
          location.hash = '#/anuncios';
        });
      },
    },
    card(
      'Qué quieres contar',
      element(
        'div',
        {
          onchange: ({ target }) => {
            draft.kind = target.value;
            update();
          },
        },
        choices('Tipo', 'kind', announcementKinds, draft.kind),
      ),
      field(
        'Título',
        input('title', { type: 'text', maxLength: MAX_TITLE, required: true, autocomplete: 'off' }),
      ),
      eventFields,
      field('Texto', input('text', { rows: 9, maxLength: MAX_TEXT, required: true })),
    ),
    card(
      'Foto y enlace (opcional)',
      element('div', { className: 'acciones' }, file, removePhoto),
      field(
        'Página con más información',
        input('link', {
          type: 'url',
          maxLength: MAX_LINK,
          placeholder: 'https://',
          pattern: 'https://.+',
          title: 'Una dirección que empiece por https://',
        }),
      ),
    ),
    card(
      'Cuándo y a quién',
      field('Se ve en la app hasta', until),
      !saved &&
        element(
          'label',
          { className: 'opcion' },
          element('input', {
            type: 'checkbox',
            checked: draft.notify,
            onchange: ({ target }) => {
              draft.notify = target.checked;
            },
          }),
          'Enviar también una notificación a los teléfonos',
        ),
      !saved &&
        muted(
          'De 10 p. m. a 6 a. m. llega sin sonido. Cada persona puede apagar los anuncios en su app.',
        ),
    ),
    error,
    element(
      'div',
      { className: 'acciones' },
      submit,
      saved && button('Borrar anuncio', () => erase(saved, key, refresh), 'texto rojo'),
    ),
  );

  root.replaceChildren(
    link('#/anuncios', 'Volver a Anuncios'),
    element(
      'div',
      { className: 'cabeza' },
      element('h1', { text: saved ? 'Corregir anuncio' : 'Nuevo anuncio', tabIndex: -1 }),
      !saved &&
        button(
          'Usar el texto de la temporada de pólvora',
          () => {
            Object.assign(draft, fireworks);
            renderForm(root, saved, refresh);
          },
          'contorno',
        ),
    ),
    element(
      'div',
      { className: 'dos detalle-mascota' },
      form,
      element('div', { className: 'vista-fija' }, card('Así se verá en la app', preview)),
    ),
  );
  update();
}

const erase = (item, key, refresh) =>
  refresh.run(async () => {
    const done = await ask({
      title: `Borrar "${item.title}"`,
      detail: 'Deja de verse en la app para todos, con su foto. No se puede deshacer.',
      confirm: 'Borrar anuncio',
      danger: true,
      action: () => send('anuncio', item.id, { action: 'borrar' }),
    });
    if (!done) return;
    delete data.drafts[key];
    notify('Anuncio borrado.');
    await refresh.data();
    location.hash = '#/anuncios';
  });

const columns = [
  {
    title: 'Anuncio',
    render: (item) =>
      element(
        'div',
        { className: 'quien' },
        item.hasPhoto
          ? photo('anuncio', item.id, '', 'mini')
          : element('span', { className: 'mini' }, icon('anuncios')),
        element(
          'span',
          {},
          link(`#/anuncios/${item.id}`, item.title),
          element('span', {
            className: 'suave',
            text: item.startsAt
              ? `${announcementKinds[item.kind]}, ${describeDate(item.startsAt)}`
              : announcementKinds[item.kind],
          }),
        ),
      ),
  },
  { title: 'Estado', render: statusBadge },
  { title: 'Notificación', render: (item) => (item.notify ? 'Enviada' : 'Sin enviar') },
  { title: 'Publicado', className: 'fecha', render: (item) => describeDay(item.createdAt) },
  { title: 'Se ve hasta', className: 'fecha', render: (item) => describeDay(item.until) },
];

function renderList(root, page = 0) {
  root.replaceChildren(
    element(
      'div',
      { className: 'cabeza' },
      element('h1', { text: 'Anuncios' }),
      element('a', { className: 'boton', href: '#/anuncios/nuevo', text: 'Nuevo anuncio' }),
    ),
    muted('Eventos, noticias y consejos para todas las personas que usan la app.'),
    table({
      columns,
      items: data.announcements,
      getHref: ({ id }) => `#/anuncios/${id}`,
      empty: 'Todavía no has publicado anuncios. Prueba con el de la temporada de pólvora.',
      page,
      onPage: (next) => {
        renderList(root, next);
        root.scrollTop = 0;
      },
    }),
  );
}

export function renderAnnouncements(root, id, refresh) {
  if (!id) renderList(root);
  else if (id === 'nuevo') renderForm(root, null, refresh);
  else {
    const saved = findAnnouncement(id);
    if (saved) renderForm(root, saved, refresh);
    else {
      root.replaceChildren(
        link('#/anuncios', 'Volver a Anuncios'),
        element('h1', { text: 'Este anuncio ya no existe' }),
      );
    }
  }
}
