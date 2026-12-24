// Cómo se llama cada cosa en el panel.
export const caseStatuses = { nuevo: 'Nuevo', revision: 'En revisión', resuelto: 'Resuelto' };
export const reportKinds = {
  publicacion: 'Publicación',
  aviso: 'Aviso',
  pista: 'Pista',
  reclamo: 'Reclamo',
};
export const messageKinds = {
  queja: 'Queja',
  problema: 'Algo no funciona',
  sugerencia: 'Sugerencia',
  datos: 'Mis datos personales',
  apelacion: 'Pide revisar una decisión',
};
export const reportReasons = {
  falso: 'Es un reporte falso',
  dinero: 'Pide dinero para devolverla',
  acoso: 'Acoso o amenazas',
  maltrato: 'Muestra maltrato animal',
  otra: 'Otra cosa',
};
export const postStatuses = {
  perdida: 'Perdida',
  encontrada: 'Encontrada',
  'en-casa': 'En casa',
  retirada: 'Retirada',
};
export const species = { perro: 'Perro', gato: 'Gato', otra: 'Otra' };
export const returns = {
  aviso: 'Por un aviso de la app',
  busqueda: 'Su familia la encontró',
  sola: 'Volvió sola',
  familia: 'Quien la cuidaba halló a su familia',
};
/** Los mismos motivos que ve la persona en la app, en `src/lib/moderation.ts`. */
export const removalReasons = {
  falsa: 'Parece un reporte falso',
  dinero: 'Pide dinero por la mascota',
  maltrato: 'Muestra maltrato animal',
  ofensiva: 'Contenido ofensivo o datos personales',
  repetida: 'Ya había una de la misma mascota',
  otra: 'No cumple las normas',
};
export const suspensionReasons = {
  falsas: 'Publicó reportes falsos',
  dinero: 'Pidió dinero por una mascota',
  acoso: 'Acoso o amenazas',
  maltrato: 'Publicó maltrato animal',
  normas: 'No cumplió las normas',
};
export const removalNames = { ...removalReasons, suspension: 'Su cuenta está suspendida' };
export const claimAnswers = { aceptado: 'Aceptado', rechazado: 'La seña no coincidió' };
export const announcementKinds = { evento: 'Evento', noticia: 'Noticia', consejo: 'Consejo' };
export const actions = {
  caso: 'Atendiste un caso',
  retirar: 'Retiraste una publicación',
  restaurar: 'Restauraste una publicación',
  cerrar: 'Cerraste una publicación',
  'borrar-publicacion': 'Borraste una publicación',
  'borrar-aviso': 'Borraste un aviso',
  'borrar-pista': 'Borraste una pista',
  'borrar-reclamo': 'Borraste un reclamo',
  suspender: 'Suspendiste una cuenta',
  reactivar: 'Reactivaste una cuenta',
  'borrar-cuenta': 'Borraste una cuenta',
  nota: 'Escribiste una nota',
  anunciar: 'Publicaste un anuncio',
  'corregir-anuncio': 'Corregiste un anuncio',
  'borrar-anuncio': 'Borraste un anuncio',
};
export const NO_CITY = 'Otra zona';
