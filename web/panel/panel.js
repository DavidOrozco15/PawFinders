// CON-08 y SEG-09: panel web del dueño. Esta parte maneja la entrada, el menú y qué sección se ve.
import { renderAnnouncements } from './anuncios.js';
import {
  clearPhotos,
  closeSession,
  describeError,
  hasSession,
  SessionError,
  signIn,
} from './api.js';
import { clearData, data, getPending, getPetName, loadData } from './datos.js';
import { renderHistory } from './historial.js';
import { renderMap } from './mapa.js';
import { renderPost, renderPosts } from './mascotas.js';
import { renderCases } from './quejas.js';
import { renderSummary } from './resumen.js';
import { postStatuses } from './textos.js';
import { element, icon, matches, number, runButton, showError } from './ui.js';
import { renderUser, renderUsers } from './usuarios.js';

const byId = (id) => document.getElementById(id);
const content = byId('contenido');

const sections = {
  resumen: ['Resumen', (root) => renderSummary(root)],
  mapa: ['Mapa', (root, id) => renderMap(root, id)],
  mascotas: [
    'Mascotas',
    (root, id, ...rest) => (id ? renderPost(root, id, ...rest) : renderPosts(root)),
  ],
  usuarios: [
    'Usuarios',
    (root, id, ...rest) => (id ? renderUser(root, id, ...rest) : renderUsers(root)),
  ],
  quejas: ['Quejas y reportes', (root, id, ...rest) => renderCases(root, id, ...rest)],
  anuncios: ['Anuncios', (root, id, ...rest) => renderAnnouncements(root, id, ...rest)],
  historial: ['Historial', (root, _, __, isCurrent) => renderHistory(root, isCurrent)],
};

/** Después de esto, al volver a la pestaña se traen los datos otra vez. */
const STALE = 5 * 60 * 1000;

/** `#/mascotas/abc` abre esa mascota. */
function getRoute() {
  const [, section, id = ''] = location.hash.match(/^#\/(\w+)(?:\/([\w-]+))?$/) ?? [];
  return section in sections ? { section, id } : { section: 'resumen', id: '' };
}

let visit = 0;
let leave = null;

/** Muestra el error arriba, o vuelve a la entrada si la sesión ya no sirve. */
function handleError(error) {
  if (error instanceof SessionError) showSignIn(error.message);
  else {
    showError(byId('error-panel'), describeError(error));
    content.scrollTop = 0;
  }
}

const refresh = Object.assign(
  async () => {
    await loadData();
    render();
  },
  {
    /** Trae los datos sin cambiar lo que se ve. */
    data: async () => {
      await loadData();
      renderMenu();
    },
    /** Actualiza las cifras del menú. */
    menu: renderMenu,
    /** Hace algo y muestra qué falló. */
    run: async (action) => {
      showError(byId('error-panel'));
      try {
        await action();
      } catch (error) {
        handleError(error);
      }
    },
  },
);

function renderMenu() {
  const { section } = getRoute();
  const pending = getPending().length;
  byId('menu').replaceChildren(
    ...Object.entries(sections).map(([name, [title]]) =>
      element(
        'a',
        { href: `#/${name}`, ...(name === section && { 'aria-current': 'page' }) },
        icon(name),
        element('span', { text: title }),
        name === 'quejas' &&
          pending > 0 &&
          element('b', { text: number(pending), title: 'Sin atender' }),
      ),
    ),
  );
  byId('quien').textContent = data.email;
}

function render() {
  const { section, id } = getRoute();
  const current = ++visit;
  const isCurrent = () => current === visit;
  leave?.();
  leave = null;
  showError(byId('error-panel'));
  renderMenu();
  const [title, show] = sections[section];
  document.title = `${title} | Panel de PawFinders`;
  content.className = `seccion-${section}`;
  if (id && section !== 'mapa') {
    content.replaceChildren(element('p', { className: 'suave', text: 'Cargando…' }));
  }
  const result = show(content, id, refresh, isCurrent);
  if (typeof result === 'function') leave = result;
  else result?.catch((error) => isCurrent() && handleError(error));
}

/** Busca en todo el panel. */
function renderSearch() {
  const text = byId('buscar').value.trim();
  const results = byId('resultados');
  results.hidden = !text;
  if (!text) return;
  const users = data.users.filter((user) => matches(text, user.name, user.email)).slice(0, 5);
  const posts = data.posts
    .filter((post) => matches(text, post.name, post.breed, post.color, post.place))
    .slice(0, 5);
  const item = (href, name, detail) =>
    element(
      'a',
      { href, onclick: closeSearch },
      element('b', { text: name }),
      element('span', { className: 'suave', text: detail }),
    );
  results.replaceChildren(
    ...(posts.length ? [element('h2', { text: 'Mascotas' })] : []),
    ...posts.map((post) =>
      item(
        `#/mascotas/${post.id}`,
        getPetName(post),
        [postStatuses[post.status], post.place || post.city].filter(Boolean).join(', '),
      ),
    ),
    ...(users.length ? [element('h2', { text: 'Usuarios' })] : []),
    ...users.map((user) => item(`#/usuarios/${user.id}`, user.name || 'Sin nombre', user.email)),
    ...(posts.length || users.length
      ? []
      : [element('p', { className: 'suave', text: 'No encontramos nada con ese texto.' })]),
  );
}

function closeSearch() {
  byId('buscar').value = '';
  byId('resultados').hidden = true;
}

/** Vuelve a la entrada y quita de la página todo lo que se estaba viendo. */
function showSignIn(message) {
  visit++;
  leave?.();
  leave = null;
  closeSession();
  clearData();
  clearPhotos();
  closeSearch();
  content.replaceChildren();
  byId('resultados').replaceChildren();
  byId('quien').textContent = '';
  document.querySelectorAll('dialog').forEach((dialog) => dialog.close());
  byId('panel').hidden = true;
  byId('entrada').hidden = false;
  byId('clave').value = '';
  showError(byId('error-entrada'), message);
  byId('correo').focus();
}

async function open() {
  await loadData();
  byId('entrada').hidden = true;
  byId('panel').hidden = false;
  render();
}

byId('formulario').addEventListener('submit', async (event) => {
  event.preventDefault();
  showError(byId('error-entrada'));
  try {
    await runButton(byId('entrar'), async () => {
      await signIn(byId('correo').value.trim(), byId('clave').value);
      await open();
      byId('formulario').reset();
    });
  } catch (error) {
    closeSession();
    showError(byId('error-entrada'), describeError(error));
  }
});
byId('salir').addEventListener('click', () => showSignIn());
byId('actualizar').addEventListener('click', () =>
  refresh.run(() => runButton(byId('actualizar'), refresh)),
);
byId('buscar').addEventListener('input', renderSearch);
byId('buscar').addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeSearch();
  if (event.key === 'Enter') byId('resultados').querySelector('a')?.click();
});
document.addEventListener('click', (event) => {
  if (!event.target.closest('.buscador')) byId('resultados').hidden = true;
});
window.addEventListener('hashchange', () => {
  if (byId('panel').hidden) return;
  render();
  content.scrollTop = 0;
});
document.addEventListener('visibilitychange', () => {
  const old = data.loadedAt && Date.now() - data.loadedAt > STALE;
  // No cambia la pantalla: se podría estar escribiendo algo.
  if (!document.hidden && old) refresh.data().catch(handleError);
});

if (hasSession()) open().catch((error) => showSignIn(describeError(error)));
else showSignIn();
