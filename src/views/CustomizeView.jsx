import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Palette, LayoutList, Ruler, Dumbbell, ClipboardList, Droplets, Home, ArrowUp, ArrowDown, Plus, Trash2,
  Upload, Loader2, Check, Eye, EyeOff, Smartphone, RotateCcw, Moon, Sun, Pin
} from 'lucide-react';
import {
  COLOR_PRESETS, DEFAULT_BRANDING, MODULES, EXTRA_FEATURES, DEFAULT_MEASURE_FIELDS, DEFAULT_LIFTS,
  GOAL_LABELS, STUDENT_FIELD_TYPES, HOME_CARDS, FIELD_COLORS, FONT_SCALES, getBranding, getNavModules, fieldKey
} from '../domain/custom';
import { DEFAULT_CHECKLIST, newId } from '../domain/model';
import { BrandMark, BrandContext } from '../components/Logo';
import Logo from '../components/Logo';

const input = 'w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-volt';
const small = 'px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-volt';
const iconBtn = 'p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent';
const card = 'rounded-3xl bg-obsidian-card/90 border border-slate-800 p-5 space-y-4';
const move = (arr, i, d) => {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const c = [...arr];
  [c[i], c[j]] = [c[j], c[i]];
  return c;
};

const TABS = [
  { id: 'brand', label: 'Marca y colores', icon: Palette },
  { id: 'sections', label: 'Secciones y menú', icon: LayoutList },
  { id: 'measures', label: 'Medidas corporales', icon: Ruler },
  { id: 'strength', label: 'Fuerza', icon: Dumbbell },
  { id: 'student', label: 'Ficha del alumno', icon: ClipboardList },
  { id: 'habits', label: 'Hábitos', icon: Droplets },
  { id: 'home', label: 'Inicio del alumno', icon: Home }
];

function SaveBar({ dirty, busy, onSave, onReset, resetLabel = 'Volver a los valores de fábrica' }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800">
      {onReset ? (
        <button type="button" onClick={onReset} className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 hover:text-white">
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />{resetLabel}
        </button>
      ) : <span />}
      <button type="button" onClick={onSave} disabled={!dirty || busy}
        className="btn-volt px-5 py-2.5 rounded-xl text-xs font-black disabled:opacity-40 disabled:shadow-none flex items-center gap-1.5">
        {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Check className="w-4 h-4" aria-hidden="true" />}
        {dirty ? 'Guardar cambios' : 'Guardado'}
      </button>
    </div>
  );
}

// Hook para editar una parte de la configuración con "Guardar".
function useDraft(source) {
  const [draft, setDraft] = useState(source);
  const sourceKey = JSON.stringify(source);
  const [base, setBase] = useState(sourceKey);
  useEffect(() => {
    // Si cambió desde afuera (otro dispositivo) y no hay cambios sin guardar, se actualiza.
    if (sourceKey !== base) {
      setDraft(prev => (JSON.stringify(prev) === base ? source : prev));
      setBase(sourceKey);
    }
  }, [sourceKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const dirty = JSON.stringify(draft) !== sourceKey;
  return [draft, setDraft, dirty];
}

// ---------------------------------------------------------------- Marca
function BrandTab({ coach, onSave, uploadLogo, onPreview, notify }) {
  const saved = getBranding(coach);
  const [b, setB, dirty] = useDraft(saved);
  const [myFont, setMyFont] = useState(coach.coachFontSize || 'md');
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(null);
  const fileRef = useRef(null);
  const set = (patch) => setB(prev => ({ ...prev, ...patch }));

  // Vista previa en vivo de toda la app mientras se edita.
  useEffect(() => { onPreview({ ...b, fontSize: myFont }); }, [b, myFont]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onPreview(null), []); // eslint-disable-line react-hooks/exhaustive-deps

  const pickLogo = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setPct(0);
      const up = await uploadLogo(file, setPct);
      set({ logoUrl: up.url, logoPath: up.path || null });
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setPct(null);
    }
  };

  const save = async () => {
    setBusy(true);
    const ok = await onSave({ branding: b, coachFontSize: myFont }, 'Marca guardada: ya la ven tus alumnos');
    setBusy(false);
    return ok;
  };

  return (
    <div className="grid lg:grid-cols-5 gap-5">
      <div className={`${card} lg:col-span-3`}>
        <h2 className="text-sm font-black text-white">Identidad</h2>
        <div className="grid sm:grid-cols-2 gap-3 text-xs text-slate-300 font-semibold">
          <label>Nombre de la app
            <input className={`${input} mt-1`} value={b.appName} maxLength={28} onChange={(e) => set({ appName: e.target.value })} placeholder="Ej: Larroca Training" data-testid="brand-app-name" />
          </label>
          <label>Frase debajo del nombre
            <input className={`${input} mt-1`} value={b.tagline} maxLength={40} onChange={(e) => set({ tagline: e.target.value })} placeholder="Ej: PF Larroca • Entrenamiento" />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <BrandContext.Provider value={{ ...b }}><BrandMark className="w-14 h-14" /></BrandContext.Provider>
          <div className="space-y-1.5">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => fileRef.current?.click()} disabled={pct !== null}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-200 hover:border-volt/50">
                {pct !== null ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Upload className="w-3.5 h-3.5" aria-hidden="true" />}
                {pct !== null ? `Subiendo ${pct}%` : 'Subir logo'}
              </button>
              {b.logoUrl && <button type="button" onClick={() => set({ logoUrl: null, logoPath: null })} className="px-3 py-2 rounded-xl text-xs font-bold text-rose-400 hover:bg-rose-500/10">Quitar logo</button>}
            </div>
            <p className="text-[11px] text-slate-500">PNG con fondo transparente, cuadrado. Si no subís uno se usa el emblema de la app.</p>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={pickLogo} aria-label="Elegir logo" />
        </div>

        <h2 className="text-sm font-black text-white pt-2">Colores</h2>
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-2" role="radiogroup" aria-label="Combinación de colores">
          {COLOR_PRESETS.map(p => {
            const active = p.primary.toLowerCase() === b.primary.toLowerCase() && p.accent.toLowerCase() === b.accent.toLowerCase();
            return (
              <button key={p.id} type="button" role="radio" aria-checked={active} aria-label={p.name} title={p.name}
                onClick={() => set({ primary: p.primary, accent: p.accent })}
                className={`h-12 rounded-2xl border-2 overflow-hidden flex ${active ? 'border-white scale-105' : 'border-transparent'}`}>
                <span className="flex-1" style={{ background: p.primary }} />
                <span className="w-1/3" style={{ background: p.accent }} />
              </button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-3 text-xs text-slate-300 font-semibold">
          <label className="flex items-center gap-2">
            <input type="color" value={b.primary} onChange={(e) => set({ primary: e.target.value })} className="w-10 h-10 rounded-lg bg-transparent border border-slate-700" aria-label="Color principal" />
            <span>Color principal<span className="block text-[10px] font-mono text-slate-500">{b.primary}</span></span>
          </label>
          <label className="flex items-center gap-2">
            <input type="color" value={b.accent} onChange={(e) => set({ accent: e.target.value })} className="w-10 h-10 rounded-lg bg-transparent border border-slate-700" aria-label="Color secundario" />
            <span>Color secundario<span className="block text-[10px] font-mono text-slate-500">{b.accent}</span></span>
          </label>
        </div>

        <h2 className="text-sm font-black text-white pt-2">Estilo</h2>
        <div className="grid sm:grid-cols-2 gap-3 text-xs text-slate-300 font-semibold">
          <div>
            <span className="block mb-1">Tema de la app</span>
            <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Tema">
              {[['dark', 'Oscuro', Moon], ['light', 'Claro', Sun]].map(([id, label, Icon]) => (
                <button key={id} type="button" role="radio" aria-checked={b.theme === id} onClick={() => set({ theme: id })}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-xl border text-xs font-bold ${b.theme === id ? 'bg-volt text-ink border-volt' : 'border-slate-700 text-slate-300'}`}>
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />{label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="block mb-1">Bordes</span>
            <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Bordes">
              {[['rounded', 'Redondos'], ['soft', 'Suaves'], ['square', 'Rectos']].map(([id, label]) => (
                <button key={id} type="button" role="radio" aria-checked={b.radius === id} onClick={() => set({ radius: id })}
                  className={`py-2 border text-xs font-bold ${b.radius === id ? 'bg-volt text-ink border-volt' : 'border-slate-700 text-slate-300'}`}
                  style={{ borderRadius: id === 'rounded' ? 14 : id === 'soft' ? 8 : 3 }}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <label>Tamaño de letra (solo en tus dispositivos)
            <select className={`${input} mt-1`} value={myFont} onChange={(e) => setMyFont(e.target.value)}>
              {FONT_SCALES.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
            <span className="block mt-1 text-[11px] font-normal text-slate-500">Cada alumno elige el suyo en "Mi perfil".</span>
          </label>
        </div>
        <SaveBar dirty={dirty || myFont !== (coach.coachFontSize || 'md')} busy={busy} onSave={save}
          onReset={() => { setB({ ...DEFAULT_BRANDING }); setMyFont('md'); }} />
      </div>

      {/* Vista previa */}
      <div className="lg:col-span-2 space-y-2">
        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5"><Smartphone className="w-3.5 h-3.5" aria-hidden="true" />Así lo ve tu alumno</p>
        <div className="rounded-3xl border border-slate-700 overflow-hidden" data-theme-preview={b.theme}>
          <div className="p-4 bg-obsidian space-y-3">
            <BrandContext.Provider value={{ ...b, coachName: coach.name }}><Logo /></BrandContext.Provider>
            <div className="rounded-2xl bg-obsidian-card border border-slate-800 p-3 space-y-2">
              <p className="text-xs font-black text-white">Entrenamiento de hoy</p>
              <p className="text-[11px] text-slate-400">Día 2 — Tren superior · 7 ejercicios</p>
              <span className="btn-volt inline-block px-4 py-2 rounded-xl text-xs font-black">Empezar</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {['Racha', 'Asistencia', 'Nivel'].map((t, i) => (
                <div key={t} className="rounded-xl bg-obsidian-surface border border-slate-800 p-2 text-center">
                  <p className="text-[10px] text-slate-400">{t}</p>
                  <p className={`text-sm font-black ${i === 1 ? 'text-cyber' : 'text-volt'}`}>{['4 sem', '92%', '3'][i]}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
        <p className="text-[11px] text-slate-500">Mientras editás, toda la app muestra los colores nuevos. Si salís sin guardar, vuelve a como estaba.</p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Secciones
function SectionsTab({ coach, onSave }) {
  const initial = useMemo(() => {
    const order = MODULES.map((m, i) => ({ id: m.id, order: Number.isFinite(coach.modules?.[m.id]?.order) ? coach.modules[m.id].order : i }))
      .sort((a, b) => a.order - b.order).map(x => x.id);
    return {
      order,
      modules: Object.fromEntries(MODULES.map(m => [m.id, {
        enabled: m.locked ? true : coach.modules?.[m.id]?.enabled !== false,
        label: coach.modules?.[m.id]?.label || ''
      }])),
      pinned: {
        student: getNavModules(coach, 'student').filter(m => m.pinned).map(m => m.id),
        coach: getNavModules(coach, 'coach').filter(m => m.pinned).map(m => m.id)
      },
      extras: Object.fromEntries(EXTRA_FEATURES.map(e => [e.id, coach.extras?.[e.id] !== false]))
    };
  }, [coach]);
  const [d, setD, dirty] = useDraft(initial);
  const [busy, setBusy] = useState(false);

  const setMod = (id, patch) => setD(prev => ({ ...prev, modules: { ...prev.modules, [id]: { ...prev.modules[id], ...patch } } }));
  const togglePin = (role, id) => setD(prev => {
    const list = prev.pinned[role];
    const next = list.includes(id) ? list.filter(x => x !== id) : [...list, id];
    if (next.length > 4) return prev;
    return { ...prev, pinned: { ...prev.pinned, [role]: next } };
  });

  const save = async () => {
    setBusy(true);
    const modules = Object.fromEntries(d.order.map((id, i) => [id, { ...d.modules[id], order: i, label: d.modules[id].label.trim() }]));
    await onSave({ modules, pinned: d.pinned, extras: d.extras }, 'Menú actualizado');
    setBusy(false);
  };

  return (
    <div className={card}>
      <div>
        <h2 className="text-sm font-black text-white">Secciones de la app</h2>
        <p className="text-xs text-slate-400 mt-1">Prendé o apagá secciones, cambiales el nombre y el orden. <Pin className="w-3 h-3 inline" aria-label="Fijar" /> = aparece en la barra de abajo del celular (hasta 4).</p>
      </div>
      <ul className="space-y-1.5" data-testid="sections-list">
        {d.order.map((id, i) => {
          const m = MODULES.find(x => x.id === id);
          if (!m) return null;
          const conf = d.modules[id];
          const forStudent = m.roles.includes('student');
          const defaultName = forStudent ? (m.studentLabel || m.label) : m.label;
          return (
            <li key={id} className={`flex flex-wrap items-center gap-2 p-2 rounded-2xl border ${conf.enabled ? 'border-slate-800 bg-slate-950/50' : 'border-dashed border-slate-800 opacity-60'}`} data-section={id}>
              <div className="flex flex-col">
                <button type="button" className={iconBtn} disabled={i === 0} onClick={() => setD(p => ({ ...p, order: move(p.order, i, -1) }))} aria-label={`Subir ${defaultName}`}><ArrowUp className="w-3.5 h-3.5" /></button>
                <button type="button" className={iconBtn} disabled={i === d.order.length - 1} onClick={() => setD(p => ({ ...p, order: move(p.order, i, 1) }))} aria-label={`Bajar ${defaultName}`}><ArrowDown className="w-3.5 h-3.5" /></button>
              </div>
              <div className="flex-1 min-w-[10rem]">
                <input className={small + ' w-full'} value={conf.label} placeholder={defaultName} maxLength={30}
                  onChange={(e) => setMod(id, { label: e.target.value })} aria-label={`Nombre de la sección ${defaultName}`} />
                <p className="text-[10px] text-slate-500 mt-0.5 pl-1">{m.coachOnly ? 'Solo vos' : m.roles.length === 1 ? 'Solo el alumno' : 'Vos y tus alumnos'}{m.locked ? ' · siempre visible' : ''}</p>
              </div>
              <div className="flex items-center gap-1">
                {forStudent && (
                  <button type="button" onClick={() => togglePin('student', id)} disabled={!conf.enabled}
                    aria-pressed={d.pinned.student.includes(id)} title="Fijar en la barra del celular del alumno"
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 ${d.pinned.student.includes(id) ? 'bg-volt/15 border-volt/40 text-volt' : 'border-slate-800 text-slate-500'}`}>
                    <Pin className="w-3 h-3" aria-hidden="true" />Alumno
                  </button>
                )}
                {m.roles.includes('coach') && (
                  <button type="button" onClick={() => togglePin('coach', id)} disabled={!conf.enabled}
                    aria-pressed={d.pinned.coach.includes(id)} title="Fijar en tu barra del celular"
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold border flex items-center gap-1 ${d.pinned.coach.includes(id) ? 'bg-cyber/15 border-cyber/40 text-cyber' : 'border-slate-800 text-slate-500'}`}>
                    <Pin className="w-3 h-3" aria-hidden="true" />Profe
                  </button>
                )}
                <button type="button" disabled={m.locked} onClick={() => setMod(id, { enabled: !conf.enabled })}
                  aria-pressed={conf.enabled} aria-label={`${conf.enabled ? 'Ocultar' : 'Mostrar'} ${defaultName}`}
                  className={`${iconBtn} ${conf.enabled ? 'text-volt' : ''}`}>
                  {conf.enabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="space-y-2">
        <h3 className="text-xs font-black text-white">Extras</h3>
        {EXTRA_FEATURES.map(e => (
          <label key={e.id} className="flex items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" className="w-4 h-4 accent-emerald-500" checked={d.extras[e.id]} onChange={(ev) => setD(p => ({ ...p, extras: { ...p.extras, [e.id]: ev.target.checked } }))} />
            {e.label}
          </label>
        ))}
      </div>
      <SaveBar dirty={dirty} busy={busy} onSave={save}
        onReset={() => setD({
          order: MODULES.map(m => m.id),
          modules: Object.fromEntries(MODULES.map(m => [m.id, { enabled: true, label: '' }])),
          pinned: { student: ['workout', 'routines', 'habits', 'payments'], coach: ['dashboard', 'feedback', 'routines', 'payments'] },
          extras: Object.fromEntries(EXTRA_FEATURES.map(e => [e.id, true]))
        })} />
    </div>
  );
}

// ---------------------------------------------------------------- Campos (medidas y fuerza)
function FieldsTab({ title, help, list: initialList, defaults, kind, onSave, saveKey, okMsg }) {
  const [list, setList, dirty] = useDraft(initialList);
  const [busy, setBusy] = useState(false);
  const upd = (i, patch) => setList(l => l.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const defaultKeys = new Set(defaults.map(f => f.key));

  const add = () => setList(l => [...l, kind === 'lift'
    ? { key: '', label: '', unit: 'kg', inTotal: true, enabled: true, isNew: true }
    : { key: '', label: '', unit: 'cm', goal: 'up', kpi: false, enabled: true, isNew: true }]);

  const save = async () => {
    const clean = [];
    for (const f of list) {
      const label = (f.label || '').trim();
      if (!label) continue;
      const key = f.key || fieldKey(label, [...clean, ...list.filter(x => x.key)]);
      const { isNew, ...rest } = f; // eslint-disable-line no-unused-vars
      clean.push({ ...rest, key, label, unit: (f.unit || '').trim() });
    }
    if (!clean.some(f => f.enabled !== false)) { window.alert('Dejá al menos un campo visible.'); return; }
    setBusy(true);
    await onSave({ [saveKey]: clean }, okMsg);
    setBusy(false);
  };

  return (
    <div className={card}>
      <div>
        <h2 className="text-sm font-black text-white">{title}</h2>
        <p className="text-xs text-slate-400 mt-1">{help}</p>
      </div>
      <ul className="space-y-2" data-testid={`fields-${kind}`}>
        {list.map((f, i) => (
          <li key={f.key || `new-${i}`} className={`grid grid-cols-12 gap-2 items-center p-2.5 rounded-2xl border ${f.enabled === false ? 'border-dashed border-slate-800 opacity-60' : 'border-slate-800 bg-slate-950/50'}`}>
            <span className="col-span-1 w-3 h-3 rounded-full justify-self-center" style={{ background: FIELD_COLORS[i % FIELD_COLORS.length] }} aria-hidden="true" />
            <input className={`${small} col-span-11 sm:col-span-4`} value={f.label} onChange={(e) => upd(i, { label: e.target.value })} placeholder={kind === 'lift' ? 'Ej: Hip thrust' : 'Ej: Cintura'} aria-label="Nombre del campo" />
            <input className={`${small} col-span-3 sm:col-span-1`} value={f.unit || ''} onChange={(e) => upd(i, { unit: e.target.value })} placeholder={kind === 'lift' ? 'kg' : 'cm'} aria-label="Unidad" />
            {kind === 'lift' ? (
              <label className="col-span-5 sm:col-span-3 flex items-center gap-1.5 text-[11px] text-slate-300">
                <input type="checkbox" className="w-4 h-4 accent-emerald-500" checked={f.inTotal !== false} onChange={(e) => upd(i, { inTotal: e.target.checked })} />Suma al total
              </label>
            ) : (
              <>
                <select className={`${small} col-span-4 sm:col-span-2`} value={f.goal || 'up'} onChange={(e) => upd(i, { goal: e.target.value })} aria-label="Objetivo">
                  {Object.entries(GOAL_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <label className="col-span-5 sm:col-span-1 flex items-center gap-1 text-[11px] text-slate-300" title="Mostrar como tarjeta destacada">
                  <input type="checkbox" className="w-4 h-4 accent-emerald-500" checked={Boolean(f.kpi)} onChange={(e) => upd(i, { kpi: e.target.checked })} />Destacar
                </label>
              </>
            )}
            <div className="col-span-12 sm:col-span-3 flex items-center justify-end gap-0.5">
              <button type="button" className={iconBtn} disabled={i === 0} onClick={() => setList(l => move(l, i, -1))} aria-label="Subir"><ArrowUp className="w-3.5 h-3.5" /></button>
              <button type="button" className={iconBtn} disabled={i === list.length - 1} onClick={() => setList(l => move(l, i, 1))} aria-label="Bajar"><ArrowDown className="w-3.5 h-3.5" /></button>
              <button type="button" className={`${iconBtn} ${f.enabled !== false ? 'text-volt' : ''}`} onClick={() => upd(i, { enabled: f.enabled === false })}
                aria-pressed={f.enabled !== false} aria-label={`${f.enabled === false ? 'Mostrar' : 'Ocultar'} ${f.label}`}>
                {f.enabled === false ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
              {!defaultKeys.has(f.key) && (
                <button type="button" className={`${iconBtn} hover:text-rose-400`} aria-label={`Eliminar ${f.label || 'campo'}`}
                  onClick={() => (f.isNew || window.confirm(`¿Eliminar "${f.label}"? Los datos ya cargados quedan guardados pero no se muestran.`)) && setList(l => l.filter((_, j) => j !== i))}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <button type="button" onClick={add} className="w-full py-2.5 rounded-xl border border-dashed border-slate-700 text-xs font-bold text-slate-300 hover:border-volt/50 flex items-center justify-center gap-1.5">
        <Plus className="w-4 h-4" aria-hidden="true" />Agregar {kind === 'lift' ? 'ejercicio' : 'medida'}
      </button>
      <p className="text-[11px] text-slate-500">Los campos que vienen de fábrica no se borran (para no perder datos), pero los podés ocultar. Ocultar un campo no borra lo que ya se cargó.</p>
      <SaveBar dirty={dirty} busy={busy} onSave={save} onReset={() => setList(defaults.map(f => ({ ...f, enabled: true })))} />
    </div>
  );
}

// ---------------------------------------------------------------- Ficha del alumno
function StudentFieldsTab({ coach, onSave }) {
  const [list, setList, dirty] = useDraft(Array.isArray(coach.studentFields) ? coach.studentFields : []);
  const [busy, setBusy] = useState(false);
  const upd = (i, patch) => setList(l => l.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  const save = async () => {
    const clean = [];
    for (const f of list) {
      const label = (f.label || '').trim();
      if (!label) continue;
      clean.push({
        ...f, label,
        key: f.key || fieldKey(label, [...clean, ...list.filter(x => x.key)]),
        options: f.type === 'select' ? (Array.isArray(f.options) ? f.options : String(f.options || '').split(',')).map(o => o.trim()).filter(Boolean) : undefined
      });
    }
    setBusy(true);
    await onSave({ studentFields: clean.map(f => JSON.parse(JSON.stringify(f))) }, 'Ficha del alumno actualizada');
    setBusy(false);
  };
  return (
    <div className={card}>
      <div>
        <h2 className="text-sm font-black text-white">Datos extra de la ficha del alumno</h2>
        <p className="text-xs text-slate-400 mt-1">Agregá los datos que necesites de cada alumno (objetivo, lesiones, obra social, fecha de apto médico…). Los completás en "Fichas de Alumnos".</p>
      </div>
      {list.length === 0 && <p className="text-xs text-slate-500">Todavía no agregaste datos extra.</p>}
      <ul className="space-y-2" data-testid="fields-student">
        {list.map((f, i) => (
          <li key={f.key || `n-${i}`} className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-2xl border border-slate-800 bg-slate-950/50">
            <input className={`${small} col-span-12 sm:col-span-4`} value={f.label} onChange={(e) => upd(i, { label: e.target.value })} placeholder="Ej: Objetivo principal" aria-label="Nombre del dato" />
            <select className={`${small} col-span-6 sm:col-span-2`} value={f.type || 'text'} onChange={(e) => upd(i, { type: e.target.value })} aria-label="Tipo de dato">
              {STUDENT_FIELD_TYPES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
            {f.type === 'select' ? (
              <input className={`${small} col-span-6 sm:col-span-3`} value={Array.isArray(f.options) ? f.options.join(', ') : (f.options || '')}
                onChange={(e) => upd(i, { options: e.target.value })} placeholder="Opciones separadas por coma" aria-label="Opciones" />
            ) : <span className="hidden sm:block sm:col-span-3" />}
            <label className="col-span-9 sm:col-span-2 flex items-center gap-1.5 text-[11px] text-slate-300">
              <input type="checkbox" className="w-4 h-4 accent-emerald-500" checked={f.showToStudent !== false} onChange={(e) => upd(i, { showToStudent: e.target.checked })} />Lo ve el alumno
            </label>
            <div className="col-span-3 sm:col-span-1 flex justify-end">
              <button type="button" className={`${iconBtn} hover:text-rose-400`} onClick={() => setList(l => l.filter((_, j) => j !== i))} aria-label={`Eliminar ${f.label || 'dato'}`}><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setList(l => [...l, { key: '', label: '', type: 'text', showToStudent: true }])}
        className="w-full py-2.5 rounded-xl border border-dashed border-slate-700 text-xs font-bold text-slate-300 hover:border-volt/50 flex items-center justify-center gap-1.5">
        <Plus className="w-4 h-4" aria-hidden="true" />Agregar dato
      </button>
      <SaveBar dirty={dirty} busy={busy} onSave={save} />
    </div>
  );
}

// ---------------------------------------------------------------- Hábitos
function HabitsTab({ coach, onSave, onApplyHabitDefaults, studentsCount }) {
  const base = coach.habitDefaults || {};
  const initial = {
    waterTarget: base.waterTarget ?? 3, proteinTarget: base.proteinTarget ?? 120,
    stepsTarget: base.stepsTarget ?? 10000, sleepTarget: base.sleepTarget ?? 8,
    checklistItems: (base.checklistItems?.length ? base.checklistItems : DEFAULT_CHECKLIST).map(c => ({ ...c }))
  };
  const [h, setH, dirty] = useDraft(initial);
  const [busy, setBusy] = useState(false);
  const clean = () => ({
    waterTarget: Math.max(0.5, Number(h.waterTarget) || 3), proteinTarget: Math.max(10, Number(h.proteinTarget) || 120),
    stepsTarget: Math.max(500, Number(h.stepsTarget) || 10000), sleepTarget: Math.max(3, Number(h.sleepTarget) || 8),
    checklistItems: h.checklistItems.map(c => ({ ...c, label: c.label.trim() })).filter(c => c.label)
  });
  const save = async () => { setBusy(true); await onSave({ habitDefaults: clean() }, 'Metas por defecto guardadas'); setBusy(false); };
  const applyAll = async () => {
    if (!window.confirm(`¿Aplicar estas metas y este checklist a tus ${studentsCount} alumnos? Se reemplazan las metas que tenga cada uno.`)) return;
    setBusy(true);
    const d = clean();
    await onSave({ habitDefaults: d });
    await onApplyHabitDefaults(d);
    setBusy(false);
  };
  return (
    <div className={card}>
      <div>
        <h2 className="text-sm font-black text-white">Metas y checklist de hábitos</h2>
        <p className="text-xs text-slate-400 mt-1">Es lo que arranca teniendo cada alumno nuevo. A cada alumno se lo podés ajustar después desde "Hábitos & Nutrición".</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-slate-300 font-semibold">
        <label>Agua (L/día)<input type="number" step="0.25" min="0.5" className={`${input} mt-1`} value={h.waterTarget} onChange={(e) => setH({ ...h, waterTarget: e.target.value })} /></label>
        <label>Proteína (g/día)<input type="number" min="10" className={`${input} mt-1`} value={h.proteinTarget} onChange={(e) => setH({ ...h, proteinTarget: e.target.value })} /></label>
        <label>Pasos/día<input type="number" step="500" min="500" className={`${input} mt-1`} value={h.stepsTarget} onChange={(e) => setH({ ...h, stepsTarget: e.target.value })} /></label>
        <label>Sueño (h)<input type="number" step="0.5" min="3" className={`${input} mt-1`} value={h.sleepTarget} onChange={(e) => setH({ ...h, sleepTarget: e.target.value })} /></label>
      </div>
      <div className="space-y-2">
        <h3 className="text-xs font-black text-white">Checklist diario</h3>
        {h.checklistItems.map((c, i) => (
          <div key={c.id} className="flex items-center gap-2">
            <input className={`${small} flex-1`} value={c.label} onChange={(e) => setH({ ...h, checklistItems: h.checklistItems.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} aria-label={`Hábito ${i + 1}`} />
            <button type="button" className={`${iconBtn} hover:text-rose-400`} onClick={() => setH({ ...h, checklistItems: h.checklistItems.filter((_, j) => j !== i) })} aria-label="Quitar hábito"><Trash2 className="w-3.5 h-3.5" /></button>
          </div>
        ))}
        <button type="button" onClick={() => setH({ ...h, checklistItems: [...h.checklistItems, { id: newId('h'), label: '' }] })} className="text-[11px] font-bold text-volt flex items-center gap-1"><Plus className="w-3.5 h-3.5" aria-hidden="true" />Agregar hábito</button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800">
        <button type="button" onClick={applyAll} disabled={busy || !studentsCount} className="px-3 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-200 hover:border-volt/50 disabled:opacity-40">
          Aplicar a todos mis alumnos
        </button>
        <button type="button" onClick={save} disabled={!dirty || busy} className="btn-volt px-5 py-2.5 rounded-xl text-xs font-black disabled:opacity-40 disabled:shadow-none">{dirty ? 'Guardar cambios' : 'Guardado'}</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Inicio del alumno
function HomeTab({ coach, onSave }) {
  const initial = {
    cards: Array.isArray(coach.homeCards) ? coach.homeCards : HOME_CARDS.map(c => c.id),
    welcome: coach.branding?.welcome || ''
  };
  const [d, setD, dirty] = useDraft(initial);
  const [busy, setBusy] = useState(false);
  const toggle = (id) => setD(p => ({ ...p, cards: p.cards.includes(id) ? p.cards.filter(x => x !== id) : [...p.cards, id] }));
  const save = async () => {
    setBusy(true);
    await onSave({ homeCards: HOME_CARDS.map(c => c.id).filter(id => d.cards.includes(id)), branding: { ...getBranding(coach), welcome: d.welcome.trim() } }, 'Inicio del alumno actualizado');
    setBusy(false);
  };
  return (
    <div className={card}>
      <div>
        <h2 className="text-sm font-black text-white">Pantalla de inicio del alumno</h2>
        <p className="text-xs text-slate-400 mt-1">Elegí qué ve tu alumno apenas abre la app. Cada alumno también puede ocultar tarjetas desde "Mi perfil".</p>
      </div>
      <label className="block text-xs text-slate-300 font-semibold">Mensaje de bienvenida (opcional)
        <textarea rows={2} maxLength={200} className={`${input} mt-1`} value={d.welcome} onChange={(e) => setD({ ...d, welcome: e.target.value })} placeholder="Ej: ¡Vamos con todo esta semana! Cualquier duda escribime." data-testid="welcome-input" />
      </label>
      <div className="grid sm:grid-cols-2 gap-2">
        {HOME_CARDS.map(c => (
          <label key={c.id} className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-800 text-xs text-slate-200">
            <input type="checkbox" className="w-4 h-4 accent-emerald-500" checked={d.cards.includes(c.id)} onChange={() => toggle(c.id)} />
            {c.label}
          </label>
        ))}
      </div>
      <SaveBar dirty={dirty} busy={busy} onSave={save} />
    </div>
  );
}

export default function CustomizeView({ appState, onUpdateCoach, uploadLogo, onPreviewBranding, onApplyHabitDefaults, notify }) {
  const [tab, setTab] = useState(() => {
    try { return sessionStorage.getItem('nexcoach_customize_tab') || 'brand'; } catch { return 'brand'; }
  });
  const coach = appState.coach || {};
  const choose = (id) => { setTab(id); try { sessionStorage.setItem('nexcoach_customize_tab', id); } catch { /* nada */ } };

  return (
    <div className="space-y-5 animate-fadeIn pb-12">
      <div>
        <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
          <Palette className="w-6 h-6 text-volt" aria-hidden="true" />Personalizar App
        </h1>
        <p className="text-xs text-slate-400 mt-1">Hacé que la app sea tuya: tu marca, tus secciones, tus medidas y tus ejercicios. Los cambios los ven tus alumnos al instante.</p>
      </div>

      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1" role="tablist" aria-label="Qué personalizar">
        {TABS.map(t => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => choose(t.id)} data-customize-tab={t.id}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-colors ${tab === t.id ? 'bg-volt text-ink border-volt' : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'}`}>
            <t.icon className="w-3.5 h-3.5" aria-hidden="true" />{t.label}
          </button>
        ))}
      </div>

      {tab === 'brand' && <BrandTab coach={coach} onSave={onUpdateCoach} uploadLogo={uploadLogo} onPreview={onPreviewBranding} notify={notify} />}
      {tab === 'sections' && <SectionsTab coach={coach} onSave={onUpdateCoach} />}
      {tab === 'measures' && (
        <FieldsTab key="m" kind="measure" title="Medidas corporales" saveKey="measureFields" okMsg="Medidas actualizadas"
          help="Qué medidas registrás en cada control (perímetros, pliegues, % de grasa…), con su unidad y si el objetivo es subir o bajar."
          defaults={DEFAULT_MEASURE_FIELDS}
          list={(Array.isArray(coach.measureFields) && coach.measureFields.length ? coach.measureFields : DEFAULT_MEASURE_FIELDS).map(f => ({ ...f }))}
          onSave={onUpdateCoach} />
      )}
      {tab === 'strength' && (
        <FieldsTab key="s" kind="lift" title="Ejercicios de los test de fuerza" saveKey="strengthLifts" okMsg="Test de fuerza actualizado"
          help="Qué levantamientos medís en cada test y cuáles suman al total de kilos movidos."
          defaults={DEFAULT_LIFTS}
          list={(Array.isArray(coach.strengthLifts) && coach.strengthLifts.length ? coach.strengthLifts : DEFAULT_LIFTS).map(f => ({ ...f }))}
          onSave={onUpdateCoach} />
      )}
      {tab === 'student' && <StudentFieldsTab coach={coach} onSave={onUpdateCoach} />}
      {tab === 'habits' && <HabitsTab coach={coach} onSave={onUpdateCoach} onApplyHabitDefaults={onApplyHabitDefaults} studentsCount={appState.students.length} />}
      {tab === 'home' && <HomeTab coach={coach} onSave={onUpdateCoach} />}
    </div>
  );
}
