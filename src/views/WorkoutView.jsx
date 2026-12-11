import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Circle,
  Play,
  Flame,
  Award,
  Clock
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { todayISO, formatDate } from '../utils/helpers';
import { loadHistory, suggestLoad, parseKg } from '../domain/loads';
import { getStudentPrefs, toUnit, fromUnit, unitLabel } from '../domain/custom';
import {
  TrendingUp
} from 'lucide-react';

// Progreso de la sesión en curso guardado en el dispositivo, para no perderlo
// si la alumna cambia de pestaña o se le bloquea el celular en pleno entrenamiento.
const sessionKey = (dayId) => `nexcoach_workout_${dayId}`;
function loadSession(dayId) {
  try {
    const raw = localStorage.getItem(sessionKey(dayId));
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

export default function WorkoutView(props) {
  const { appState, onGoToRoutines } = props;
  const mesos = appState.scoped.mesocycles;
  const currentMeso = mesos[mesos.length - 1];
  if (!currentMeso || !currentMeso.days?.length) {
    return (
      <div className="p-6 rounded-3xl bg-slate-900/80 border border-slate-800 space-y-3 animate-fadeIn">
        <h1 className="text-xl font-black text-white">Todavía no hay rutina para entrenar</h1>
        <p className="text-sm text-slate-400">
          {appState.activeStudent ? `${appState.activeStudent.name} no tiene un mesociclo asignado.` : 'No hay alumnos cargados.'} El profe puede
          asignar una plantilla o armar la rutina en "Rutinas & Mesociclos".
        </p>
        <button onClick={onGoToRoutines} className="btn-volt px-4 py-2.5 rounded-xl text-xs font-black">Ir a Rutinas</button>
      </div>
    );
  }
  return <WorkoutSession {...props} currentMeso={currentMeso} />;
}

function WorkoutSession({ appState, setSelectedVideo, activeWorkoutDay, mesoName, onSaveSession, onExit, currentMeso }) {
  // Si no eligió un día desde Rutinas, se propone el que corresponde a hoy (lunes = día 1).
  const dow = (new Date().getDay() + 6) % 7;
  const currentDay = activeWorkoutDay || currentMeso.days[dow < 5 ? dow % currentMeso.days.length : 0];
  const [saved] = useState(() => loadSession(currentDay.id));

  // State of completed sets: key: "exId-roundIndex", val: boolean
  const [completedSets, setCompletedSets] = useState(saved?.completedSets || {});
  const [weightsUsed, setWeightsUsed] = useState(saved?.weightsUsed || {});
  const [workoutFinished, setWorkoutFinished] = useState(!!saved?.finished);
  const [rpeScore, setRpeScore] = useState(saved?.rpe || 7);
  const [startedAt, setStartedAt] = useState(saved?.startedAt || Date.now());
  const [finishedAt, setFinishedAt] = useState(saved?.finishedAt || null);
  const [now, setNow] = useState(Date.now());

  // Cronómetro de la sesión: se basa en la hora de inicio (sigue siendo exacto aunque
  // la pestaña quede en segundo plano) y se detiene al finalizar.
  useEffect(() => {
    if (workoutFinished) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [workoutFinished]);
  const elapsedSeconds = Math.max(0, Math.floor(((finishedAt || now) - startedAt) / 1000));

  // Guardar el progreso en curso
  useEffect(() => {
    try {
      localStorage.setItem(sessionKey(currentDay.id), JSON.stringify({
        completedSets, weightsUsed, finished: workoutFinished, rpe: rpeScore, startedAt, finishedAt
      }));
    } catch (e) { /* sin acceso a storage */ }
  }, [currentDay.id, completedSets, weightsUsed, workoutFinished, rpeScore, startedAt, finishedAt]);

  const formatElapsed = (sec) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Calculations
  const totalRounds = currentDay.blocks.reduce((acc, b) => acc + (b.exercises.length * b.rounds), 0);
  const completedCount = Object.values(completedSets).filter(Boolean).length;
  const progressPercent = totalRounds > 0 ? Math.round((completedCount / totalRounds) * 100) : 0;

  const toggleSet = (key) => {
    setCompletedSets(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  // Unidad que eligió el alumno (las cargas se guardan siempre en kg).
  const units = getStudentPrefs(appState.activeStudent).units;
  const U = unitLabel(units);
  const logs = appState.scoped.workoutLogs || [];
  const historyOf = (ex) => loadHistory(logs, ex.name);

  // Carga inicial: la que usó la última vez; si nunca lo hizo, la que indicó el profe.
  const getWeightNumber = (ex) => {
    const custom = weightsUsed[ex.id];
    if (custom !== undefined) return custom;
    const h = historyOf(ex);
    if (h.length) return h[h.length - 1].kg;
    const kg = parseKg(ex.defaultWeight);
    return kg ?? 0;
  };
  const setWeight = (exId, kg) => setWeightsUsed(prev => ({ ...prev, [exId]: Math.max(0, Math.round(kg * 100) / 100) }));

  // Los botones suman en la unidad del alumno (1/5 kg o 1/5 lb).
  const adjustWeight = (exId, delta, currentVal) => {
    const display = toUnit(currentVal, units) + delta;
    setWeight(exId, fromUnit(Math.max(0, display), units));
  };

  const handleFinishWorkout = () => {
    setWorkoutFinished(true);
    setFinishedAt(Date.now());
    try {
      confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.6 }
      });
    } catch (e) {
      console.warn("Confetti error", e);
    }
  };

  const handleResetWorkout = () => {
    setCompletedSets({});
    setWeightsUsed({});
    setWorkoutFinished(false);
    setFinishedAt(null);
    setStartedAt(Date.now());
    setNow(Date.now());
  };

  const handleSaveAndExit = () => {
    // Se guarda la carga y las series hechas de cada ejercicio trabajado (alimenta el historial).
    const loads = {};
    const done = {};
    currentDay.blocks.forEach(b => b.exercises.forEach(ex => {
      const sets = Array.from({ length: b.rounds }).filter((_, r) => completedSets[`${ex.id}-${r}`]).length;
      if (!sets && weightsUsed[ex.id] === undefined) return;
      loads[ex.name] = getWeightNumber(ex);
      done[ex.name] = { sets, total: b.rounds };
    }));
    onSaveSession?.({
      id: `session-${Date.now()}`,
      date: todayISO(),
      studentId: appState.activeStudent?.id,
      mesoName: mesoName || currentMeso.name,
      dayName: currentDay.name,
      focus: currentDay.focus,
      durationSeconds: elapsedSeconds,
      completedSets: completedCount,
      totalSets: totalRounds,
      rpe: rpeScore,
      loads,
      done
    });
    try { localStorage.removeItem(sessionKey(currentDay.id)); } catch (e) { /* noop */ }
    onExit?.();
  };

  return (
    <div className="space-y-4 sm:space-y-6 animate-fadeIn pb-24 safe-area-bottom">
      {/* Mobile-First Header Bar with Live Workout Timer */}
      <div className="relative overflow-hidden p-5 sm:p-7 rounded-3xl bg-dark-900 border border-volt-neon/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xl">
        <div className="absolute top-0 right-0 w-64 h-64 bg-volt-glow/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10">
          <div className="flex items-center gap-2 text-[11px] font-black text-volt-neon uppercase tracking-wider">
            <Flame className="w-3.5 h-3.5 fill-volt-neon" />
            <span>SESIÓN EN VIVO • {mesoName || currentMeso.name}</span>
          </div>
          <h1 className="text-xl sm:text-3xl font-black text-white mt-1 uppercase tracking-tight font-display">
            {currentDay.name} — <span className="text-gradient-volt">{currentDay.focus}</span>
          </h1>
          {currentDay.notes && <p className="text-xs text-amber-200/90 mt-1">📝 {currentDay.notes}</p>}
          <div className="flex items-center gap-3 mt-2 text-xs text-slate-300">
            <span className="flex items-center gap-1.5 text-volt-neon font-black">
              <Clock className="w-3.5 h-3.5" />
              {formatElapsed(elapsedSeconds)} de entreno
            </span>
            <span>•</span>
            <span className="text-slate-400">{completedCount} de {totalRounds} series completadas</span>
          </div>
        </div>

        {/* Circular Progress Wheel with Neon Glow */}
        <div className="relative z-10 flex items-center justify-between sm:justify-end gap-3 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-800">
          <div className="sm:text-right">
            <span className="text-[10px] text-slate-400 uppercase font-bold block">Progreso Total</span>
            <span className="text-xl font-black text-volt-neon">{progressPercent}%</span>
          </div>
          <div className="w-14 h-14 rounded-full border-4 border-slate-800 flex items-center justify-center relative shrink-0 shadow-lg shadow-volt-glow/15">
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="24"
                cy="24"
                r="20"
                stroke="currentColor"
                strokeWidth="4"
                className="text-volt-neon transition-all duration-300"
                fill="transparent"
                strokeDasharray={125.6}
                strokeDashoffset={125.6 - (125.6 * progressPercent) / 100}
              />
            </svg>
            <span className="absolute text-xs font-black text-white">{completedCount}</span>
          </div>
        </div>
      </div>

      {/* Finished Workout Card */}
      {workoutFinished && (
        <div className="p-5 sm:p-6 rounded-3xl bg-emerald-500/15 border border-emerald-500/40 text-center space-y-3.5 animate-fadeIn shadow-2xl">
          <div className="w-12 h-12 rounded-full bg-emerald-500/25 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
            <Award className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-black text-white">¡Entrenamiento del Día Finalizado! 💪🎉</h2>
          <p className="text-xs text-slate-300 max-w-md mx-auto leading-relaxed">
            Completaste la sesión en <strong>{formatElapsed(elapsedSeconds)}</strong>. Registrá tu escala de esfuerzo (RPE) para {appState.coach.name ? `el Prof. ${appState.coach.name}` : 'tu profe'}.
          </p>

          {/* RPE Touch Slider */}
          <div className="max-w-xs mx-auto space-y-2 bg-slate-900/90 p-4 rounded-2xl border border-slate-800">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400 font-semibold">Cansancio / RPE:</span>
              <span className="font-extrabold text-sm text-emerald-400">{rpeScore} / 10</span>
            </div>
            <input
              type="range"
              min="1"
              max="10"
              value={rpeScore}
              onChange={(e) => setRpeScore(Number(e.target.value))}
              className="w-full h-2 rounded-lg bg-slate-800 accent-emerald-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-400 font-semibold">
              <span>Ligero (1)</span>
              <span>Intenso (7)</span>
              <span>Al Fallo (10)</span>
            </div>
          </div>

          <div className="pt-2 flex justify-center gap-2.5">
            <button
              onClick={handleSaveAndExit}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-night font-black text-xs shadow-lg shadow-emerald-500/20 transition-all active:scale-95"
            >
              Guardar y Salir
            </button>
            <button
              onClick={handleResetWorkout}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition-colors"
            >
              Reiniciar
            </button>
          </div>
        </div>
      )}

      {/* Blocks of Exercises */}
      <div className="space-y-4">
        {currentDay.blocks.map((block, bIdx) => (
          <div key={block.id} className="bg-slate-900/80 border border-slate-800/90 rounded-3xl p-4 sm:p-5 space-y-3.5 shadow-xl">
            {/* Block Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-black text-xs">
                  {bIdx + 1}
                </span>
                <div>
                  <h3 className="text-sm font-bold text-white">{block.title}</h3>
                  <span className="text-[10px] text-slate-400 block">{block.rounds} rondas totales</span>
                </div>
              </div>
              <span className="text-[11px] font-black px-2.5 py-0.5 rounded-full bg-slate-800 text-emerald-400 border border-slate-700">
                X {block.rounds} SERIES
              </span>
            </div>

            {/* Exercise Mobile Cards */}
            <div className="space-y-3">
              {block.exercises.map((ex, eIdx) => {
                const video = appState.videoLibrary.find(v => v.id === ex.videoId);
                const currentWeight = getWeightNumber(ex);
                const hist = historyOf(ex);
                const last = hist[hist.length - 1];
                const sug = suggestLoad(hist);

                return (
                  <div
                    key={ex.id}
                    data-testid="exercise-card"
                    className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800/80 flex flex-col gap-3 shadow-md"
                  >
                    {/* Header with Title and Video Button */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-emerald-400">#{eIdx + 1}</span>
                          <h4 className="text-xs sm:text-sm font-bold text-white leading-snug">{ex.name}</h4>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1">
                          Repeticiones: <span className="text-emerald-400 font-bold">{ex.setsReps}</span>
                          {ex.rest ? <> • Descanso: <span className="text-slate-200 font-bold">{ex.rest}</span></> : null}
                        </div>
                        {ex.notes && (
                          <p className="text-[11px] text-amber-200/90 mt-1.5 p-2 rounded-lg bg-amber-500/10 border border-amber-500/20">📝 {ex.notes}</p>
                        )}
                      </div>

                      {video && (
                        <button
                          onClick={() => setSelectedVideo(video)}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 active:scale-95 text-emerald-400 text-xs font-bold border border-emerald-500/30 transition-all shrink-0"
                          title="Ver técnica del profesor"
                        >
                          <Play className="w-3.5 h-3.5 fill-emerald-400" />
                          <span className="hidden sm:inline">Técnica</span>
                        </button>
                      )}
                    </div>

                    {/* Mobile Weight Stepper: [-5] [-1] [XX kg] [+1] [+5] */}
                    <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800/90 flex items-center justify-between text-xs">
                      <span className="text-[11px] text-slate-400 font-semibold">Carga:</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => adjustWeight(ex.id, -5, currentWeight)}
                          className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 font-bold active:scale-90 text-[10px]"
                          title={`-5 ${U}`}
                        >
                          -5
                        </button>
                        <button
                          onClick={() => adjustWeight(ex.id, -1, currentWeight)}
                          className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 font-bold active:scale-90 text-[10px]"
                          title={`-1 ${U}`}
                        >
                          -1
                        </button>
                        <span className="min-w-[64px] text-center font-black text-xs sm:text-sm text-emerald-400 px-1" data-testid="load-value">
                          {toUnit(currentWeight, units)} {U}
                        </span>
                        <button
                          onClick={() => adjustWeight(ex.id, 1, currentWeight)}
                          className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 font-bold active:scale-90 text-[10px]"
                          title={`+1 ${U}`}
                        >
                          +1
                        </button>
                        <button
                          onClick={() => adjustWeight(ex.id, 5, currentWeight)}
                          className="px-2 py-1 rounded-lg bg-slate-800 text-slate-300 font-bold active:scale-90 text-[10px]"
                          title={`+5 ${U}`}
                        >
                          +5
                        </button>
                      </div>
                    </div>

                    {/* Historial y sugerencia de carga */}
                    {last && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] -mt-1" data-testid="load-history">
                        <span className="text-slate-400">
                          Última vez: <strong className="text-slate-200">{toUnit(last.kg, units)} {U}</strong> · {formatDate(last.date)}
                          {last.total ? ` · ${last.sets}/${last.total} series` : ''}
                        </span>
                        {sug && (sug.kg !== currentWeight ? (
                          <button onClick={() => setWeight(ex.id, sug.kg)} title={sug.reason} data-testid="load-suggestion"
                            className={`flex items-center gap-1 px-2 py-1 rounded-lg border font-bold ${sug.dir === 'up' ? 'border-volt/40 text-volt bg-volt/10' : 'border-amber-500/40 text-amber-300 bg-amber-500/10'}`}>
                            <TrendingUp className="w-3 h-3" aria-hidden="true" />Sugerido: {toUnit(sug.kg, units)} {U}
                          </button>
                        ) : (
                          <span title={sug.reason} data-testid="load-suggestion" className="px-2 py-1 rounded-lg border border-slate-700 text-slate-300 font-bold">
                            {sug.dir === 'same' ? 'Mantené la carga' : 'Carga sugerida ✓'}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Series Touch Targets */}
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                        Series Realizadas:
                      </span>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                        {Array.from({ length: block.rounds }).map((_, rIdx) => {
                          const key = `${ex.id}-${rIdx}`;
                          const isDone = !!completedSets[key];

                          return (
                            <button
                              key={rIdx}
                              onClick={() => toggleSet(key)}
                              className={`flex items-center justify-center gap-1.5 py-3 px-2 rounded-2xl text-xs font-black transition-all active:scale-95 ${
                                isDone
                                  ? 'bg-gradient-to-r from-volt-neon to-emerald-400 text-ink shadow-volt-md ring-2 ring-volt-neon'
                                  : 'bg-dark-950 hover:bg-dark-900 text-slate-300 border border-slate-800'
                              }`}
                            >
                              {isDone ? (
                                <CheckCircle2 className="w-4 h-4 fill-ink text-volt-neon" />
                              ) : (
                                <Circle className="w-4 h-4 text-slate-600" />
                              )}
                              <span>Ronda {rIdx + 1}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Floating Finish Button */}
      {!workoutFinished && (
        <div className="fixed bottom-[5.5rem] md:bottom-6 left-0 md:left-64 right-0 z-30 flex justify-center pl-4 pr-28 md:pr-80 pointer-events-none">
          <button
            onClick={handleFinishWorkout}
            disabled={completedCount === 0}
            className={`pointer-events-auto flex items-center gap-2.5 px-8 py-3.5 rounded-full font-black text-xs sm:text-sm tracking-wider uppercase shadow-2xl transition-all active:scale-95 ${
              completedCount > 0
                ? 'btn-volt shadow-volt-lg cursor-pointer'
                : 'bg-dark-900/90 text-slate-600 border border-slate-800 cursor-not-allowed'
            }`}
          >
            <Award className="w-4 h-4 fill-ink" />
            <span>Finalizar Sesión ({completedCount}/{totalRounds})</span>
          </button>
        </div>
      )}
    </div>
  );
}
