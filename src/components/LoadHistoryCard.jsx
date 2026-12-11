import React, { useMemo, useState } from 'react';
import { History } from 'lucide-react';
import { exercisesWithLoads, loadHistory, suggestLoad } from '../domain/loads';
import { toUnit } from '../domain/custom';
import { formatDate } from '../utils/helpers';

// Progreso de la carga de cada ejercicio según lo registrado en "Entrenar hoy".
export default function LoadHistoryCard({ workoutLogs = [], units = 'kg', U = 'kg' }) {
  const names = useMemo(() => exercisesWithLoads(workoutLogs), [workoutLogs]);
  const [picked, setPicked] = useState('');
  const name = names.includes(picked) ? picked : names[0];
  const hist = useMemo(() => (name ? loadHistory(workoutLogs, name) : []), [workoutLogs, name]);
  if (!names.length) return null;

  const vals = hist.map(h => toUnit(h.kg, units));
  const W = 600; const H = 180; const P = 30;
  const min = Math.min(...vals); const max = Math.max(...vals);
  const range = max - min || 1;
  const pts = vals.map((v, i) => ({
    x: P + (i / Math.max(1, vals.length - 1)) * (W - P * 2),
    y: H - P - ((v - min) / range) * (H - P * 2),
    v
  }));
  const first = vals[0]; const last = vals[vals.length - 1];
  const diff = Math.round((last - first) * 10) / 10;
  const sug = suggestLoad(hist);

  return (
    <section className="bg-obsidian-card/90 border border-slate-800/80 rounded-3xl p-5 space-y-4 shadow-2xl" data-testid="load-history-card">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-volt/10 text-volt border border-volt/20"><History className="w-4 h-4" aria-hidden="true" /></div>
          <div>
            <h2 className="text-sm font-black text-white">Cargas por ejercicio</h2>
            <p className="text-[11px] text-slate-400">Lo que se registró en cada sesión de "Entrenar hoy".</p>
          </div>
        </div>
        <select value={name} onChange={(e) => setPicked(e.target.value)} aria-label="Ejercicio"
          className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-volt max-w-full sm:max-w-xs">
          {names.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="p-2.5 rounded-xl bg-obsidian-surface border border-slate-800">
          <span className="block text-[10px] text-slate-400">Primera vez</span>
          <strong className="text-sm text-white font-mono">{first} {U}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-obsidian-surface border border-slate-800">
          <span className="block text-[10px] text-slate-400">Última vez</span>
          <strong className="text-sm text-white font-mono">{last} {U}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-obsidian-surface border border-slate-800">
          <span className="block text-[10px] text-slate-400">Progreso</span>
          <strong className={`text-sm font-mono ${diff >= 0 ? 'text-volt' : 'text-amber-400'}`}>{diff >= 0 ? '+' : ''}{diff} {U}</strong>
        </div>
      </div>

      {pts.length > 1 ? (
        <div className="w-full overflow-x-auto">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[420px] h-44" role="img" aria-label={`Evolución de la carga en ${name}`}>
            <polyline fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"
              style={{ stroke: 'rgb(var(--c-brand))' }} points={pts.map(p => `${p.x},${p.y}`).join(' ')} />
            {pts.map((p, i) => (
              <g key={i}>
                <circle cx={p.x} cy={p.y} r={i === pts.length - 1 ? 5 : 3.5} style={{ fill: 'rgb(var(--c-brand))' }} />
                {(i === 0 || i === pts.length - 1 || pts.length <= 8) && (
                  <text x={p.x} y={p.y - 10} textAnchor="middle" fontSize="11" fontWeight="bold" style={{ fill: 'rgb(var(--slate-200))' }}>{p.v}</text>
                )}
              </g>
            ))}
            <text x={P} y={H - 6} fontSize="10" style={{ fill: 'rgb(var(--slate-500))' }}>{formatDate(hist[0].date)}</text>
            <text x={W - P} y={H - 6} fontSize="10" textAnchor="end" style={{ fill: 'rgb(var(--slate-500))' }}>{formatDate(hist[hist.length - 1].date)}</text>
          </svg>
        </div>
      ) : (
        <p className="text-xs text-slate-400">Hay un solo registro. Con la próxima sesión se ve la evolución.</p>
      )}
      {sug && (
        <p className="text-[11px] text-slate-300"><strong className="text-volt">Próxima sesión: {toUnit(sug.kg, units)} {U}.</strong> {sug.reason}</p>
      )}
    </section>
  );
}
