import { execFileSync } from 'node:child_process';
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
  getDoc,
  getDocs,
  GeoPoint,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { getMetadata, ref, uploadBytes } from 'firebase/storage';

import { emulators } from '../../firebase.json';
import { getCell } from '../../functions/zone.js';
import { getTestGoogleToken } from '../../src/lib/test-google';

const rules = readFileSync(join(__dirname, '..', 'firestore.rules'), 'utf8');

describe('CON-08: reglas de reportes y bloqueos', () => {
  let env: RulesTestEnvironment;
  beforeAll(async () => {
    env = await initializeTestEnvironment({
      projectId: 'demo-pawfinders-abusos',
      firestore: { rules },
    });
  });
  afterAll(() => env.cleanup());
  const as = (uid: string, confirmed = true) =>
    env.authenticatedContext(uid, { email_verified: confirmed }).firestore();
  const seed = (path: string, data: object) =>
    env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), path), data));

  beforeEach(async () => {
    await env.clearFirestore();
    await seed('posts/milo', { ownerId: 'ana' });
    await seed('notices/milo_luis', { ownerId: 'ana', finderId: 'luis' });
    await seed('sightings/uno', { ownerId: 'ana', spotterId: 'luis' });
    await seed('claims/luna_luis', { keeperId: 'ana', claimantId: 'luis' });
  });

  const report = (
    reporterId: string,
    kind: string,
    targetId: string,
    reportedId: string,
    changes = {},
  ) => ({
    kind,
    targetId,
    reporterId,
    reportedId,
    reason: 'falso',
    createdAt: serverTimestamp(),
    ...changes,
  });
  const send = (data: ReturnType<typeof report>, db = as(data.reporterId)) =>
    setDoc(doc(db, 'reports', `${data.reporterId}_${data.kind}_${data.targetId}`), data);

  it('cada quien reporta solo lo que puede ver, y a su verdadero dueño', async () => {
    await assertSucceeds(send(report('eva', 'publicacion', 'milo', 'ana')));
    await assertSucceeds(send(report('ana', 'aviso', 'milo_luis', 'luis')));
    await assertSucceeds(send(report('luis', 'aviso', 'milo_luis', 'ana')));
    await assertSucceeds(send(report('ana', 'pista', 'uno', 'luis')));
    await assertSucceeds(send(report('ana', 'reclamo', 'luna_luis', 'luis')));
    await assertSucceeds(send(report('luis', 'reclamo', 'luna_luis', 'ana')));

    await assertFails(send(report('eva', 'publicacion', 'milo', 'luis')));
    await assertFails(send(report('eva', 'publicacion', 'inventada', 'ana')));
    await assertFails(send(report('eva', 'aviso', 'milo_luis', 'luis')));
    await assertFails(send(report('eva', 'reclamo', 'luna_luis', 'luis')));
    await assertFails(send(report('luis', 'pista', 'uno', 'ana')));
    await assertFails(send(report('ana', 'publicacion', 'milo', 'ana')));
  });

  it('rechaza reportes a nombre de otra persona, con otros datos o sin confirmar el correo', async () => {
    const good = report('eva', 'publicacion', 'milo', 'ana');
    await assertFails(send(good, as('luis')));
    await assertFails(send(good, as('eva', false)));
    await assertFails(setDoc(doc(as('eva'), 'reports/otro'), good));
    for (const changes of [
      { reason: 'porque sí' },
      { kind: 'otro' },
      { nota: 'Llámame' },
      { detail: '' },
      { detail: 'a'.repeat(301) },
      { createdAt: Timestamp.fromMillis(0) },
    ]) {
      await assertFails(send(report('eva', 'publicacion', 'milo', 'ana', changes)));
    }
  });

  it('repetirlo no lo duplica, y nadie lo lee ni lo borra', async () => {
    await assertSucceeds(send(report('eva', 'publicacion', 'milo', 'ana')));
    await assertSucceeds(send(report('eva', 'publicacion', 'milo', 'ana', { reason: 'dinero' })));
    const detail = 'Me pidió dos millones';
    await assertSucceeds(
      send(report('eva', 'publicacion', 'milo', 'ana', { reason: 'dinero', detail })),
    );
    for (const uid of ['ana', 'eva', 'luis']) {
      await assertFails(getDoc(doc(as(uid), 'reports/eva_publicacion_milo')));
      await assertFails(getDocs(collection(as(uid), 'reports')));
      await assertFails(deleteDoc(doc(as(uid), 'reports/eva_publicacion_milo')));
    }
  });

  it('solo quien bloquea ve, crea y quita sus bloqueos', async () => {
    const block = { label: 'Quien publicó a Milo', createdAt: serverTimestamp() };
    await assertSucceeds(setDoc(doc(as('eva'), 'users/eva/blocks/ana'), block));
    await assertSucceeds(getDocs(collection(as('eva'), 'users/eva/blocks')));
    await assertFails(getDoc(doc(as('ana'), 'users/eva/blocks/ana')));
    await assertFails(deleteDoc(doc(as('ana'), 'users/eva/blocks/ana')));
    await assertFails(setDoc(doc(as('ana'), 'users/eva/blocks/luis'), block));
    await assertFails(setDoc(doc(as('eva'), 'users/eva/blocks/eva'), block));
    await assertFails(
      setDoc(doc(as('eva'), 'users/eva/blocks/luis'), { ...block, label: '300 555 0142' }),
    );
    await assertSucceeds(deleteDoc(doc(as('eva'), 'users/eva/blocks/ana')));
  });
});

/** Las funciones corren en el proyecto de los emuladores, no en uno propio de esta prueba. */
describe('borrar datos en el servidor', () => {
  const AUTH = `http://127.0.0.1:${emulators.auth.port}/identitytoolkit.googleapis.com/v1/accounts`;
  const WEB = `http://127.0.0.1:${emulators.hosting.port}`;
  const BUCKET = 'gs://demo-pawfinders.appspot.com';
  let env: RulesTestEnvironment;
  beforeAll(async () => {
    env = await initializeTestEnvironment({ projectId: 'demo-pawfinders' });
  });
  afterAll(() => env.cleanup());

  type Context = Parameters<Parameters<typeof env.withSecurityRulesDisabled>[0]>[0];
  const run = async <T>(work: (context: Context) => Promise<T>): Promise<T> => {
    let result: T | undefined;
    await env.withSecurityRulesDisabled(async (context) => {
      result = await work(context);
    });
    return result as T;
  };
  const save = (path: string, data: object) =>
    run((context) => setDoc(doc(context.firestore(), path), data));
  const read = async (path: string) =>
    (await run((context) => getDoc(doc(context.firestore(), path)))).data();
  const savePhoto = (path: string) =>
    run(async (context) => {
      await uploadBytes(ref(context.storage(BUCKET), path), new Uint8Array(4), {
        contentType: 'image/jpeg',
      });
    });
  const hasPhoto = (path: string) =>
    run((context) =>
      getMetadata(ref(context.storage(BUCKET), path)).then(
        () => true,
        () => false,
      ),
    );
  const until = async (check: () => Promise<boolean>) => {
    for (let i = 0; i < 100; i++) {
      if (await check()) return;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    throw new Error('No llegó a tiempo');
  };
  const callAuth = async (action: string, body: object) => {
    const response = await fetch(`${AUTH}:${action}?key=demo-key`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return { ok: response.ok, data: await response.json() };
  };
  const erase = (token: string, from = 'web') =>
    fetch(`${WEB}/borrar-cuenta/confirmar`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from }),
    });
  const accepted = { version: 1, text: 'Autorizo', acceptedAt: Timestamp.now() };

  it('PER-04: borra la cuenta, sus datos y sus fotos, y nada de los demás', async () => {
    const account = { email: `borrar-${Date.now()}@correo.com`, password: 'Clave123' };
    const { data } = await callAuth('signUp', { ...account, returnSecureToken: true });
    const uid: string = data.localId;
    const kept = 'cuenta-vecina';

    const gone = {
      [`users/${uid}`]: { name: 'Ana' },
      [`users/${uid}/private/contact`]: { phone: '3005550142' },
      [`users/${uid}/pets/milo`]: { name: 'Milo' },
      [`users/${uid}/limits/posts`]: { postId: 'x' },
      [`users/${uid}/blocks/${kept}`]: { label: 'Vecino' },
      [`users/${uid}/consents/datos-v1`]: { ...accepted, type: 'datos' },
      [`users/${uid}/phoneShares/uno`]: { ...accepted, withdrawnAt: null, withUid: kept },
      [`alertSettings/${uid}`]: { cell: null },
      [`devices/telefono-${uid}`]: { uid },
      [`posts/borrar-${uid}`]: { ownerId: uid, status: 'encontrada', createdAt: Timestamp.now() },
      [`notices/recibido_${uid}`]: { ownerId: uid, finderId: kept, postId: 'a' },
      [`notices/enviado_${uid}`]: { ownerId: kept, finderId: uid, postId: 'b' },
      [`sightings/recibida-${uid}`]: { ownerId: uid, spotterId: kept, postId: 'a' },
      [`sightings/enviada-${uid}`]: { ownerId: kept, spotterId: uid, postId: 'b' },
      [`claims/enviado_${uid}`]: { keeperId: kept, claimantId: uid, postId: 'c' },
      [`claims/enviado_${uid}/private/contact`]: { phone: '3005550142' },
      [`complaints/mensaje-${uid}`]: { uid, kind: 'queja', text: 'No sirve' },
      [`cases/mensaje_mensaje-${uid}`]: { status: 'nuevo', note: 'Llamarle' },
      [`claims/recibido_${uid}`]: { keeperId: uid, claimantId: kept, postId: 'd' },
    };
    const photos = [
      `users/${uid}/profile/1.jpg`,
      `users/${uid}/pets/milo/1.jpg`,
      `posts/${uid}/p/1.jpg`,
      `notices/${uid}/${kept}/a/1.jpg`,
      `notices/${kept}/${uid}/b/1.jpg`,
      `sightings/${uid}/${kept}/recibida-${uid}/1.jpg`,
      `sightings/${kept}/${uid}/enviada-${uid}/1.jpg`,
      `claims/${kept}/${uid}/c/1.jpg`,
    ];
    const others = {
      [`users/${kept}`]: { name: 'Vecina' },
      [`posts/${kept}`]: { ownerId: kept, status: 'encontrada', createdAt: Timestamp.now() },
      [`notices/otro_${kept}`]: { ownerId: 'otro', finderId: kept, postId: 'z' },
    };
    const otherPhoto = `posts/${kept}/p/1.jpg`;
    for (const [path, value] of Object.entries({ ...gone, ...others })) await save(path, value);
    for (const path of [...photos, otherPhoto]) await savePhoto(path);

    expect((await erase('falso')).status).toBe(401);
    expect((await fetch(`${WEB}/borrar-cuenta/confirmar`)).status).toBe(405);
    expect(await read(`users/${uid}`)).toBeDefined();

    expect((await erase(data.idToken)).status).toBe(200);
    for (const path of Object.keys(gone))
      expect([path, await read(path)]).toEqual([path, undefined]);
    for (const path of photos) expect([path, await hasPhoto(path)]).toEqual([path, false]);
    for (const path of Object.keys(others)) expect(await read(path)).toBeDefined();
    expect(await hasPhoto(otherPhoto)).toBe(true);
    expect((await callAuth('signInWithPassword', account)).ok).toBe(false);

    const proof = await read(`deletedAccounts/${uid}`);
    expect(proof).toMatchObject({
      from: 'web',
      consents: [{ type: 'datos', version: 1, text: 'Autorizo' }],
    });
    for (const secret of [account.email, '3005550142', 'Ana', kept]) {
      expect(JSON.stringify(proof)).not.toContain(secret);
    }
  }, 40_000);

  describe('CTA-05: cuentas de Google', () => {
    const enter = (token: string) =>
      callAuth('signInWithIdp', {
        postBody: `id_token=${encodeURIComponent(token)}&providerId=google.com`,
        requestUri: 'http://localhost',
        returnSecureToken: true,
        returnIdpCredential: true,
      });
    const makeToken = (name: string) =>
      getTestGoogleToken({ email: `${name}-${Date.now()}@gmail.com`, name: 'Camila Rojas' });
    const getEmail = (token: string): string => JSON.parse(token).email;

    it('entra siempre a la misma, con el correo confirmado, y se puede borrar sin contraseña', async () => {
      const token = makeToken('camila');
      const first = await enter(token);
      expect(first.data).toMatchObject({ isNewUser: true, emailVerified: true });
      const second = await enter(token);
      expect(second.data.localId).toBe(first.data.localId);
      expect(second.data.isNewUser).toBeFalsy();
      expect((await erase(second.data.idToken, 'app')).status).toBe(200);
      expect((await enter(token)).data.localId).not.toBe(first.data.localId);
    }, 20_000);

    it('con el mismo correo entra a la cuenta que ya existía', async () => {
      const token = makeToken('ana');
      const { data } = await callAuth('signUp', {
        email: getEmail(token),
        password: 'Clave123',
        returnSecureToken: true,
      });
      const google = await enter(token);
      expect(google.data.localId).toBe(data.localId);
      expect(google.data.emailVerified).toBe(true);
    }, 20_000);
  });

  it('no acepta una sesión de hace rato: hay que escribir la contraseña', async () => {
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const now = Math.floor(Date.now() / 1000);
    // Los emuladores aceptan una sesión sin firma. Firebase real la rechaza.
    const session = (authTime: number) =>
      `${encode({ alg: 'none', typ: 'JWT' })}.${encode({
        sub: 'cuenta-vieja',
        user_id: 'cuenta-vieja',
        auth_time: authTime,
        iat: now,
        exp: now + 3600,
        aud: 'demo-pawfinders',
        iss: 'https://securetoken.google.com/demo-pawfinders',
        firebase: { sign_in_provider: 'password', identities: {} },
      })}.`;
    await save('users/cuenta-vieja', { name: 'Eva' });
    expect((await erase(session(now - 3600))).status).toBe(401);
    expect(await read('users/cuenta-vieja')).toBeDefined();
  }, 20_000);

  it('PRI-03: al cerrar un caso se borran su lugar y sus detalles', async () => {
    const [main, extra] = [1, 2].map((name) => `posts/cierre-ana/cierre/${name}.jpg`);
    await save('posts/cierre', {
      ownerId: 'cierre-ana',
      status: 'perdida',
      name: 'Milo',
      species: 'gato',
      location: new GeoPoint(1, 1),
      place: 'Calle 1',
      description: 'Collar',
      behavior: 'mansa',
      photoPath: main,
      morePhotos: [extra],
      createdAt: Timestamp.now(),
    });
    await savePhoto(main);
    await savePhoto(extra);
    const closedAt = Timestamp.now();
    await run((context) =>
      updateDoc(doc(context.firestore(), 'posts/cierre'), { status: 'en-casa', closedAt }),
    );
    await until(async () => (await read('posts/cierre'))?.location === null);
    const post = await read('posts/cierre');
    expect(post).toMatchObject({
      name: 'Milo',
      place: '',
      description: '',
      behavior: null,
      photoPath: main,
      morePhotos: [],
    });
    expect(await hasPhoto(main)).toBe(true);
    expect(await hasPhoto(extra)).toBe(false);
    const days = (post?.cleanAt.toMillis() - closedAt.toMillis()) / (24 * 60 * 60 * 1000);
    expect(days).toBeCloseTo(30);
  }, 40_000);

  it('CON-08: la mascota perdida de alguien bloqueado no llega como aviso', async () => {
    const zone = { latitude: 5.1, longitude: -72.1 };
    const settings = {
      location: new GeoPoint(zone.latitude, zone.longitude),
      cell: getCell(zone),
      km: 5,
      species: ['gato'],
      quiet: false,
    };
    await save('alertSettings/bloqueo-si', settings);
    await save('alertSettings/bloqueo-no', settings);
    await save('users/bloqueo-si/blocks/bloqueo-dueno', { label: 'x' });
    await save('posts/bloqueo', {
      ownerId: 'bloqueo-dueno',
      status: 'perdida',
      name: 'Misu',
      species: 'gato',
      sex: null,
      breed: '',
      color: '',
      place: '',
      photoPath: 'posts/x/1.jpg',
      location: settings.location,
      createdAt: Timestamp.now(),
    });
    await until(async () => Boolean(await read('users/bloqueo-no/nearby/bloqueo')));
    await new Promise((resolve) => setTimeout(resolve, 1000));
    expect(await read('users/bloqueo-si/nearby/bloqueo')).toBeUndefined();
  }, 40_000);

  it('la página para borrar la cuenta abre sin la app y no se puede meter en otra', async () => {
    const page = await fetch(`${WEB}/borrar-cuenta`);
    expect(page.status).toBe(200);
    expect(await page.text()).toContain('Borrar mi cuenta');
    expect(page.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
  });
});

/** Corre la limpieza como el servidor: `firebase-admin` no abre dentro de Jest. */
const cleanClosedCases = (now: Date) =>
  Number(
    execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '--eval',
        `import { initializeApp } from 'firebase-admin/app';
        import { cleanClosedCases } from './cleanup.js';
        initializeApp({ projectId: 'demo-pawfinders', storageBucket: 'demo-pawfinders.appspot.com' });
        console.log(await cleanClosedCases(new Date(${now.getTime()})));`,
      ],
      {
        cwd: join(__dirname, '../../functions'),
        encoding: 'utf8',
        env: {
          ...process.env,
          FIRESTORE_EMULATOR_HOST: `127.0.0.1:${emulators.firestore.port}`,
          FIREBASE_STORAGE_EMULATOR_HOST: `127.0.0.1:${emulators.storage.port}`,
        },
      },
    ),
  );

describe('PRI-03: casos cerrados hace 30 días', () => {
  it('borra lo que recibieron con sus teléfonos y fotos, y deja los que no cumplen el plazo', async () => {
    const env = await initializeTestEnvironment({ projectId: 'demo-pawfinders' });
    const day = 24 * 60 * 60 * 1000;
    // Muy en el pasado, para no tocar los casos de las otras pruebas.
    const past = Date.parse('2020-01-31');
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      const cases = { vencido: past, reciente: past + 5 * day };
      for (const [id, cleanAt] of Object.entries(cases)) {
        await setDoc(doc(db, `posts/${id}`), {
          ownerId: 'dueno',
          status: 'en-casa',
          name: 'Milo',
          createdAt: Timestamp.fromMillis(past),
          cleanAt: Timestamp.fromMillis(cleanAt),
        });
        await setDoc(doc(db, `notices/${id}_luis`), {
          ownerId: 'dueno',
          finderId: 'luis',
          postId: id,
        });
        await setDoc(doc(db, `sightings/${id}`), {
          ownerId: 'dueno',
          spotterId: 'luis',
          postId: id,
        });
        await setDoc(doc(db, `claims/${id}_luis`), {
          keeperId: 'dueno',
          claimantId: 'luis',
          postId: id,
        });
        await setDoc(doc(db, `claims/${id}_luis/private/contact`), { phone: '3005550142' });
        await setDoc(doc(db, `users/dueno/secretSigns/${id}`), { text: 'Lunar' });
      }
      const photo = ref(
        context.storage('gs://demo-pawfinders.appspot.com'),
        'notices/dueno/luis/vencido/1.jpg',
      );
      await uploadBytes(photo, new Uint8Array(4), { contentType: 'image/jpeg' });

      expect(cleanClosedCases(new Date(past + day))).toBe(1);
      const exists = async (path: string) => (await getDoc(doc(db, path))).exists();
      const received = (id: string) => [
        `notices/${id}_luis`,
        `sightings/${id}`,
        `claims/${id}_luis`,
        `claims/${id}_luis/private/contact`,
        `users/dueno/secretSigns/${id}`,
      ];
      for (const path of received('vencido'))
        expect([path, await exists(path)]).toEqual([path, false]);
      for (const path of received('reciente'))
        expect([path, await exists(path)]).toEqual([path, true]);
      await expect(getMetadata(photo)).rejects.toThrow();
      expect((await getDoc(doc(db, 'posts/vencido'))).data()).toMatchObject({ name: 'Milo' });
      expect(cleanClosedCases(new Date(past + day))).toBe(0);
    });
    await env.cleanup();
  }, 40_000);
});
