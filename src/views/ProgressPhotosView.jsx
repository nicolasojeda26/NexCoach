import React, { useMemo, useRef, useState } from 'react';
import { Camera, Plus, Trash2, Loader2, Columns2, ImageOff } from 'lucide-react';
import { newId } from '../domain/model';
import { todayISO, formatDate } from '../utils/helpers';

const POSES = [
  { id: 'front', label: 'Frente' },
  { id: 'side', label: 'Perfil' },
  { id: 'back', label: 'Espalda' }
];

// Fotos de progreso: un "control" por fecha con frente, perfil y espalda, y un comparador antes/después.
export default function ProgressPhotosView({ appState, currentRole, uploadFile, onSave, onDelete, deleteFile, notify }) {
  const student = appState.activeStudent;
  const sets = useMemo(() => [...(appState.scoped.progressPhotos || [])].sort((a, b) => (b.date || '').localeCompare(a.date || '')), [appState.scoped.progressPhotos]);
  const [busy, setBusy] = useState(null); // `${setId}-${pose}`
  const [pose, setPose] = useState('front');
  const [beforeId, setBeforeId] = useState('');
  const [afterId, setAfterId] = useState('');
  const fileRef = useRef(null);
  const target = useRef(null);

  if (!student) return <p className="text-sm text-slate-400">No hay alumnos cargados.</p>;
  const isStudent = currentRole === 'student';

  const pick = (setDoc, p) => { target.current = { setDoc, pose: p }; fileRef.current?.click(); };
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !target.current) return;
    const { setDoc, pose: p } = target.current;
    const doc = setDoc || { id: newId('ph'), studentId: student.id, date: todayISO(), photos: {}, createdBy: currentRole };
    try {
      setBusy(`${doc.id}-${p}`);
      if (!file.type.startsWith('image/')) throw new Error('Elegí una foto.');
      const up = await uploadFile('progress', student.id, file);
      await onSave({ ...doc, photos: { ...(doc.photos || {}), [p]: { url: up.url, path: up.path || null } } });
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setBusy(null);
    }
  };

  const removeSet = async (doc) => {
    if (!window.confirm(`¿Borrar las fotos del ${formatDate(doc.date)}?`)) return;
    await onDelete(doc.id);
    Object.values(doc.photos || {}).forEach(ph => ph?.path && deleteFile(ph.path).catch(() => {}));
  };

  const todaySet = sets.find(s => s.date === todayISO());
  const before = sets.find(s => s.id === beforeId) || sets[sets.length - 1];
  const after = sets.find(s => s.id === afterId) || sets[0];

  const Slot = ({ doc, p }) => {
    const ph = doc?.photos?.[p.id];
    const key = `${doc?.id}-${p.id}`;
    return (
      <div className="space-y-1">
        <button type="button" onClick={() => pick(doc, p.id)} disabled={Boolean(busy)}
          aria-label={`${ph ? 'Cambiar' : 'Subir'} foto de ${p.label}${doc ? ` del ${formatDate(doc.date)}` : ''}`}
          className="theme-dark relative w-full aspect-[3/4] rounded-2xl overflow-hidden bg-slate-950 border border-dashed border-slate-700 hover:border-volt/50 flex items-center justify-center">
          {ph ? <img src={ph.url} alt={`${p.label} ${doc ? formatDate(doc.date) : ''}`} className="w-full h-full object-cover" loading="lazy" />
            : <span className="flex flex-col items-center gap-1 text-slate-500 text-[11px]"><Plus className="w-5 h-5" aria-hidden="true" />Subir</span>}
          {busy === key && <span className="absolute inset-0 bg-black/60 flex items-center justify-center"><Loader2 className="w-6 h-6 text-white animate-spin" /></span>}
        </button>
        <span className="block text-center text-[10px] font-bold text-slate-400 uppercase">{p.label}</span>
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
          <Camera className="w-6 h-6 text-volt" aria-hidden="true" />{isStudent ? 'Mis fotos de progreso' : `Fotos de progreso de ${student.name}`}
        </h1>
        <p className="text-xs text-slate-400 mt-1">Sacate las fotos siempre con la misma luz, ropa y distancia para que la comparación sea justa. Solo las ven vos{isStudent ? ' y tu profe' : ' y el alumno'}.</p>
      </div>
      <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onFile} aria-label="Elegir foto" />

      {/* Fotos de hoy */}
      <section className="rounded-3xl bg-obsidian-card/90 border border-slate-800 p-5 space-y-3" data-testid="photos-today">
        <h2 className="text-sm font-black text-white">{todaySet ? 'Fotos de hoy' : 'Nuevo control de fotos (hoy)'}</h2>
        <div className="grid grid-cols-3 gap-3 max-w-md">
          {POSES.map(p => <Slot key={p.id} doc={todaySet} p={p} />)}
        </div>
      </section>

      {/* Comparador */}
      {sets.length >= 2 && (
        <section className="rounded-3xl bg-obsidian-card/90 border border-slate-800 p-5 space-y-4" data-testid="photos-compare">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-sm font-black text-white flex items-center gap-2"><Columns2 className="w-4 h-4 text-volt" aria-hidden="true" />Antes y después</h2>
            <div className="flex gap-1.5" role="radiogroup" aria-label="Pose">
              {POSES.map(p => (
                <button key={p.id} role="radio" aria-checked={pose === p.id} onClick={() => setPose(p.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${pose === p.id ? 'bg-volt text-ink border-volt' : 'border-slate-700 text-slate-300'}`}>{p.label}</button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[['Antes', before, setBeforeId], ['Después', after, setAfterId]].map(([label, doc, setId]) => (
              <div key={label} className="space-y-2">
                <select value={doc?.id || ''} onChange={(e) => setId(e.target.value)} aria-label={`Fecha de ${label}`}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs">
                  {sets.map(s => <option key={s.id} value={s.id}>{label}: {formatDate(s.date)}</option>)}
                </select>
                <div className="theme-dark aspect-[3/4] rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center">
                  {doc?.photos?.[pose] ? <img src={doc.photos[pose].url} alt={`${label} ${formatDate(doc.date)}`} className="w-full h-full object-cover" />
                    : <span className="flex flex-col items-center gap-1 text-slate-500 text-xs"><ImageOff className="w-5 h-5" aria-hidden="true" />Sin foto</span>}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Historial */}
      <section className="space-y-3">
        <h2 className="text-sm font-black text-white">Historial ({sets.length} {sets.length === 1 ? 'control' : 'controles'})</h2>
        {!sets.length && <p className="text-xs text-slate-500">Todavía no hay fotos. Subí las de hoy para empezar.</p>}
        {sets.map(doc => (
          <div key={doc.id} className="rounded-3xl bg-obsidian-card/90 border border-slate-800 p-4 space-y-3" data-photo-set={doc.date}>
            <div className="flex items-center justify-between">
              <strong className="text-xs text-white">{formatDate(doc.date)}</strong>
              <button onClick={() => removeSet(doc)} aria-label={`Borrar fotos del ${formatDate(doc.date)}`} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
            <div className="grid grid-cols-3 gap-3 max-w-md">
              {POSES.map(p => <Slot key={p.id} doc={doc} p={p} />)}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
