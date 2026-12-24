// CON-08: lo que el panel web del dueño puede ver y hacer. Nunca entrega teléfonos, señas secretas ni contraseñas.
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

/** Tras estas horas hay que escribir otra vez la contraseña. */
const SESSION_HOURS = 12;
/** Los más recientes de cada tipo. */
const MAX_ITEMS = 500;
const MAX_TEXT = 1000;

const statuses = ['nuevo', 'revision', 'resuelto'];
/** Dónde está guardado lo que se puede reportar. */
const targets = {
  publicacion: 'posts',
  aviso: 'notices',
  pista: 'sightings',
  reclamo: 'claims',
};

export class PanelError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

/** Cuenta del dueño que hace la petición. El permiso lo da `npm run panel:permiso`, nunca la app. */
export async function readOwner(authorization = '') {
  const [, token] = authorization.match(/^Bearer (.+)$/) ?? [];
  if (!token) throw new PanelError(401, 'sesion');
  let session;
  try {
    // `true` rechaza las sesiones de una cuenta bloqueada o que cambió su contraseña.
    session = await getAuth().verifyIdToken(token, true);
  } catch {
    throw new PanelError(401, 'sesion');
  }
  if (session.admin !== true || session.email_verified !== true) {
    throw new PanelError(403, 'permiso');
  }
  if (Date.now() / 1000 - session.auth_time > SESSION_HOURS * 3600) {
    throw new PanelError(401, 'sesion');
  }
  return session;
}

const toTime = (value) => value?.toMillis() ?? null;

/**
 * Un caso es un mensaje de "Escríbenos" o todos los reportes sobre una misma cosa.
 * `reporte_publicacion_{id}` o `mensaje_{id}`.
 */
function parseCaseId(value) {
  const [, kind, targetId] =
    String(value).match(/^reporte_(publicacion|aviso|pista|reclamo)_([\w-]{1,200})$/) ?? [];
  if (kind) return { type: 'reporte', kind, targetId };
  const [, messageId] = String(value).match(/^mensaje_([\w-]{1,40})$/) ?? [];
  if (messageId) return { type: 'mensaje', messageId };
  throw new PanelError(404, 'no-existe');
}

const getCaseRef = (id) => getFirestore().doc(`cases/${id}`);

/** Lee varios documentos por su ruta. Devuelve sus datos por id. */
async function readMany(collection, ids) {
  const unique = [...new Set(ids)];
  if (unique.length === 0) return new Map();
  const db = getFirestore();
  const documents = await db.getAll(...unique.map((id) => db.doc(`${collection}/${id}`)));
  return new Map(documents.map((item) => [item.id, item.data()]));
}

/** Si alguien vuelve a reportar algo ya resuelto, el caso se abre otra vez. */
function getStatus(saved, lastAt) {
  if (!saved) return 'nuevo';
  return saved.status === 'resuelto' && lastAt > toTime(saved.updatedAt) ? 'nuevo' : saved.status;
}

/** Bandeja del panel, de lo más reciente a lo más antiguo. */
export async function listCases() {
  const db = getFirestore();
  const recent = (name) => db.collection(name).orderBy('createdAt', 'desc').limit(MAX_ITEMS).get();
  const [reports, messages] = await Promise.all([recent('reports'), recent('complaints')]);

  const cases = new Map();
  for (const item of reports.docs) {
    const { kind, targetId, reportedId, reason, createdAt } = item.data();
    const id = `reporte_${kind}_${targetId}`;
    const found = cases.get(id);
    if (found) {
      found.amount++;
      if (!found.reasons.includes(reason)) found.reasons.push(reason);
    } else {
      cases.set(id, {
        id,
        type: 'reporte',
        kind,
        personId: reportedId,
        amount: 1,
        reasons: [reason],
        lastAt: toTime(createdAt),
      });
    }
  }
  for (const item of messages.docs) {
    const { uid, kind, text, createdAt, repliedAt } = item.data();
    const id = `mensaje_${item.id}`;
    cases.set(id, {
      id,
      type: 'mensaje',
      kind,
      personId: uid,
      text: text.slice(0, 140),
      replied: Boolean(repliedAt),
      lastAt: toTime(createdAt),
    });
  }

  const [saved, people] = await Promise.all([
    readMany('cases', [...cases.keys()]),
    readMany(
      'users',
      [...cases.values()].map(({ personId }) => personId),
    ),
  ]);
  return [...cases.values()]
    .map(({ personId, ...item }) => ({
      ...item,
      person: people.get(personId)?.name ?? '',
      status: getStatus(saved.get(item.id), item.lastAt),
    }))
    .sort((a, b) => b.lastAt - a.lastAt);
}

/** Lo que sirve para decidir sobre una persona. */
async function describePerson(uid) {
  const db = getFirestore();
  const count = async (query) => (await query.count().get()).data().count;
  const [profile, account, reports, posts] = await Promise.all([
    db.doc(`users/${uid}`).get(),
    getAuth()
      .getUser(uid)
      .catch(() => null),
    count(db.collection('reports').where('reportedId', '==', uid)),
    count(db.collection('posts').where('ownerId', '==', uid)),
  ]);
  return {
    name: profile.get('name') ?? '',
    email: account?.email ?? null,
    joinedAt: account ? Date.parse(account.metadata.creationTime) : null,
    reports,
    posts,
  };
}

/** Lo reportado, sin teléfonos ni señas. `null` si ya se borró. */
async function describeTarget(kind, targetId) {
  const data = (await getFirestore().doc(`${targets[kind]}/${targetId}`).get()).data();
  if (!data) return null;
  const shared = { hasPhoto: Boolean(data.photoPath), createdAt: toTime(data.createdAt) };
  if (kind === 'publicacion') {
    const { name, species, breed, color, status, place, description } = data;
    return { ...shared, name, species, breed, color, status, place, text: description };
  }
  const name = data.petName ?? '';
  // La seña de un reclamo se queda entre las dos personas.
  if (kind === 'reclamo') return { ...shared, name };
  return { ...shared, name, place: data.place, text: data.note };
}

async function readMessage(messageId) {
  const data = (await getFirestore().doc(`complaints/${messageId}`).get()).data();
  if (!data) throw new PanelError(404, 'no-existe');
  return data;
}

/** Un caso completo. */
export async function readCase(id) {
  const { type, kind, targetId, messageId } = parseCaseId(id);
  const saved = (await getCaseRef(id).get()).data();
  const shared = { id, type, note: saved?.note ?? '' };

  if (type === 'mensaje') {
    const message = await readMessage(messageId);
    return {
      ...shared,
      kind: message.kind,
      text: message.text,
      createdAt: toTime(message.createdAt),
      reply: message.reply ?? '',
      repliedAt: toTime(message.repliedAt),
      status: getStatus(saved, toTime(message.createdAt)),
      person: await describePerson(message.uid),
    };
  }

  const { docs } = await getFirestore()
    .collection('reports')
    .where('targetId', '==', targetId)
    .where('kind', '==', kind)
    .get();
  if (docs.length === 0) throw new PanelError(404, 'no-existe');
  const reports = docs
    .map((item) => item.data())
    .sort((a, b) => toTime(b.createdAt) - toTime(a.createdAt));
  const [people, target, person] = await Promise.all([
    readMany(
      'users',
      reports.map(({ reporterId }) => reporterId),
    ),
    describeTarget(kind, targetId),
    describePerson(reports[0].reportedId),
  ]);
  return {
    ...shared,
    kind,
    target,
    person,
    page: kind === 'publicacion' && target ? `/p/${targetId}` : null,
    reports: reports.map(({ reporterId, reason, createdAt }) => ({
      name: people.get(reporterId)?.name ?? '',
      reason,
      createdAt: toTime(createdAt),
    })),
    status: getStatus(saved, toTime(reports[0].createdAt)),
  };
}

/** Ruta de la foto de lo reportado. */
export async function getCasePhoto(id) {
  const { type, kind, targetId } = parseCaseId(id);
  const path =
    type === 'reporte' &&
    (await getFirestore().doc(`${targets[kind]}/${targetId}`).get()).get('photoPath');
  if (!path) throw new PanelError(404, 'no-existe');
  return path;
}

const isText = (value) => typeof value === 'string' && value.length <= MAX_TEXT;

/** Guarda el estado, la nota interna y la respuesta, y lo anota en el historial. */
export async function saveCase(owner, id, { status, note, reply } = {}) {
  const { type, messageId } = parseCaseId(id);
  const canReply = type === 'mensaje' ? isText(reply) : reply === undefined;
  if (!statuses.includes(status) || !isText(note) || !canReply) {
    throw new PanelError(400, 'datos');
  }
  const before = await readCase(id);
  const db = getFirestore();
  const batch = db.batch();
  const now = FieldValue.serverTimestamp();
  batch.set(getCaseRef(id), { status, note: note.trim(), updatedAt: now });
  const newReply = type === 'mensaje' && reply.trim() !== before.reply;
  if (newReply) {
    // `update` falla si la persona borró su cuenta mientras tanto.
    batch.update(db.doc(`complaints/${messageId}`), {
      reply: reply.trim(),
      repliedAt: reply.trim() ? now : null,
    });
  }
  batch.create(db.collection('adminActions').doc(), {
    action: 'caso',
    caseId: id,
    from: before.status,
    to: status,
    replied: newReply,
    adminId: owner.uid,
    createdAt: now,
  });
  await batch.commit();
}

/** Al borrar una cuenta se van sus mensajes, con la nota y el estado de cada uno. */
export async function deleteComplaints(uid) {
  const db = getFirestore();
  const { docs } = await db.collection('complaints').where('uid', '==', uid).get();
  await Promise.all(
    docs.flatMap((item) => [item.ref.delete(), getCaseRef(`mensaje_${item.id}`).delete()]),
  );
}
