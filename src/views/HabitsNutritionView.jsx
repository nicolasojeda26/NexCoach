import React, { useState, useRef } from 'react';
import { emptyHabits } from '../domain/model';
import { weeklyCompliance } from '../domain/habits';
import { todayISO, formatDate } from '../utils/helpers';
import { useEscape } from '../hooks/useEscape';
import {
  Droplets,
  Utensils,
  Footprints,
  Moon,
  CheckCircle2,
  Circle,
  Plus,
  Minus,
  Camera,
  Flame,
  Sparkles,
  Award,
  Edit2,
  Trash2,
  X
} from 'lucide-react';

export default function HabitsNutritionView({ appState, currentRole, onUpdateHabits, uploadFile, notify }) {
  const habits = appState.habitsDoc || emptyHabits(appState.activeStudent?.id);
  const day = habits.today;
  const water = day.water || 0;
  const protein = day.protein || 0;
  const steps = day.steps || 0;
  const sleep = day.sleep || 0;
  const isStudent = currentRole === 'student';
  const done = new Set(day.done || []);
  const checklist = (habits.checklistItems || []).map(c => ({ ...c, done: done.has(c.id) }));
  const weekly = weeklyCompliance(habits);

  const [stepsInput, setStepsInput] = useState('');
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [mealTitle, setMealTitle] = useState('');
  const [uploading, setUploading] = useState(null); // % de subida
  const fileRef = useRef(null);

  // Cada cambio guarda el día completo (el registro se reinicia solo a la medianoche).
  const saveDay = (patch) => onUpdateHabits?.({ today: { ...day, ...patch } });

  const toggleCheck = (id) => {
    if (!isStudent) return; // el profe solo supervisa
    const next = new Set(done);
    if (next.has(id)) next.delete(id); else next.add(id);
    saveDay({ done: [...next] });
  };

  const addWater = (delta) => saveDay({ water: Math.max(0, Math.round((water + delta) * 100) / 100) });
  const addProtein = (delta) => saveDay({ protein: Math.max(0, protein + delta) });
  const addSleep = (delta) => saveDay({ sleep: Math.min(14, Math.max(0, sleep + delta)) });
  const submitSteps = (e) => {
    e.preventDefault();
    const n = Math.round(Number(stepsInput));
    if (n >= 0 && n <= 100000) { saveDay({ steps: n }); setStepsInput(''); }
  };

  const handleMealPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setUploading(0);
      const { url, path } = await uploadFile('meals', appState.activeStudent.id, file, setUploading);
      const now = new Date();
      const meal = {
        id: `meal-${now.getTime()}`,
        title: mealTitle.trim() || 'Comida',
        desc: '',
        time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} hs`,
        date: todayISO(),
        photoUrl: url,
        storagePath: path
      };
      onUpdateHabits?.({ meals: [meal, ...(habits.meals || [])].slice(0, 30) });
      setMealTitle('');
      notify?.('Foto subida. Tu profe ya la puede ver.');
    } catch (err) {
      notify?.(err.message, 'error');
    } finally {
      setUploading(null);
    }
  };

  const sleepPercent = Math.min(100, Math.round((sleep / (habits.sleepTarget || 8)) * 100));
  const sleepLabel = !sleep ? 'Sin cargar' : sleep >= (habits.sleepTarget || 8) ? 'Óptimo' : sleep >= 7 ? 'Bueno' : 'Insuficiente';

  const waterPercent = Math.min(100, Math.round((water / habits.waterTarget) * 100));
  const proteinPercent = Math.min(100, Math.round((protein / habits.proteinTarget) * 100));
  const stepsPercent = Math.min(100, Math.round((steps / habits.stepsTarget) * 100));

  return (
    <div className="space-y-6 animate-fadeIn pb-24 safe-area-bottom">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Hábitos Diarios & Nutrición
            </h1>
            <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              {weekly}% cumplimiento 7 días
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {currentRole === 'coach'
              ? 'Supervisión de hidratación, proteína diaria y recuperación del alumno.'
              : 'Registra tu agua, proteína, pasos y descanso para maximizar tus resultados.'}
          </p>
        </div>
        {!isStudent && appState.activeStudent && (
          <button onClick={() => setGoalsOpen(true)} className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl btn-volt text-xs font-black self-start">
            <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />Editar metas y checklist
          </button>
        )}
      </div>
      {goalsOpen && (
        <GoalsModal habits={habits} studentName={appState.activeStudent?.name}
          onSave={(patch) => { onUpdateHabits?.(patch); setGoalsOpen(false); notify?.('Metas actualizadas'); }}
          onClose={() => setGoalsOpen(false)} />
      )}

      {/* Main Pillars Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* 1. Agua */}
        <div className="p-4 rounded-3xl bg-slate-900/85 border border-slate-800 space-y-3 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-blue-400 flex items-center gap-1.5">
              <Droplets className="w-4 h-4" />
              Agua
            </span>
            <span className="text-[10px] text-slate-400 font-semibold">{waterPercent}%</span>
          </div>

          <div>
            <div className="text-2xl font-black text-white">{water} <span className="text-sm font-normal text-slate-400">/ {habits.waterTarget} L</span></div>
            <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
              <div className="bg-blue-400 h-full rounded-full transition-all" style={{ width: `${waterPercent}%` }} />
            </div>
          </div>

          {currentRole === 'student' && (
            <div className="flex items-center gap-1.5 pt-1">
              <button
                onClick={() => addWater(0.25)}
                className="flex-1 py-1.5 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 text-blue-400 text-xs font-bold active:scale-95 transition-all"
              >
                +250 ml
              </button>
              <button
                onClick={() => addWater(0.5)}
                className="flex-1 py-1.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 text-xs font-bold active:scale-95 transition-all"
              >
                +500 ml
              </button>
            </div>
          )}
        </div>

        {/* 2. Proteína */}
        <div className="p-4 rounded-3xl bg-slate-900/85 border border-slate-800 space-y-3 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
              <Utensils className="w-4 h-4" />
              Proteína
            </span>
            <span className="text-[10px] text-slate-400 font-semibold">{proteinPercent}%</span>
          </div>

          <div>
            <div className="text-2xl font-black text-white">{protein} <span className="text-sm font-normal text-slate-400">/ {habits.proteinTarget} g</span></div>
            <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
              <div className="bg-amber-400 h-full rounded-full transition-all" style={{ width: `${proteinPercent}%` }} />
            </div>
          </div>

          {currentRole === 'student' && (
            <div className="flex items-center gap-1.5 pt-1">
              <button
                onClick={() => addProtein(15)}
                className="flex-1 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 text-xs font-bold active:scale-95 transition-all"
              >
                +15g
              </button>
              <button
                onClick={() => addProtein(30)}
                className="flex-1 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold active:scale-95 transition-all"
              >
                +30g
              </button>
            </div>
          )}
        </div>

        {/* 3. Pasos Diarios */}
        <div className="p-4 rounded-3xl bg-slate-900/85 border border-slate-800 space-y-3 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
              <Footprints className="w-4 h-4" />
              Pasos
            </span>
            <span className="text-[10px] text-slate-400 font-semibold">{stepsPercent}%</span>
          </div>

          <div>
            <div className="text-2xl font-black text-white">{steps.toLocaleString('es-AR')} <span className="text-sm font-normal text-slate-400">/ {(habits.stepsTarget / 1000).toLocaleString('es-AR')}k</span></div>
            <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
              <div className="bg-emerald-400 h-full rounded-full transition-all" style={{ width: `${stepsPercent}%` }} />
            </div>
          </div>

          {isStudent ? (
            <form onSubmit={submitSteps} className="flex items-center gap-1.5 pt-1">
              <label htmlFor="pasos-hoy" className="sr-only">Pasos de hoy</label>
              <input id="pasos-hoy" type="number" min="0" max="100000" inputMode="numeric" value={stepsInput} onChange={(e) => setStepsInput(e.target.value)}
                placeholder="Pasos" className="w-full min-w-0 px-2 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white text-[11px] focus:outline-none focus:border-emerald-500" />
              <button type="submit" className="px-2 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">OK</button>
            </form>
          ) : (
            <span className="text-[10px] text-slate-500 block pt-1">Actividad diaria (NEAT)</span>
          )}
        </div>

        {/* 4. Sueño & Descanso */}
        <div className="p-4 rounded-3xl bg-slate-900/85 border border-slate-800 space-y-3 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-purple-400 flex items-center gap-1.5">
              <Moon className="w-4 h-4" />
              Descanso
            </span>
            <span className={`text-[10px] font-bold ${sleepLabel === 'Insuficiente' ? 'text-rose-400' : 'text-emerald-400'}`}>{sleepLabel}</span>
          </div>

          <div>
            <div className="text-2xl font-black text-white">{sleep} <span className="text-sm font-normal text-slate-400">/ {habits.sleepTarget} hs</span></div>
            <div className="w-full bg-slate-800 h-1.5 rounded-full mt-2 overflow-hidden">
              <div className="bg-purple-400 h-full rounded-full transition-all" style={{ width: `${sleepPercent}%` }} />
            </div>
          </div>

          {isStudent ? (
            <div className="flex items-center gap-1.5 pt-1">
              <button onClick={() => addSleep(-0.5)} aria-label="Restar media hora de sueño" className="flex-1 py-1.5 rounded-lg bg-slate-800 text-slate-200 text-[10px] font-bold">-30 min</button>
              <button onClick={() => addSleep(0.5)} aria-label="Sumar media hora de sueño" className="flex-1 py-1.5 rounded-lg bg-purple-500/20 text-purple-200 text-[10px] font-bold">+30 min</button>
            </div>
          ) : (
            <span className="text-[10px] text-slate-500 block pt-1">Horas dormidas anoche</span>
          )}
        </div>
      </div>

      {/* Checklist Diaria de Hábitos */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 space-y-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span>Checklist de Hábitos Diarios</span>
            </h3>
            <span className="text-xs text-slate-400">
              {checklist.filter(c => c.done).length} de {checklist.length} listos
            </span>
          </div>

          <div className="space-y-2">
            {checklist.map(item => (
              <button
                key={item.id}
                onClick={() => toggleCheck(item.id)}
                disabled={!isStudent}
                aria-pressed={item.done}
                className={`w-full flex items-center gap-3 p-3 rounded-2xl border text-left transition-all ${isStudent ? 'active:scale-[0.98]' : 'cursor-default'} ${
                  item.done
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-white'
                    : 'bg-slate-950/80 border-slate-800 text-slate-400'
                }`}
              >
                {item.done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-slate-600 shrink-0" />
                )}
                <span className={`text-xs font-semibold ${item.done ? 'line-through text-slate-400' : 'text-slate-200'}`}>
                  {item.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Registro Fotográfico de Comidas */}
        <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-5 space-y-4 shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Camera className="w-4 h-4 text-emerald-400" aria-hidden="true" />
              <span>Diario de Comidas</span>
            </h3>
            <span className="text-[11px] text-slate-500">{(habits.meals || []).length} fotos</span>
          </div>

          {isStudent && (
            <div className="flex items-center gap-2">
              <label htmlFor="meal-title" className="sr-only">Qué comiste</label>
              <input id="meal-title" value={mealTitle} onChange={(e) => setMealTitle(e.target.value)} placeholder="Ej: Almuerzo post-entreno"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-emerald-500" />
              <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={handleMealPhoto} className="hidden" aria-hidden="true" tabIndex={-1} />
              <button onClick={() => fileRef.current?.click()} disabled={uploading !== null}
                className="px-3 py-2 rounded-xl bg-emerald-500 text-slate-950 text-xs font-black disabled:opacity-60 whitespace-nowrap">
                {uploading !== null ? `Subiendo ${uploading}%` : '+ Subir foto'}
              </button>
            </div>
          )}

          <div className="space-y-2.5">
            {(habits.meals || []).length === 0 && (
              <p className="text-xs text-slate-500">{isStudent ? 'Sacale una foto a tu plato para que tu profe lo vea.' : 'El alumno todavía no subió fotos de comidas.'}</p>
            )}
            {(habits.meals || []).slice(0, 10).map(meal => (
              <div key={meal.id} className="p-3 rounded-2xl bg-slate-950 border border-slate-800 flex items-start gap-3">
                {meal.photoUrl ? (
                  <a href={meal.photoUrl} target="_blank" rel="noopener noreferrer" className="shrink-0">
                    <img src={meal.photoUrl} alt={meal.title} loading="lazy" className="w-14 h-14 rounded-xl object-cover" />
                  </a>
                ) : (
                  <div className="w-14 h-14 rounded-xl bg-slate-800 flex items-center justify-center shrink-0">
                    <Utensils className="w-5 h-5 text-amber-400" aria-hidden="true" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <strong className="text-xs text-white">{meal.title}</strong>
                    <span className="text-[10px] text-slate-500">{formatDate(meal.date)} • {meal.time}</span>
                  </div>
                  {meal.desc && <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{meal.desc}</p>}
                </div>
                <button onClick={() => { if (window.confirm('¿Borrar esta foto del diario?')) onUpdateHabits?.({ meals: (habits.meals || []).filter(m => m.id !== meal.id) }); }}
                  aria-label={`Borrar ${meal.title}`} className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 shrink-0"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Metas diarias y checklist que el profe define para cada alumno.
function GoalsModal({ habits, studentName, onSave, onClose }) {
  const [t, setT] = useState({
    waterTarget: habits.waterTarget, proteinTarget: habits.proteinTarget,
    stepsTarget: habits.stepsTarget, sleepTarget: habits.sleepTarget
  });
  const [items, setItems] = useState((habits.checklistItems || []).map(i => ({ ...i })));
  useEscape(true, onClose);
  const inputCls = 'w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm font-mono focus:outline-none focus:border-emerald-500';
  const submit = (e) => {
    e.preventDefault();
    const clean = items.map(i => ({ ...i, label: i.label.trim() })).filter(i => i.label);
    onSave({
      waterTarget: Math.max(0.5, Number(t.waterTarget) || 3), proteinTarget: Math.max(10, Number(t.proteinTarget) || 120),
      stepsTarget: Math.max(1000, Number(t.stepsTarget) || 10000), sleepTarget: Math.max(4, Number(t.sleepTarget) || 8),
      checklistItems: clean
    });
  };
  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 bg-black/80 backdrop-blur-sm overflow-y-auto" role="dialog" aria-modal="true" aria-label="Metas de hábitos">
      <form onSubmit={submit} className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-2xl p-5 space-y-4 my-auto">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-base font-black text-white">Metas de {studentName}</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1.5 text-slate-400 hover:text-white"><X className="w-4 h-4" /></button>
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs text-slate-300 font-semibold">
          <label>Agua (litros/día)<input type="number" step="0.25" min="0.5" className={`${inputCls} mt-1`} value={t.waterTarget} onChange={(e) => setT({ ...t, waterTarget: e.target.value })} /></label>
          <label>Proteína (g/día)<input type="number" step="5" min="10" className={`${inputCls} mt-1`} value={t.proteinTarget} onChange={(e) => setT({ ...t, proteinTarget: e.target.value })} /></label>
          <label>Pasos por día<input type="number" step="500" min="1000" className={`${inputCls} mt-1`} value={t.stepsTarget} onChange={(e) => setT({ ...t, stepsTarget: e.target.value })} /></label>
          <label>Sueño (horas)<input type="number" step="0.5" min="4" className={`${inputCls} mt-1`} value={t.sleepTarget} onChange={(e) => setT({ ...t, sleepTarget: e.target.value })} /></label>
        </div>
        <div className="space-y-2">
          <span className="text-xs text-slate-300 font-semibold block">Checklist diario</span>
          {items.map((it, i) => (
            <div key={it.id} className="flex gap-2">
              <input className="flex-1 p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-emerald-500"
                value={it.label} onChange={(e) => setItems(items.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} aria-label={`Hábito ${i + 1}`} />
              <button type="button" onClick={() => setItems(items.filter((_, j) => j !== i))} aria-label="Quitar hábito" className="p-2 text-slate-400 hover:text-rose-400"><Trash2 className="w-4 h-4" /></button>
            </div>
          ))}
          <button type="button" onClick={() => setItems([...items, { id: `h-${Date.now()}`, label: '' }])} className="text-xs font-bold text-emerald-400">+ Agregar hábito</button>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold">Cancelar</button>
          <button type="submit" className="btn-volt px-5 py-2 rounded-xl text-xs font-black">Guardar metas</button>
        </div>
      </form>
    </div>
  );
}
