import React, { useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import { useEscape } from '../hooks/useEscape';

const inputCls = 'w-full p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-emerald-500';

/**
 * Formulario genérico para editar (o crear) cualquier registro.
 * fields: [{ key, label, type: 'text'|'number'|'date'|'select'|'textarea'|'checkbox', options?, min?, max?, step?, required?, help?, full? }]
 */
export default function EditRecordModal({ title, fields, initial, onSave, onDelete, onClose, saveLabel = 'Guardar', deleteLabel = 'Eliminar', deleteConfirm }) {
  const [values, setValues] = useState(() => {
    const v = {};
    fields.forEach(f => { v[f.key] = initial?.[f.key] ?? (f.type === 'checkbox' ? false : ''); });
    return v;
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  useEscape(true, onClose);

  const set = (k, val) => setValues(prev => ({ ...prev, [k]: val }));

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    const out = { ...values };
    for (const f of fields) {
      if (f.type === 'number') {
        if (out[f.key] === '' || out[f.key] === null) { out[f.key] = f.required ? NaN : null; }
        else out[f.key] = Number(out[f.key]);
        if (f.required && !Number.isFinite(out[f.key])) { setError(`Completá "${f.label}".`); return; }
      } else if (typeof out[f.key] === 'string') {
        out[f.key] = out[f.key].trim();
        if (f.required && !out[f.key]) { setError(`Completá "${f.label}".`); return; }
      }
    }
    setBusy(true);
    const ok = await onSave(out);
    setBusy(false);
    if (ok !== false) onClose();
  };

  const remove = async () => {
    if (!window.confirm(deleteConfirm || '¿Eliminar este registro? No se puede deshacer.')) return;
    setBusy(true);
    const ok = await onDelete();
    setBusy(false);
    if (ok !== false) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 bg-black/80 backdrop-blur-sm overflow-y-auto" role="dialog" aria-modal="true" aria-label={title}>
      <form onSubmit={submit} className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-2xl p-5 shadow-2xl space-y-4 my-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <h3 className="text-base font-black text-white">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {fields.map(f => (
            <label key={f.key} className={`block text-xs text-slate-300 font-semibold ${f.full || f.type === 'textarea' || f.type === 'checkbox' ? 'col-span-2' : 'col-span-2 sm:col-span-1'}`}>
              {f.type !== 'checkbox' && <span className="block mb-1">{f.label}</span>}
              {f.type === 'select' ? (
                <select className={inputCls} value={values[f.key]} onChange={(e) => set(f.key, e.target.value)} required={f.required}>
                  {(f.options || []).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : f.type === 'textarea' ? (
                <textarea rows={3} className={inputCls} value={values[f.key]} onChange={(e) => set(f.key, e.target.value)} required={f.required} />
              ) : f.type === 'checkbox' ? (
                <span className="flex items-start gap-2 font-normal">
                  <input type="checkbox" className="mt-0.5 accent-emerald-500 w-4 h-4" checked={Boolean(values[f.key])} onChange={(e) => set(f.key, e.target.checked)} />
                  <span><strong className="font-semibold">{f.label}</strong>{f.help && <span className="block text-[11px] text-slate-500">{f.help}</span>}</span>
                </span>
              ) : (
                <input
                  className={`${inputCls} ${f.type === 'number' ? 'font-mono' : ''}`}
                  type={f.type || 'text'}
                  inputMode={f.type === 'number' ? 'decimal' : undefined}
                  value={values[f.key]}
                  min={f.min} max={f.max} step={f.step || (f.type === 'number' ? 'any' : undefined)}
                  placeholder={f.placeholder}
                  onChange={(e) => set(f.key, e.target.value)}
                  required={f.required}
                  list={f.suggestions ? `sug-${f.key}` : undefined}
                />
              )}
              {f.suggestions && <datalist id={`sug-${f.key}`}>{f.suggestions.map(o => <option key={o} value={o} />)}</datalist>}
              {f.help && f.type !== 'checkbox' && <span className="block mt-1 text-[11px] font-normal text-slate-500">{f.help}</span>}
            </label>
          ))}
        </div>

        {error && <p role="alert" className="text-xs text-rose-400 font-semibold">{error}</p>}

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
          {onDelete ? (
            <button type="button" onClick={remove} disabled={busy} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-rose-400 hover:bg-rose-500/10 disabled:opacity-50">
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />{deleteLabel}
            </button>
          ) : <span />}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold">Cancelar</button>
            <button type="submit" disabled={busy} className="btn-volt px-5 py-2 rounded-xl text-xs font-black disabled:opacity-60">{busy ? 'Guardando…' : saveLabel}</button>
          </div>
        </div>
      </form>
    </div>
  );
}
