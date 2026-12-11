// Lógica pura de los avisos (se prueba sin Firebase).
const COACH_INBOX = '__coach__';

const dayDiff = (a, b) => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 864e5);
const money = (n) => `$${Number(n || 0).toLocaleString('es-AR')}`;

// Recordatorios de cuota para hoy: 3 días antes, el día del vencimiento y al día siguiente.
function dueReminders(payments = [], today) {
  const out = [];
  payments.forEach(p => {
    if (!p.dueDate || p.status === 'paid' || p.status === 'waived') return;
    const d = dayDiff(p.dueDate, today);
    let kind = null;
    if (d === 3) kind = 'soon';
    else if (d === 0) kind = 'today';
    else if (d === -1) kind = 'overdue';
    if (!kind) return;
    const titles = {
      soon: 'Tu cuota vence en 3 días',
      today: 'Hoy vence tu cuota',
      overdue: 'Tu cuota está vencida'
    };
    out.push({
      id: `pay-${kind}-${p.id}`,
      studentId: p.studentId,
      title: titles[kind],
      body: `${p.monthPeriod || 'Cuota'}: ${money(p.amount)}. Podés pagarla desde la app.`,
      tab: 'payments',
      kind: `payment-${kind}`
    });
  });
  return out;
}

// Resumen para el profe de las cuotas que vencieron ayer.
function coachOverdueSummary(payments = [], students = [], today) {
  const late = payments.filter(p => p.dueDate && p.status !== 'paid' && p.status !== 'waived' && dayDiff(p.dueDate, today) === -1);
  if (!late.length) return null;
  const names = late.map(p => students.find(s => s.id === p.studentId)?.name || p.studentName).filter(Boolean);
  return {
    id: `overdue-summary-${today}`,
    studentId: COACH_INBOX,
    title: late.length === 1 ? '1 cuota vencida' : `${late.length} cuotas vencidas`,
    body: `${names.slice(0, 4).join(', ')}${names.length > 4 ? '…' : ''}. Podés mandarles un recordatorio desde Panel de caja.`,
    tab: 'business',
    kind: 'overdue-summary'
  };
}

function messageNotice(msg, studentName, coachName) {
  const preview = msg.text ? msg.text.slice(0, 120) : '📷 Foto';
  if (msg.from === 'student') {
    return { studentId: COACH_INBOX, title: `Mensaje de ${studentName || 'un alumno'}`, body: preview, tab: 'messages', kind: 'message', refStudentId: msg.studentId };
  }
  return { studentId: msg.studentId, title: `Mensaje de ${coachName || 'tu profe'}`, body: preview, tab: 'messages', kind: 'message' };
}

module.exports = { COACH_INBOX, dueReminders, coachOverdueSummary, messageNotice, dayDiff };
