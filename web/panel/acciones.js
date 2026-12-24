// Lo que el dueño puede hacer con una publicación, un mensaje o una cuenta. Siempre pregunta antes.
import { post as send, sendPasswordReset } from './api.js';
import { getPetName } from './datos.js';
import { removalReasons, suspensionReasons } from './textos.js';
import { ask, choices, element, field, notify } from './ui.js';

const MAX_TEXT = 1000;
const messageField = () =>
  field(
    'Mensaje para la persona (opcional)',
    element('textarea', { name: 'message', maxLength: MAX_TEXT }),
  );

/** Hace lo que se confirmó y vuelve a traer los datos. */
async function confirm(options, done, refresh, section) {
  if (!(await ask(options))) return false;
  notify(done);
  // Lo que se acaba de borrar ya no se puede mostrar.
  if (section && !location.hash.startsWith('#/quejas')) location.hash = `#/${section}`;
  await refresh();
  return true;
}

export const removePost = (post, refresh) =>
  confirm(
    {
      title: `Retirar a ${getPetName(post)}`,
      detail:
        'Deja de verse en el mapa, en las listas y en su página web. Su dueño verá el motivo en la app y podrá pedir que lo revises. Puedes restaurarla cuando quieras.',
      fields: [choices('Motivo', 'reason', removalReasons, 'falsa'), messageField()],
      confirm: 'Retirar publicación',
      danger: true,
      action: ({ reason, message }) =>
        send('publicacion', post.id, { action: 'retirar', reason, message }),
    },
    'Publicación retirada.',
    refresh,
  );

export const restorePost = (post, refresh) =>
  confirm(
    {
      title: `Restaurar a ${getPetName(post)}`,
      detail: 'Vuelve a verse en la app como estaba antes.',
      confirm: 'Restaurar',
      action: () => send('publicacion', post.id, { action: 'restaurar' }),
    },
    'Publicación restaurada.',
    refresh,
  );

export const closePost = (post, refresh) =>
  confirm(
    {
      title: `¿${getPetName(post)} ya está en casa?`,
      detail:
        'El caso se cierra como si lo hiciera su dueño, y se avisa a los vecinos que lo seguían. No se puede volver a abrir: se borran el lugar y la descripción.',
      confirm: 'Sí, cerrar el caso',
      action: () => send('publicacion', post.id, { action: 'cerrar' }),
    },
    'Caso cerrado.',
    refresh,
  );

export const erasePost = (post, refresh) =>
  confirm(
    {
      title: `Borrar a ${getPetName(post)} para siempre`,
      detail:
        'Se borran la publicación, sus fotos y los avisos, pistas y reclamos que recibió. No se puede deshacer. Si solo quieres que no se vea, retírala.',
      confirm: 'Borrar para siempre',
      danger: true,
      action: () => send('publicacion', post.id, { action: 'borrar' }),
    },
    'Publicación borrada.',
    refresh,
    'mascotas',
  );

export const eraseMessage = ({ id, kind }, refresh) =>
  confirm(
    {
      title: `Borrar este ${kind === 'pista' ? 'mensaje' : kind}`,
      detail: 'Las dos personas dejan de verlo, con su foto y su teléfono. No se puede deshacer.',
      confirm: 'Borrar',
      danger: true,
      action: () => send('mensaje', id, { kind }),
    },
    'Mensaje borrado.',
    refresh,
  );

const durations = { 7: '7 días', 30: '30 días', '': 'Sin fecha de fin' };

export const suspendUser = (user, refresh) =>
  confirm(
    {
      title: `Suspender a ${user.name || user.email}`,
      detail:
        'No podrá ver el mapa, publicar ni escribirle a nadie. Verá el motivo en la app, y podrá escribirte y borrar su cuenta.',
      fields: [
        choices('Motivo', 'reason', suspensionReasons, 'falsas'),
        choices('Cuánto tiempo', 'days', durations, '7'),
        element(
          'label',
          { className: 'opcion' },
          element('input', { type: 'checkbox', name: 'hide', checked: true }),
          'Ocultar también sus publicaciones activas',
        ),
        messageField(),
      ],
      confirm: 'Suspender cuenta',
      danger: true,
      action: ({ reason, days, hide, message }) =>
        send('persona', user.id, {
          action: 'suspender',
          reason,
          message,
          days: days ? Number(days) : null,
          hide: hide === 'on',
        }),
    },
    'Cuenta suspendida.',
    refresh,
  );

export const restoreUser = (user, refresh) =>
  confirm(
    {
      title: `Reactivar a ${user.name || user.email}`,
      detail: 'Vuelve a usar la app, y se muestran las publicaciones que ocultó la suspensión.',
      confirm: 'Reactivar cuenta',
      action: () => send('persona', user.id, { action: 'reactivar' }),
    },
    'Cuenta reactivada.',
    refresh,
  );

export const eraseUser = (user, refresh) =>
  confirm(
    {
      title: `Borrar la cuenta de ${user.name || user.email}`,
      detail:
        'Se borra todo lo suyo: perfil, mascotas, publicaciones, fotos y mensajes. No se puede deshacer. Escribe su correo para confirmar.',
      fields: [
        field(
          user.email,
          element('input', {
            name: 'email',
            required: true,
            autocomplete: 'off',
            // Solo deja enviar el mismo correo.
            pattern: user.email.replace(/[\\^$.*+?()[\]{}|\-/&!#%,:;<=>@`~]/g, '\\$&'),
            title: 'Escribe el mismo correo',
          }),
        ),
      ],
      confirm: 'Borrar cuenta para siempre',
      danger: true,
      action: () => send('persona', user.id, { action: 'borrar' }),
    },
    'Cuenta borrada.',
    refresh,
    'usuarios',
  );

export const resetPassword = (user) =>
  confirm(
    {
      title: 'Enviar correo para cambiar la contraseña',
      detail: `Le llega a ${user.email}. Su contraseña actual sigue sirviendo hasta que la cambie.`,
      confirm: 'Enviar correo',
      action: () => sendPasswordReset(user.email),
    },
    'Correo enviado.',
    async () => {},
  );
