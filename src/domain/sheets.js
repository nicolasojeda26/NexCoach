// Planillas libres (como Google Sheets) dentro de la app.
// Documento: { id, studentId, title, order, cols: [{ id, w }], rows: [{ id, cells: { [colId]: cell } }] }
// cell: { v, link, bold, italic, bg, color, align, span, rspan, input }  (input = lo completa el alumno)
// Lo que completa el alumno se guarda aparte: sheetEntries/{sheetId} { studentId, values: { "rowId:colId": texto } }
import { newId } from './model.js';

export const SHEET_TEMPLATE_OWNER = '__template__';
export const DEFAULT_COL_WIDTH = 160;
export const MAX_ROWS = 400;
export const MAX_COLS = 40;

export const FILL_COLORS = ['#356854', '#548135', '#a8d08d', '#c5e0b3', '#e2efd9', '#fff2cc', '#ffd966', '#fce5cd', '#f4cccc', '#cfe2f3', '#d9d2e9', '#f6f8f9', '#d9d9d9', '#000000'];
export const TEXT_COLORS = ['#1f2937', '#ffffff', '#0000ff', '#1155cc', '#cc0000', '#38761d', '#b45f06', '#7f6000', '#674ea7', '#666666'];

const colId = () => newId('c');
const rowId = () => newId('r');

export function blankGrid(ncols = 5, nrows = 20) {
  const cols = Array.from({ length: ncols }, () => ({ id: colId(), w: DEFAULT_COL_WIDTH }));
  const rows = Array.from({ length: nrows }, () => ({ id: rowId(), cells: {} }));
  return { cols, rows };
}

// Grilla [[cell|null]] + anchos → documento de planilla.
export function sheetFromGrid({ title, studentId, grid, widths = [] }) {
  const ncols = Math.min(MAX_COLS, Math.max(1, ...grid.map(r => r.length)));
  const cols = Array.from({ length: ncols }, (_, i) => ({ id: colId(), w: Math.max(60, Math.min(420, Number(widths[i]) || DEFAULT_COL_WIDTH)) }));
  const rows = grid.slice(0, MAX_ROWS).map(r => {
    const cells = {};
    cols.forEach((c, i) => { const cell = clean(r[i]); if (cell) cells[c.id] = cell; });
    return { id: rowId(), cells };
  });
  return { id: newId('sh'), studentId, title: (title || 'Planilla').slice(0, 60), cols, rows, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
}

// Quita campos vacíos (Firestore no guarda undefined).
export function clean(cell) {
  if (!cell) return null;
  const out = {};
  ['v', 'link', 'bg', 'color', 'align'].forEach(k => { if (cell[k]) out[k] = String(cell[k]); });
  ['bold', 'italic', 'input', 'big'].forEach(k => { if (cell[k]) out[k] = true; });
  if (Number(cell.span) > 1) out.span = Number(cell.span);
  if (Number(cell.rspan) > 1) out.rspan = Number(cell.rspan);
  return Object.keys(out).length ? out : null;
}

// Celdas tapadas por combinadas: Set("r:c" índices).
export function coveredCells(sheet) {
  const covered = new Set();
  sheet.rows.forEach((row, ri) => sheet.cols.forEach((col, ci) => {
    const c = row.cells[col.id];
    if (!c || (!c.span && !c.rspan)) return;
    for (let r = 0; r < (c.rspan || 1); r++) {
      for (let k = 0; k < (c.span || 1); k++) {
        if (r || k) covered.add(`${ri + r}:${ci + k}`);
      }
    }
  }));
  return covered;
}

export const isYouTube = (url) => /(?:youtube\.com|youtu\.be)\//i.test(url || '');
export function youTubeId(url) {
  const m = String(url || '').match(/(?:youtu\.be\/|shorts\/|embed\/|v=)([A-Za-z0-9_-]{6,})/);
  return m ? m[1] : null;
}

// Links pegados: quita el envoltorio de Google (google.com/url?q=...).
export function unwrapLink(href) {
  const m = String(href || '').match(/^https?:\/\/(?:www\.)?google\.com\/url\?q=([^&]+)/);
  if (m) { try { return decodeURIComponent(m[1]); } catch { return m[1]; } }
  return href;
}

export function normalizeLink(text) {
  const t = String(text || '').trim();
  if (!t) return '';
  if (/^https?:\/\//i.test(t)) return t;
  if (/^[\w.-]+\.[a-z]{2,}(\/|$)/i.test(t)) return `https://${t}`;
  return '';
}

const rgbToHex = (s) => {
  const m = String(s || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!m) return s;
  if (m[4] !== undefined && Number(m[4]) === 0) return null;
  return `#${[m[1], m[2], m[3]].map(n => Number(n).toString(16).padStart(2, '0')).join('')}`;
};
const isWhite = (c) => !c || /^#?(fff|ffffff)$/i.test(c) || c === 'transparent';
const isBlack = (c) => !c || /^#?(000|000000)$/i.test(c);

// Lo que se copia de Google Sheets / Excel viene como tabla HTML (con links y colores) o como texto con tabs.
export function parseClipboard({ html, text }) {
  if (html && /<table/i.test(html) && typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const table = doc.querySelector('table');
    if (table) {
      const grid = [];
      const occupied = [];
      [...table.querySelectorAll('tr')].forEach((tr, ri) => {
        const row = [];
        let ci = 0;
        [...tr.children].filter(el => /^(TD|TH)$/.test(el.tagName)).forEach(td => {
          while (occupied[ri]?.[ci]) { row[ci] = null; ci += 1; }
          const st = td.style || {};
          const a = td.querySelector('a[href]');
          const v = (td.innerText ?? td.textContent ?? '').replace(/\u00a0/g, ' ').trim();
          const bg = rgbToHex(st.backgroundColor);
          const color = rgbToHex(st.color);
          const weight = st.fontWeight || (td.querySelector('b,strong') ? 'bold' : '');
          const cell = {
            v,
            link: a ? unwrapLink(a.getAttribute('href')) : '',
            bold: weight === 'bold' || Number(weight) >= 600,
            italic: st.fontStyle === 'italic' || Boolean(td.querySelector('i,em')),
            bg: isWhite(bg) ? '' : bg,
            color: isBlack(color) ? '' : color,
            align: ['center', 'right'].includes(st.textAlign) ? st.textAlign : '',
            span: Number(td.getAttribute('colspan')) || 1,
            rspan: Number(td.getAttribute('rowspan')) || 1
          };
          row[ci] = clean(cell);
          for (let r = 0; r < cell.rspan; r++) for (let k = 0; k < cell.span; k++) {
            if (r || k) { occupied[ri + r] = occupied[ri + r] || []; occupied[ri + r][ci + k] = true; }
          }
          ci += cell.span;
        });
        grid.push(row);
      });
      return grid;
    }
  }
  const t = String(text || '').replace(/\r/g, '').replace(/\n$/, '');
  if (!t) return [];
  return t.split('\n').map(line => line.split('\t').map(v => {
    const link = normalizeLink(v);
    return clean({ v: v.trim(), link });
  }));
}

// Modelos para empezar.
export function presetSheet(kind, studentId) {
  if (kind === 'routine') {
    const days = ['LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES'];
    const grid = [
      days.map(d => ({ v: `${d} (grupo muscular)`, bold: true, bg: '#356854', color: '#ffffff', align: 'center' })),
      days.map(() => ({ v: 'MOVILIDAD ARTICULAR', bold: true, color: '#0000ff', align: 'center' })),
      ...Array.from({ length: 4 }, () => days.map(() => ({ v: 'Ejercicio 3x12' }))),
      days.map(() => ({ v: 'X 3 SERIES', bold: true, italic: true, bg: '#f6f8f9', align: 'center' })),
      ...Array.from({ length: 4 }, () => days.map(() => ({ v: '' }))),
      days.map(() => ({ v: "DESCANSO ENTRE SERIES 1'30\"", bold: true, bg: '#fff2cc', align: 'center' })),
      [null, null, { v: 'VIDEOS EXPLICATIVOS', bold: true, bg: '#356854', color: '#ffffff', align: 'center' }, null, null],
      ...Array.from({ length: 4 }, () => days.map(() => ({ v: '' })))
    ];
    return sheetFromGrid({ title: 'Rutina semanal', studentId, grid, widths: days.map(() => 260) });
  }
  if (kind === 'log') {
    const days = ['LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO'];
    const grid = [
      [{ v: 'ANOTÁ CUÁNTO TIEMPO Y QUÉ NIVEL DE CANSANCIO (1 a 10) TE LLEVÓ EL ENTRENAMIENTO', bold: true, bg: '#fff2cc', align: 'center', span: 7 }],
      [{ v: 'SEMANA', bold: true, bg: '#548135', color: '#ffffff' }, ...days.map(d => ({ v: d, bold: true, bg: '#c5e0b3', align: 'center' }))],
    ];
    for (let i = 1; i <= 8; i++) {
      grid.push([{ v: `Semana ${i}: tiempo (min)`, bold: true }, ...days.map(() => ({ input: true, align: 'center' }))]);
      grid.push([{ v: `Semana ${i}: cansancio (1-10)`, italic: true, bg: '#f6f8f9' }, ...days.map(() => ({ input: true, align: 'center', bg: '#f6f8f9' }))]);
    }
    return sheetFromGrid({ title: 'Tiempo y cansancio', studentId, grid, widths: [190, ...days.map(() => 110)] });
  }
  const { cols, rows } = blankGrid(5, 20);
  return { id: newId('sh'), studentId, title: 'Planilla nueva', cols, rows, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
}

// Copia con IDs nuevos (para otro alumno o como plantilla).
export function cloneSheet(sheet, studentId, title) {
  return { ...JSON.parse(JSON.stringify(sheet)), id: newId('sh'), studentId, title: title || sheet.title, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
}
