import React, { useState } from 'react';
import {
  Dumbbell,
  Calculator,
  Plus,
  Layers,
  ArrowUpRight,
  Zap,
  LineChart
} from 'lucide-react';
import EditRecordModal from '../components/EditRecordModal';
import LoadHistoryCard from '../components/LoadHistoryCard';
import {
  Edit2
} from 'lucide-react';
import { getLifts, strengthTotal, getStudentPrefs, toUnit, unitLabel } from '../domain/custom';

export default function StrengthProgressView({ appState, onAddStrengthLog, currentRole, onUpdateRecord, onDeleteRecord }) {
  // Levantamientos que definió el profe y unidad que eligió el alumno (kg o lb).
  const lifts = getLifts(appState.coach);
  const units = currentRole === 'student' ? getStudentPrefs(appState.activeStudent).units : 'kg';
  const U = unitLabel(units);
  const show = (kg) => {
    if (kg === undefined || kg === null || kg === '' || !Number.isFinite(Number(kg))) return '—';
    return toUnit(Number(kg), units);
  };
  const totalOf = (log) => (log ? strengthTotal(log, lifts) : 0);
  const [editingLog, setEditingLog] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedExerciseFilter, setSelectedExerciseFilter] = useState('totalKilos');

  // 1RM calculator state
  const [calcWeight, setCalcWeight] = useState(55);
  const [calcReps, setCalcReps] = useState(6);

  // Epley formula: 1RM = Weight * (1 + Reps / 30)
  // Con 1 repetición el 1RM es la carga misma; se ignoran valores negativos o vacíos.
  const safeWeight = Math.max(0, Number(calcWeight) || 0);
  const safeReps = Math.max(1, Math.round(Number(calcReps) || 1));
  const estimated1RM = safeReps === 1 ? Math.round(safeWeight) : Math.round(safeWeight * (1 + safeReps / 30));

  const strengthLogs = appState.scoped.strengthProgression;
  const DATA_EMPTY = strengthLogs.length === 0;
  const firstLog = strengthLogs[0];
  const latestLog = strengthLogs[strengthLogs.length - 1];

  const totalGain = latestLog && firstLog ? Math.round((totalOf(latestLog) - totalOf(firstLog)) * 10) / 10 : 0;
  const percentGain = totalOf(firstLog) ? Math.round((totalGain / totalOf(firstLog)) * 100) : 0;

  // Form state
  const [newMonthName, setNewMonthName] = useState(`Mes ${strengthLogs.length + 1}`);
  const [formStrength, setFormStrength] = useState(() => Object.fromEntries(lifts.map(l => [l.key, latestLog?.[l.key] ?? ''])));

  const handleFormSubmit = (e) => {
    e.preventDefault();
    const values = {};
    lifts.forEach(l => { if (formStrength[l.key] !== '' && formStrength[l.key] !== undefined) values[l.key] = Number(formStrength[l.key]); });
    onAddStrengthLog({ mes: newMonthName, ...values, totalKilos: strengthTotal(values, lifts) });
    setIsModalOpen(false);
  };

  const exerciseOptions = [
    { key: 'totalKilos', label: 'Total Acumulado', color: '#10f59b' },
    ...lifts.map(l => ({ key: l.key, label: l.label, color: l.color }))
  ];

  // Primera y última marca que tienen dato para cada levantamiento.
  const hasVal = (log, key) => log && log[key] !== '' && log[key] !== null && log[key] !== undefined && Number.isFinite(Number(log[key]));
  const exercises = lifts.map(l => {
    const rows = strengthLogs.filter(x => hasVal(x, l.key));
    return { key: l.key, label: l.label, start: rows[0]?.[l.key], current: rows[rows.length - 1]?.[l.key], count: rows.length };
  });

  // SVG Chart calculation
  const valueOf = (log, key) => (key === 'totalKilos' ? totalOf(log) : Number(log[key]));
  const chartLogs = selectedExerciseFilter === 'totalKilos' ? strengthLogs : strengthLogs.filter(x => hasVal(x, selectedExerciseFilter));
  const values = chartLogs.map(log => toUnit(valueOf(log, selectedExerciseFilter), units));
  const minVal = (values.length ? Math.min(...values) : 0) * 0.92;
  const maxVal = (values.length ? Math.max(...values) : 1) * 1.05;
  const range = maxVal - minVal || 1;

  const svgWidth = 600;
  const svgHeight = 220;
  const paddingX = 40;
  const paddingY = 30;

  const points = values.map((val, idx) => {
    const x = paddingX + (idx / (values.length - 1 || 1)) * (svgWidth - paddingX * 2);
    const y = svgHeight - paddingY - ((val - minVal) / range) * (svgHeight - paddingY * 2);
    return { x, y, val, mes: chartLogs[idx].mes };
  });

  const createSmoothPath = (pts) => {
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i === 0 ? 0 : i - 1];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
    }
    return d;
  };

  const linePath = createSmoothPath(points);
  const areaPath = points.length > 0
    ? `${linePath} L ${points[points.length - 1].x} ${svgHeight - paddingY} L ${points[0].x} ${svgHeight - paddingY} Z`
    : '';

  const activeColor = selectedExerciseFilter === 'totalKilos' ? 'rgb(var(--c-brand))' : (exerciseOptions.find(o => o.key === selectedExerciseFilter)?.color || 'rgb(var(--c-brand))');

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Header Banner */}
      <div className="relative rounded-3xl overflow-hidden p-6 md:p-8 border border-volt/20 bg-gradient-to-br from-obsidian-card via-obsidian to-obsidian-surface shadow-2xl">
        <div className="absolute top-0 right-0 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-mono font-bold">
              <Zap className="w-3.5 h-3.5" />
              <span>SOBRECARGA PROGRESIVA</span>
            </div>
            <h1 className="text-2xl md:text-3xl font-black text-white tracking-tight">
              Fuerza, Marcas & Kilos Movidos
            </h1>
            <p className="text-xs md:text-sm text-slate-400 max-w-xl">
              Monitoreo objetivo de ganancias de fuerza máxima y tensión mecánica acumulada a lo largo de las fases de entrenamiento.
            </p>
          </div>

          {currentRole === 'coach' && (
          <button
            onClick={() => { setNewMonthName(`Mes ${strengthLogs.length + 1}`); setIsModalOpen(true); }}
            className="btn-volt flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-xs font-black shadow-lg shadow-volt/20 hover:scale-[1.02] transition-all self-start md:self-auto"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>NUEVO TEST DE FUERZA</span>
          </button>
          )}
        </div>
      </div>

      <LoadHistoryCard workoutLogs={appState.scoped.workoutLogs} units={units} U={U} />

      {DATA_EMPTY ? (
        <div className="p-6 rounded-3xl bg-obsidian-card/90 border border-dashed border-slate-700 text-center space-y-2">
          <p className="text-sm font-bold text-white">Todavía no hay registros de fuerza para {appState.activeStudent?.name || 'este alumno'}.</p>
          <p className="text-xs text-slate-400">{currentRole === 'coach' ? 'Cargá el primer registro con el botón de arriba.' : 'Tu profe va a cargar tus registros.'}</p>
        </div>
      ) : (<>
      {/* Main Stats Banner & 1RM Calculator */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Stats Box */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-obsidian-card/90 border border-slate-800/80 shadow-2xl flex flex-col justify-between gap-6 backdrop-blur-sm">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-volt uppercase tracking-wider font-mono">
                SOBRECARGA PROGRESIVA TOTAL (TODOS LOS LEVANTAMIENTOS)
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-volt/10 text-volt border border-volt/30">
                +12 MESOCICLOS
              </span>
            </div>
            <div className="flex items-baseline gap-3 mt-3">
              <span className="text-4xl md:text-5xl font-black text-white font-mono tracking-tight">
                {show(totalOf(latestLog))}
              </span>
              <span className="text-xl font-bold text-slate-400">{U}</span>
              <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-volt/10 text-volt border border-volt/20 text-xs font-bold font-mono">
                <ArrowUpRight className="w-4 h-4" />
                <span>{totalGain >= 0 ? '+' : ''}{show(totalGain)} {U} ({percentGain >= 0 ? '+' : ''}{percentGain}%)</span>
              </div>
            </div>
            <p className="text-xs text-slate-400 mt-3 max-w-md">
              Evolución desde <strong className="text-white">{show(totalOf(firstLog))} {U}</strong> iniciales en {firstLog.mes} hasta {latestLog.mes} ({strengthLogs.length} registros).
            </p>
          </div>

          {/* Las 3 primeras marcas actuales */}
          <div className="grid grid-cols-3 gap-3 pt-4 border-t border-slate-800/80">
            {exercises.slice(0, 3).map((ex, i) => (
              <div key={ex.key} className="p-3 rounded-xl bg-obsidian-surface border border-slate-800 min-w-0">
                <span className="text-[10px] text-slate-400 block font-mono uppercase truncate">{ex.label}</span>
                <span className={`text-lg font-black font-mono ${['text-cyan-400', 'text-volt', 'text-purple-400'][i]}`}>
                  {show(ex.current)} {U}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 1RM Interactive Calculator */}
        <div className="p-6 rounded-3xl bg-gradient-to-br from-obsidian-card to-obsidian-surface border border-cyan-500/30 shadow-2xl space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400">
                  <Calculator className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-black text-white">Calculadora de 1RM (Epley)</h3>
              </div>
              <span className="text-[10px] font-mono text-cyan-400">INTERACTIVA</span>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-4">
              <div>
                <span className="text-slate-400 text-[10px] font-mono">CARGA LEVANTADA ({U.toUpperCase()}):</span>
                <input
                  type="number"
                  min="0"
                  inputMode="decimal"
                  value={calcWeight}
                  onChange={(e) => setCalcWeight(Number(e.target.value))}
                  className="w-full mt-1 p-2 rounded-xl bg-obsidian border border-slate-700 text-white font-mono font-bold text-center text-sm focus:outline-none focus:border-cyan-400"
                />
              </div>
              <div>
                <span className="text-slate-400 text-[10px] font-mono">REPETICIONES (REPS):</span>
                <input
                  type="number"
                  min="1"
                  max="30"
                  inputMode="numeric"
                  value={calcReps}
                  onChange={(e) => setCalcReps(Number(e.target.value))}
                  className="w-full mt-1 p-2 rounded-xl bg-obsidian border border-slate-700 text-white font-mono font-bold text-center text-sm focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            {/* Result callout */}
            <div className="mt-4 p-3 rounded-2xl bg-cyan-950/40 border border-cyan-500/30 flex items-center justify-between">
              <span className="text-xs text-slate-300 font-semibold">1RM ESTIMADO:</span>
              <span className="text-2xl font-black text-cyan-400 font-mono tracking-tight">
                {estimated1RM} {U}
              </span>
            </div>
          </div>

          {/* Zones Breakdown */}
          <div className="space-y-1.5 pt-2 border-t border-slate-800 text-[11px] font-mono">
            <span className="text-[10px] text-slate-500 font-bold block mb-1">ZONAS DE INTENSIDAD RECOMENDADAS:</span>
            <div className="flex justify-between text-slate-300">
              <span className="text-rose-400">90% (Fuerza Pura 3-4 reps):</span>
              <strong className="text-white">{Math.round(estimated1RM * 0.9)} {U}</strong>
            </div>
            <div className="flex justify-between text-slate-300">
              <span className="text-volt">80% (Hipertrofia 6-8 reps):</span>
              <strong className="text-white">{Math.round(estimated1RM * 0.8)} {U}</strong>
            </div>
            <div className="flex justify-between text-slate-300">
              <span className="text-cyan-400">70% (Volumen 10-12 reps):</span>
              <strong className="text-white">{Math.round(estimated1RM * 0.7)} {U}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Progression SVG Chart */}
      <div className="bg-obsidian-card/90 border border-slate-800/80 rounded-3xl p-5 md:p-6 space-y-6 shadow-2xl backdrop-blur-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-volt/10 text-volt border border-volt/20">
              <LineChart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-white">
                Curva de Rendimiento: {exerciseOptions.find(o => o.key === selectedExerciseFilter)?.label}
              </h2>
              <p className="text-xs text-slate-400">
                Visualización de incrementos de tonelaje mes a mes.
              </p>
            </div>
          </div>

          {/* Exercise switcher pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto py-1 max-w-full">
            {exerciseOptions.map(opt => (
              <button
                key={opt.key}
                onClick={() => setSelectedExerciseFilter(opt.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  selectedExerciseFilter === opt.key
                    ? 'bg-volt text-obsidian shadow-lg shadow-volt/20'
                    : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* SVG Curve */}
        <div className="w-full overflow-x-auto">
          <div className="min-w-[500px]">
            <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-64 overflow-visible">
              <defs>
                <linearGradient id="strengthAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" style={{ stopColor: activeColor, stopOpacity: 0.3 }} />
                  <stop offset="100%" style={{ stopColor: 'rgb(var(--c-bg))', stopOpacity: 0 }} />
                </linearGradient>
                <filter id="strengthGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Grid lines */}
              {[0, 0.33, 0.66, 1].map((pct, idx) => {
                const y = paddingY + pct * (svgHeight - paddingY * 2);
                const labelVal = Math.round(maxVal - pct * range);
                return (
                  <g key={idx}>
                    <line
                      x1={paddingX}
                      y1={y}
                      x2={svgWidth - paddingX}
                      y2={y}
                      style={{ stroke: 'rgb(var(--slate-800))' }}
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                    <text
                      x={paddingX - 10}
                      y={y + 4}
                      style={{ fill: 'rgb(var(--slate-500))' }}
                      fontSize="10"
                      textAnchor="end"
                      fontFamily="monospace"
                    >
                      {labelVal} {U}
                    </text>
                  </g>
                );
              })}

              {/* Area */}
              <path d={areaPath} fill="url(#strengthAreaGrad)" />

              {/* Line */}
              <path
                d={linePath}
                fill="none"
                style={{ stroke: activeColor }}
                strokeWidth="3.5"
                strokeLinecap="round"
                filter="url(#strengthGlow)"
              />

              {/* Points */}
              {points.map((pt, idx) => {
                const isLatest = idx === points.length - 1;
                return (
                  <g key={idx} className="cursor-pointer">
                    {isLatest && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="12"
                        style={{ fill: activeColor }}
                        fillOpacity="0.2"
                        className="animate-ping"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isLatest ? 6 : 4.5}
                      style={{ fill: activeColor, stroke: 'rgb(var(--c-bg))' }}
                      strokeWidth="2.5"
                    />
                    <text
                      x={pt.x}
                      y={pt.y - 12}
                      style={{ fill: 'rgb(var(--c-white))' }}
                      fontSize="11"
                      fontWeight="bold"
                      textAnchor="middle"
                      fontFamily="monospace"
                    >
                      {pt.val} {U}
                    </text>
                    <text
                      x={pt.x}
                      y={svgHeight - 10}
                      style={{ fill: 'rgb(var(--slate-400))' }}
                      fontSize="10"
                      fontWeight="600"
                      textAnchor="middle"
                    >
                      {String(pt.mes || `#${idx + 1}`).slice(0, 10)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {/* Exercise Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {exercises.map(ex => {
          const diff = Number.isFinite(Number(ex.current)) && Number.isFinite(Number(ex.start)) ? Math.round((toUnit(ex.current, units) - toUnit(ex.start, units)) * 10) / 10 : 0;
          return (
            <div
              key={ex.key}
              onClick={() => setSelectedExerciseFilter(ex.key)}
              className={`p-5 rounded-2xl transition-all duration-300 cursor-pointer border flex flex-col justify-between gap-4 ${
                selectedExerciseFilter === ex.key
                  ? 'bg-obsidian-surface border-volt/60 shadow-lg shadow-volt/10'
                  : 'bg-obsidian-card/90 border-slate-800/80 hover:border-slate-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-300">{ex.label}</span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                    {ex.count} reg.
                  </span>
                </div>
                <div className="flex items-baseline gap-2 mt-2">
                  <span className="text-2xl font-black text-white font-mono">{show(ex.current)} {U}</span>
                  <span className="text-xs font-black text-volt flex items-center font-mono">
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    {diff >= 0 ? '+' : ''}{diff} {U}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 pt-3 border-t border-slate-800/80 text-[11px] font-mono">
                <div className="flex justify-between text-slate-400">
                  <span>Marca inicial:</span>
                  <span className="text-slate-300 font-semibold">{show(ex.start)} {U}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Marca actual:</span>
                  <span className="text-volt font-black">{show(ex.current)} {U}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Monthly Strength Progression Table */}
      <div className="bg-obsidian-card/90 border border-slate-800/80 rounded-3xl overflow-hidden shadow-2xl">
        <div className="p-4 sm:p-5 border-b border-slate-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-volt" />
            <h3 className="text-sm font-black text-white">Historial de marcas</h3>
          </div>
          <span className="text-xs font-mono text-slate-400">{strengthLogs.length} meses registrados</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-obsidian-surface border-b border-slate-800 text-slate-400 uppercase font-mono text-[11px]">
              <tr>
                <th className="py-3.5 px-4">Mes</th>
                {lifts.map(l => <th key={l.key} className="py-3.5 px-4 whitespace-nowrap">{l.label}</th>)}
                <th className="py-3.5 px-4 text-volt whitespace-nowrap">Total</th>
                {currentRole === 'coach' && <th className="py-3.5 px-4"><span className="sr-only">Editar</span></th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 font-mono">
              {strengthLogs.map((log, idx) => {
                const isLatest = idx === strengthLogs.length - 1;
                return (
                  <tr
                    key={log.id || log.mes}
                    className={`transition-colors ${
                      isLatest ? 'bg-volt/5 hover:bg-volt/10' : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-3.5 px-4 font-bold text-white flex items-center gap-2">
                      <span className="text-volt">{log.mes}</span>
                      {isLatest && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-volt text-obsidian font-black">
                          ACTUAL
                        </span>
                      )}
                    </td>
                    {lifts.map(l => (
                      <td key={l.key} className="py-3.5 px-4 text-slate-300 whitespace-nowrap">{show(log[l.key])}{show(log[l.key]) !== '—' && ` ${U}`}</td>
                    ))}
                    <td className="py-3.5 px-4 font-black text-volt text-sm whitespace-nowrap">{show(totalOf(log))} {U}</td>
                    {currentRole === 'coach' && (
                      <td className="py-2 px-4">
                        <button onClick={() => setEditingLog(log)} aria-label={`Editar ${log.mes}`} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"><Edit2 className="w-3.5 h-3.5" /></button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      </>)}

      {/* Modal: Registrar Nuevo Test Mensual */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <form
            onSubmit={handleFormSubmit}
            className="bg-obsidian-card border border-volt/30 w-full max-w-lg rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-volt/10 text-volt">
                  <Dumbbell className="w-5 h-5" />
                </div>
                <h3 className="text-base font-black text-white">Registrar Test de Cargas Mensual</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1.5">Nombre del Período:</label>
                <input
                  type="text"
                  value={newMonthName}
                  onChange={(e) => setNewMonthName(e.target.value)}
                  className="w-full p-3 rounded-xl bg-obsidian-surface border border-slate-700 text-white font-mono focus:outline-none focus:border-volt"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                {lifts.map(l => (
                  <div key={l.key}>
                    <label className="block text-slate-300 font-semibold mb-1" htmlFor={`s-${l.key}`}>
                      {l.label} ({l.unit || 'kg'}):
                    </label>
                    <input
                      id={`s-${l.key}`}
                      type="number"
                      step="any"
                      min="0"
                      inputMode="decimal"
                      value={formStrength[l.key] ?? ''}
                      onChange={(e) => setFormStrength({ ...formStrength, [l.key]: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-obsidian-surface border border-slate-700 text-white font-mono focus:outline-none focus:border-volt"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn-volt px-5 py-2.5 rounded-xl text-xs font-black shadow-lg shadow-volt/20 hover:scale-[1.02] transition-transform"
              >
                Guardar Cargas
              </button>
            </div>
          </form>
        </div>
      )}
      {editingLog && (
        <EditRecordModal
          title={`Editar ${editingLog.mes}`}
          initial={editingLog}
          fields={[
            { key: 'mes', label: 'Nombre del registro', required: true, full: true },
            ...lifts.map(l => ({ key: l.key, label: `${l.label} (${l.unit || 'kg'})`, type: 'number', min: 0, step: 'any' }))
          ]}
          onSave={(v) => {
            return onUpdateRecord('strengthProgression', { ...editingLog, ...v, totalKilos: strengthTotal({ ...editingLog, ...v }, lifts) }, 'Registro actualizado');
          }}
          onDelete={() => onDeleteRecord('strengthProgression', editingLog.id, 'Registro eliminado')}
          deleteConfirm={`¿Eliminar el registro "${editingLog.mes}"?`}
          onClose={() => setEditingLog(null)}
        />
      )}
    </div>
  );
}
