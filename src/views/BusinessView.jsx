import React, { useMemo, useState } from 'react';
import { BarChart3, TrendingUp, TrendingDown, AlertTriangle, MessageCircle, Copy, FileSpreadsheet, Loader2, Users, UserPlus, UserMinus, Edit2, Check } from 'lucide-react';
import { todayISO, formatDate } from '../utils/helpers';
import { openExternal } from '../platform/native';
import { exportToExcel } from '../utils/exportExcel';

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const money = (n) => `$${Math.round(Number(n) || 0).toLocaleString('es-AR')}`;
const ym = (iso) => String(iso || '').slice(0, 7);
const daysBetween = (a, b) => Math.round((Date.parse(`${a}T12:00:00`) - Date.parse(`${b}T12:00:00`)) / 864e5);

export const DEFAULT_REMINDER = 'Hola {nombre}! Te recuerdo que tenés pendiente la cuota de {periodo} por {monto} (venció el {vence}). Podés pagarla desde la app o por transferencia al alias {alias}. ¡Gracias!';

export function fillTemplate(tpl, vars) {
  return String(tpl || DEFAULT_REMINDER).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

export default function BusinessView({ appState, onUpdateCoach, notify, onOpenStudent }) {
  const today = todayISO();
  const coach = appState.coach || {};
  const payments = appState.payments || [];
  const students = appState.students || [];
  const [busy, setBusy] = useState(false);
  const [editingTpl, setEditingTpl] = useState(false);
  const [tpl, setTpl] = useState(coach.reminderTemplate || DEFAULT_REMINDER);
  const [queue, setQueue] = useState(null); // índice del recordatorio en lote

  // Últimos 12 meses: cobrado (por fecha de pago) y facturado (por vencimiento).
  const months = useMemo(() => {
    const [y, m] = today.split('-').map(Number);
    return Array.from({ length: 12 }, (_, i) => {
      const d = new Date(y, m - 12 + i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const paid = payments.filter(p => p.status === 'paid' && ym(p.paidDate || p.dueDate) === key).reduce((a, p) => a + (Number(p.amount) || 0), 0);
      const billed = payments.filter(p => p.status !== 'waived' && ym(p.dueDate) === key).reduce((a, p) => a + (Number(p.amount) || 0), 0);
      return { key, label: `${MONTHS[d.getMonth()]}${d.getMonth() === 0 ? ` ${String(d.getFullYear()).slice(2)}` : ''}`, paid, billed };
    });
  }, [payments, today]);
  const cur = months[11];
  const prev = months[10];
  const change = prev.paid ? Math.round(((cur.paid - prev.paid) / prev.paid) * 100) : null;

  const active = students.filter(s => s.status !== 'inactive');
  const thisMonth = ym(today);
  const altas = students.filter(s => ym(s.startDate) === thisMonth);
  const bajas = students.filter(s => s.status === 'inactive' && ym(s.inactiveAt) === thisMonth);
  const collectedRate = cur.billed ? Math.round((cur.paid / cur.billed) * 100) : 0;
  const avgTicket = active.length ? Math.round(active.reduce((a, s) => a + (Number((appState.plans || []).find(p => p.id === s.planId)?.price) || 0), 0) / active.length) : 0;

  // Morosos: cuotas vencidas sin pagar, agrupadas por alumno.
  const debtors = useMemo(() => {
    const map = new Map();
    payments.filter(p => p.status === 'overdue').forEach(p => {
      const s = students.find(x => x.id === p.studentId);
      if (!s || s.status === 'inactive') return;
      const e = map.get(s.id) || { s, total: 0, items: [] };
      e.total += Number(p.amount) || 0;
      e.items.push(p);
      map.set(s.id, e);
    });
    return [...map.values()].map(e => {
      e.items.sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
      e.oldest = e.items[0];
      e.daysLate = daysBetween(today, e.oldest.dueDate);
      return e;
    }).sort((a, b) => b.daysLate - a.daysLate);
  }, [payments, students, today]);
  const upcoming = payments.filter(p => p.status === 'pending' && p.dueDate && daysBetween(p.dueDate, today) >= 0 && daysBetween(p.dueDate, today) <= 7)
    .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));

  const messageFor = (d) => fillTemplate(tpl, {
    nombre: d.s.name.split(' ')[0],
    periodo: d.items.map(p => p.monthPeriod).join(' y '),
    monto: money(d.total),
    vence: formatDate(d.oldest.dueDate),
    alias: coach.alias || '—'
  });
  const waLink = (d) => `https://wa.me/${String(d.s.phone || '').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(messageFor(d))}`;
  const sendWa = (d) => {
    if (!String(d.s.phone || '').replace(/[^0-9]/g, '')) { notify(`${d.s.name} no tiene WhatsApp cargado.`, 'error'); return false; }
    openExternal(waLink(d));
    return true;
  };
  const copy = async (d) => {
    try { await navigator.clipboard.writeText(messageFor(d)); notify('Mensaje copiado'); } catch { notify('No se pudo copiar', 'error'); }
  };
  const saveTpl = async () => { await onUpdateCoach({ reminderTemplate: tpl.trim() || DEFAULT_REMINDER }, 'Mensaje de recordatorio guardado'); setEditingTpl(false); };

  const doExport = async () => {
    setBusy(true);
    try {
      await exportToExcel(appState, `NexCoach ${today}.xlsx`);
      notify('Excel generado');
    } catch (e) { notify(e.message || 'No se pudo generar el Excel', 'error'); }
    setBusy(false);
  };

  const max = Math.max(1, ...months.map(m => Math.max(m.paid, m.billed)));

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2"><BarChart3 className="w-6 h-6 text-volt" aria-hidden="true" />Panel de caja</h1>
          <p className="text-xs text-slate-400 mt-1">Cómo viene el negocio: cobros, morosos, altas y bajas.</p>
        </div>
        <button onClick={doExport} disabled={busy} data-testid="export-excel"
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-700 text-xs font-bold text-slate-200 hover:border-volt/50 disabled:opacity-60">
          {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <FileSpreadsheet className="w-4 h-4 text-emerald-400" aria-hidden="true" />}
          Exportar todo a Excel
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3" data-testid="business-kpis">
        <div className="p-4 rounded-3xl bg-obsidian-card/90 border border-slate-800">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Cobrado este mes</span>
          <strong className="block text-2xl font-black text-emerald-400 mt-1" data-testid="kpi-paid">{money(cur.paid)}</strong>
          {change !== null && <span className={`text-[11px] font-bold flex items-center gap-1 ${change >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{change >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}{change >= 0 ? '+' : ''}{change}% vs mes anterior</span>}
        </div>
        <div className="p-4 rounded-3xl bg-obsidian-card/90 border border-slate-800">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Cobranza del mes</span>
          <strong className="block text-2xl font-black text-white mt-1">{collectedRate}%</strong>
          <span className="text-[11px] text-slate-400">{money(cur.paid)} de {money(cur.billed)}</span>
        </div>
        <div className="p-4 rounded-3xl bg-obsidian-card/90 border border-rose-500/30">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Deuda vencida</span>
          <strong className="block text-2xl font-black text-rose-400 mt-1">{money(debtors.reduce((a, d) => a + d.total, 0))}</strong>
          <span className="text-[11px] text-slate-400">{debtors.length} {debtors.length === 1 ? 'alumno' : 'alumnos'}</span>
        </div>
        <div className="p-4 rounded-3xl bg-obsidian-card/90 border border-slate-800">
          <span className="text-[11px] font-bold text-slate-400 uppercase">Alumnos activos</span>
          <strong className="block text-2xl font-black text-white mt-1">{active.length}</strong>
          <span className="text-[11px] text-slate-400 flex gap-2">
            <span className="flex items-center gap-0.5 text-emerald-400"><UserPlus className="w-3 h-3" />{altas.length} altas</span>
            <span className="flex items-center gap-0.5 text-rose-400"><UserMinus className="w-3 h-3" />{bajas.length} bajas</span>
          </span>
        </div>
      </div>

      <section className="rounded-3xl bg-obsidian-card/90 border border-slate-800 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-black text-white">Ingresos de los últimos 12 meses</h2>
          <div className="flex gap-3 text-[11px] text-slate-400">
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-volt" />Cobrado</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-slate-700" />Facturado</span>
          </div>
        </div>
        <div className="flex items-end gap-1.5 sm:gap-3 h-48 pt-4" role="img" aria-label="Gráfico de ingresos por mes">
          {months.map(m => (
            <div key={m.key} className="flex-1 flex flex-col items-center gap-1 h-full justify-end group" title={`${m.label}: cobrado ${money(m.paid)} de ${money(m.billed)}`}>
              <span className="text-[9px] text-slate-400 font-mono opacity-0 group-hover:opacity-100">{m.paid ? `${Math.round(m.paid / 1000)}k` : ''}</span>
              <div className="relative w-full max-w-[36px] h-full flex items-end">
                <div className="absolute bottom-0 w-full rounded-t-md bg-slate-700/70" style={{ height: `${(m.billed / max) * 100}%` }} />
                <div className="relative w-full rounded-t-md bg-volt" style={{ height: `${(m.paid / max) * 100}%` }} />
              </div>
              <span className={`text-[10px] ${m.key === cur.key ? 'text-volt font-black' : 'text-slate-500'}`}>{m.label}</span>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-500">Cuota promedio por alumno activo: <strong className="text-slate-300">{money(avgTicket)}</strong> · Ingreso mensual esperado: <strong className="text-slate-300">{money(avgTicket * active.length)}</strong></p>
      </section>

      <section className="rounded-3xl bg-obsidian-card/90 border border-slate-800 p-5 space-y-4" data-testid="debtors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-sm font-black text-white flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-rose-400" aria-hidden="true" />Morosos</h2>
          <div className="flex gap-2">
            <button onClick={() => setEditingTpl(e => !e)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-300"><Edit2 className="w-3.5 h-3.5" aria-hidden="true" />Mensaje</button>
            {debtors.length > 0 && (
              <button onClick={() => setQueue(0)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500 text-night text-xs font-black">
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />Recordar a todos ({debtors.length})
              </button>
            )}
          </div>
        </div>
        {editingTpl && (
          <div className="space-y-2">
            <textarea rows={3} value={tpl} onChange={(e) => setTpl(e.target.value)} aria-label="Mensaje de recordatorio"
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-volt" />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-500">Podés usar: {'{nombre} {periodo} {monto} {vence} {alias}'}</p>
              <button onClick={saveTpl} className="btn-volt flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-black"><Check className="w-3.5 h-3.5" />Guardar</button>
            </div>
          </div>
        )}
        {queue !== null && debtors[queue] && (
          <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs space-y-2" role="status">
            <p className="text-emerald-200 font-semibold">Recordatorio {queue + 1} de {debtors.length}: {debtors[queue].s.name}</p>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => { sendWa(debtors[queue]); setQueue(q => (q + 1 < debtors.length ? q + 1 : null)); }} className="px-3 py-1.5 rounded-lg bg-emerald-500 text-night font-black">Abrir WhatsApp{queue + 1 < debtors.length ? ' y seguir' : ''}</button>
              <button onClick={() => setQueue(q => (q + 1 < debtors.length ? q + 1 : null))} className="px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300 font-bold">Saltear</button>
              <button onClick={() => setQueue(null)} className="px-3 py-1.5 rounded-lg text-slate-400 font-bold">Terminar</button>
            </div>
          </div>
        )}
        {!debtors.length && <p className="text-xs text-emerald-400 font-semibold">Nadie debe cuotas vencidas. 🎉</p>}
        <ul className="divide-y divide-slate-800">
          {debtors.map(d => (
            <li key={d.s.id} className="py-3 flex flex-wrap items-center gap-3" data-debtor={d.s.id}>
              <button onClick={() => onOpenStudent(d.s.id)} className="min-w-0 flex-1 text-left">
                <strong className="block text-sm text-white truncate">{d.s.name}</strong>
                <span className="text-[11px] text-slate-400">{d.items.length} {d.items.length === 1 ? 'cuota' : 'cuotas'} · vencida hace {d.daysLate} {d.daysLate === 1 ? 'día' : 'días'}</span>
              </button>
              <strong className="text-sm text-rose-400 font-mono">{money(d.total)}</strong>
              <div className="flex gap-1.5">
                <button onClick={() => copy(d)} aria-label={`Copiar recordatorio para ${d.s.name}`} className="p-2 rounded-xl border border-slate-700 text-slate-300 hover:text-white"><Copy className="w-3.5 h-3.5" /></button>
                <button onClick={() => sendWa(d)} aria-label={`Recordar a ${d.s.name} por WhatsApp`} className="flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-bold"><MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />WhatsApp</button>
              </div>
            </li>
          ))}
        </ul>
        <p className="text-[11px] text-slate-500">Además, con la app en la nube, cada alumno recibe un aviso automático 3 días antes, el día del vencimiento y al día siguiente.</p>
      </section>

      {upcoming.length > 0 && (
        <section className="rounded-3xl bg-obsidian-card/90 border border-slate-800 p-5 space-y-2">
          <h2 className="text-sm font-black text-white flex items-center gap-2"><Users className="w-4 h-4 text-amber-400" aria-hidden="true" />Vencen en los próximos 7 días</h2>
          <ul className="text-xs divide-y divide-slate-800">
            {upcoming.map(p => (
              <li key={p.id} className="py-2 flex justify-between gap-2">
                <span className="text-slate-200">{p.studentName || students.find(s => s.id === p.studentId)?.name}</span>
                <span className="text-slate-400">{formatDate(p.dueDate)} · <strong className="text-white">{money(p.amount)}</strong></span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
