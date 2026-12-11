import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarCheck, Dumbbell, CreditCard, Users, Ruler } from 'lucide-react';
import { todayISO, formatDate } from '../utils/helpers';

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const DAY_NAMES = { lunes: 0, martes: 1, miercoles: 2, miércoles: 2, jueves: 3, viernes: 4, sabado: 5, sábado: 5, domingo: 6 };
const pad = (n) => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const dowMon = (dateIso) => (new Date(`${dateIso}T12:00:00`).getDay() + 6) % 7; // 0 = lunes

// Días que tocan según la rutina: si los días se llaman "Lunes", "Miércoles"... se usan esos.
export function plannedWeekdays(meso, sessionsPerWeek = 3) {
  const fromNames = (meso?.days || [])
    .map(d => DAY_NAMES[String(d.name || '').trim().toLowerCase().split(/[\s:—-]/)[0]])
    .filter(v => v !== undefined);
  if (fromNames.length) return { days: new Set(fromNames), byWeekday: Object.fromEntries((meso.days || []).map(d => [DAY_NAMES[String(d.name || '').trim().toLowerCase().split(/[\s:—-]/)[0]], d]).filter(([k]) => k !== 'undefined')) };
  const presets = { 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };
  const days = presets[Math.min(6, Math.max(1, sessionsPerWeek || 3))];
  return { days: new Set(days), byWeekday: Object.fromEntries(days.map((w, i) => [w, meso?.days?.[i % (meso?.days?.length || 1)]])) };
}

export default function CalendarView({ appState, currentRole, setCurrentTab }) {
  const today = todayISO();
  const [cursor, setCursor] = useState(() => { const [y, m] = today.split('-').map(Number); return { y, m: m - 1 }; });
  const [selected, setSelected] = useState(today);
  const student = appState.activeStudent;
  const sc = appState.scoped;
  const meso = sc.mesocycles[sc.mesocycles.length - 1];
  const plan = useMemo(() => plannedWeekdays(meso, appState.studentPlan?.sessionsPerWeek), [meso, appState.studentPlan]);
  const classes = (appState.classes || []).filter(c => c.active !== false);

  // Eventos por fecha
  const events = useMemo(() => {
    const map = {};
    const add = (date, ev) => { (map[date] = map[date] || []).push(ev); };
    (sc.workoutLogs || []).forEach(l => add(l.date, { kind: 'done', label: `Entrenó: ${l.dayName}`, detail: `${l.completedSets}/${l.totalSets} series · RPE ${l.rpe}` }));
    (sc.payments || []).filter(p => p.dueDate && p.status !== 'paid' && p.status !== 'waived').forEach(p => add(p.dueDate, { kind: 'pay', label: `Vence la cuota de ${p.monthPeriod}`, detail: `$${Number(p.amount || 0).toLocaleString('es-AR')}` }));
    (sc.bookings || []).forEach(b => {
      const c = classes.find(x => x.id === b.classId);
      add(b.date, { kind: 'class', label: `Clase: ${c?.name || 'Clase'}`, detail: c ? `${c.time} hs · ${c.place || ''}` : '' });
    });
    (sc.anthropometry || []).filter(a => a.date).forEach(a => add(a.date, { kind: 'measure', label: `Control: ${a.mesociclo}` }));
    return map;
  }, [sc, classes]);

  const { y, m } = cursor;
  const first = new Date(y, m, 1);
  const lead = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);

  const monthDone = Object.entries(events).filter(([d, evs]) => d.startsWith(`${y}-${pad(m + 1)}`) && evs.some(e => e.kind === 'done')).length;
  const plannedPast = cells.filter(d => d && iso(y, m, d) <= today && plan.days.has(dowMon(iso(y, m, d)))).length;
  const move = (delta) => setCursor(({ y: yy, m: mm }) => { const d = new Date(yy, mm + delta, 1); return { y: d.getFullYear(), m: d.getMonth() }; });

  const selEvents = events[selected] || [];
  const selPlanned = plan.days.has(dowMon(selected)) ? plan.byWeekday[dowMon(selected)] : null;
  const selClasses = classes.filter(c => Number(c.weekday) === ((new Date(`${selected}T12:00:00`).getDay())));

  if (!student) return <p className="text-sm text-slate-400">No hay alumnos cargados.</p>;

  return (
    <div className="space-y-5 animate-fadeIn pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <CalendarCheck className="w-6 h-6 text-volt" aria-hidden="true" />{currentRole === 'coach' ? `Calendario de ${student.name}` : 'Mi calendario'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">Días entrenados, días que tocan según la rutina, clases reservadas y vencimientos.</p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-3 py-1.5 rounded-xl bg-volt/10 border border-volt/30 text-volt font-bold" data-testid="month-summary">
            {monthDone} {monthDone === 1 ? 'día entrenado' : 'días entrenados'} este mes{plannedPast ? ` · ${plannedPast} planificados hasta hoy` : ''}
          </span>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-3xl bg-obsidian-card/90 border border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <button onClick={() => move(-1)} aria-label="Mes anterior" className="p-2 rounded-xl border border-slate-800 text-slate-300 hover:text-white"><ChevronLeft className="w-4 h-4" /></button>
            <h2 className="text-sm font-black text-white" aria-live="polite">{MONTHS[m]} {y}</h2>
            <button onClick={() => move(1)} aria-label="Mes siguiente" className="p-2 rounded-xl border border-slate-800 text-slate-300 hover:text-white"><ChevronRight className="w-4 h-4" /></button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-500 mb-1">
            {WEEKDAYS.map(d => <div key={d}>{d}</div>)}
          </div>
          <div className="grid grid-cols-7 gap-1" role="grid" aria-label={`${MONTHS[m]} ${y}`}>
            {cells.map((d, i) => {
              if (!d) return <div key={i} />;
              const date = iso(y, m, d);
              const evs = events[date] || [];
              const done = evs.some(e => e.kind === 'done');
              const planned = plan.days.has(dowMon(date));
              const missed = planned && !done && date < today && date >= (meso?.createdAt || '0000');
              const isToday = date === today;
              const isSel = date === selected;
              return (
                <button key={i} onClick={() => setSelected(date)} aria-pressed={isSel} data-date={date}
                  aria-label={`${d} de ${MONTHS[m]}${done ? ', entrenó' : planned ? ', toca entrenar' : ''}`}
                  className={`relative aspect-square sm:aspect-[1.3] rounded-xl text-xs font-bold flex flex-col items-center justify-center gap-0.5 border transition-colors ${
                    done ? 'bg-volt text-ink border-volt'
                      : isSel ? 'border-volt text-white bg-volt/10'
                      : planned ? 'border-slate-700 text-white bg-slate-900'
                      : 'border-transparent text-slate-400 hover:bg-slate-900'
                  } ${isToday && !done ? 'ring-2 ring-cyber' : ''} ${isSel && done ? 'ring-2 ring-white' : ''}`}>
                  <span>{d}</span>
                  <span className="flex gap-0.5 h-1.5">
                    {missed && <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />}
                    {evs.some(e => e.kind === 'pay') && <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />}
                    {evs.some(e => e.kind === 'class') && <span className="w-1.5 h-1.5 rounded-full bg-cyber" />}
                    {evs.some(e => e.kind === 'measure') && <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-3 mt-4 text-[10px] text-slate-400">
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-volt" />Entrenó</span>
            <span className="flex items-center gap-1"><span className="w-3 h-3 rounded border border-slate-700 bg-slate-900" />Toca entrenar</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-400" />No entrenó</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-cyber" />Clase</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" />Vence cuota</span>
          </div>
        </div>

        <div className="rounded-3xl bg-obsidian-card/90 border border-slate-800 p-5 space-y-3" data-testid="day-detail">
          <h2 className="text-sm font-black text-white">{selected === today ? 'Hoy' : formatDate(selected)}</h2>
          {selPlanned && !selEvents.some(e => e.kind === 'done') && (
            <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 text-xs">
              <span className="flex items-center gap-1.5 font-bold text-white"><Dumbbell className="w-3.5 h-3.5 text-volt" aria-hidden="true" />Toca: {selPlanned.name}</span>
              {selPlanned.focus && <span className="block text-slate-400 mt-0.5">{selPlanned.focus}</span>}
              {selected === today && (
                <button onClick={() => setCurrentTab('workout')} className="btn-volt mt-2 px-3 py-1.5 rounded-lg text-[11px] font-black">Entrenar ahora</button>
              )}
            </div>
          )}
          {selEvents.map((e, i) => (
            <div key={i} className="p-3 rounded-2xl bg-slate-950 border border-slate-800 text-xs flex items-start gap-2">
              {e.kind === 'done' ? <Dumbbell className="w-4 h-4 text-volt shrink-0" /> : e.kind === 'pay' ? <CreditCard className="w-4 h-4 text-amber-400 shrink-0" /> : e.kind === 'class' ? <Users className="w-4 h-4 text-cyber shrink-0" /> : <Ruler className="w-4 h-4 text-purple-400 shrink-0" />}
              <div><strong className="text-white block">{e.label}</strong>{e.detail && <span className="text-slate-400">{e.detail}</span>}</div>
            </div>
          ))}
          {selClasses.length > 0 && !selEvents.some(e => e.kind === 'class') && (
            <div className="text-xs text-slate-400">
              Clases ese día: {selClasses.map(c => `${c.name} ${c.time}`).join(', ')}.{' '}
              <button onClick={() => setCurrentTab('classes')} className="text-volt font-bold underline">Ver clases</button>
            </div>
          )}
          {!selPlanned && !selEvents.length && !selClasses.length && <p className="text-xs text-slate-500">Día libre.</p>}
        </div>
      </div>
    </div>
  );
}
