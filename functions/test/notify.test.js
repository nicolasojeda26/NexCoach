const test = require('node:test');
const assert = require('node:assert');
const { dueReminders, coachOverdueSummary, messageNotice, COACH_INBOX } = require('../notify');

test('recordatorios: 3 días antes, el día y al día siguiente; nunca pagadas ni bonificadas', () => {
  const pays = [
    { id: 'a', studentId: 's1', dueDate: '2026-12-13', status: 'pending', amount: 1000, monthPeriod: 'Diciembre 2026' },
    { id: 'b', studentId: 's2', dueDate: '2026-12-10', status: 'pending', amount: 1000 },
    { id: 'c', studentId: 's3', dueDate: '2026-12-09', status: 'overdue', amount: 1000 },
    { id: 'd', studentId: 's4', dueDate: '2026-12-13', status: 'paid', amount: 1000 },
    { id: 'e', studentId: 's5', dueDate: '2026-12-10', status: 'waived', amount: 1000 },
    { id: 'f', studentId: 's6', dueDate: '2026-12-20', status: 'pending', amount: 1000 }
  ];
  const r = dueReminders(pays, '2026-12-10');
  assert.deepStrictEqual(r.map(x => x.id), ['pay-soon-a', 'pay-today-b', 'pay-overdue-c']);
  assert.match(r[0].body, /\$1\.000/);
  assert.strictEqual(r[0].tab, 'payments');
});

test('resumen de vencidas para el profe', () => {
  const s = coachOverdueSummary([{ id: 'c', studentId: 's3', dueDate: '2026-12-09', status: 'pending' }], [{ id: 's3', name: 'Ana' }], '2026-12-10');
  assert.strictEqual(s.studentId, COACH_INBOX);
  assert.match(s.body, /Ana/);
  assert.strictEqual(coachOverdueSummary([], [], '2026-12-10'), null);
});

test('aviso de mensaje va al otro lado', () => {
  assert.strictEqual(messageNotice({ from: 'student', studentId: 's1', text: 'hola' }, 'Ana', 'Nico').studentId, COACH_INBOX);
  const n = messageNotice({ from: 'coach', studentId: 's1', text: 'hola' }, 'Ana', 'Nico');
  assert.strictEqual(n.studentId, 's1');
  assert.match(n.title, /Nico/);
});
