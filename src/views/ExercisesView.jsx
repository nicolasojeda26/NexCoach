import React, { useMemo, useState } from 'react';
import { BookOpen, Plus, Search, Edit2, Play, Dumbbell, Copy } from 'lucide-react';
import EditRecordModal from '../components/EditRecordModal';
import { newId } from '../domain/model';
import { MUSCLE_GROUPS, EQUIPMENT } from '../domain/custom';
import { todayISO } from '../utils/helpers';
import { videoThumb } from './VideoLibraryView';

// Biblioteca de ejercicios propia del profe. Se usa para autocompletar el editor de rutinas.
export default function ExercisesView({ appState, currentRole, onSaveExercise, onDeleteExercise, setSelectedVideo }) {
  const isCoach = currentRole === 'coach';
  const exercises = appState.exercises || [];
  const videos = appState.videoLibrary || [];
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('');
  const [editing, setEditing] = useState(null); // ejercicio | {} nuevo

  // Cuántas rutinas (del alumno activo / del profe) usan cada ejercicio.
  const usage = useMemo(() => {
    const map = new Map();
    const count = (r) => (r.days || []).forEach(d => (d.blocks || []).forEach(b => (b.exercises || []).forEach(e => {
      const k = (e.name || '').trim().toLowerCase();
      map.set(k, (map.get(k) || 0) + 1);
    })));
    (appState.mesocycles || []).forEach(count);
    (appState.routineTemplates || []).forEach(count);
    return map;
  }, [appState.mesocycles, appState.routineTemplates]);

  const groups = useMemo(() => {
    const used = new Set(exercises.map(e => e.muscleGroup).filter(Boolean));
    return [...new Set([...MUSCLE_GROUPS.filter(g => used.has(g)), ...used])];
  }, [exercises]);

  const q = query.trim().toLowerCase();
  const filtered = exercises
    .filter(e => (!group || e.muscleGroup === group))
    .filter(e => !q || `${e.name} ${e.muscleGroup || ''} ${e.equipment || ''} ${e.notes || ''}`.toLowerCase().includes(q))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));

  const videoOf = (e) => videos.find(v => v.id === e.videoId);

  const fields = [
    { key: 'name', label: 'Nombre del ejercicio', required: true, full: true, placeholder: 'Ej: Hip thrust con barra' },
    { key: 'muscleGroup', label: 'Grupo muscular', suggestions: MUSCLE_GROUPS, placeholder: 'Ej: Glúteos' },
    { key: 'equipment', label: 'Equipamiento', suggestions: EQUIPMENT, placeholder: 'Ej: Barra' },
    { key: 'setsReps', label: 'Series x reps sugeridas', placeholder: '3x10' },
    { key: 'rest', label: 'Descanso sugerido', placeholder: '90s' },
    { key: 'videoId', label: 'Video de técnica', type: 'select', full: true,
      options: [{ value: '', label: 'Sin video' }, ...videos.map(v => ({ value: v.id, label: `${v.name} (${v.category})` }))] },
    { key: 'notes', label: 'Indicaciones técnicas', type: 'textarea', placeholder: 'Tips que verá el alumno al hacer el ejercicio' }
  ];

  const save = (v) => {
    const name = v.name.trim();
    const dup = exercises.find(e => e.name.trim().toLowerCase() === name.toLowerCase() && e.id !== editing?.id);
    if (dup) { window.alert(`Ya existe "${dup.name}" en la biblioteca.`); return false; }
    return onSaveExercise({
      ...(editing || {}),
      ...v,
      id: editing?.id || newId('ex'),
      name,
      createdAt: editing?.createdAt || todayISO(),
      updatedAt: todayISO()
    });
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-volt" aria-hidden="true" />Biblioteca de Ejercicios
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isCoach
              ? 'Tus ejercicios con su video, series y descanso sugeridos. Al armar una rutina los elegís de acá y se completan solos.'
              : 'Todos los ejercicios de tu profe, con sus indicaciones y video de técnica.'}
          </p>
        </div>
        {isCoach && (
          <button onClick={() => setEditing({})} className="btn-volt flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-black self-start">
            <Plus className="w-4 h-4" aria-hidden="true" />Nuevo ejercicio
          </button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <label className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar ejercicio…" aria-label="Buscar ejercicio"
            className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-white text-xs focus:outline-none focus:border-volt" />
        </label>
      </div>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1" role="group" aria-label="Filtrar por grupo muscular">
        {['', ...groups].map(g => (
          <button key={g || 'all'} onClick={() => setGroup(g)} aria-pressed={group === g}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors ${group === g ? 'bg-volt text-ink border-volt' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'}`}>
            {g || `Todos (${exercises.length})`}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="p-6 rounded-3xl bg-obsidian-card/90 border border-dashed border-slate-700 text-center text-xs text-slate-400">
          {exercises.length ? 'No hay ejercicios que coincidan.' : (isCoach ? 'Todavía no cargaste ejercicios. Empezá con "Nuevo ejercicio".' : 'Tu profe todavía no cargó ejercicios.')}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" data-testid="exercise-list">
          {filtered.map(e => {
            const video = videoOf(e);
            const thumb = video ? videoThumb(video) : null;
            const used = usage.get(e.name.trim().toLowerCase()) || 0;
            return (
              <div key={e.id} className="rounded-2xl bg-obsidian-card/90 border border-slate-800 overflow-hidden flex flex-col">
                <div className="flex gap-3 p-3">
                  <button type="button" disabled={!video} onClick={() => video && setSelectedVideo(video)}
                    aria-label={video ? `Ver video de ${e.name}` : undefined}
                    className="theme-dark relative w-20 h-20 shrink-0 rounded-xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center">
                    {thumb ? <img src={thumb} alt="" className="w-full h-full object-cover" loading="lazy" /> : <Dumbbell className="w-6 h-6 text-slate-600" aria-hidden="true" />}
                    {video && <span className="absolute inset-0 flex items-center justify-center bg-black/30"><Play className="w-6 h-6 text-white fill-white" aria-hidden="true" /></span>}
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-black text-white leading-tight">{e.name}</h3>
                      {isCoach && (
                        <div className="flex shrink-0 -mr-1 -mt-1">
                          <button onClick={() => setEditing({ ...e, id: undefined, name: `${e.name} (variante)` })} aria-label={`Duplicar ${e.name}`} title="Duplicar"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"><Copy className="w-3.5 h-3.5" /></button>
                          <button onClick={() => setEditing(e)} aria-label={`Editar ${e.name}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"><Edit2 className="w-3.5 h-3.5" /></button>
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {e.muscleGroup && <span className="px-2 py-0.5 rounded-full bg-volt/10 text-volt text-[10px] font-bold border border-volt/25">{e.muscleGroup}</span>}
                      {e.equipment && <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 text-[10px] font-semibold">{e.equipment}</span>}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1.5 font-mono">
                      {[e.setsReps, e.rest && `desc. ${e.rest}`].filter(Boolean).join(' · ') || '—'}
                    </p>
                  </div>
                </div>
                {e.notes && <p className="px-3 pb-2 text-[11px] text-slate-300 leading-snug">📝 {e.notes}</p>}
                {isCoach && <p className="mt-auto px-3 py-2 border-t border-slate-800/80 text-[10px] text-slate-500">{used ? `Usado ${used} ${used === 1 ? 'vez' : 'veces'} en rutinas y plantillas` : 'Sin usar todavía'}</p>}
              </div>
            );
          })}
        </div>
      )}

      {editing && (
        <EditRecordModal
          title={editing.id ? `Editar ${editing.name}` : 'Nuevo ejercicio'}
          initial={editing}
          fields={fields}
          onSave={save}
          onDelete={editing.id ? () => onDeleteExercise(editing.id) : null}
          deleteConfirm={`¿Eliminar "${editing.name}" de la biblioteca? Las rutinas que ya lo usan no cambian.`}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
