// Cloud Functions de NexCoach.
//
// Mercado Pago (cada profe conecta SU cuenta con el botón "Conectar Mercado Pago"):
//   mpConnectStart  (callable) → devuelve el link de autorización de Mercado Pago
//   mpOAuthCallback (HTTP)     → Mercado Pago vuelve acá con el código; se guardan los tokens del profe
//   mpDisconnect    (callable) → desvincula la cuenta
//   createPaymentLink (callable) → link de pago de una cuota, cobrado en la cuenta del profe
//   mpWebhook (HTTP)           → aviso de pago; si está aprobado, la cuota se marca pagada sola
//
// Cuotas y acceso del alumno:
//   onPaymentWritten / onStudentWritten / onCoachWritten → recalculan si el alumno queda bloqueado
//   dailyMaintenance (todos los días 03:00) → genera la cuota del mes, actualiza bloqueos y renueva tokens de MP
//
// Configuración (ver CONFIGURACION.md):
//   functions/.env → APP_URL, MP_CLIENT_ID, MP_PKCE
//   firebase functions:secrets:set MP_CLIENT_SECRET
//   firebase functions:secrets:set MP_WEBHOOK_SECRET
const crypto = require('crypto');
const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const { onDocumentWritten, onDocumentCreated } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { defineSecret, defineString } = require('firebase-functions/params');
const logger = require('firebase-functions/logger');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const mp = require('./mp');
const { computeAccess, missingMonthlyCharges } = require('./access');
const { COACH_INBOX, dueReminders, coachOverdueSummary, messageNotice } = require('./notify');
const { getMessaging } = require('firebase-admin/messaging');
const sheetImport = require('./sheetImport');

initializeApp();
const db = getFirestore();

const REGION = 'southamerica-east1';
const TZ = 'America/Argentina/Buenos_Aires';
const MP_CLIENT_SECRET = defineSecret('MP_CLIENT_SECRET');
const MP_WEBHOOK_SECRET = defineSecret('MP_WEBHOOK_SECRET');
const APP_URL = defineString('APP_URL');
const MP_CLIENT_ID = defineString('MP_CLIENT_ID', { default: '' });
const MP_PKCE = defineString('MP_PKCE', { default: 'true' });

const fnUrl = (name) => `https://${REGION}-${process.env.GCLOUD_PROJECT}.cloudfunctions.net/${name}`;
const appUrl = () => APP_URL.value().replace(/\/$/, '');
const todayAR = () => mp.argentinaDate();
const secretsRef = (coachId) => db.doc(`coachSecrets/${coachId}`);

async function requireCoach(request) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Iniciá sesión.');
  const u = await db.doc(`users/${request.auth.uid}`).get();
  if (!u.exists || u.data().role !== 'coach') throw new HttpsError('permission-denied', 'Solo el profe puede hacer esto.');
  return u.data().coachId;
}

// Token de Mercado Pago del profe, renovándolo si está por vencer.
async function getCoachToken(coachId) {
  const ref = secretsRef(coachId);
  const snap = await ref.get();
  const rec = snap.exists ? snap.data().mp : null;
  if (!rec?.accessToken) return null;
  if (!mp.needsRefresh(rec) || !rec.refreshToken) return rec.accessToken;
  try {
    const data = await mp.refreshAccessToken({
      clientId: MP_CLIENT_ID.value(), clientSecret: MP_CLIENT_SECRET.value(), refreshToken: rec.refreshToken
    });
    const next = { ...rec, ...mp.tokenRecord(data), connectedAt: rec.connectedAt };
    await ref.set({ mp: next }, { merge: true });
    return next.accessToken;
  } catch (e) {
    logger.error('No se pudo renovar el token de MP', { coachId, error: e.message });
    // Si todavía no venció, se sigue usando.
    return rec.expiresAt > Date.now() ? rec.accessToken : null;
  }
}

// ---------------------------------------------------------------- Bloqueo por cuota impaga

async function recomputeStudentAccess(coachId, studentId, coachData) {
  const [coachSnap, studentSnap, paySnap] = await Promise.all([
    coachData ? null : db.doc(`coaches/${coachId}`).get(),
    db.doc(`coaches/${coachId}/students/${studentId}`).get(),
    db.collection(`coaches/${coachId}/payments`).where('studentId', '==', studentId).get()
  ]);
  if (!studentSnap.exists) return;
  const coach = coachData || (coachSnap.exists ? coachSnap.data() : {});
  const student = { id: studentId, ...studentSnap.data() };
  const access = computeAccess(student, paySnap.docs.map(d => d.data()), coach, todayAR());
  if (Boolean(student.blocked) !== access.blocked || student.blockReason !== access.reason) {
    await studentSnap.ref.set({ blocked: access.blocked, blockReason: access.reason }, { merge: true });
  }
}

async function recomputeCoach(coachId) {
  const coachSnap = await db.doc(`coaches/${coachId}`).get();
  if (!coachSnap.exists) return;
  const coach = coachSnap.data();
  const [studentsSnap, paymentsSnap, plansSnap] = await Promise.all([
    db.collection(`coaches/${coachId}/students`).get(),
    db.collection(`coaches/${coachId}/payments`).get(),
    db.collection(`coaches/${coachId}/plans`).get()
  ]);
  const students = studentsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  const payments = paymentsSnap.docs.map(d => d.data());
  const plans = plansSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  const today = todayAR();

  const batch = db.batch();
  let writes = 0;
  // Cuota del mes en curso (mismo ID que genera la app del profe).
  missingMonthlyCharges({ students, payments, plans, coach }, today).forEach(p => {
    batch.set(db.doc(`coaches/${coachId}/payments/${p.id}`), p, { merge: true });
    payments.push(p);
    writes += 1;
  });
  students.forEach(s => {
    const access = computeAccess(s, payments, coach, today);
    if (Boolean(s.blocked) !== access.blocked || s.blockReason !== access.reason) {
      batch.set(db.doc(`coaches/${coachId}/students/${s.id}`), { blocked: access.blocked, blockReason: access.reason }, { merge: true });
      writes += 1;
    }
  });
  if (writes) await batch.commit();
  return writes;
}

exports.onPaymentWritten = onDocumentWritten({ region: REGION, document: 'coaches/{coachId}/payments/{paymentId}' }, async (event) => {
  const after = event.data?.after?.data();
  const before = event.data?.before?.data();
  const studentId = after?.studentId || before?.studentId;
  if (studentId) await recomputeStudentAccess(event.params.coachId, studentId);
});

exports.onStudentWritten = onDocumentWritten({ region: REGION, document: 'coaches/{coachId}/students/{studentId}' }, async (event) => {
  const after = event.data?.after?.data();
  const before = event.data?.before?.data() || {};
  if (!after) return;
  // Solo si cambió algo que afecta el acceso (evita bucles al escribir "blocked").
  const keys = ['accessOverride', 'accountDisabled', 'status'];
  if (event.data.before.exists && keys.every(k => before[k] === after[k])) return;
  await recomputeStudentAccess(event.params.coachId, event.params.studentId);
});

exports.onCoachWritten = onDocumentWritten({ region: REGION, document: 'coaches/{coachId}' }, async (event) => {
  const after = event.data?.after?.data();
  const before = event.data?.before?.data() || {};
  if (!after) return;
  if (before.blockUnpaid === after.blockUnpaid && before.graceDays === after.graceDays) return;
  await recomputeCoach(event.params.coachId);
});

exports.dailyMaintenance = onSchedule({ region: REGION, schedule: 'every day 03:00', timeZone: TZ, secrets: [MP_CLIENT_SECRET] }, async () => {
  const coaches = await db.collection('coaches').select().get();
  for (const c of coaches.docs) {
    try {
      await recomputeCoach(c.id);
      await getCoachToken(c.id); // renueva el token de MP si está por vencer
    } catch (e) {
      logger.error('Mantenimiento diario falló', { coachId: c.id, error: e.message });
    }
  }
});

// ---------------------------------------------------------------- Avisos y notificaciones push

// Guarda el aviso en la bandeja de la app y lo manda como push a los dispositivos del destinatario.
// to = studentId del alumno, o COACH_INBOX para el profe y sus ayudantes.
async function notify(coachId, notice) {
  const { id, ...data } = notice;
  const ref = id ? db.doc(`coaches/${coachId}/notifications/${id}`) : db.collection(`coaches/${coachId}/notifications`).doc();
  if (id && (await ref.get()).exists) return false; // ya avisado (recordatorios diarios)
  await ref.set({ ...data, read: false, createdAt: new Date().toISOString() });

  const tokensSnap = notice.studentId === COACH_INBOX
    ? await db.collection(`coaches/${coachId}/pushTokens`).where('studentId', '==', null).get()
    : await db.collection(`coaches/${coachId}/pushTokens`).where('studentId', '==', notice.studentId).get();
  const tokens = tokensSnap.docs.map(d => d.data().token).filter(Boolean);
  if (!tokens.length) return true;
  try {
    const res = await getMessaging().sendEachForMulticast({
      tokens,
      notification: { title: notice.title, body: notice.body },
      data: { tab: notice.tab || '', tag: notice.kind || '' },
      android: { priority: 'high', notification: { channelId: 'nexcoach' } },
      webpush: { fcmOptions: { link: `/?tab=${notice.tab || ''}` } }
    });
    // Tokens vencidos o desinstalados: se borran.
    const dead = [];
    res.responses.forEach((r, i) => {
      const code = r.error?.code || '';
      if (/registration-token-not-registered|invalid-registration-token|invalid-argument/.test(code)) dead.push(tokensSnap.docs[i].ref);
    });
    await Promise.all(dead.map(ref => ref.delete()));
  } catch (e) {
    logger.warn('No se pudo mandar el push', { coachId, error: e.message });
  }
  return true;
}

async function sendDailyReminders(coachId) {
  const [paymentsSnap, studentsSnap] = await Promise.all([
    db.collection(`coaches/${coachId}/payments`).get(),
    db.collection(`coaches/${coachId}/students`).get()
  ]);
  const payments = paymentsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
  const students = studentsSnap.docs.map(d => ({ id: d.id, ...d.data() })).filter(s => s.status !== 'inactive');
  const active = new Set(students.map(s => s.id));
  const today = todayAR();
  let sent = 0;
  for (const n of dueReminders(payments.filter(p => active.has(p.studentId)), today)) {
    if (await notify(coachId, n)) sent += 1;
  }
  const summary = coachOverdueSummary(payments.filter(p => active.has(p.studentId)), students, today);
  if (summary && await notify(coachId, summary)) sent += 1;
  return sent;
}

// Recordatorios de cuota a las 10 de la mañana (no a la madrugada).
exports.dailyReminders = onSchedule({ region: REGION, schedule: 'every day 10:00', timeZone: TZ }, async () => {
  const coaches = await db.collection('coaches').select().get();
  for (const c of coaches.docs) {
    try { await sendDailyReminders(c.id); } catch (e) { logger.error('Recordatorios fallaron', { coachId: c.id, error: e.message }); }
  }
});

exports.onMessageCreated = onDocumentCreated({ region: REGION, document: 'coaches/{coachId}/messages/{id}' }, async (event) => {
  const msg = event.data?.data();
  if (!msg) return;
  const { coachId } = event.params;
  const [coachSnap, studentSnap] = await Promise.all([
    db.doc(`coaches/${coachId}`).get(),
    db.doc(`coaches/${coachId}/students/${msg.studentId}`).get()
  ]);
  await notify(coachId, messageNotice(msg, studentSnap.data()?.name, coachSnap.data()?.name));
});

exports.onSubmissionWritten = onDocumentWritten({ region: REGION, document: 'coaches/{coachId}/techniqueSubmissions/{id}' }, async (event) => {
  const before = event.data?.before?.exists ? event.data.before.data() : null;
  const after = event.data?.after?.exists ? event.data.after.data() : null;
  if (!after) return;
  const { coachId } = event.params;
  if (!before) {
    const st = await db.doc(`coaches/${coachId}/students/${after.studentId}`).get();
    await notify(coachId, { studentId: COACH_INBOX, title: 'Video nuevo para corregir', body: `${st.data()?.name || 'Un alumno'} mandó "${after.exerciseName || 'un ejercicio'}".`, tab: 'feedback', kind: 'submission' });
  } else if (before.status !== 'reviewed' && after.status === 'reviewed') {
    await notify(coachId, { studentId: after.studentId, title: 'Tu profe corrigió tu video', body: `${after.exerciseName || 'Ejercicio'}: ${after.rating || 'revisado'}. Mirá la devolución.`, tab: 'feedback', kind: 'review' });
  }
});

exports.onMesocycleCreated = onDocumentCreated({ region: REGION, document: 'coaches/{coachId}/mesocycles/{id}' }, async (event) => {
  const meso = event.data?.data();
  if (!meso?.studentId) return;
  await notify(event.params.coachId, { studentId: meso.studentId, title: 'Tenés una rutina nueva', body: `${meso.name}. Entrá para ver los ejercicios.`, tab: 'routines', kind: 'routine' });
});

exports.onSheetCreated = onDocumentCreated({ region: REGION, document: 'coaches/{coachId}/sheets/{id}' }, async (event) => {
  const sh = event.data?.data();
  if (!sh?.studentId || sh.studentId === '__template__') return;
  await notify(event.params.coachId, { studentId: sh.studentId, title: 'Tu profe te cargó una planilla', body: sh.title || 'Planilla nueva', tab: 'sheets', kind: 'sheet' });
});

// Lugares ocupados de cada clase por fecha (los alumnos no pueden contar las reservas de otros).
exports.onBookingWritten = onDocumentWritten({ region: REGION, document: 'coaches/{coachId}/bookings/{id}' }, async (event) => {
  const b = event.data?.after?.data() || event.data?.before?.data();
  if (!b?.classId || !b?.date) return;
  const { coachId } = event.params;
  const snap = await db.collection(`coaches/${coachId}/bookings`).where('classId', '==', b.classId).where('date', '==', b.date).get();
  await db.doc(`coaches/${coachId}/classes/${b.classId}`).set({ taken: { [b.date]: snap.size } }, { merge: true });
});

// ---------------------------------------------------------------- Importar planilla de Google Sheets
// El profe pega el link de una planilla compartida "con el enlace" y se trae todas las pestañas.
exports.importGoogleSheet = onCall({ region: REGION, timeoutSeconds: 120, memory: '512MiB' }, async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Iniciá sesión.');
  const prof = (await db.doc(`users/${uid}`).get()).data();
  if (!prof || !['coach', 'assistant'].includes(prof.role)) throw new HttpsError('permission-denied', 'Solo el profe puede importar planillas.');
  const id = sheetImport.extractId(request.data?.url);
  if (!id) throw new HttpsError('invalid-argument', 'El link no parece de una planilla de Google.');
  const base = `https://docs.google.com/spreadsheets/d/${id}`;
  const get = async (url) => {
    const r = await fetch(url, { redirect: 'follow', headers: { 'Accept-Language': 'es-AR,es' } });
    if (!r.ok) throw new HttpsError('failed-precondition', 'No se pudo abrir la planilla. Compartila como "Cualquier persona con el enlace puede ver".');
    const html = await r.text();
    if (/accounts\.google\.com\/ServiceLogin|signin\/identifier/.test(r.url + html.slice(0, 3000))) {
      throw new HttpsError('failed-precondition', 'La planilla es privada. Compartila como "Cualquier persona con el enlace puede ver" y probá de nuevo.');
    }
    return html;
  };
  const main = await get(`${base}/htmlview`);
  const tabs = sheetImport.parseTabs(main).slice(0, 20);
  if (!tabs.length) throw new HttpsError('failed-precondition', 'No se encontraron pestañas. ¿La planilla está compartida con el enlace?');
  const out = [];
  for (const t of tabs) {
    const html = await get(`${base}/htmlview/sheet?headers=true&gid=${t.gid}`);
    const grid = sheetImport.parseSheetTable(html);
    out.push({ title: t.name, ...grid });
  }
  return { title: sheetImport.parseDocTitle(main), tabs: out };
});

// ---------------------------------------------------------------- Conectar Mercado Pago (OAuth)

exports.mpConnectStart = onCall({ region: REGION }, async (request) => {
  const coachId = await requireCoach(request);
  if (!MP_CLIENT_ID.value()) {
    throw new HttpsError('failed-precondition', 'Falta configurar la aplicación de Mercado Pago (MP_CLIENT_ID).');
  }
  const state = crypto.randomBytes(24).toString('hex');
  const usePkce = MP_PKCE.value() !== 'false';
  const pkce = usePkce ? mp.createPkce() : null;
  await db.doc(`mpOAuthStates/${state}`).set({
    coachId, verifier: pkce?.verifier || null, createdAt: FieldValue.serverTimestamp(), expiresAt: Date.now() + 15 * 60 * 1000
  });
  return {
    url: mp.buildAuthUrl({ clientId: MP_CLIENT_ID.value(), redirectUri: fnUrl('mpOAuthCallback'), state, challenge: pkce?.challenge })
  };
});

exports.mpOAuthCallback = onRequest({ region: REGION, secrets: [MP_CLIENT_SECRET] }, async (req, res) => {
  const back = (status) => res.redirect(302, `${appUrl()}/?tab=settings&mpconnect=${status}`);
  const { code, state, error } = req.query;
  if (error || !code || !state) return back('cancelled');
  const stateRef = db.doc(`mpOAuthStates/${String(state)}`);
  const stateSnap = await stateRef.get();
  if (!stateSnap.exists || stateSnap.data().expiresAt < Date.now()) {
    if (stateSnap.exists) await stateRef.delete();
    return back('expired');
  }
  const { coachId, verifier } = stateSnap.data();
  await stateRef.delete(); // un solo uso
  try {
    const data = await mp.exchangeCode({
      clientId: MP_CLIENT_ID.value(), clientSecret: MP_CLIENT_SECRET.value(),
      code: String(code), redirectUri: fnUrl('mpOAuthCallback'), verifier
    });
    const rec = { ...mp.tokenRecord(data), connectedAt: Date.now() };
    let nickname = null; let email = null;
    try {
      const me = await mp.mpFetch('/users/me', rec.accessToken);
      nickname = me.nickname || [me.first_name, me.last_name].filter(Boolean).join(' ') || null;
      email = me.email || null;
    } catch (e) { /* datos opcionales */ }
    await secretsRef(coachId).set({ mp: rec }, { merge: true });
    await db.doc(`coaches/${coachId}`).set({
      mpEnabled: true,
      mpConnected: { userId: rec.mpUserId, nickname, email, liveMode: rec.liveMode, connectedAt: new Date().toISOString() }
    }, { merge: true });
    return back('ok');
  } catch (e) {
    logger.error('Error conectando Mercado Pago', { coachId, error: e.message });
    return back('error');
  }
});

exports.mpDisconnect = onCall({ region: REGION }, async (request) => {
  const coachId = await requireCoach(request);
  await secretsRef(coachId).set({ mp: FieldValue.delete() }, { merge: true });
  await db.doc(`coaches/${coachId}`).set({ mpEnabled: false, mpConnected: null }, { merge: true });
  return { ok: true };
});

// ---------------------------------------------------------------- Cobro de cuotas

exports.createPaymentLink = onCall({ region: REGION, secrets: [MP_CLIENT_SECRET] }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Iniciá sesión para pagar.');
  const paymentId = String(request.data?.paymentId || '');
  if (!paymentId) throw new HttpsError('invalid-argument', 'Falta la cuota a pagar.');

  const userSnap = await db.doc(`users/${request.auth.uid}`).get();
  if (!userSnap.exists) throw new HttpsError('permission-denied', 'Tu cuenta no está vinculada.');
  const profile = userSnap.data();
  const coachId = profile.coachId;

  const [coachSnap, paymentSnap] = await Promise.all([
    db.doc(`coaches/${coachId}`).get(),
    db.doc(`coaches/${coachId}/payments/${paymentId}`).get()
  ]);
  if (!coachSnap.exists || !coachSnap.data().mpEnabled) {
    throw new HttpsError('failed-precondition', 'El profe todavía no conectó su cuenta de Mercado Pago.');
  }
  if (!paymentSnap.exists) throw new HttpsError('not-found', 'No se encontró la cuota.');
  const payment = paymentSnap.data();
  if (profile.role === 'student' && payment.studentId !== profile.studentId) {
    throw new HttpsError('permission-denied', 'Esa cuota no es tuya.');
  }
  if (payment.status === 'paid') throw new HttpsError('failed-precondition', 'Esa cuota ya está pagada.');
  if (!(Number(payment.amount) > 0)) throw new HttpsError('failed-precondition', 'La cuota no tiene monto.');

  const token = await getCoachToken(coachId);
  if (!token) throw new HttpsError('failed-precondition', 'La conexión con Mercado Pago venció. El profe tiene que volver a conectarla.');

  const preference = mp.buildPreference({
    coachId, paymentId, payment,
    coachName: coachSnap.data().name,
    appUrl: appUrl(),
    notificationUrl: `${fnUrl('mpWebhook')}?coach=${encodeURIComponent(coachId)}`
  });
  try {
    const pref = await mp.mpFetch('/checkout/preferences', token, { method: 'POST', body: JSON.stringify(preference) });
    await paymentSnap.ref.update({ mpPreferenceId: pref.id, mpLinkCreatedAt: FieldValue.serverTimestamp() });
    return { initPoint: pref.init_point };
  } catch (e) {
    logger.error('Error creando preferencia MP', e);
    throw new HttpsError('unavailable', 'Mercado Pago no respondió. Probá de nuevo o pagá por transferencia.');
  }
});

exports.mpWebhook = onRequest({ region: REGION, secrets: [MP_CLIENT_SECRET, MP_WEBHOOK_SECRET] }, async (req, res) => {
  const type = req.query.type || req.query.topic || req.body?.type;
  const dataId = req.query['data.id'] || req.body?.data?.id || req.query.id;
  const coachId = String(req.query.coach || '');
  if (type !== 'payment' || !dataId || !coachId) {
    res.status(200).send('ignored');
    return;
  }
  if (!mp.isValidSignature({
    signatureHeader: req.get('x-signature'),
    requestId: req.get('x-request-id'),
    dataId,
    secret: MP_WEBHOOK_SECRET.value()
  })) {
    logger.warn('Firma de Mercado Pago inválida', { dataId });
    res.status(401).send('invalid signature');
    return;
  }

  try {
    const token = await getCoachToken(coachId);
    if (!token) { res.status(200).send('coach not connected'); return; }
    // Nunca se confía en el cuerpo de la notificación: se consulta el pago a Mercado Pago.
    const mpPayment = await mp.mpFetch(`/v1/payments/${encodeURIComponent(dataId)}`, token);
    const ref = mp.parseExternalReference(mpPayment.external_reference);
    if (!ref || ref.coachId !== coachId) { res.status(200).send('no reference'); return; }
    const paymentRef = db.doc(`coaches/${ref.coachId}/payments/${ref.paymentId}`);
    const snap = await paymentRef.get();
    if (!snap.exists) { res.status(200).send('unknown payment'); return; }
    const payment = snap.data();

    if (mpPayment.status !== 'approved') {
      await paymentRef.update({ mpStatus: mpPayment.status, mpPaymentId: String(mpPayment.id) });
      res.status(200).send('not approved');
      return;
    }
    if (payment.status === 'paid') { res.status(200).send('already paid'); return; }
    if (Number(mpPayment.transaction_amount) + 0.01 < Number(payment.amount)) {
      await paymentRef.update({ mpStatus: 'amount_mismatch', mpPaymentId: String(mpPayment.id) });
      logger.warn('Monto pagado menor a la cuota', { paymentId: ref.paymentId, paid: mpPayment.transaction_amount });
      res.status(200).send('amount mismatch');
      return;
    }
    const paidDate = mp.argentinaDate(mpPayment.date_approved);
    await paymentRef.update({
      status: 'paid',
      paidDate,
      method: 'Mercado Pago',
      mpStatus: 'approved',
      mpPaymentId: String(mpPayment.id),
      notes: `Pago acreditado automáticamente por Mercado Pago (operación ${mpPayment.id}).`
    });
    if (payment.studentId) {
      await db.doc(`coaches/${ref.coachId}/students/${payment.studentId}`).set({ lastPaymentDate: paidDate }, { merge: true });
      // onPaymentWritten desbloquea al alumno si ya no debe nada vencido.
    }
    res.status(200).send('ok');
  } catch (e) {
    logger.error('Error procesando webhook MP', e);
    res.status(500).send('error'); // Mercado Pago reintenta
  }
});

// Exportado para tests
exports._internal = { recomputeCoach, recomputeStudentAccess, notify, sendDailyReminders };
