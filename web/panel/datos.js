// Lo que el panel ya trajo del servidor.
import { get } from './api.js';

/** `drafts` guarda lo que se está escribiendo en cada caso o anuncio, mientras no se cierre la sesión. */
export const data = {
  email: '',
  cases: [],
  posts: [],
  users: [],
  announcements: [],
  totals: {},
  loadedAt: 0,
  drafts: {},
};

export async function loadData() {
  Object.assign(data, await get('datos'), { loadedAt: Date.now() });
}

export function clearData() {
  Object.assign(data, {
    email: '',
    cases: [],
    posts: [],
    users: [],
    announcements: [],
    totals: {},
    loadedAt: 0,
    drafts: {},
  });
}

export const findUser = (id) => data.users.find((user) => user.id === id);
export const findPost = (id) => data.posts.find((post) => post.id === id);
export const findAnnouncement = (id) => data.announcements.find((item) => item.id === id);
export const getPosts = (ownerId) => data.posts.filter((post) => post.ownerId === ownerId);
/** Las publicaciones de prueba no tienen una cuenta detrás. */
export const getUserName = (id) => {
  const user = findUser(id);
  return user ? user.name || user.email : 'Sin cuenta';
};
export const getPetName = ({ name, status, removal }) =>
  name || ((removal?.from ?? status) === 'encontrada' ? 'Encontrada sin nombre' : 'Sin nombre');
/** Lo que la app muestra en el mapa. */
export const isOnMap = ({ status, offMap }) =>
  ['perdida', 'encontrada'].includes(status) && !offMap;
export const getPending = () => data.cases.filter(({ status }) => status === 'nuevo');
