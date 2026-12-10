// Acceso del alumno a la app según sus cuotas.
// La MISMA regla corre en la app, en el servidor (functions/access.js) y se refleja en las reglas de seguridad
// mediante el campo students/{id}.blocked que mantienen el profe y el servidor.

export const DEFAULT_GRACE_DAYS = 5;

const daysBetween = (fromISO, toISO) => {
  const a = new Date(`${fromISO}T12:00:00`);
  const b = new Date(`${toISO}T12:00:00`);
  return Math.round((b - a) / 864e5);
};

/**
 * @returns {{ blocked: boolean, reason: 'ok'|'manual-allow'|'manual-block'|'unpaid'|'disabled'|'off',
 *            payment?: object, daysOverdue?: number, blockOn?: string }}
 */
export function computeAccess(student, payments = [], coach = {}, today) {
  if (!student) return { blocked: false, reason: 'ok' };
  if (student.accountDisabled) return { blocked: true, reason: 'disabled' };
  if (student.accessOverride === 'allow') return { blocked: false, reason: 'manual-allow' };
  if (student.accessOverride === 'block') return { blocked: true, reason: 'manual-block' };
  if (coach.blockUnpaid === false) return { blocked: false, reason: 'off' };

  const grace = Number.isFinite(Number(coach.graceDays)) ? Math.max(0, Number(coach.graceDays)) : DEFAULT_GRACE_DAYS;
  const unpaid = payments
    .filter(p => p.studentId === student.id && p.status !== 'paid' && p.status !== 'waived' && p.dueDate)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const oldest = unpaid[0];
  if (!oldest) return { blocked: false, reason: 'ok' };

  const daysOverdue = daysBetween(oldest.dueDate, today);
  const blockOnDate = new Date(`${oldest.dueDate}T12:00:00`);
  blockOnDate.setDate(blockOnDate.getDate() + grace + 1);
  const blockOn = blockOnDate.toISOString().slice(0, 10);
  if (daysOverdue > grace) return { blocked: true, reason: 'unpaid', payment: oldest, daysOverdue, blockOn };
  return { blocked: false, reason: 'ok', payment: oldest, daysOverdue, blockOn };
}

// Pantallas que el alumno bloqueado puede seguir usando.
export const TABS_ALLOWED_WHEN_BLOCKED = new Set(['payments', 'profile']);

export const ACCESS_LABELS = {
  ok: 'Habilitado',
  'manual-allow': 'Habilitado siempre (manual)',
  'manual-block': 'Bloqueado (manual)',
  unpaid: 'Bloqueado por cuota impaga',
  disabled: 'Cuenta desactivada',
  off: 'Habilitado (bloqueo automático apagado)'
};
