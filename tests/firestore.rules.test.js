// Tests de las reglas de seguridad de Firestore. Correr con:
//   npm run test:rules   (levanta el emulador de Firestore; requiere Java)
import { test, before, after, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, writeBatch } from 'firebase/firestore';

let env;
const COACH = 'coach-1';
const OTHER_COACH = 'coach-2';

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-nexcoach',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') }
  });
});
after(async () => { await env.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users/coach-1'), { role: 'coach', coachId: COACH });
    await setDoc(doc(db, 'users/alu-a'), { role: 'student', coachId: COACH, studentId: 'std-a', inviteCode: 'AAAAAAAA' });
    await setDoc(doc(db, 'coaches/coach-1'), { name: 'Profe', alias: 'ALIAS' });
    await setDoc(doc(db, 'coaches/coach-1/students/std-a'), { name: 'Ana' });
    await setDoc(doc(db, 'coaches/coach-1/students/std-b'), { name: 'Beto' });
    await setDoc(doc(db, 'coaches/coach-1/payments/p-a'), { studentId: 'std-a', amount: 1000, status: 'pending' });
    await setDoc(doc(db, 'coaches/coach-1/payments/p-b'), { studentId: 'std-b', amount: 1000, status: 'pending' });
    await setDoc(doc(db, 'coaches/coach-1/plans/plan-1'), { name: 'Plan', price: 1000 });
    await setDoc(doc(db, 'coaches/coach-1/routineTemplates/t-1'), { name: 'Plantilla' });
    await setDoc(doc(db, 'invites/NEWCODE1'), { coachId: COACH, studentId: 'std-b', usedBy: null });
  });
});

const as = (uid) => env.authenticatedContext(uid).firestore();

test('el profe lee y escribe su espacio; otro profe no', async () => {
  await assertSucceeds(getDoc(doc(as(COACH), 'coaches/coach-1/payments/p-b')));
  await assertSucceeds(setDoc(doc(as(COACH), 'coaches/coach-1/payments/p-c'), { studentId: 'std-a', amount: 5 }));
  await assertFails(getDoc(doc(as(OTHER_COACH), 'coaches/coach-1/payments/p-a')));
  await assertFails(getDoc(doc(as(OTHER_COACH), 'coaches/coach-1')));
});

test('sin sesión no se lee nada', async () => {
  const anon = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(anon, 'coaches/coach-1')));
  await assertFails(getDoc(doc(anon, 'invites/NEWCODE1')));
});

test('el alumno lee solo sus cuotas y no las puede modificar', async () => {
  const db = as('alu-a');
  await assertSucceeds(getDoc(doc(db, 'coaches/coach-1/payments/p-a')));
  await assertFails(getDoc(doc(db, 'coaches/coach-1/payments/p-b')));
  await assertSucceeds(getDocs(query(collection(db, 'coaches/coach-1/payments'), where('studentId', '==', 'std-a'))));
  await assertFails(getDocs(collection(db, 'coaches/coach-1/payments')));
  await assertFails(updateDoc(doc(db, 'coaches/coach-1/payments/p-a'), { status: 'paid' }));
});

test('el alumno ve los datos del profe, los planes y su ficha, pero no la de otros ni las plantillas', async () => {
  const db = as('alu-a');
  await assertSucceeds(getDoc(doc(db, 'coaches/coach-1')));
  await assertSucceeds(getDocs(collection(db, 'coaches/coach-1/plans')));
  await assertSucceeds(getDoc(doc(db, 'coaches/coach-1/students/std-a')));
  await assertFails(getDoc(doc(db, 'coaches/coach-1/students/std-b')));
  await assertFails(getDocs(collection(db, 'coaches/coach-1/routineTemplates')));
  await assertFails(setDoc(doc(db, 'coaches/coach-1'), { alias: 'HACK' }, { merge: true }));
});

test('el alumno registra sus sesiones y hábitos, no los de otro', async () => {
  const db = as('alu-a');
  await assertSucceeds(setDoc(doc(db, 'coaches/coach-1/workoutLogs/s1'), { studentId: 'std-a', rpe: 7 }));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/workoutLogs/s2'), { studentId: 'std-b', rpe: 7 }));
  await assertFails(updateDoc(doc(db, 'coaches/coach-1/workoutLogs/s1'), { rpe: 2 }));
  await assertSucceeds(setDoc(doc(db, 'coaches/coach-1/habits/std-a'), { studentId: 'std-a', today: {} }));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/habits/std-b'), { studentId: 'std-b', today: {} }));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/habits/std-b'), { studentId: 'std-a', today: {} }));
});

test('el alumno envía videos pendientes pero no se autocalifica', async () => {
  const db = as('alu-a');
  await assertSucceeds(setDoc(doc(db, 'coaches/coach-1/techniqueSubmissions/v1'),
    { studentId: 'std-a', status: 'pending', rating: null, coachFeedback: null }));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/techniqueSubmissions/v2'),
    { studentId: 'std-a', status: 'reviewed', rating: 'Excelente', coachFeedback: 'ok' }));
});

test('alta de alumno con código de invitación válido', async () => {
  const db = as('nuevo-b');
  const batch = writeBatch(db);
  batch.update(doc(db, 'invites/NEWCODE1'), { usedBy: 'nuevo-b' });
  batch.set(doc(db, 'users/nuevo-b'), { role: 'student', coachId: COACH, studentId: 'std-b', inviteCode: 'NEWCODE1' });
  await assertSucceeds(batch.commit());
  await assertSucceeds(getDoc(doc(db, 'coaches/coach-1/payments/p-b')));
  await assertFails(getDoc(doc(db, 'coaches/coach-1/payments/p-a')));
});

test('no se puede reusar un código ni vincularse a otro alumno', async () => {
  // Intento de vincularse a un alumno distinto del que figura en la invitación
  const db1 = as('tramposo');
  const b1 = writeBatch(db1);
  b1.update(doc(db1, 'invites/NEWCODE1'), { usedBy: 'tramposo' });
  b1.set(doc(db1, 'users/tramposo'), { role: 'student', coachId: COACH, studentId: 'std-a', inviteCode: 'NEWCODE1' });
  await assertFails(b1.commit());

  // Sin usar la invitación (usedBy no queda con su uid)
  await assertFails(setDoc(doc(db1, 'users/tramposo'), { role: 'student', coachId: COACH, studentId: 'std-b', inviteCode: 'NEWCODE1' }));

  // Código ya usado
  await env.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore(), 'invites/NEWCODE1'), { usedBy: 'alguien' });
  });
  const db2 = as('segundo');
  const b2 = writeBatch(db2);
  b2.update(doc(db2, 'invites/NEWCODE1'), { usedBy: 'segundo' });
  b2.set(doc(db2, 'users/segundo'), { role: 'student', coachId: COACH, studentId: 'std-b', inviteCode: 'NEWCODE1' });
  await assertFails(b2.commit());
});

test('un usuario no puede cambiar su rol ni hacerse profe de otro espacio', async () => {
  await assertFails(updateDoc(doc(as('alu-a'), 'users/alu-a'), { role: 'coach', coachId: 'alu-a' }));
  await assertFails(setDoc(doc(as('x'), 'users/x'), { role: 'coach', coachId: COACH }));
  await assertSucceeds(setDoc(doc(as('x'), 'users/x'), { role: 'coach', coachId: 'x' }));
});

test('solo el profe crea invitaciones para su espacio', async () => {
  await assertSucceeds(setDoc(doc(as(COACH), 'invites/ZZZZ2222'), { coachId: COACH, studentId: 'std-a', usedBy: null }));
  await assertFails(setDoc(doc(as('alu-a'), 'invites/YYYY2222'), { coachId: COACH, studentId: 'std-a', usedBy: null }));
});

// ------------------------------------------------------------------ Bloqueo, cuentas y perfil

test('alumno bloqueado por cuota: no ve rutina ni videoteca, sí su cuota', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'coaches/coach-1/students/std-a'), { name: 'Ana', blocked: true });
    await setDoc(doc(db, 'coaches/coach-1/mesocycles/m-a'), { studentId: 'std-a', name: 'Meso' });
    await setDoc(doc(db, 'coaches/coach-1/videoLibrary/v1'), { name: 'Video' });
  });
  const db = as('alu-a');
  await assertFails(getDoc(doc(db, 'coaches/coach-1/mesocycles/m-a')));
  await assertFails(getDocs(collection(db, 'coaches/coach-1/videoLibrary')));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/workoutLogs/s9'), { studentId: 'std-a', rpe: 7 }));
  await assertSucceeds(getDoc(doc(db, 'coaches/coach-1/payments/p-a')));
  await assertSucceeds(getDoc(doc(db, 'coaches/coach-1/students/std-a')));
});

test('alumno habilitado ve su rutina y la videoteca', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'coaches/coach-1/students/std-a'), { name: 'Ana', blocked: false });
    await setDoc(doc(db, 'coaches/coach-1/mesocycles/m-a'), { studentId: 'std-a', name: 'Meso' });
    await setDoc(doc(db, 'coaches/coach-1/videoLibrary/v1'), { name: 'Video' });
  });
  const db = as('alu-a');
  await assertSucceeds(getDoc(doc(db, 'coaches/coach-1/mesocycles/m-a')));
  await assertSucceeds(getDocs(collection(db, 'coaches/coach-1/videoLibrary')));
});

test('cuenta desactivada por el profe: no lee nada', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'coaches/coach-1/students/std-a'), { name: 'Ana', accountDisabled: true });
  });
  const db = as('alu-a');
  await assertFails(getDoc(doc(db, 'coaches/coach-1/payments/p-a')));
  await assertFails(getDoc(doc(db, 'coaches/coach-1')));
});

test('el alumno edita solo sus datos de contacto, nunca plan, bloqueo ni datos de otro', async () => {
  const db = as('alu-a');
  await assertSucceeds(updateDoc(doc(db, 'coaches/coach-1/students/std-a'), { phone: '+54 9 379 1', emergencyContact: 'Mamá', personalNotes: 'Rodilla' }));
  await assertSucceeds(updateDoc(doc(db, 'coaches/coach-1/students/std-a'), { linkedUid: 'alu-a', accountEmail: 'a@a.com' }));
  await assertFails(updateDoc(doc(db, 'coaches/coach-1/students/std-a'), { blocked: false }));
  await assertFails(updateDoc(doc(db, 'coaches/coach-1/students/std-a'), { accessOverride: 'allow' }));
  await assertFails(updateDoc(doc(db, 'coaches/coach-1/students/std-a'), { planId: 'barato' }));
  await assertFails(updateDoc(doc(db, 'coaches/coach-1/students/std-a'), { linkedUid: 'otro-uid' }));
  await assertFails(updateDoc(doc(db, 'coaches/coach-1/students/std-b'), { phone: '1' }));
});

test('tokens de Mercado Pago y estados de OAuth: inaccesibles desde la app', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'coachSecrets/coach-1'), { mp: { accessToken: 'SECRETO' } });
  });
  await assertFails(getDoc(doc(as(COACH), 'coachSecrets/coach-1')));
  await assertFails(setDoc(doc(as(COACH), 'coachSecrets/coach-1'), { mp: { accessToken: 'x' } }));
  await assertFails(getDoc(doc(as('alu-a'), 'coachSecrets/coach-1')));
  await assertFails(setDoc(doc(as(COACH), 'mpOAuthStates/abc'), { coachId: COACH }));
});

test('solo el profe gestiona planes y videoteca', async () => {
  await assertSucceeds(setDoc(doc(as(COACH), 'coaches/coach-1/plans/plan-9'), { name: 'Nuevo', price: 1 }));
  await assertSucceeds(setDoc(doc(as(COACH), 'coaches/coach-1/videoLibrary/v9'), { name: 'Propio', source: 'upload' }));
  await assertFails(setDoc(doc(as('alu-a'), 'coaches/coach-1/plans/plan-9'), { name: 'Gratis', price: 0 }));
  await assertFails(setDoc(doc(as('alu-a'), 'coaches/coach-1/videoLibrary/v9'), { name: 'x' }));
});

test('el alumno guarda sus preferencias (tema, letra, unidades) pero no los datos de la ficha que carga el profe', async () => {
  const db = as('alu-a');
  await assertSucceeds(updateDoc(doc(db, 'coaches/coach-1/students/std-a'), { prefs: { theme: 'light', fontSize: 'lg', units: 'lb' } }));
  await assertFails(updateDoc(doc(db, 'coaches/coach-1/students/std-a'), { custom: { c_objetivo: 'otro' } }));
  await assertFails(updateDoc(doc(db, 'coaches/coach-1/students/std-b'), { prefs: { theme: 'dark' } }));
});

test('biblioteca de ejercicios: la gestiona el profe, la leen los alumnos habilitados', async () => {
  await assertSucceeds(setDoc(doc(as(COACH), 'coaches/coach-1/exercises/ex-1'), { name: 'Hip thrust', muscleGroup: 'Glúteos' }));
  await assertFails(setDoc(doc(as('alu-a'), 'coaches/coach-1/exercises/ex-2'), { name: 'x' }));
  await assertSucceeds(getDocs(collection(as('alu-a'), 'coaches/coach-1/exercises')));
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'coaches/coach-1/students/std-a'), { name: 'Ana', blocked: true });
  });
  await assertFails(getDocs(collection(as('alu-a'), 'coaches/coach-1/exercises')));
});

test('la marca y la personalización solo las cambia el profe', async () => {
  await assertSucceeds(updateDoc(doc(as(COACH), 'coaches/coach-1'), { branding: { appName: 'Larroca Training', primary: '#fb923c' }, modules: { habits: { enabled: false } } }));
  await assertSucceeds(getDoc(doc(as('alu-a'), 'coaches/coach-1')));
  await assertFails(updateDoc(doc(as('alu-a'), 'coaches/coach-1'), { branding: { appName: 'Hackeado' } }));
});

// ---------------------------------------------------------------- Ayudantes, mensajes, fotos, avisos y clases
async function seedStaff(active = true) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users/ayu-1'), { role: 'assistant', coachId: COACH, inviteCode: 'STAFF001' });
    await setDoc(doc(db, 'coaches/coach-1/staff/ayu-1'), { name: 'Ayu', active });
    await setDoc(doc(db, 'coaches/coach-1/mesocycles/m-a'), { studentId: 'std-a', name: 'Meso' });
  });
}

test('ayudante: trabaja con rutinas y alumnos, pero no ve cuotas ni cambia la configuración', async () => {
  await seedStaff();
  const db = as('ayu-1');
  await assertSucceeds(getDoc(doc(db, 'coaches/coach-1/mesocycles/m-a')));
  await assertSucceeds(setDoc(doc(db, 'coaches/coach-1/mesocycles/m-new'), { studentId: 'std-a', name: 'Nueva' }));
  await assertSucceeds(getDocs(collection(db, 'coaches/coach-1/students')));
  await assertSucceeds(updateDoc(doc(db, 'coaches/coach-1/students/std-a'), { currentWeight: 60 }));
  await assertFails(updateDoc(doc(db, 'coaches/coach-1/students/std-a'), { planId: 'gratis' }));
  await assertFails(updateDoc(doc(db, 'coaches/coach-1/students/std-a'), { blocked: false }));
  await assertFails(getDoc(doc(db, 'coaches/coach-1/payments/p-a')));
  await assertFails(getDocs(collection(db, 'coaches/coach-1/payments')));
  await assertFails(updateDoc(doc(db, 'coaches/coach-1'), { alias: 'MIO' }));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/plans/plan-1'), { name: 'x', price: 0 }));
  await assertFails(updateDoc(doc(db, 'coaches/coach-1/staff/ayu-1'), { active: true, name: 'Jefe' }));
});

test('ayudante desactivado por el profe: no ve nada', async () => {
  await seedStaff(false);
  await assertFails(getDoc(doc(as('ayu-1'), 'coaches/coach-1/mesocycles/m-a')));
  await assertFails(getDoc(doc(as('ayu-1'), 'coaches/coach-1')));
});

test('alta de ayudante solo con un código de ayudante', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'invites/STAFF002'), { coachId: COACH, kind: 'staff', usedBy: null });
  });
  const db = as('nuevo-ayu');
  // Con un código de alumno no se puede hacer ayudante
  await assertFails((async () => {
    const b = writeBatch(db);
    b.update(doc(db, 'invites/NEWCODE1'), { usedBy: 'nuevo-ayu', usedAt: 1 });
    b.set(doc(db, 'users/nuevo-ayu'), { role: 'assistant', coachId: COACH, inviteCode: 'NEWCODE1' });
    await b.commit();
  })());
  const b = writeBatch(db);
  b.update(doc(db, 'invites/STAFF002'), { usedBy: 'nuevo-ayu', usedAt: 1 });
  b.set(doc(db, 'users/nuevo-ayu'), { role: 'assistant', coachId: COACH, inviteCode: 'STAFF002' });
  b.set(doc(db, 'coaches/coach-1/staff/nuevo-ayu'), { name: 'Nuevo', active: true });
  await assertSucceeds(b.commit());
  await assertSucceeds(getDoc(doc(db, 'coaches/coach-1/mesocycles/inexistente')));
});

test('mensajes: cada alumno ve y escribe solo su conversación, y solo marca leído lo suyo', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'coaches/coach-1/messages/m1'), { studentId: 'std-a', from: 'coach', text: 'hola', readByCoach: true, readByStudent: false });
    await setDoc(doc(ctx.firestore(), 'coaches/coach-1/messages/m2'), { studentId: 'std-b', from: 'coach', text: 'hola', readByCoach: true, readByStudent: false });
  });
  const db = as('alu-a');
  await assertSucceeds(getDocs(query(collection(db, 'coaches/coach-1/messages'), where('studentId', '==', 'std-a'))));
  await assertFails(getDoc(doc(db, 'coaches/coach-1/messages/m2')));
  await assertSucceeds(setDoc(doc(db, 'coaches/coach-1/messages/m3'), { studentId: 'std-a', from: 'student', text: 'gracias', readByCoach: false, readByStudent: true }));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/messages/m4'), { studentId: 'std-a', from: 'coach', text: 'me hago pasar', readByCoach: true }));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/messages/m5'), { studentId: 'std-b', from: 'student', text: 'x', readByCoach: false }));
  await assertSucceeds(updateDoc(doc(db, 'coaches/coach-1/messages/m1'), { readByStudent: true }));
  await assertFails(updateDoc(doc(db, 'coaches/coach-1/messages/m1'), { text: 'editado' }));
  await assertSucceeds(updateDoc(doc(as(COACH), 'coaches/coach-1/messages/m3'), { readByCoach: true }));
});

test('fotos de progreso: el alumno sube y borra las suyas; no las de otro', async () => {
  const db = as('alu-a');
  await assertSucceeds(setDoc(doc(db, 'coaches/coach-1/progressPhotos/ph1'), { studentId: 'std-a', date: '2026-12-10', photos: {} }));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/progressPhotos/ph2'), { studentId: 'std-b', date: '2026-12-10', photos: {} }));
  await assertSucceeds(deleteDoc(doc(db, 'coaches/coach-1/progressPhotos/ph1')));
});

test('avisos: el alumno lee los suyos y solo los marca como leídos; no ve los del profe', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'coaches/coach-1/notifications/n1'), { studentId: 'std-a', title: 'Cuota', read: false });
    await setDoc(doc(ctx.firestore(), 'coaches/coach-1/notifications/n2'), { studentId: '__coach__', title: 'Mensaje', read: false });
  });
  const db = as('alu-a');
  await assertSucceeds(getDocs(query(collection(db, 'coaches/coach-1/notifications'), where('studentId', '==', 'std-a'))));
  await assertFails(getDoc(doc(db, 'coaches/coach-1/notifications/n2')));
  await assertSucceeds(updateDoc(doc(db, 'coaches/coach-1/notifications/n1'), { read: true }));
  await assertFails(updateDoc(doc(db, 'coaches/coach-1/notifications/n1'), { title: 'otra cosa' }));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/notifications/n3'), { studentId: 'std-a', title: 'falso' }));
});

test('reservas: el alumno reserva si hay cupo y cancela la suya', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'coaches/coach-1/classes/c1'), { name: 'Funcional', capacity: 2, active: true, taken: { '2026-12-14': 1, '2026-12-16': 2 } });
  });
  const db = as('alu-a');
  await assertSucceeds(getDoc(doc(db, 'coaches/coach-1/classes/c1')));
  await assertSucceeds(setDoc(doc(db, 'coaches/coach-1/bookings/c1_2026-12-14_std-a'), { classId: 'c1', date: '2026-12-14', studentId: 'std-a' }));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/bookings/c1_2026-12-16_std-a'), { classId: 'c1', date: '2026-12-16', studentId: 'std-a' }));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/bookings/c1_2026-12-14_std-b'), { classId: 'c1', date: '2026-12-14', studentId: 'std-b' }));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/bookings/otro-id'), { classId: 'c1', date: '2026-12-18', studentId: 'std-a' }));
  await assertSucceeds(deleteDoc(doc(db, 'coaches/coach-1/bookings/c1_2026-12-14_std-a')));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/classes/c1'), { name: 'Hackeada', capacity: 99 }));
});

test('dispositivos para push y reportes de errores', async () => {
  const db = as('alu-a');
  await assertSucceeds(setDoc(doc(db, 'coaches/coach-1/pushTokens/tok1'), { token: 'tok1', uid: 'alu-a', studentId: 'std-a', role: 'student' }));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/pushTokens/tok2'), { token: 'tok2', uid: 'otro', studentId: 'std-a' }));
  await assertFails(getDocs(collection(db, 'coaches/coach-1/pushTokens')));
  await assertSucceeds(setDoc(doc(db, 'errorReports/e1'), { uid: 'alu-a', message: 'Falló algo', stack: '', url: '/', userAgent: 'x', appVersion: '1', coachId: null, role: 'student', createdAt: 'x' }));
  await assertFails(getDoc(doc(db, 'errorReports/e1')));
  await assertFails(setDoc(doc(db, 'errorReports/e2'), { uid: 'otro', message: 'x' }));
});

test('planillas: el alumno ve las suyas y completa solo sus celdas; no edita la planilla', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'coaches/coach-1/sheets/sh-a'), { studentId: 'std-a', title: 'Rutina', cols: [], rows: [] });
    await setDoc(doc(db, 'coaches/coach-1/sheets/sh-b'), { studentId: 'std-b', title: 'Otra', cols: [], rows: [] });
    await setDoc(doc(db, 'coaches/coach-1/sheets/sh-t'), { studentId: '__template__', title: 'Plantilla', cols: [], rows: [] });
  });
  const db = as('alu-a');
  await assertSucceeds(getDoc(doc(db, 'coaches/coach-1/sheets/sh-a')));
  await assertFails(getDoc(doc(db, 'coaches/coach-1/sheets/sh-b')));
  await assertFails(getDoc(doc(db, 'coaches/coach-1/sheets/sh-t')));
  await assertFails(updateDoc(doc(db, 'coaches/coach-1/sheets/sh-a'), { title: 'Mía' }));
  await assertSucceeds(setDoc(doc(db, 'coaches/coach-1/sheetEntries/sh-a'), { id: 'sh-a', studentId: 'std-a', sheetId: 'sh-a', values: { 'r1:c1': '55' }, updatedAt: 'x' }));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/sheetEntries/sh-b'), { id: 'sh-b', studentId: 'std-a', sheetId: 'sh-b', values: {}, updatedAt: 'x' }));
  await assertFails(setDoc(doc(db, 'coaches/coach-1/sheetEntries/sh-a'), { id: 'sh-a', studentId: 'std-a', sheetId: 'sh-a', values: {}, extra: 1 }));
  await assertSucceeds(setDoc(doc(as(COACH), 'coaches/coach-1/sheets/sh-new'), { studentId: 'std-a', title: 'Nueva', cols: [], rows: [] }));
  // Bloqueado por cuota: no ve la planilla
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'coaches/coach-1/students/std-a'), { name: 'Ana', blocked: true });
  });
  await assertFails(getDoc(doc(as('alu-a'), 'coaches/coach-1/sheets/sh-a')));
});
