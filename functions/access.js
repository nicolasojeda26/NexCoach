// Copia para el servidor de src/domain/access.js y de la generación de cuotas (src/domain/payments.js).
// El test functions/test/access.test.js verifica que las dos versiones den el mismo resultado.
const DEFAULT_GRACE_DAYS = 5;
const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const daysBetween = (fromISO, toISO) => {
  const a = new Date(`${fromISO}T12:00:00`);
  const b = new Date(`${toISO}T12:00:00`);
  return Math.round((b - a) / 864e5);
};

function effectiveStatus(p, today) {
  if (p.status === 'pending' && p.dueDate && p.dueDate < today) return 'overdue';
  return p.status;
}

function computeAccess(student, payments = [], coach = {}, today) {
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
  if (daysOverdue > grace) return { blocked: true, reason: 'unpaid', daysOverdue };
  return { blocked: false, reason: 'ok', daysOverdue };
}

const periodKey = (period = '') => {
  const [name, year] = String(period).trim().split(/\s+/);
  const idx = MONTHS.findIndex(m => m.toLowerCase() === (name || '').toLowerCase());
  const y = Number(year);
  return idx === -1 || !y ? -1 : y * 12 + idx;
};

// Cuotas del mes en curso que faltan (mismo ID que genera la app: no se duplican).
function missingMonthlyCharges({ students = [], payments = [], plans = [], coach = {} }, today) {
  const [y, m] = today.split('-').map(Number);
  const monthIdx = m - 1;
  const currentKey = y * 12 + monthIdx;
  const day = Math.min(28, Math.max(1, Number(coach.billingDay) || 10));
  const dueDate = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return students
    .filter(s => s.status !== 'inactive')
    .filter(s => {
      if (!s.startDate) return true;
      const [sy, sm] = s.startDate.split('-').map(Number);
      return sy * 12 + (sm - 1) <= currentKey;
    })
    .filter(s => !payments.some(p => p.studentId === s.id && periodKey(p.monthPeriod) === currentKey))
    .map(s => ({
      id: `pay-${s.id}-${y}-${String(m).padStart(2, '0')}`,
      studentId: s.id,
      studentName: s.name,
      monthPeriod: `${MONTHS[monthIdx]} ${y}`,
      amount: (plans.find(p => p.id === s.planId) || {}).price || 0,
      dueDate,
      paidDate: null,
      status: 'pending',
      method: 'Transferencia Bancaria',
      receiptUrl: null,
      notes: 'Cuota mensual generada automáticamente.'
    }));
}

module.exports = { computeAccess, effectiveStatus, missingMonthlyCharges, DEFAULT_GRACE_DAYS };
