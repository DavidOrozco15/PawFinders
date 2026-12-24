import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  type DocumentData,
  getDoc,
  GeoPoint,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { emulators } from '../../firebase.json';

const rules = readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8');

describe('PER-05: reglas de Escríbenos', () => {
  let env: RulesTestEnvironment;
  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: 'demo-pawfinders-quejas',
      firestore: { rules },
    });
  });
  afterAll(() => env.cleanup());
  beforeEach(() => env.clearFirestore());

  const as = (uid: string, claims = {}) =>
    env.authenticatedContext(uid, { email_verified: true, ...claims }).firestore();
  const seed = (path: string, data: object) =>
    env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), path), data));

  const complaint = (changes = {}) => ({
    uid: 'ana',
    kind: 'queja',
    text: 'No me llegan los avisos',
    createdAt: serverTimestamp(),
    ...changes,
  });
  const send = (id: string, count: number, data = complaint(), db = as('ana')) => {
    const batch = writeBatch(db);
    batch.set(doc(db, 'complaints', id), data);
    batch.set(doc(db, 'users/ana/limits/complaints'), {
      complaintId: id,
      last: serverTimestamp(),
      count,
    });
    return batch.commit();
  };

  it('solo quien lo envió lo lee, y nadie lo cambia ni se responde a sí mismo', async () => {
    await assertSucceeds(send('uno', 1));
    await assertSucceeds(getDoc(doc(as('ana'), 'complaints/uno')));
    await assertSucceeds(
      getDocs(query(collection(as('ana'), 'complaints'), where('uid', '==', 'ana'))),
    );
    // Ni siquiera con el permiso del panel: el panel lee por medio del servidor.
    for (const db of [
      as('eva'),
      as('eva', { admin: true }),
      as('ana', { email_verified: false }),
    ]) {
      await assertFails(getDoc(doc(db, 'complaints/uno')));
      await assertFails(getDocs(collection(db, 'complaints')));
    }
    await assertFails(updateDoc(doc(as('ana'), 'complaints/uno'), { reply: 'Listo' }));
    await assertFails(deleteDoc(doc(as('ana'), 'complaints/uno')));
  });

  it('rechaza mensajes con otros datos, de otra persona o sin anotar en el límite', async () => {
    for (const changes of [
      { uid: 'eva' },
      { kind: 'otro' },
      { text: 'Corto' },
      { text: 'a'.repeat(1001) },
      { reply: 'Hola' },
      { createdAt: Timestamp.fromMillis(0) },
    ]) {
      await assertFails(send('malo', 1, complaint(changes)));
    }
    await assertFails(send('uno', 1, complaint(), as('eva')));
    await assertFails(send('uno', 1, complaint(), as('ana', { email_verified: false })));
    await assertFails(setDoc(doc(as('ana'), 'complaints/uno'), complaint()));
  });

  it('quien escribió solo puede marcar que leyó la respuesta', async () => {
    await assertSucceeds(send('uno', 1));
    const ref = (db: ReturnType<typeof as>) => doc(db, 'complaints/uno');
    await assertSucceeds(updateDoc(ref(as('ana')), { seenAt: serverTimestamp() }));
    // También si está suspendida: así lee la respuesta a su reclamo.
    const suspended = as('ana', { suspended: true });
    await assertSucceeds(updateDoc(ref(suspended), { seenAt: serverTimestamp() }));
    await assertFails(updateDoc(ref(as('ana')), { seenAt: Timestamp.fromMillis(0) }));
    await assertFails(updateDoc(ref(as('ana')), { seenAt: serverTimestamp(), text: 'Otro texto' }));
    await assertFails(updateDoc(ref(as('eva')), { seenAt: serverTimestamp() }));
  });

  it('los anuncios los lee cualquier cuenta activa, y desde la app nadie los escribe', async () => {
    await seed('announcements/uno', { title: 'Caminata', until: Timestamp.now() });
    await assertSucceeds(getDocs(collection(as('ana'), 'announcements')));
    for (const db of [as('ana', { suspended: true }), as('ana', { email_verified: false })]) {
      await assertFails(getDoc(doc(db, 'announcements/uno')));
    }
    for (const db of [as('ana'), as('ana', { admin: true })]) {
      await assertFails(setDoc(doc(db, 'announcements/dos'), { title: 'Hola' }));
      await assertFails(updateDoc(doc(db, 'announcements/uno'), { title: 'Hola' }));
      await assertFails(deleteDoc(doc(db, 'announcements/uno')));
    }
  });

  it('SEG-08: deja enviar 5 al día', async () => {
    for (let i = 1; i <= 5; i++) await assertSucceeds(send(`m${i}`, i));
    await assertFails(send('m6', 6));
    await assertFails(send('m6', 1));
    await seed('users/ana/limits/complaints', {
      complaintId: 'm5',
      last: Timestamp.fromMillis(Date.now() - 25 * 60 * 60 * 1000),
      count: 5,
    });
    await assertSucceeds(send('m6', 1));
  });

  it('los casos y el historial del panel están cerrados para cualquier cuenta', async () => {
    for (const path of ['cases/mensaje_uno', 'adminActions/uno', 'userNotes/ana']) {
      await seed(path, { status: 'nuevo' });
      for (const db of [as('ana'), as('ana', { admin: true })]) {
        await assertFails(getDoc(doc(db, path)));
        await assertFails(setDoc(doc(db, path), { status: 'resuelto' }));
      }
    }
  });
});

describe('SEG-09: reglas de cuentas suspendidas y publicaciones retiradas', () => {
  let env: RulesTestEnvironment;
  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: 'demo-pawfinders-suspension',
      firestore: { rules },
    });
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      const removal = { from: 'perdida', reason: 'falsa', message: '', at: Timestamp.now() };
      await setDoc(doc(db, 'posts/activa'), { ownerId: 'ana', status: 'perdida' });
      await setDoc(doc(db, 'posts/retirada'), { ownerId: 'ana', status: 'retirada', removal });
      await setDoc(doc(db, 'suspensions/ana'), { reason: 'acoso' });
      await setDoc(doc(db, 'users/ana'), { name: 'Ana' });
    });
  });
  afterAll(() => env.cleanup());

  const as = (uid: string, claims = {}) =>
    env.authenticatedContext(uid, { email_verified: true, ...claims }).firestore();

  it('una publicación retirada solo la ve su dueño, que no la puede volver a mostrar', async () => {
    await assertSucceeds(getDoc(doc(as('eva'), 'posts/activa')));
    await assertFails(getDoc(doc(as('eva'), 'posts/retirada')));
    await assertFails(getDocs(collection(as('eva'), 'posts')));
    await assertSucceeds(getDoc(doc(as('ana'), 'posts/retirada')));
    await assertFails(updateDoc(doc(as('ana'), 'posts/retirada'), { status: 'perdida' }));
    await assertFails(
      updateDoc(doc(as('ana'), 'posts/retirada'), {
        status: 'en-casa',
        closedAt: serverTimestamp(),
        returnedBy: 'sola',
      }),
    );
  });

  it('una cuenta suspendida solo lee su suspensión y escribe para reclamar', async () => {
    const db = as('ana', { suspended: true });
    for (const path of ['posts/activa', 'posts/retirada', 'users/ana']) {
      await assertFails(getDoc(doc(db, path)));
    }
    await assertSucceeds(getDoc(doc(db, 'suspensions/ana')));
    await assertFails(getDoc(doc(as('eva'), 'suspensions/ana')));
    await assertFails(deleteDoc(doc(db, 'suspensions/ana')));
    const batch = writeBatch(db);
    batch.set(doc(db, 'complaints/uno'), {
      uid: 'ana',
      kind: 'apelacion',
      text: 'No fui yo, por favor revisen',
      createdAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users/ana/limits/complaints'), {
      complaintId: 'uno',
      last: serverTimestamp(),
      count: 1,
    });
    await assertSucceeds(batch.commit());
  });
});

/** La función corre en el proyecto de los emuladores, no en uno propio de esta prueba. */
describe('CON-08: servidor del panel', () => {
  const AUTH = `http://127.0.0.1:${emulators.auth.port}/identitytoolkit.googleapis.com/v1`;
  const WEB = `http://127.0.0.1:${emulators.hosting.port}`;
  const mark = `panel${Date.now()}`;
  let env: RulesTestEnvironment;
  beforeAll(async () => {
    env = await initializeTestEnvironment({ projectId: 'demo-pawfinders' });
  });
  afterAll(() => env.cleanup());

  const post = async (url: string, body: object, asAdmin = false) => {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(asAdmin && { Authorization: 'Bearer owner' }),
      },
      body: JSON.stringify(body),
    });
    expect(response.ok).toBe(true);
    return response.json();
  };
  /** Crea una cuenta y devuelve su sesión. */
  const createAccount = async (name: string, { admin = false, confirmed = true } = {}) => {
    const account = { email: `${name}-${mark}@correo.com`, password: 'Clave123' };
    const { localId } = await post(`${AUTH}/accounts:signUp?key=demo-key`, account);
    await post(
      `${AUTH}/projects/demo-pawfinders/accounts:update`,
      {
        localId,
        emailVerified: confirmed,
        customAttributes: JSON.stringify(admin ? { admin: true } : {}),
      },
      true,
    );
    const { idToken } = await post(`${AUTH}/accounts:signInWithPassword?key=demo-key`, {
      ...account,
      returnSecureToken: true,
    });
    return { ...account, uid: localId as string, token: idToken as string };
  };
  /** Sesión sin firma. Los emuladores la aceptan; Firebase real la rechaza. */
  const makeSession = (uid: string, authTime: number) => {
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    return `${encode({ alg: 'none', typ: 'JWT' })}.${encode({
      sub: uid,
      user_id: uid,
      admin: true,
      email_verified: true,
      auth_time: authTime,
      iat: now,
      exp: now + 3600,
      aud: 'demo-pawfinders',
      iss: 'https://securetoken.google.com/demo-pawfinders',
      firebase: { sign_in_provider: 'password', identities: {} },
    })}.`;
  };
  const call = async (path: string, token?: string, body?: object) => {
    const response = await fetch(`${WEB}/panel/api/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        'Content-Type': 'application/json',
      },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  };
  const save = (path: string, data: object) =>
    env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), path), data));
  const read = async (path: string) => {
    let data: DocumentData | undefined;
    await env.withSecurityRulesDisabled(async (context) => {
      data = (await getDoc(doc(context.firestore(), path))).data();
    });
    return data;
  };

  it('solo entra la cuenta dueña: nadie más lee ni cambia nada', async () => {
    const message = `ajeno-${mark}`;
    await save(`complaints/${message}`, {
      uid: 'laura',
      kind: 'queja',
      text: 'Mensaje privado',
      createdAt: Timestamp.now(),
    });
    const owner = await createAccount('dueno', { admin: true });
    const other = await createAccount('otra');
    const unconfirmed = await createAccount('sin', { admin: true, confirmed: false });
    const now = Math.floor(Date.now() / 1000);
    const cases: [string | undefined, number][] = [
      [undefined, 401],
      ['falso', 401],
      [other.token, 403],
      [unconfirmed.token, 403],
      [makeSession(owner.uid, now - 13 * 3600), 401],
    ];
    const id = `mensaje_${message}`;
    for (const [token, status] of cases) {
      for (const result of [
        await call('datos', token),
        await call(`caso?id=${id}`, token),
        await call(`foto?tipo=persona&id=${other.uid}`, token),
        await call(`publicacion?id=${message}`, token),
        await call(`persona?id=${other.uid}`, token),
        await call('historial', token),
        await call(`publicacion?id=${message}`, token, { action: 'borrar' }),
        await call(`persona?id=${other.uid}`, token, { action: 'borrar' }),
        await call(`mensaje?id=${message}`, token, { kind: 'aviso' }),
        await call(`caso?id=${id}`, token, { status: 'resuelto', note: '', reply: 'Hola' }),
      ]) {
        expect(result.status).toBe(status);
        expect(Object.keys(result.data)).toEqual(['error']);
      }
    }
    expect(await read(`cases/${id}`)).toBeUndefined();
    expect(await read(`complaints/${message}`)).not.toHaveProperty('reply');
    expect((await call('datos', owner.token)).status).toBe(200);
  }, 60_000);

  it('junta los reportes de una misma cosa, sin teléfonos ni señas, y guarda el estado', async () => {
    const owner = await createAccount('dueno2', { admin: true });
    const reported = await createAccount('reportada');
    const claimId = `reclamo-${mark}`;
    await save(`users/${reported.uid}`, { name: 'Andrés' });
    await save(`users/${reported.uid}/private/contact`, { phone: '3005550142' });
    await save(`claims/${claimId}`, {
      keeperId: 'laura',
      claimantId: reported.uid,
      claimantName: 'Andrés',
      sign: 'Lunar en la pata',
      photoPath: null,
      keeperContact: { phone: '3005550143' },
      createdAt: Timestamp.now(),
    });
    const report = (reporterId: string, reason: string, createdAt = Timestamp.now()) =>
      save(`reports/${reporterId}_reclamo_${claimId}`, {
        kind: 'reclamo',
        targetId: claimId,
        reporterId,
        reportedId: reported.uid,
        reason,
        ...(reason === 'dinero' && { detail: 'Me pidió dos millones' }),
        createdAt,
      });
    await report('laura', 'dinero');
    await report('camila', 'acoso');

    const id = `reporte_reclamo_${claimId}`;
    const find = async () =>
      (await call('datos', owner.token)).data.cases.find((item: { id: string }) => item.id === id);
    expect(await find()).toMatchObject({ amount: 2, status: 'nuevo', person: 'Andrés' });

    const { data } = await call(`caso?id=${id}`, owner.token);
    expect(data.person).toMatchObject({ name: 'Andrés', email: reported.email, reports: 2 });
    const details = data.reports.map(({ detail }: { detail: string }) => detail);
    expect(details.sort()).toEqual(['', 'Me pidió dos millones']);
    for (const secret of ['3005550142', '3005550143', 'Lunar', 'Clave123']) {
      expect(JSON.stringify(data)).not.toContain(secret);
    }

    const change = { status: 'resuelto', note: 'Ya hablé con Laura' };
    expect((await call(`caso?id=${id}`, owner.token, { ...change, status: 'x' })).status).toBe(400);
    // Un reporte no se responde.
    expect((await call(`caso?id=${id}`, owner.token, { ...change, reply: 'x' })).status).toBe(400);
    expect((await call(`caso?id=${id}`, owner.token, change)).data).toMatchObject(change);
    expect((await find()).status).toBe('resuelto');

    // Mover el caso no borra la nota.
    expect((await call(`caso?id=${id}`, owner.token, { status: 'revision' })).data).toMatchObject({
      status: 'revision',
      note: change.note,
    });
    await call(`caso?id=${id}`, owner.token, { status: 'resuelto' });

    // Otro reporte después de resolverlo lo abre otra vez y conserva la nota.
    await report('eva', 'falso', Timestamp.fromMillis(Date.now() + 1000));
    expect(await find()).toMatchObject({ amount: 3, status: 'nuevo' });
    expect((await call(`caso?id=${id}`, owner.token)).data.note).toBe(change.note);
  }, 60_000);

  it('la respuesta le llega a quien escribió, sin la nota interna', async () => {
    const owner = await createAccount('dueno3', { admin: true });
    const message = `propio-${mark}`;
    await save(`complaints/${message}`, {
      uid: 'laura',
      kind: 'sugerencia',
      text: 'Dos fotos',
      createdAt: Timestamp.now(),
    });
    const body = { status: 'revision', note: 'Para después', reply: 'Buena idea' };
    const result = await call(`caso?id=mensaje_${message}`, owner.token, body);
    expect(result.data).toMatchObject(body);
    const saved = await read(`complaints/${message}`);
    expect(saved).toMatchObject({ reply: 'Buena idea', text: 'Dos fotos' });
    expect(JSON.stringify(saved)).not.toContain('Para después');
    // Moverlo conserva la respuesta y su fecha.
    await call(`caso?id=mensaje_${message}`, owner.token, { status: 'resuelto' });
    expect(await read(`complaints/${message}`)).toEqual(saved);
    expect((await call('caso?id=mensaje_no-existe', owner.token)).status).toBe(404);
    expect((await call('caso?id=../users/x', owner.token)).status).toBe(404);
  }, 40_000);

  it('publica, corrige y borra anuncios', async () => {
    const owner = await createAccount('dueno-anuncios', { admin: true });
    const other = await createAccount('otra-anuncios');
    const id = `anuncio-${mark}`;
    const photo = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString('base64');
    const startsAt = Date.now() + 24 * 60 * 60 * 1000;
    const event = {
      kind: 'evento',
      title: ' Jornada de vacunación ',
      text: 'Lleva el carné.',
      place: 'Parque San Pío',
      startsAt,
      until: startsAt + 1000,
      link: 'https://ejemplo.com',
    };
    const act = async (body: object, token = owner.token) =>
      (await call(`anuncio?id=${id}`, token, body)).status;
    const publish = { action: 'publicar', ...event, photo, notify: true };

    expect(await act(publish, other.token)).toBe(403);
    for (const changes of [
      { kind: 'publicidad' },
      { title: '  ' },
      { title: 'a'.repeat(81) },
      { text: 'a'.repeat(2001) },
      { startsAt: null },
      { until: startsAt - 1 },
      { startsAt: 0, until: Date.now() - 1000 },
      { link: 'http://ejemplo.com' },
      { link: 'javascript:alert(1)' },
      { photo: Buffer.from('<svg>').toString('base64') },
      { notify: 'sí' },
      { action: 'constructor' },
    ]) {
      expect(await act({ ...publish, ...changes })).toBe(400);
    }
    expect(await read(`announcements/${id}`)).toBeUndefined();

    expect(await act(publish)).toBe(200);
    const saved = await read(`announcements/${id}`);
    expect(saved).toMatchObject({ title: 'Jornada de vacunación', place: event.place });
    // Un envío repetido no lo cambia ni lo notifica otra vez.
    expect(await act({ ...publish, title: 'Otro' })).toBe(200);
    expect(await read(`announcements/${id}`)).toMatchObject({
      title: saved?.title,
      photoPath: saved?.photoPath,
    });
    const readPhoto = () =>
      fetch(`${WEB}/panel/api/foto?tipo=anuncio&id=${id}`, {
        headers: { Authorization: `Bearer ${owner.token}` },
      }).then(({ status }) => status);
    expect(await readPhoto()).toBe(200);
    const find = async () =>
      (await call('datos', owner.token)).data.announcements.find(
        (item: { id: string }) => item.id === id,
      );
    expect(await find()).toMatchObject({ startsAt, hasPhoto: true, notify: true });

    // Sin `photo` se queda la misma. Una noticia no guarda fecha ni lugar.
    const news = { ...event, action: 'corregir', kind: 'noticia', title: 'Vacunas' };
    expect(await act(news)).toBe(200);
    expect(await find()).toMatchObject({
      title: 'Vacunas',
      startsAt: null,
      place: '',
      hasPhoto: true,
    });
    expect(await act({ ...news, photo: null })).toBe(200);
    expect(await find()).toMatchObject({ hasPhoto: false });

    expect(await act({ action: 'borrar' })).toBe(200);
    expect(await find()).toBeUndefined();
    expect(await act({ action: 'borrar' })).toBe(404);
  }, 60_000);

  const savePost = (id: string, ownerId: string, changes = {}) =>
    save(`posts/${id}`, {
      ownerId,
      name: 'Toby',
      species: 'perro',
      status: 'perdida',
      photoPath: `posts/${ownerId}/${id}/1.jpg`,
      place: 'Cabecera',
      location: new GeoPoint(7.12, -73.11),
      lostAt: Timestamp.now(),
      createdAt: Timestamp.now(),
      ...changes,
    });
  const readClaims = async (uid: string) => {
    const { users } = await post(
      `${AUTH}/projects/demo-pawfinders/accounts:lookup`,
      { localId: [uid] },
      true,
    );
    return users && JSON.parse(users[0].customAttributes || '{}');
  };

  it('SEG-09: muestra todas las fotos de una publicación', async () => {
    const owner = await createAccount('dueno-fotos', { admin: true });
    const id = `fotos-${mark}`;
    await savePost(id, 'laura', { morePhotos: [`posts/laura/${id}/2.jpg`] });
    expect((await call(`publicacion?id=${id}`, owner.token)).data).toMatchObject({
      extraPhotos: 1,
    });
    // Los archivos no existen: 500 es que buscó la foto y 404, que no hay una con ese número.
    const read = async (index: string) =>
      await fetch(`${WEB}/panel/api/foto?tipo=publicacion&id=${id}&numero=${index}`, {
        headers: { Authorization: `Bearer ${owner.token}` },
      }).then(({ status }) => status);
    expect(await read('1')).toBe(500);
    expect(await read('2')).toBe(404);
    expect(await read('x')).toBe(404);
  }, 40_000);

  it('SEG-09: retira, restaura, cierra y borra una publicación', async () => {
    const owner = await createAccount('dueno4', { admin: true });
    const id = `publicacion-${mark}`;
    await savePost(id, 'laura');
    const act = async (body: object) =>
      (await call(`publicacion?id=${id}`, owner.token, body)).status;

    expect(await act({ action: 'retirar', reason: 'x', message: '' })).toBe(400);
    expect(await act({ action: 'constructor' })).toBe(400);
    expect(await act({ action: 'retirar', reason: 'falsa', message: 'No existe' })).toBe(200);
    expect(await read(`posts/${id}`)).toMatchObject({
      status: 'retirada',
      removal: { from: 'perdida', reason: 'falsa', message: 'No existe' },
    });
    expect((await fetch(`${WEB}/p/${id}`)).status).toBe(404);
    expect(await act({ action: 'cerrar' })).toBe(400);
    expect(await act({ action: 'restaurar' })).toBe(200);
    expect(await read(`posts/${id}`)).toMatchObject({ status: 'perdida' });
    expect(await read(`posts/${id}`)).not.toHaveProperty('removal');
    expect(await act({ action: 'cerrar' })).toBe(200);
    expect(await read(`posts/${id}`)).toMatchObject({ status: 'en-casa' });

    await save(`notices/${id}_eva`, {
      postId: id,
      ownerId: 'laura',
      finderId: 'eva',
      finderContact: { phone: '3005550199' },
      photoPath: null,
      createdAt: Timestamp.now(),
    });
    const { data } = await call(`publicacion?id=${id}`, owner.token);
    expect(data.messages).toMatchObject([{ kind: 'aviso', personId: 'eva', shared: true }]);
    expect(JSON.stringify(data)).not.toContain('3005550199');
    expect((await call(`mensaje?id=${id}_eva`, owner.token, { kind: 'aviso' })).status).toBe(200);
    expect(await read(`notices/${id}_eva`)).toBeUndefined();

    expect(await act({ action: 'borrar' })).toBe(200);
    expect(await read(`posts/${id}`)).toBeUndefined();
    const { actions } = (await call('historial', owner.token)).data;
    expect(
      actions
        .filter(({ target }: { target: string }) => target === id)
        .map(({ action }: { action: string }) => action)
        .sort(),
    ).toEqual(['borrar-aviso', 'borrar-publicacion', 'cerrar', 'restaurar', 'retirar']);
  }, 60_000);

  it('SEG-09: suspende, reactiva y borra una cuenta, pero nunca una del panel', async () => {
    const owner = await createAccount('dueno5', { admin: true });
    const user = await createAccount('suspendida');
    const id = `suspendida-${mark}`;
    const removed = `retirada-${mark}`;
    await savePost(id, user.uid);
    await savePost(removed, user.uid, {
      status: 'retirada',
      removal: { from: 'perdida', reason: 'falsa', message: '', at: Timestamp.now() },
    });
    const act = async (body: object, uid = user.uid) =>
      (await call(`persona?id=${uid}`, owner.token, body)).status;
    const suspend = { action: 'suspender', reason: 'acoso', message: '', days: 7, hide: true };

    expect(await act({ ...suspend, days: 3 })).toBe(400);
    expect(await act(suspend, owner.uid)).toBe(409);
    expect(await act({ action: 'borrar' }, owner.uid)).toBe(409);
    expect(await act(suspend)).toBe(200);
    expect(await readClaims(user.uid)).toEqual({ suspended: true });
    expect(await read(`suspensions/${user.uid}`)).toMatchObject({ reason: 'acoso' });
    expect(await read(`posts/${id}`)).toMatchObject({ status: 'retirada' });

    expect(await act({ action: 'reactivar' })).toBe(200);
    expect(await readClaims(user.uid)).toEqual({});
    expect(await read(`suspensions/${user.uid}`)).toBeUndefined();
    expect(await read(`posts/${id}`)).toMatchObject({ status: 'perdida' });
    // La que se retiró por otro motivo sigue retirada.
    expect(await read(`posts/${removed}`)).toMatchObject({ status: 'retirada' });

    // Una suspensión con la fecha cumplida se quita sola al abrir el panel.
    expect(await act(suspend)).toBe(200);
    await save(`suspensions/${user.uid}`, {
      reason: 'acoso',
      message: '',
      until: Timestamp.fromMillis(Date.now() - 1000),
      createdAt: Timestamp.now(),
    });
    await call('datos', owner.token);
    expect(await readClaims(user.uid)).toEqual({});

    expect(await act({ action: 'nota', note: 'Llamar el lunes' })).toBe(200);
    expect((await call(`persona?id=${user.uid}`, owner.token)).data.note).toBe('Llamar el lunes');
    expect(await act({ action: 'borrar' })).toBe(200);
    expect(await readClaims(user.uid)).toBeUndefined();
    for (const path of [`posts/${id}`, `userNotes/${user.uid}`, `users/${user.uid}`]) {
      expect(await read(path)).toBeUndefined();
    }
  }, 60_000);

  it('la página del panel no se puede meter en otra ni aparece en buscadores', async () => {
    const page = await fetch(`${WEB}/panel`);
    expect(page.status).toBe(200);
    expect(page.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(page.headers.get('x-robots-tag')).toBe('noindex');
  });
});
