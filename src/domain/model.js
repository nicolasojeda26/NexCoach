// Modelo de datos v2: todo lo que es "del alumno" lleva studentId.
// migrateState() convierte cualquier estado anterior (o los datos semilla) al formato v2.
import { todayISO, addDaysISO } from '../utils/helpers.js';
import { sheetFromGrid, presetSheet } from './sheets.js';
import { DEMO_SHEET_ROUTINE } from '../data/demoSheet.js';

export const STATE_VERSION = 2;

// Colecciones que se guardan como documentos sueltos (en Firestore: una colección cada una).
export const COLLECTIONS = [
  'students', 'plans', 'payments', 'mesocycles', 'routineTemplates', 'techniqueSubmissions',
  'workoutLogs', 'anthropometry', 'strengthProgression', 'weightHistory', 'habits', 'videoLibrary',
  'exercises', 'progressPhotos', 'messages', 'notifications', 'classes', 'bookings', 'staff',
  'sheets', 'sheetEntries'
];

// Colecciones privadas de cada alumno (el alumno solo lee las suyas).
export const STUDENT_SCOPED = [
  'payments', 'mesocycles', 'techniqueSubmissions', 'workoutLogs',
  'anthropometry', 'strengthProgression', 'weightHistory', 'habits',
  'progressPhotos', 'messages', 'notifications', 'bookings', 'sheets', 'sheetEntries'
];

// Destinatario de los avisos dirigidos al profe (los del alumno llevan su studentId).
export const COACH_INBOX = '__coach__';

export const DEFAULT_COACH = {
  name: '',
  role: 'Preparador Físico & Entrenador Personal',
  alias: '',
  cbu: '',
  bank: '',
  phone: '',
  email: '',
  currency: 'ARS',
  currencySymbol: '$',
  mpCheckoutLink: '',
  mpEnabled: false,
  mpConnected: null, // { userId, nickname, email, connectedAt } cuando el profe vinculó su cuenta
  billingDay: 10,
  // Bloqueo automático del alumno que no paga
  blockUnpaid: true,
  graceDays: 5,
  photoUrl: null,
  bio: ''
};

export const DEFAULT_CHECKLIST = [
  { id: 'h1', label: 'Tomar 3 litros de agua' },
  { id: 'h2', label: 'Consumir al menos 110g de proteína' },
  { id: 'h3', label: 'Dormir al menos 7.5 horas' },
  { id: 'h4', label: 'Completar 10.000 pasos diarios' },
  { id: 'h5', label: 'Suplementación (Creatina + Multivitamínico)' }
];

export const SESSIONS_PER_WEEK_BY_PLAN = { 'plan-1': 3, 'plan-2': 5, 'plan-3': 3 };

const clone = (x) => JSON.parse(JSON.stringify(x));
let uidCounter = 0;
export function newId(prefix) {
  uidCounter = (uidCounter + 1) % 1000;
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}${uidCounter}`;
}

// Copia profunda de los días de una rutina con IDs nuevos (para clonar plantillas o mesociclos).
export function cloneDays(days = [], seed = newId('c')) {
  return clone(days).map((d, di) => ({
    ...d,
    id: `day-${seed}-${di}`,
    blocks: (d.blocks || []).map((b, bi) => ({
      ...b,
      id: `b-${seed}-${di}-${bi}`,
      exercises: (b.exercises || []).map((e, ei) => ({ ...e, id: `e-${seed}-${di}-${bi}-${ei}` }))
    }))
  }));
}

export function countExercises(days = []) {
  return days.reduce((acc, d) => acc + (d.blocks || []).reduce((a, b) => a + (b.exercises || []).length, 0), 0);
}

// Documento de hábitos vacío para un alumno.
// defaults: metas y checklist que el profe definió para los alumnos nuevos (Personalizar App).
export function emptyHabits(studentId, defaults = null) {
  const d = defaults || {};
  return {
    id: studentId,
    studentId,
    waterTarget: d.waterTarget ?? 3.0,
    proteinTarget: d.proteinTarget ?? 120,
    stepsTarget: d.stepsTarget ?? 10000,
    sleepTarget: d.sleepTarget ?? 8.0,
    checklistItems: clone(Array.isArray(d.checklistItems) && d.checklistItems.length ? d.checklistItems : DEFAULT_CHECKLIST),
    today: { date: todayISO(), water: 0, protein: 0, steps: 0, sleep: 0, done: [] },
    history: [],
    meals: []
  };
}

// Historial de sesiones de ejemplo para la demo (fechas relativas a hoy).
function demoWorkoutLogs(studentId, meso) {
  const days = meso?.days || [];
  if (!days.length) return [];
  const logs = [];
  const today = todayISO();
  // Entrena lunes a viernes las últimas 6 semanas (salteando algunos días), sin contar hoy.
  for (let back = 42; back >= 1; back--) {
    const date = addDaysISO(today, -back);
    const dow = new Date(`${date}T12:00:00`).getDay(); // 0 domingo
    if (dow === 0 || dow === 6) continue;
    if (back % 9 === 0) continue; // algún día perdido
    const day = days[(dow - 1) % days.length];
    const total = (day.blocks || []).reduce((a, b) => a + (b.exercises || []).length * (b.rounds || 3), 0);
    // Cargas que fueron subiendo semana a semana (para el historial por ejercicio).
    const loads = {};
    const done = {};
    (day.blocks || []).forEach(b => (b.exercises || []).forEach(e => {
      const m = String(e.defaultWeight || '').match(/([0-9]+(?:\.[0-9]+)?)/);
      const kg = m ? parseFloat(m[1]) : 0;
      if (!kg) return;
      loads[e.name] = Math.max(0, Math.round((kg - Math.floor(back / 7) * 1.25) * 2) / 2);
      done[e.name] = { sets: b.rounds || 3, total: b.rounds || 3 };
    }));
    logs.push({
      id: `session-demo-${date}`,
      date,
      studentId,
      mesoName: meso.name,
      dayName: day.name,
      focus: day.focus,
      durationSeconds: 3300 + ((back * 137) % 900),
      completedSets: Math.max(1, total - (back % 4)),
      totalSets: total,
      rpe: 6 + (back % 4),
      loads,
      done
    });
  }
  return logs.reverse();
}

// Normaliza cualquier estado (v1 de la demo, v2, parcial) al formato v2.
export function migrateState(raw, { seedDemo = false } = {}) {
  const src = raw && typeof raw === 'object' ? clone(raw) : {};
  const students = Array.isArray(src.students) ? src.students : [];
  const primaryId = students[0]?.id || null;
  const isV1 = src.version !== STATE_VERSION;

  const out = {
    version: STATE_VERSION,
    coach: { ...DEFAULT_COACH, ...(src.coach || {}) },
    students,
    plans: (src.plans || []).map(p => ({
      sessionsPerWeek: SESSIONS_PER_WEEK_BY_PLAN[p.id] || 3,
      ...p
    })),
    payments: src.payments || [],
    mesocycles: (src.mesocycles || []).map(m => ({ ...m, studentId: m.studentId || primaryId })),
    routineTemplates: [],
    techniqueSubmissions: src.techniqueSubmissions || [],
    workoutLogs: src.workoutLogs || [],
    anthropometry: (src.anthropometry || []).map((a, i) => ({ id: a.id || `anth-${i + 1}`, studentId: a.studentId || primaryId, ...a })),
    strengthProgression: (src.strengthProgression || []).map((s, i) => ({ id: s.id || `str-${i + 1}`, studentId: s.studentId || primaryId, ...s })),
    weightHistory: (src.weightHistory || []).map((w, i) => ({ id: w.id || `wt-${i + 1}`, studentId: w.studentId || primaryId, ...w })),
    habits: Array.isArray(src.habits) ? src.habits : [],
    videoLibrary: src.videoLibrary || [],
    exercises: Array.isArray(src.exercises) ? src.exercises : [],
    progressPhotos: src.progressPhotos || [],
    messages: src.messages || [],
    notifications: src.notifications || [],
    classes: Array.isArray(src.classes) ? src.classes : [],
    bookings: src.bookings || [],
    staff: src.staff || [],
    sheets: Array.isArray(src.sheets) ? src.sheets : [],
    sheetEntries: src.sheetEntries || []
  };

  // Plantillas: ahora guardan su estructura de días. Las viejas toman la del primer mesociclo.
  const baseDays = out.mesocycles[0]?.days || [];
  out.routineTemplates = (src.routineTemplates || []).map(t => {
    if (Array.isArray(t.days) && t.days.length) return t;
    const n = t.daysCount || baseDays.length;
    return { ...t, days: cloneDays(baseDays.slice(0, n), t.id) };
  });

  // Hábitos v1 (un solo objeto) -> un documento por alumno.
  if (!out.habits.length && src.habitsData) {
    const h = src.habitsData;
    const sid = h.studentId || primaryId;
    if (sid) {
      const doc = emptyHabits(sid);
      doc.waterTarget = h.waterTarget ?? doc.waterTarget;
      doc.proteinTarget = h.proteinTarget ?? doc.proteinTarget;
      doc.stepsTarget = h.stepsTarget ?? doc.stepsTarget;
      doc.sleepTarget = h.sleepTarget ?? doc.sleepTarget;
      if (Array.isArray(h.checklist) && h.checklist.length) {
        doc.checklistItems = h.checklist.map(c => ({ id: c.id, label: c.label }));
      }
      doc.today = {
        date: todayISO(),
        water: h.waterLiters ?? 0,
        protein: h.proteinGrams ?? 0,
        steps: h.dailySteps ?? 0,
        sleep: h.sleepHours ?? 0,
        done: (h.checklist || []).filter(c => c.done).map(c => c.id)
      };
      // Historial de cumplimiento de los 6 días anteriores, a partir del % semanal guardado.
      const pct = h.weeklyCompliance ?? 0;
      doc.history = Array.from({ length: 6 }, (_, i) => ({ date: addDaysISO(todayISO(), -(i + 1)), compliance: pct }));
      doc.meals = (h.mealsPhotos || []).map(m => ({ ...m, date: todayISO(), photoUrl: m.photoUrl || null }));
      out.habits = [doc];
    }
  }

  // Biblioteca de ejercicios: se arma sola con los ejercicios de las rutinas existentes.
  if (!Array.isArray(src.exercises)) {
    out.exercises = exercisesFromRoutines([...out.mesocycles, ...out.routineTemplates]);
  }

  // Planilla de ejemplo para la demo (como la que usa el profe en Google Sheets).
  if (!Array.isArray(src.sheets) && seedDemo && primaryId) {
    out.sheets = [
      { ...sheetFromGrid({ title: DEMO_SHEET_ROUTINE.title, studentId: primaryId, grid: DEMO_SHEET_ROUTINE.grid, widths: DEMO_SHEET_ROUTINE.widths }), id: 'sheet-demo-1', order: 1 },
      { ...presetSheet('log', primaryId), id: 'sheet-demo-2', order: 2 }
    ];
  }

  // Clases grupales de ejemplo (solo cuando el estado no las tenía: demo o datos viejos del navegador).
  if (!Array.isArray(src.classes)) out.classes = demoClasses();
  if (seedDemo && !out.messages.length && primaryId) {
    out.messages = [{
      id: 'msg-demo-1', studentId: primaryId, from: 'coach', authorName: out.coach.name || 'Tu profe',
      text: '¡Hola! Por acá me podés escribir cualquier duda de la rutina o de la alimentación.',
      createdAt: `${addDaysISO(todayISO(), -2)}T10:00:00.000Z`, readByCoach: true, readByStudent: false
    }];
  }

  // La demo arranca con historial de entrenamientos para que racha y asistencia tengan datos reales.
  if ((seedDemo || (isV1 && src.gamification)) && !out.workoutLogs.length && primaryId) {
    out.workoutLogs = demoWorkoutLogs(primaryId, out.mesocycles.find(m => m.studentId === primaryId));
  }

  return out;
}

// Vista de los datos de UN alumno con la misma forma que usan las pantallas.
export function scopeToStudent(state, studentId) {
  const byStudent = (arr) => (arr || []).filter(x => x.studentId === studentId);
  return {
    mesocycles: byStudent(state.mesocycles),
    anthropometry: byStudent(state.anthropometry),
    strengthProgression: byStudent(state.strengthProgression),
    weightHistory: byStudent(state.weightHistory),
    workoutLogs: byStudent(state.workoutLogs),
    techniqueSubmissions: byStudent(state.techniqueSubmissions),
    payments: byStudent(state.payments),
    progressPhotos: byStudent(state.progressPhotos),
    messages: byStudent(state.messages).sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '')),
    notifications: byStudent(state.notifications),
    bookings: byStudent(state.bookings),
    sheets: byStudent(state.sheets).sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || (a.createdAt || '').localeCompare(b.createdAt || '')),
    sheetEntries: byStudent(state.sheetEntries),
    habits: (state.habits || []).find(h => h.studentId === studentId) || null
  };
}

// Adivina el grupo muscular por el nombre (solo para armar la biblioteca inicial).
const GROUP_HINTS = [
  [/b[ií]ceps|tr[ií]ceps|curl|martillo|franc[eé]s|codo/i, 'Brazos'],
  [/hombro|militar|vuelo|arnold|elevaci[oó]n lateral|ment[oó]n|face pull/i, 'Hombros'],
  [/movilidad|estiramiento|elongaci[oó]n/i, 'Movilidad'],
  [/bici|cinta|cardio|soga|jumping|escalador|burpee|caminata|trote/i, 'Cardio'],
  [/plancha|abdominal|core|crunch|pallof|rueda/i, 'Core'],
  [/gl[uú]te|hip thrust|puente|patada|cadera|pelvis/i, 'Glúteos'],
  [/sentadilla|prensa|camilla|estocada|zancada|b[uú]lgara|cuadri|isquio|gemelo|pantorrilla|aductor|abductor|step|pierna/i, 'Piernas'],
  [/press (plano|banca|inclinado)|banco (plano|inclinado)|pecho|apertura|fondos|flexiones/i, 'Pecho'],
  [/peso muerto|despegue|remo|dominada|jal[oó]n|pull|espalda|lumbar|espinal/i, 'Espalda']
];
export function guessMuscleGroup(name = '') {
  const hit = GROUP_HINTS.find(([re]) => re.test(name));
  return hit ? hit[1] : 'Full body';
}

export function exercisesFromRoutines(routines = []) {
  const seen = new Map();
  routines.forEach(r => (r.days || []).forEach(d => (d.blocks || []).forEach(b => (b.exercises || []).forEach(e => {
    const name = (e.name || '').trim();
    const k = name.toLowerCase();
    if (!name || seen.has(k)) return;
    seen.set(k, {
      id: `ex-${seen.size + 1}`,
      name,
      muscleGroup: guessMuscleGroup(name),
      equipment: '',
      setsReps: e.setsReps || '',
      rest: e.rest || '',
      videoId: e.videoId || '',
      notes: e.notes || '',
      createdAt: todayISO()
    });
  }))));
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

// Clases grupales de ejemplo para la demo.
export function demoClasses() {
  return [
    { id: 'cls-1', name: 'Funcional', weekday: 1, time: '19:00', durationMin: 60, capacity: 10, place: 'Gimnasio', active: true, taken: {} },
    { id: 'cls-2', name: 'Funcional', weekday: 3, time: '19:00', durationMin: 60, capacity: 10, place: 'Gimnasio', active: true, taken: {} },
    { id: 'cls-3', name: 'Movilidad y core', weekday: 5, time: '08:00', durationMin: 45, capacity: 6, place: 'Parque Mitre', active: true, taken: {} }
  ];
}
