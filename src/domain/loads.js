// Historial de cargas por ejercicio a partir de las sesiones de "Entrenar hoy".
// Cada sesión guarda loads: { [nombre del ejercicio]: kg } y done: { [nombre]: { sets, total } }.

const norm = (s) => String(s || '').trim().toLowerCase();

export function parseKg(text) {
  const m = String(text ?? '').replace(',', '.').match(/([0-9]+(?:\.[0-9]+)?)/);
  return m ? parseFloat(m[1]) : null;
}

// [{ date, kg, sets, total, rpe }] ordenado del más viejo al más nuevo.
export function loadHistory(workoutLogs = [], exerciseName) {
  const key = norm(exerciseName);
  const out = [];
  [...workoutLogs].sort((a, b) => (a.date || '').localeCompare(b.date || '')).forEach(l => {
    const entry = Object.entries(l.loads || {}).find(([n]) => norm(n) === key);
    if (!entry || !Number.isFinite(Number(entry[1]))) return;
    const done = Object.entries(l.done || {}).find(([n]) => norm(n) === key)?.[1];
    out.push({ date: l.date, kg: Number(entry[1]), sets: done?.sets ?? null, total: done?.total ?? null, rpe: Number(l.rpe) || null });
  });
  return out;
}

// Ejercicios con al menos una carga registrada.
export function exercisesWithLoads(workoutLogs = []) {
  const names = new Map();
  workoutLogs.forEach(l => Object.keys(l.loads || {}).forEach(n => { if (!names.has(norm(n))) names.set(norm(n), n); }));
  return [...names.values()].sort((a, b) => a.localeCompare(b, 'es'));
}

const round = (kg, step) => Math.round(kg / step) * step;

// Sugerencia de progresión (sobrecarga progresiva simple):
// - Completó todas las series y el esfuerzo fue ≤ 8 → subir un escalón.
// - Esfuerzo 9-10 o series incompletas → mantener.
// - Dos sesiones seguidas sin completar → bajar un escalón.
export function suggestLoad(history = []) {
  if (!history.length) return null;
  const last = history[history.length - 1];
  const prev = history[history.length - 2];
  const step = last.kg < 10 ? 1 : last.kg < 40 ? 2.5 : 5;
  const completed = last.total ? last.sets >= last.total : true;
  const prevCompleted = prev ? (prev.total ? prev.sets >= prev.total : true) : true;
  if (!completed && !prevCompleted) return { kg: Math.max(0, round(last.kg - step, 0.5)), reason: 'Bajá un poco: las últimas dos veces no completaste todas las series.', dir: 'down' };
  if (!completed) return { kg: last.kg, reason: 'Repetí la carga hasta completar todas las series.', dir: 'same' };
  if (last.rpe && last.rpe >= 9) return { kg: last.kg, reason: 'La última vez costó mucho: mantené la carga.', dir: 'same' };
  if (last.kg === 0) return null;
  return { kg: round(last.kg + step, 0.5), reason: `Completaste todo: probá subir ${step} kg.`, dir: 'up' };
}
