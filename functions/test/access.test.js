const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { pathToFileURL } = require('url');
const server = require('../access');

const coach = { graceDays: 5, blockUnpaid: true, billingDay: 10 };
const s = (extra = {}) => ({ id: 'a', name: 'Ana', planId: 'p1', startDate: '2026-01-01', ...extra });
const pay = (dueDate, status = 'pending') => ({ studentId: 'a', dueDate, status, monthPeriod: 'Noviembre 2026' });

const cases = [
  ['al día', s(), [pay('2026-11-10', 'paid')], '2026-12-01', false, 'ok'],
  ['dentro de la gracia', s(), [pay('2026-11-10')], '2026-11-15', false, 'ok'],
  ['vencida más de 5 días', s(), [pay('2026-11-10')], '2026-11-16', true, 'unpaid'],
  ['habilitado a mano', s({ accessOverride: 'allow' }), [pay('2026-01-10')], '2026-11-16', false, 'manual-allow'],
  ['bloqueado a mano', s({ accessOverride: 'block' }), [], '2026-11-16', true, 'manual-block'],
  ['cuenta desactivada', s({ accountDisabled: true }), [], '2026-11-16', true, 'disabled'],
  ['bloqueo apagado', s(), [pay('2026-01-10')], '2026-11-16', false, 'off', { blockUnpaid: false }],
  ['cuota bonificada no cuenta', s(), [pay('2026-01-10', 'waived')], '2026-11-16', false, 'ok'],
  ['gracia 0', s(), [pay('2026-11-10')], '2026-11-11', true, 'unpaid', { graceDays: 0 }],
];

test('computeAccess del servidor', () => {
  for (const [name, st, pays, today, blocked, reason, coachExtra] of cases) {
    const r = server.computeAccess(st, pays, { ...coach, ...(coachExtra || {}) }, today);
    assert.strictEqual(r.blocked, blocked, name);
    assert.strictEqual(r.reason, reason, name);
  }
});

test('la app y el servidor bloquean igual', async () => {
  const app = await import(pathToFileURL(path.join(__dirname, '../../src/domain/access.js')).href);
  for (const [name, st, pays, today, , , coachExtra] of cases) {
    const c = { ...coach, ...(coachExtra || {}) };
    const a = app.computeAccess(st, pays, c, today);
    const b = server.computeAccess(st, pays, c, today);
    assert.deepStrictEqual([a.blocked, a.reason], [b.blocked, b.reason], name);
  }
});

test('missingMonthlyCharges genera el ID que usa la app', async () => {
  const charges = server.missingMonthlyCharges({
    students: [s(), s({ id: 'b', status: 'inactive' })], payments: [], plans: [{ id: 'p1', price: 46000 }], coach
  }, '2026-12-03');
  assert.strictEqual(charges.length, 1);
  assert.strictEqual(charges[0].id, 'pay-a-2026-12');
  assert.strictEqual(charges[0].dueDate, '2026-12-10');
  assert.strictEqual(charges[0].amount, 46000);
  const app = await import(pathToFileURL(path.join(__dirname, '../../src/domain/payments.js')).href);
  const appCharges = app.missingMonthlyCharges({ students: [s()], payments: [], plans: [{ id: 'p1', price: 46000 }], coach }, '2026-12-03');
  assert.strictEqual(appCharges[0].id, charges[0].id);
  assert.strictEqual(appCharges[0].monthPeriod, charges[0].monthPeriod);
});
