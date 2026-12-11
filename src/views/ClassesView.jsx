import React, { useMemo, useState } from 'react';
import { CalendarClock, Plus, Edit2, MapPin, Clock, Users, Check, X } from 'lucide-react';
import EditRecordModal from '../components/EditRecordModal';
import { newId } from '../domain/model';
import { todayISO, addDaysISO, formatDate } from '../utils/helpers';

const WEEKDAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const bookingId = (classId, date, studentId) => `${classId}_${date}_${studentId}`;

// Próximas fechas de cada clase (de hoy a N días).
export function upcomingSessions(classes = [], from = todayISO(), days = 14) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const date = addDaysISO(from, i);
    const wd = new Date(`${date}T12:00:00`).getDay();
    classes.filter(c => c.active !== false && Number(c.weekday) === wd).forEach(c => out.push({ c, date }));
  }
  return out.sort((a, b) => (a.date + a.c.time).localeCompare(b.date + b.c.time));
}

export default function ClassesView({ appState, currentRole, mode, onSaveClass, onDeleteClass, onBook, onCancelBooking }) {
  const isCoach = currentRole === 'coach';
  const student = appState.activeStudent;
  const classes = (appState.classes || []).filter(c => isCoach || c.active !== false);
  const bookings = appState.bookings || [];
  const [editing, setEditing] = useState(null);
  const [days, setDays] = useState(14);
  const canSeeAll = isCoach || mode === 'local';
  const now = new Date();
  const nowTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const today = todayISO();

  const sessions = useMemo(() => upcomingSessions(classes, today, days)
    .filter(({ c, date }) => date > today || (c.time || '00:00') > nowTime), [classes, today, days, nowTime]);

  const takenFor = (c, date) => {
    if (canSeeAll) return bookings.filter(b => b.classId === c.id && b.date === date).length;
    const mine = bookings.some(b => b.classId === c.id && b.date === date && b.studentId === student?.id);
    return Math.max(Number(c.taken?.[date]) || 0, mine ? 1 : 0);
  };
  const namesFor = (c, date) => bookings.filter(b => b.classId === c.id && b.date === date)
    .map(b => appState.students.find(s => s.id === b.studentId)?.name || b.studentName || 'Alumno');
  const myBooking = (c, date) => bookings.find(b => b.classId === c.id && b.date === date && b.studentId === student?.id);

  const fields = [
    { key: 'name', label: 'Nombre de la clase', required: true, full: true, placeholder: 'Ej: Funcional' },
    { key: 'weekday', label: 'Día', type: 'select', options: [1, 2, 3, 4, 5, 6, 0].map(d => ({ value: String(d), label: WEEKDAY_NAMES[d] })) },
    { key: 'time', label: 'Hora', type: 'time', required: true },
    { key: 'durationMin', label: 'Duración (min)', type: 'number', min: 15, step: 5 },
    { key: 'capacity', label: 'Cupo (lugares)', type: 'number', min: 1, step: 1, required: true },
    { key: 'place', label: 'Lugar', full: true, placeholder: 'Ej: Gimnasio / Parque' },
    { key: 'active', label: 'Clase activa', type: 'checkbox', help: 'Si la desactivás, los alumnos no la ven ni pueden reservar.' }
  ];

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2"><CalendarClock className="w-6 h-6 text-volt" aria-hidden="true" />Clases grupales</h1>
          <p className="text-xs text-slate-400 mt-1">{isCoach ? 'Armá tus clases con cupo. Tus alumnos reservan su lugar desde la app.' : 'Reservá tu lugar en las clases de tu profe.'}</p>
        </div>
        {isCoach && (
          <button onClick={() => setEditing({ weekday: '1', time: '19:00', durationMin: 60, capacity: 10, active: true })} className="btn-volt flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black self-start">
            <Plus className="w-4 h-4" aria-hidden="true" />Nueva clase
          </button>
        )}
      </div>

      {isCoach && classes.length > 0 && (
        <section className="rounded-3xl bg-obsidian-card/90 border border-slate-800 p-5 space-y-2">
          <h2 className="text-sm font-black text-white">Horarios semanales</h2>
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2" data-testid="class-list">
            {classes.map(c => (
              <li key={c.id} className={`p-3 rounded-2xl border flex items-start justify-between gap-2 ${c.active === false ? 'border-dashed border-slate-800 opacity-60' : 'border-slate-800 bg-slate-950/50'}`}>
                <div className="text-xs">
                  <strong className="block text-sm text-white">{c.name}</strong>
                  <span className="text-slate-400">{WEEKDAY_NAMES[Number(c.weekday)]} {c.time} · {c.durationMin || 60} min · {c.capacity} lugares</span>
                  {c.place && <span className="block text-slate-500">{c.place}</span>}
                </div>
                <button onClick={() => setEditing({ ...c, weekday: String(c.weekday) })} aria-label={`Editar ${c.name} ${WEEKDAY_NAMES[Number(c.weekday)]}`} className="p-1.5 rounded-lg text-slate-400 hover:text-white"><Edit2 className="w-3.5 h-3.5" /></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black text-white">Próximas clases</h2>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Período" className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white text-xs">
            <option value={7}>7 días</option><option value={14}>14 días</option><option value={28}>4 semanas</option>
          </select>
        </div>
        {!sessions.length && <p className="text-xs text-slate-500">{classes.length ? 'No hay clases en este período.' : isCoach ? 'Todavía no creaste clases.' : 'Tu profe todavía no cargó clases.'}</p>}
        <div className="grid sm:grid-cols-2 gap-3" data-testid="sessions">
          {sessions.map(({ c, date }) => {
            const taken = takenFor(c, date);
            const free = Math.max(0, Number(c.capacity) - taken);
            const mine = myBooking(c, date);
            return (
              <div key={`${c.id}-${date}`} className={`p-4 rounded-3xl border bg-obsidian-card/90 space-y-3 ${mine ? 'border-volt/50' : 'border-slate-800'}`} data-session={`${c.id}_${date}`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <strong className="block text-sm text-white">{c.name}</strong>
                    <span className="text-[11px] text-slate-400 flex flex-wrap gap-x-2">
                      <span>{date === today ? 'Hoy' : `${WEEKDAY_NAMES[new Date(`${date}T12:00:00`).getDay()]} ${formatDate(date)}`}</span>
                      <span className="flex items-center gap-0.5"><Clock className="w-3 h-3" aria-hidden="true" />{c.time}</span>
                      {c.place && <span className="flex items-center gap-0.5"><MapPin className="w-3 h-3" aria-hidden="true" />{c.place}</span>}
                    </span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${free ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`} data-testid="spots">
                    {free ? `${free} ${free === 1 ? 'lugar' : 'lugares'}` : 'Completa'}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full bg-volt" style={{ width: `${Math.min(100, (taken / Math.max(1, c.capacity)) * 100)}%` }} /></div>
                {isCoach ? (
                  <div className="text-[11px] text-slate-300 flex items-start gap-1.5">
                    <Users className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{namesFor(c, date).join(', ') || 'Sin reservas todavía'}</span>
                  </div>
                ) : mine ? (
                  <button onClick={() => onCancelBooking(mine)} className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl border border-rose-500/40 text-rose-300 text-xs font-bold">
                    <X className="w-3.5 h-3.5" aria-hidden="true" />Cancelar mi lugar
                  </button>
                ) : (
                  <button onClick={() => onBook({ id: bookingId(c.id, date, student.id), classId: c.id, date, studentId: student.id, studentName: student.name, createdAt: new Date().toISOString() })}
                    disabled={!free} className="btn-volt w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-black disabled:opacity-40 disabled:shadow-none">
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />{free ? 'Reservar mi lugar' : 'Sin lugares'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {editing && (
        <EditRecordModal
          title={editing.id ? `Editar ${editing.name}` : 'Nueva clase'}
          initial={editing}
          fields={fields}
          onSave={(v) => onSaveClass({ ...editing, ...v, id: editing.id || newId('cls'), weekday: Number(v.weekday), capacity: Math.max(1, Number(v.capacity) || 1), durationMin: Number(v.durationMin) || 60, taken: editing.taken || {} })}
          onDelete={editing.id ? () => onDeleteClass(editing.id) : null}
          deleteConfirm={`¿Eliminar la clase ${editing.name}? Las reservas hechas quedan sin efecto.`}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
