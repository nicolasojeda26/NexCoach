import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Table, Plus, Bold, Italic, AlignLeft, AlignCenter, AlignRight, PaintBucket, Baseline, Link2, PencilLine,
  TableCellsMerge, TableCellsSplit, Undo2, Redo2, Trash2, Copy, ArrowLeft, ArrowRight, Eye, Edit2,
  Loader2, X, Check, ClipboardPaste, Import, FileSpreadsheet, ExternalLink, Play, Minus, Rows3, Columns3, Save
} from 'lucide-react';
import {
  FILL_COLORS, TEXT_COLORS, DEFAULT_COL_WIDTH, MAX_COLS, MAX_ROWS, SHEET_TEMPLATE_OWNER,
  coveredCells, clean, isYouTube, youTubeId, normalizeLink, parseClipboard, presetSheet, sheetFromGrid, cloneSheet
} from '../domain/sheets';
import { newId } from '../domain/model';
import { openExternal } from '../platform/native';
import { useEscape } from '../hooks/useEscape';

const PAPER = { background: '#ffffff', color: '#1f2937' };
const GRID_LINE = '#e5e7eb';
const iconBtn = 'p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent';
const toolBtn = (on) => `p-1.5 rounded-lg border ${on ? 'bg-volt/15 border-volt/40 text-volt' : 'border-transparent text-slate-300 hover:bg-slate-800 hover:text-white'} disabled:opacity-30`;
const colName = (i) => { let s = ''; let n = i + 1; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
const snap = (s) => JSON.stringify({ title: s.title, cols: s.cols, rows: s.rows });

// ---------------------------------------------------------------- Grilla
function SheetGrid({ sheet, editable, sel, setSel, entries, canFill, onEntry, onOpenLink, gridRef, onKeyDown, onPaste, onDoubleClick }) {
  const covered = useMemo(() => coveredCells(sheet), [sheet]);
  return (
    <div ref={gridRef} tabIndex={editable ? 0 : -1} onKeyDown={onKeyDown} onPaste={onPaste} data-testid="sheet-grid"
      className="max-w-full overflow-auto rounded-xl border border-slate-700 max-h-[70vh] focus:outline-none focus:ring-2 focus:ring-volt/50"
      style={{ ...PAPER, WebkitOverflowScrolling: 'touch' }}>
      <table className="border-collapse text-[13px]" style={{ tableLayout: 'fixed', width: 'max-content' }}>
        <colgroup>
          {editable && <col style={{ width: 36 }} />}
          {sheet.cols.map(c => <col key={c.id} style={{ width: c.w || DEFAULT_COL_WIDTH }} />)}
        </colgroup>
        {editable && (
          <thead>
            <tr>
              <th style={{ background: '#f3f4f6', borderBottom: `1px solid ${GRID_LINE}`, position: 'sticky', top: 0, zIndex: 2 }} />
              {sheet.cols.map((c, ci) => (
                <th key={c.id} style={{ background: sel?.c === ci ? '#d1fae5' : '#f3f4f6', color: '#6b7280', fontWeight: 600, fontSize: 11, borderBottom: `1px solid ${GRID_LINE}`, borderRight: `1px solid ${GRID_LINE}`, position: 'sticky', top: 0, zIndex: 1, height: 22 }}>{colName(ci)}</th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {sheet.rows.map((row, ri) => (
            <tr key={row.id}>
              {editable && (
                <th style={{ background: sel?.r === ri ? '#d1fae5' : '#f3f4f6', color: '#6b7280', fontWeight: 600, fontSize: 11, borderRight: `1px solid ${GRID_LINE}`, borderBottom: `1px solid ${GRID_LINE}`, position: 'sticky', left: 0, zIndex: 1 }}>{ri + 1}</th>
              )}
              {sheet.cols.map((col, ci) => {
                if (covered.has(`${ri}:${ci}`)) return null;
                const cell = row.cells[col.id] || {};
                const isSel = editable && sel?.r === ri && sel?.c === ci;
                const key = `${row.id}:${col.id}`;
                const entry = entries?.[key] ?? '';
                const style = {
                  background: cell.bg || '#ffffff',
                  color: cell.color || '#1f2937',
                  fontWeight: cell.bold ? 700 : 400,
                  fontStyle: cell.italic ? 'italic' : 'normal',
                  textAlign: cell.align || 'left',
                  fontSize: cell.big ? 15 : 13,
                  border: `1px solid ${GRID_LINE}`,
                  padding: cell.input && !editable ? 2 : '4px 8px',
                  verticalAlign: 'middle',
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  height: 30,
                  outline: isSel ? '2px solid #10b981' : 'none',
                  outlineOffset: -2,
                  cursor: editable ? 'cell' : 'default'
                };
                let content = cell.v || '';
                if (cell.input) {
                  content = canFill ? (
                    <input value={entry} onChange={(e) => onEntry(key, e.target.value)} aria-label={`Completar ${colName(ci)}${ri + 1}`}
                      className="w-full h-full min-h-[26px] px-2 rounded-md text-[13px] focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      style={{ background: '#ecfdf5', color: '#065f46', textAlign: cell.align || 'left', border: '1px dashed #6ee7b7' }} />
                  ) : (
                    <span style={{ color: entry ? '#065f46' : '#9ca3af', fontStyle: entry ? 'normal' : 'italic' }}>{entry || (editable ? '✎ completa el alumno' : '')}</span>
                  );
                } else if (cell.link && !editable) {
                  content = (
                    <button type="button" onClick={() => onOpenLink(cell)} className="inline-flex items-center gap-1 underline underline-offset-2 text-left"
                      style={{ color: cell.color || '#1155cc', fontWeight: 'inherit', fontStyle: 'inherit' }} data-sheet-link={cell.link}>
                      {isYouTube(cell.link) && <Play className="w-3 h-3 shrink-0" style={{ fill: 'currentColor' }} aria-hidden="true" />}
                      {cell.v || cell.link}
                    </button>
                  );
                } else if (cell.link) {
                  content = <span style={{ textDecoration: 'underline', color: cell.color || '#1155cc' }}>{cell.v || cell.link}</span>;
                }
                return (
                  <td key={col.id} colSpan={cell.span || 1} rowSpan={cell.rspan || 1} style={style} data-cell={`${ri}:${ci}`}
                    onMouseDown={editable ? () => setSel({ r: ri, c: ci }) : undefined}
                    onDoubleClick={editable ? onDoubleClick : undefined}>
                    {content}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------- Paleta
function Palette({ colors, onPick, onClear, label }) {
  return (
    <div className="absolute z-30 mt-1 p-2 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl grid grid-cols-7 gap-1 w-[13.5rem]" role="menu" aria-label={label}>
      {colors.map(c => (
        <button key={c} type="button" onClick={() => onPick(c)} aria-label={c} title={c} className="w-6 h-6 rounded-md border border-slate-600" style={{ background: c }} />
      ))}
      <button type="button" onClick={onClear} className="col-span-7 mt-1 text-[11px] text-slate-300 hover:text-white">Sin color</button>
    </div>
  );
}

// ---------------------------------------------------------------- Nueva planilla / importar
function NewSheetDialog({ onClose, onCreate, templates, importGoogleSheet, studentId, notify }) {
  const [mode, setMode] = useState('menu');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [imported, setImported] = useState(null);
  const [pickTabs, setPickTabs] = useState({});
  const [pasted, setPasted] = useState(null);
  useEscape(true, onClose);

  const doImport = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await importGoogleSheet(url.trim());
      setImported(res);
      setPickTabs(Object.fromEntries(res.tabs.map((_, i) => [i, true])));
      setMode('pick');
    } catch (err) { notify(err.message, 'error'); }
    setBusy(false);
  };
  const confirmImport = () => {
    const docs = imported.tabs.filter((_, i) => pickTabs[i]).map(t => sheetFromGrid({ title: t.title, studentId, grid: t.rows, widths: t.cols.map(c => c.width) }));
    onCreate(docs, `${docs.length} ${docs.length === 1 ? 'pestaña importada' : 'pestañas importadas'}`);
  };
  const onPasteZone = (e) => {
    e.preventDefault();
    const grid = parseClipboard({ html: e.clipboardData.getData('text/html'), text: e.clipboardData.getData('text/plain') });
    if (!grid.length) { notify('No se encontraron celdas para pegar.', 'error'); return; }
    setPasted(grid);
  };

  const option = (icon, title, desc, onClick, testid) => (
    <button type="button" onClick={onClick} data-testid={testid}
      className="w-full flex items-start gap-3 p-3 rounded-2xl border border-slate-800 hover:border-volt/50 text-left bg-slate-950/50">
      <span className="p-2 rounded-xl bg-volt/10 text-volt shrink-0">{icon}</span>
      <span><strong className="block text-sm text-white">{title}</strong><span className="text-[11px] text-slate-400">{desc}</span></span>
    </button>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-3 bg-black/80 overflow-y-auto" role="dialog" aria-modal="true" aria-label="Nueva planilla">
      <div className="bg-slate-900 border border-slate-700 w-full max-w-lg rounded-2xl p-5 space-y-3 my-auto">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-black text-white">{mode === 'menu' ? 'Nueva planilla' : mode === 'google' ? 'Importar de Google Sheets' : mode === 'pick' ? 'Elegí las pestañas' : 'Pegar desde Sheets o Excel'}</h3>
          <button onClick={onClose} aria-label="Cerrar" className={iconBtn}><X className="w-4 h-4" /></button>
        </div>
        {mode === 'menu' && (
          <div className="space-y-2">
            {option(<Import className="w-4 h-4" />, 'Importar de Google Sheets', 'Pegá el link de la planilla y se trae todas las pestañas con colores y links.', () => setMode('google'), 'new-google')}
            {option(<ClipboardPaste className="w-4 h-4" />, 'Pegar celdas copiadas', 'Copiá un rango en Google Sheets o Excel y pegalo acá.', () => setMode('paste'), 'new-paste')}
            {option(<Table className="w-4 h-4" />, 'Rutina semanal', 'Columnas de lunes a viernes con bloques, series, descanso y videos.', () => onCreate([presetSheet('routine', studentId)], 'Planilla creada'), 'new-routine')}
            {option(<PencilLine className="w-4 h-4" />, 'Tiempo y cansancio', 'Cuadro que completa el alumno cada semana.', () => onCreate([presetSheet('log', studentId)], 'Planilla creada'), 'new-log')}
            {option(<FileSpreadsheet className="w-4 h-4" />, 'En blanco', '5 columnas y 20 filas para armar lo que quieras.', () => onCreate([presetSheet('blank', studentId)], 'Planilla creada'), 'new-blank')}
            {templates.length > 0 && (
              <div className="pt-2">
                <span className="text-[11px] font-bold text-slate-400 uppercase">Mis plantillas</span>
                <div className="mt-1 space-y-1.5">
                  {templates.map(t => (
                    <button key={t.id} type="button" onClick={() => onCreate([cloneSheet(t, studentId)], 'Planilla creada desde la plantilla')}
                      className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-slate-800 hover:border-volt/50 text-xs text-white">
                      <span>{t.title}</span><span className="text-slate-500">{t.rows.length} filas</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {mode === 'google' && (
          <form onSubmit={doImport} className="space-y-3">
            <p className="text-xs text-slate-400">En Google Sheets tocá <strong className="text-slate-200">Compartir → Cualquier persona con el enlace → Lector</strong>, copiá el link y pegalo acá.</p>
            <input value={url} onChange={(e) => setUrl(e.target.value)} required placeholder="https://docs.google.com/spreadsheets/d/…" aria-label="Link de la planilla"
              className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-sm focus:outline-none focus:border-volt" />
            <div className="flex justify-between gap-2">
              <button type="button" onClick={() => setMode('menu')} className="px-3 py-2 rounded-xl text-xs font-bold text-slate-300">Volver</button>
              <button type="submit" disabled={busy} className="btn-volt flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black disabled:opacity-60">
                {busy ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Import className="w-4 h-4" aria-hidden="true" />}{busy ? 'Leyendo la planilla…' : 'Importar'}
              </button>
            </div>
          </form>
        )}
        {mode === 'pick' && imported && (
          <div className="space-y-3">
            <p className="text-xs text-slate-400">"{imported.title}" tiene {imported.tabs.length} pestañas. Elegí cuáles traer:</p>
            <div className="space-y-1.5 max-h-72 overflow-y-auto">
              {imported.tabs.map((t, i) => (
                <label key={i} className="flex items-center gap-2 p-2 rounded-xl border border-slate-800 text-xs text-white">
                  <input type="checkbox" className="w-4 h-4 accent-emerald-500" checked={Boolean(pickTabs[i])} onChange={(e) => setPickTabs(p => ({ ...p, [i]: e.target.checked }))} />
                  <span className="flex-1">{t.title}</span><span className="text-slate-500">{t.rows.length} filas · {t.cols.length} col.</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end">
              <button onClick={confirmImport} disabled={!Object.values(pickTabs).some(Boolean)} className="btn-volt px-4 py-2 rounded-xl text-xs font-black disabled:opacity-40">Traer las pestañas</button>
            </div>
          </div>
        )}
        {mode === 'paste' && (
          <div className="space-y-3">
            <div tabIndex={0} onPaste={onPasteZone} data-testid="paste-zone"
              className="p-6 rounded-2xl border-2 border-dashed border-slate-700 text-center text-xs text-slate-400 focus:outline-none focus:border-volt">
              {pasted ? <span className="text-emerald-300 font-bold">✓ {pasted.length} filas listas para crear la planilla</span>
                : <>Tocá acá y pegá (<kbd className="px-1 rounded bg-slate-800">Ctrl</kbd>+<kbd className="px-1 rounded bg-slate-800">V</kbd>, o mantené apretado → Pegar en el celular)</>}
            </div>
            <div className="flex justify-between">
              <button type="button" onClick={() => setMode('menu')} className="px-3 py-2 rounded-xl text-xs font-bold text-slate-300">Volver</button>
              <button disabled={!pasted} onClick={() => onCreate([sheetFromGrid({ title: 'Planilla pegada', studentId, grid: pasted })], 'Planilla creada')} className="btn-volt px-4 py-2 rounded-xl text-xs font-black disabled:opacity-40">Crear planilla</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Pantalla
export default function SheetsView({ appState, currentRole, onSaveSheet, onDeleteSheet, onSaveEntries, importGoogleSheet, setSelectedVideo, notify }) {
  const isCoach = currentRole === 'coach';
  const student = appState.activeStudent;
  const sheets = appState.scoped.sheets || [];
  const templates = isCoach ? (appState.sheets || []).filter(s => s.studentId === SHEET_TEMPLATE_OWNER) : [];
  const [activeId, setActiveId] = useState(null);
  const active = sheets.find(s => s.id === activeId) || sheets[0] || null;
  const [editMode, setEditMode] = useState(isCoach);
  const [draft, setDraft] = useState(active);
  const [sel, setSel] = useState({ r: 0, c: 0 });
  const [popover, setPopover] = useState(null); // 'fill' | 'text' | 'link' | 'copy'
  const [linkText, setLinkText] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [saveState, setSaveState] = useState('saved');
  const [entryValues, setEntryValues] = useState({});
  const gridRef = useRef(null);
  const formulaRef = useRef(null);
  const undoRef = useRef([]);
  const redoRef = useRef([]);
  const saveTimer = useRef(null);
  const lastSaved = useRef(active ? snap(active) : '');
  const entryTimer = useRef(null);

  // Cambio de planilla: se carga su copia de trabajo.
  useEffect(() => {
    flush();
    setDraft(active);
    lastSaved.current = active ? snap(active) : '';
    undoRef.current = []; redoRef.current = [];
    setSel({ r: 0, c: 0 });
    setSaveState('saved');
  }, [active?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Cambios que llegan de otro dispositivo (si no hay cambios sin guardar).
  useEffect(() => {
    if (!active || !draft || active.id !== draft.id) return;
    if (saveState === 'saved' && snap(active) !== snap(draft)) { setDraft(active); lastSaved.current = snap(active); }
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  const entriesDoc = (appState.scoped.sheetEntries || []).find(e => e.sheetId === active?.id);
  useEffect(() => { setEntryValues(entriesDoc?.values || {}); }, [entriesDoc?.updatedAt, active?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const draftRef = useRef(draft);
  draftRef.current = draft;
  const saveRef = useRef(onSaveSheet);
  saveRef.current = onSaveSheet;
  // Guarda la copia de trabajo si cambió desde el último guardado.
  const flush = useCallback(() => {
    clearTimeout(saveTimer.current);
    const d = draftRef.current;
    if (d && snap(d) !== lastSaved.current) {
      lastSaved.current = snap(d);
      Promise.resolve(saveRef.current({ ...d, updatedAt: new Date().toISOString() })).then(() => setSaveState('saved'));
    } else {
      setSaveState('saved');
    }
  }, []);
  useEffect(() => () => flush(), []); // eslint-disable-line react-hooks/exhaustive-deps

  // Todo cambio pasa por acá: guarda para deshacer y programa el guardado automático.
  const change = (fn, { record = true } = {}) => {
    setDraft(d => {
      if (!d) return d;
      if (record) { undoRef.current = [...undoRef.current.slice(-49), snap(d)]; redoRef.current = []; }
      const next = fn(JSON.parse(JSON.stringify(d)));
      return next;
    });
    setSaveState('pending');
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, 800);
  };
  const restore = (from, to) => {
    if (!from.current.length || !draft) return;
    to.current = [...to.current, snap(draft)];
    const prev = JSON.parse(from.current[from.current.length - 1]);
    from.current = from.current.slice(0, -1);
    setDraft(d => ({ ...d, ...prev }));
    setSaveState('pending');
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, 800);
  };
  const undo = () => restore(undoRef, redoRef);
  const redo = () => restore(redoRef, undoRef);

  const sheet = draft && active && draft.id === active.id ? draft : active;
  const canEdit = isCoach && editMode && sheet;
  const selRow = sheet?.rows[sel.r];
  const selCol = sheet?.cols[sel.c];
  const selCell = (selRow && selCol && selRow.cells[selCol.id]) || {};

  const setCell = (patch, opts) => change(d => {
    const row = d.rows[sel.r]; const col = d.cols[sel.c];
    if (!row || !col) return d;
    const merged = clean({ ...(row.cells[col.id] || {}), ...patch });
    if (merged) row.cells[col.id] = merged; else delete row.cells[col.id];
    return d;
  }, opts);
  const toggle = (k) => setCell({ [k]: !selCell[k] });

  // Edición en la barra de contenido: un solo paso de "deshacer" por cada vez que se entra a editar.
  const editingSnap = useRef(false);
  const onFormula = (v) => { setCell({ v }, { record: !editingSnap.current }); editingSnap.current = true; };

  const move = (dr, dc) => {
    if (!sheet) return;
    setSel(s => ({ r: Math.max(0, Math.min(sheet.rows.length - 1, s.r + dr)), c: Math.max(0, Math.min(sheet.cols.length - 1, s.c + dc)) }));
  };

  const pasteGrid = (grid) => {
    if (!grid.length) return;
    change(d => {
      const needRows = sel.r + grid.length - d.rows.length;
      for (let i = 0; i < needRows && d.rows.length < MAX_ROWS; i++) d.rows.push({ id: newId('r'), cells: {} });
      const width = Math.max(...grid.map(r => r.length));
      const needCols = sel.c + width - d.cols.length;
      for (let i = 0; i < needCols && d.cols.length < MAX_COLS; i++) d.cols.push({ id: newId('c'), w: DEFAULT_COL_WIDTH });
      grid.forEach((r, i) => r.forEach((cell, j) => {
        const row = d.rows[sel.r + i]; const col = d.cols[sel.c + j];
        if (!row || !col) return;
        if (cell) row.cells[col.id] = cell; else delete row.cells[col.id];
      }));
      return d;
    });
    notify(`Pegadas ${grid.length} filas`);
  };
  const onGridPaste = (e) => {
    if (!canEdit) return;
    e.preventDefault();
    pasteGrid(parseClipboard({ html: e.clipboardData.getData('text/html'), text: e.clipboardData.getData('text/plain') }));
  };
  const onFormulaPaste = (e) => {
    const html = e.clipboardData.getData('text/html');
    const text = e.clipboardData.getData('text/plain');
    if (/<table/i.test(html) || /[\t\n]/.test(text.trim())) { e.preventDefault(); pasteGrid(parseClipboard({ html, text })); }
  };

  const onKeyDown = (e) => {
    if (!canEdit || e.target !== gridRef.current) return;
    const k = e.key;
    const mod = e.ctrlKey || e.metaKey;
    if (k === 'ArrowUp') { e.preventDefault(); move(-1, 0); } else if (k === 'ArrowDown') { e.preventDefault(); move(1, 0); } else if (k === 'ArrowLeft') { e.preventDefault(); move(0, -1); } else if (k === 'ArrowRight' || k === 'Tab') { e.preventDefault(); move(0, e.shiftKey ? -1 : 1); } else if (k === 'Enter') { e.preventDefault(); editingSnap.current = false; formulaRef.current?.focus(); } else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); setCell({ v: '' }); } else if (mod && k.toLowerCase() === 'b') { e.preventDefault(); toggle('bold'); } else if (mod && k.toLowerCase() === 'i') { e.preventDefault(); toggle('italic'); } else if (mod && k.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); } else if (mod && k.toLowerCase() === 'y') { e.preventDefault(); redo(); } else if (!mod && k.length === 1) {
      e.preventDefault();
      editingSnap.current = false;
      onFormula(k);
      setTimeout(() => { const el = formulaRef.current; if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 0);
    }
  };

  // Filas y columnas
  const insertRow = (after) => change(d => { if (d.rows.length < MAX_ROWS) d.rows.splice(sel.r + (after ? 1 : 0), 0, { id: newId('r'), cells: {} }); return d; });
  const deleteRow = () => { if (sheet.rows.length > 1) { change(d => { d.rows.splice(sel.r, 1); return d; }); setSel(s => ({ ...s, r: Math.max(0, Math.min(s.r, sheet.rows.length - 2)) })); } };
  const insertCol = (after) => change(d => { if (d.cols.length < MAX_COLS) d.cols.splice(sel.c + (after ? 1 : 0), 0, { id: newId('c'), w: DEFAULT_COL_WIDTH }); return d; });
  const deleteCol = () => {
    if (sheet.cols.length <= 1) return;
    change(d => { const [c] = d.cols.splice(sel.c, 1); d.rows.forEach(r => { delete r.cells[c.id]; }); return d; });
    setSel(s => ({ ...s, c: Math.max(0, Math.min(s.c, sheet.cols.length - 2)) }));
  };
  const width = (delta) => change(d => { const c = d.cols[sel.c]; if (c) c.w = Math.max(60, Math.min(480, (c.w || DEFAULT_COL_WIDTH) + delta)); return d; });
  const mergeRight = () => change(d => {
    const row = d.rows[sel.r]; const col = d.cols[sel.c];
    const span = (row.cells[col.id]?.span || 1) + 1;
    if (sel.c + span > d.cols.length) return d;
    const covered = d.cols[sel.c + span - 1];
    for (let r = 0; r < (row.cells[col.id]?.rspan || 1); r++) delete d.rows[sel.r + r]?.cells[covered.id];
    row.cells[col.id] = clean({ ...(row.cells[col.id] || {}), span });
    return d;
  });
  const mergeDown = () => change(d => {
    const row = d.rows[sel.r]; const col = d.cols[sel.c];
    const rspan = (row.cells[col.id]?.rspan || 1) + 1;
    if (sel.r + rspan > d.rows.length) return d;
    for (let k = 0; k < (row.cells[col.id]?.span || 1); k++) delete d.rows[sel.r + rspan - 1].cells[d.cols[sel.c + k]?.id];
    row.cells[col.id] = clean({ ...(row.cells[col.id] || {}), rspan });
    return d;
  });
  const unmerge = () => setCell({ span: 1, rspan: 1 });

  // Pestañas
  const createSheets = async (docs, msg) => {
    const base = sheets.reduce((m, s) => Math.max(m, s.order ?? 0), 0);
    for (let i = 0; i < docs.length; i++) await onSaveSheet({ ...docs[i], studentId: student.id, order: base + 1 + i });
    setShowNew(false);
    setActiveId(docs[0].id);
    setEditMode(true);
    notify(msg);
  };
  const rename = () => {
    const t = window.prompt('Nombre de la pestaña', sheet.title);
    if (t && t.trim()) change(d => ({ ...d, title: t.trim().slice(0, 60) }));
  };
  const moveTab = (dir) => {
    const idx = sheets.findIndex(s => s.id === sheet.id);
    const other = sheets[idx + dir];
    if (!other) return;
    flush();
    const a = sheet.order ?? idx; const b = other.order ?? idx + dir;
    onSaveSheet({ ...draft, order: b === a ? a + dir : b });
    onSaveSheet({ ...other, order: a });
    lastSaved.current = snap(draft);
  };
  const duplicate = async () => { flush(); await createSheets([cloneSheet(draft, student.id, `${draft.title} (copia)`)], 'Pestaña duplicada'); };
  const saveAsTemplate = async () => { flush(); await onSaveSheet({ ...cloneSheet(draft, SHEET_TEMPLATE_OWNER), order: 0 }); notify('Guardada como plantilla: la podés usar con cualquier alumno'); };
  const copyTo = async (sid) => {
    flush();
    const others = (appState.sheets || []).filter(s => s.studentId === sid);
    const order = others.reduce((m, s) => Math.max(m, s.order ?? 0), 0) + 1;
    await onSaveSheet({ ...cloneSheet(draft, sid), order });
    setPopover(null);
    notify(`Copiada a ${appState.students.find(s => s.id === sid)?.name}`);
  };
  const remove = async () => {
    if (!window.confirm(`¿Borrar la pestaña "${sheet.title}"? No se puede deshacer.`)) return;
    clearTimeout(saveTimer.current);
    lastSaved.current = snap(sheet);
    await onDeleteSheet(sheet.id);
    setActiveId(null);
  };

  // Lo que completa el alumno
  const onEntry = (key, value) => {
    setEntryValues(v => {
      const next = { ...v, [key]: value.slice(0, 200) };
      clearTimeout(entryTimer.current);
      entryTimer.current = setTimeout(() => onSaveEntries({ id: sheet.id, sheetId: sheet.id, studentId: student.id, values: next, updatedAt: new Date().toISOString() }), 700);
      return next;
    });
  };

  const openLink = (cell) => {
    if (isYouTube(cell.link) && youTubeId(cell.link)) {
      setSelectedVideo({ id: `sheet-${youTubeId(cell.link)}`, name: cell.v || 'Video', url: cell.link, youtubeId: youTubeId(cell.link), source: 'youtube' });
    } else {
      openExternal(cell.link);
    }
  };

  if (!student) return <p className="text-sm text-slate-400">No hay alumnos cargados.</p>;

  return (
    <div className="space-y-4 animate-fadeIn pb-12 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
            <Table className="w-6 h-6 text-volt" aria-hidden="true" />{isCoach ? `Planillas de ${student.name}` : 'Mi planilla'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {isCoach ? 'Como una planilla de Google: escribí, poné colores, links a videos y celdas para que complete el alumno.' : 'Tu planilla de entrenamiento. Tocá los ejercicios subrayados para ver el video. Completá las celdas verdes.'}
          </p>
        </div>
        {isCoach && (
          <div className="flex gap-2">
            {sheet && (
              <button onClick={() => { flush(); setEditMode(m => !m); }} className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-700 text-xs font-bold text-slate-200" data-testid="toggle-edit">
                {editMode ? <><Eye className="w-3.5 h-3.5" aria-hidden="true" />Ver como alumno</> : <><Edit2 className="w-3.5 h-3.5" aria-hidden="true" />Editar</>}
              </button>
            )}
            <button onClick={() => setShowNew(true)} className="btn-volt flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black" data-testid="new-sheet">
              <Plus className="w-4 h-4" aria-hidden="true" />Nueva
            </button>
          </div>
        )}
      </div>

      {/* Pestañas */}
      {sheets.length > 0 && (
        <div className="flex gap-1 overflow-x-auto no-scrollbar border-b border-slate-800" role="tablist" aria-label="Pestañas">
          {sheets.map(s => (
            <button key={s.id} role="tab" aria-selected={s.id === sheet?.id} onClick={() => { flush(); setActiveId(s.id); }} data-sheet-tab={s.title}
              className={`px-3 py-2 text-xs font-bold whitespace-nowrap border-b-2 -mb-px ${s.id === sheet?.id ? 'border-volt text-white' : 'border-transparent text-slate-400 hover:text-white'}`}>
              {s.id === draft?.id ? draft.title : s.title}
            </button>
          ))}
        </div>
      )}

      {!sheet && (
        <div className="p-8 rounded-3xl border border-dashed border-slate-700 text-center space-y-3">
          <FileSpreadsheet className="w-8 h-8 text-slate-500 mx-auto" aria-hidden="true" />
          <p className="text-sm text-slate-300">{isCoach ? `${student.name} todavía no tiene planillas.` : 'Tu profe todavía no te cargó una planilla.'}</p>
          {isCoach && <button onClick={() => setShowNew(true)} className="btn-volt px-4 py-2 rounded-xl text-xs font-black">Crear o importar una planilla</button>}
        </div>
      )}

      {sheet && canEdit && (
        <div className="space-y-2 sticky top-16 z-20 bg-slate-950/95 backdrop-blur py-2 -mx-1 px-1 rounded-xl">
          {/* Barra de herramientas */}
          <div className="flex flex-wrap items-center gap-0.5 p-1 rounded-xl bg-slate-900 border border-slate-800" role="toolbar" aria-label="Formato">
            <button className={toolBtn(false)} onClick={undo} disabled={!undoRef.current.length} aria-label="Deshacer" title="Deshacer (Ctrl+Z)"><Undo2 className="w-4 h-4" /></button>
            <button className={toolBtn(false)} onClick={redo} disabled={!redoRef.current.length} aria-label="Rehacer" title="Rehacer"><Redo2 className="w-4 h-4" /></button>
            <span className="w-px h-5 bg-slate-700 mx-1" />
            <button className={toolBtn(selCell.bold)} onClick={() => toggle('bold')} aria-pressed={Boolean(selCell.bold)} aria-label="Negrita"><Bold className="w-4 h-4" /></button>
            <button className={toolBtn(selCell.italic)} onClick={() => toggle('italic')} aria-pressed={Boolean(selCell.italic)} aria-label="Cursiva"><Italic className="w-4 h-4" /></button>
            <div className="relative">
              <button className={toolBtn(popover === 'fill')} onClick={() => setPopover(p => (p === 'fill' ? null : 'fill'))} aria-label="Color de fondo" title="Color de fondo">
                <PaintBucket className="w-4 h-4" /><span className="block h-1 rounded-full -mt-0.5" style={{ background: selCell.bg || 'transparent' }} />
              </button>
              {popover === 'fill' && <Palette label="Color de fondo" colors={FILL_COLORS} onPick={(c) => { setCell({ bg: c }); setPopover(null); }} onClear={() => { setCell({ bg: '' }); setPopover(null); }} />}
            </div>
            <div className="relative">
              <button className={toolBtn(popover === 'text')} onClick={() => setPopover(p => (p === 'text' ? null : 'text'))} aria-label="Color del texto" title="Color del texto">
                <Baseline className="w-4 h-4" /><span className="block h-1 rounded-full -mt-0.5" style={{ background: selCell.color || 'transparent' }} />
              </button>
              {popover === 'text' && <Palette label="Color del texto" colors={TEXT_COLORS} onPick={(c) => { setCell({ color: c }); setPopover(null); }} onClear={() => { setCell({ color: '' }); setPopover(null); }} />}
            </div>
            <span className="w-px h-5 bg-slate-700 mx-1" />
            {[['left', AlignLeft, 'Alinear a la izquierda'], ['center', AlignCenter, 'Centrar'], ['right', AlignRight, 'Alinear a la derecha']].map(([a, Icon, l]) => (
              <button key={a} className={toolBtn((selCell.align || 'left') === a)} onClick={() => setCell({ align: a === 'left' ? '' : a })} aria-label={l}><Icon className="w-4 h-4" /></button>
            ))}
            <span className="w-px h-5 bg-slate-700 mx-1" />
            <div className="relative">
              <button className={toolBtn(Boolean(selCell.link) || popover === 'link')} onClick={() => { setLinkText(selCell.link || ''); setPopover(p => (p === 'link' ? null : 'link')); }} aria-label="Link" title="Agregar link (video, web…)">
                <Link2 className="w-4 h-4" />
              </button>
              {popover === 'link' && (
                <form className="absolute z-30 mt-1 p-2 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl w-[17rem] space-y-2" onSubmit={(e) => {
                  e.preventDefault();
                  const link = normalizeLink(linkText);
                  if (linkText.trim() && !link) { notify('El link tiene que empezar con https://', 'error'); return; }
                  setCell({ link }); setPopover(null);
                }}>
                  <input autoFocus value={linkText} onChange={(e) => setLinkText(e.target.value)} placeholder="https://youtube.com/shorts/…" aria-label="Dirección del link"
                    className="w-full px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800 text-white text-xs focus:outline-none focus:border-volt" />
                  <div className="flex justify-between gap-1">
                    {selCell.link ? <button type="button" onClick={() => { setCell({ link: '' }); setPopover(null); }} className="text-[11px] text-rose-300 font-bold">Quitar link</button> : <span />}
                    <div className="flex gap-1">
                      {selCell.link && <button type="button" onClick={() => openLink(selCell)} className="p-1.5 rounded-lg text-slate-300" aria-label="Abrir link"><ExternalLink className="w-3.5 h-3.5" /></button>}
                      <button type="submit" className="btn-volt px-3 py-1 rounded-lg text-[11px] font-black">Listo</button>
                    </div>
                  </div>
                </form>
              )}
            </div>
            <button className={toolBtn(selCell.input)} onClick={() => toggle('input')} aria-pressed={Boolean(selCell.input)} aria-label="Celda que completa el alumno" title="La completa el alumno">
              <PencilLine className="w-4 h-4" />
            </button>
            <span className="w-px h-5 bg-slate-700 mx-1" />
            <button className={toolBtn(false)} onClick={mergeRight} aria-label="Combinar con la celda de la derecha" title="Combinar →"><TableCellsMerge className="w-4 h-4" /></button>
            <button className={toolBtn(false)} onClick={mergeDown} aria-label="Combinar con la celda de abajo" title="Combinar ↓"><TableCellsMerge className="w-4 h-4 rotate-90" /></button>
            <button className={toolBtn(false)} onClick={unmerge} disabled={!selCell.span && !selCell.rspan} aria-label="Separar celdas" title="Separar"><TableCellsSplit className="w-4 h-4" /></button>
            <span className="w-px h-5 bg-slate-700 mx-1" />
            <button className={toolBtn(false)} onClick={() => insertRow(true)} aria-label="Insertar fila abajo" title="Fila abajo"><Rows3 className="w-4 h-4" /></button>
            <button className={toolBtn(false)} onClick={deleteRow} aria-label="Borrar fila" title="Borrar fila"><Rows3 className="w-4 h-4 text-rose-300" /></button>
            <button className={toolBtn(false)} onClick={() => insertCol(true)} aria-label="Insertar columna a la derecha" title="Columna a la derecha"><Columns3 className="w-4 h-4" /></button>
            <button className={toolBtn(false)} onClick={deleteCol} aria-label="Borrar columna" title="Borrar columna"><Columns3 className="w-4 h-4 text-rose-300" /></button>
            <button className={toolBtn(false)} onClick={() => width(-30)} aria-label="Columna más angosta" title="Más angosta"><Minus className="w-4 h-4" /></button>
            <button className={toolBtn(false)} onClick={() => width(30)} aria-label="Columna más ancha" title="Más ancha"><Plus className="w-4 h-4" /></button>
            <span className="ml-auto text-[10px] font-bold px-2 text-slate-400 flex items-center gap-1" aria-live="polite" data-testid="save-state">
              {saveState === 'saved' ? <><Check className="w-3 h-3 text-emerald-400" />Guardado</> : <><Save className="w-3 h-3" />Guardando…</>}
            </span>
          </div>
          {/* Barra de contenido */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono font-bold text-slate-400 w-10 text-center shrink-0">{colName(sel.c)}{sel.r + 1}</span>
            <textarea ref={formulaRef} rows={1} value={selCell.v || ''} onFocus={() => { editingSnap.current = false; }} onChange={(e) => onFormula(e.target.value)} onPaste={onFormulaPaste}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); move(1, 0); editingSnap.current = false; gridRef.current?.focus(); } if (e.key === 'Escape') gridRef.current?.focus(); }}
              placeholder={selCell.input ? 'Esta celda la completa el alumno' : 'Escribí el contenido de la celda (Shift+Enter para otra línea)'} aria-label="Contenido de la celda" data-testid="formula"
              className="flex-1 min-w-0 resize-none px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white text-sm focus:outline-none focus:border-volt" />
          </div>
        </div>
      )}

      {sheet && (
        <SheetGrid sheet={sheet} editable={Boolean(canEdit)} sel={sel} setSel={(s) => { setSel(s); setPopover(null); }}
          entries={entryValues} canFill={currentRole === 'student'} onEntry={onEntry} onOpenLink={openLink}
          gridRef={gridRef} onKeyDown={onKeyDown} onPaste={onGridPaste} onDoubleClick={() => { editingSnap.current = false; formulaRef.current?.focus(); }} />
      )}

      {sheet && canEdit && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button onClick={rename} className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700 text-slate-200 font-bold"><Edit2 className="w-3.5 h-3.5" aria-hidden="true" />Renombrar</button>
          <button onClick={() => moveTab(-1)} className={iconBtn} aria-label="Mover pestaña a la izquierda"><ArrowLeft className="w-4 h-4" /></button>
          <button onClick={() => moveTab(1)} className={iconBtn} aria-label="Mover pestaña a la derecha"><ArrowRight className="w-4 h-4" /></button>
          <button onClick={duplicate} className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700 text-slate-200 font-bold"><Copy className="w-3.5 h-3.5" aria-hidden="true" />Duplicar</button>
          <div className="relative">
            <button onClick={() => setPopover(p => (p === 'copy' ? null : 'copy'))} className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700 text-slate-200 font-bold">Copiar a otro alumno</button>
            {popover === 'copy' && (
              <div className="absolute z-30 bottom-full mb-1 p-1.5 rounded-xl bg-slate-900 border border-slate-700 shadow-2xl w-56 max-h-64 overflow-y-auto">
                {appState.students.filter(s => s.id !== student.id && s.status !== 'inactive').map(s => (
                  <button key={s.id} onClick={() => copyTo(s.id)} className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-white hover:bg-slate-800">{s.name}</button>
                ))}
              </div>
            )}
          </div>
          <button onClick={saveAsTemplate} className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-700 text-slate-200 font-bold">Guardar como plantilla</button>
          <button onClick={remove} className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-rose-300 font-bold ml-auto"><Trash2 className="w-3.5 h-3.5" aria-hidden="true" />Borrar pestaña</button>
        </div>
      )}
      {sheet && canEdit && (
        <p className="text-[11px] text-slate-500">Atajos: flechas para moverte, Enter para escribir, Supr para borrar, Ctrl+B negrita, Ctrl+Z deshacer. Podés pegar un rango copiado de Google Sheets o Excel con Ctrl+V.</p>
      )}

      {showNew && (
        <NewSheetDialog onClose={() => setShowNew(false)} onCreate={createSheets} templates={templates}
          importGoogleSheet={importGoogleSheet} studentId={student.id} notify={notify} />
      )}
    </div>
  );
}
