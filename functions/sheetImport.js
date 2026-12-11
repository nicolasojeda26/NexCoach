// Importa una planilla de Google Sheets compartida "con el enlace" (vista htmlview).
// Lógica pura: recibe el HTML y devuelve pestañas con celdas (texto, link, colores, negrita, combinadas).

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ', apos: "'" };
function decode(s) {
  return String(s || '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&(amp|lt|gt|quot|#39|nbsp|apos);/g, (_, k) => ENTITIES[k]);
}

// Google envuelve los links: https://www.google.com/url?q=REAL&sa=...
function unwrapLink(href) {
  const h = decode(href);
  const m = h.match(/^https?:\/\/(?:www\.)?google\.com\/url\?q=([^&]+)/);
  if (m) {
    try { return decodeURIComponent(m[1]); } catch { return m[1]; }
  }
  return h;
}

function extractId(url) {
  const m = String(url || '').match(/\/spreadsheets\/(?:u\/\d+\/)?d\/([a-zA-Z0-9_-]{20,})/);
  return m ? m[1] : null;
}

// Pestañas: items.push({name: "DATOS", ... gid: "892824414"
function parseTabs(mainHtml) {
  const out = [];
  const re = /items\.push\(\{name:\s*"((?:[^"\\]|\\.)*)",[^}]*?gid:\s*"(-?\d+)"/g;
  let m;
  while ((m = re.exec(mainHtml))) {
    const name = JSON.parse(`"${m[1]}"`).trim();
    if (!out.some(t => t.gid === m[2])) out.push({ name, gid: m[2] });
  }
  return out;
}

function parseDocTitle(mainHtml) {
  const m = mainHtml.match(/<title>([^<]*)<\/title>/);
  return m ? decode(m[1]).replace(/\s*-\s*Google (Drive|Sheets|Hojas de cálculo)\s*$/i, '').trim() : '';
}

function parseStyles(html) {
  const styles = {};
  const re = /\.ritz \.waffle \.(s\d+)\{([^}]*)\}/g;
  let m;
  while ((m = re.exec(html))) {
    const css = m[2];
    const get = (prop) => { const x = css.match(new RegExp(`(?:^|;)${prop}:([^;]+)`)); return x ? x[1].trim() : null; };
    const st = {};
    const bg = get('background-color');
    if (bg && !/^#?f{6}$|^#fff$|transparent|white/i.test(bg.replace('#', '#'))) st.bg = bg.toLowerCase();
    const color = get('color');
    if (color && !/^#0{6}$|^#000$|black/i.test(color)) st.color = color.toLowerCase();
    if (/font-weight:bold/.test(css)) st.bold = true;
    if (/font-style:italic/.test(css)) st.italic = true;
    const align = get('text-align');
    if (align === 'center' || align === 'right') st.align = align;
    const size = get('font-size');
    if (size && parseInt(size, 10) >= 14) st.big = true;
    styles[m[1]] = st;
  }
  return styles;
}

const COLOR_WHITE = /^#?(f{6}|fff)$/i;

// Convierte la tabla de una pestaña en { cols: [{ width }], rows: [[cell|null]] }.
function parseSheetTable(html, { maxRows = 400, maxCols = 52 } = {}) {
  const styles = parseStyles(html);
  const tableStart = html.indexOf('<table');
  const tableEnd = html.indexOf('</table>', tableStart);
  if (tableStart < 0) return { cols: [], rows: [] };
  const table = html.slice(tableStart, tableEnd);
  const widths = [];
  const thead = table.match(/<thead>([\s\S]*?)<\/thead>/);
  if (thead) {
    const re = /<th id="[^"]*C(\d+)"[^>]*style="width:\s*(\d+)px/g;
    let m;
    while ((m = re.exec(thead[1]))) widths[Number(m[1])] = Number(m[2]);
  }
  const rows = [];
  const occupied = []; // celdas tapadas por un rowspan de arriba
  const trRe = /<tr[^>]*>([\s\S]*?)<\/tr>/g;
  let tr;
  while ((tr = trRe.exec(table)) && rows.length < maxRows) {
    const body = tr[1];
    if (!/<th id="[^"]*R\d+"/.test(body)) continue; // filas de congelado / encabezado
    const rowIdx = rows.length;
    const row = [];
    let col = 0;
    const tdRe = /<td([^>]*)>([\s\S]*?)<\/td>|<td([^>]*)\/>/g;
    let td;
    while ((td = tdRe.exec(body))) {
      while (occupied[rowIdx]?.[col]) { row[col] = null; col += 1; }
      const attrs = td[1] || td[3] || '';
      const inner = td[2] || '';
      const cls = (attrs.match(/class="([^"]*)"/) || [])[1] || '';
      if (/freezebar-cell/.test(cls)) continue;
      const span = Number((attrs.match(/colspan="(\d+)"/) || [])[1] || 1);
      const rspan = Number((attrs.match(/rowspan="(\d+)"/) || [])[1] || 1);
      const st = {};
      cls.split(/\s+/).forEach(c => Object.assign(st, styles[c] || {}));
      const linkM = inner.match(/<a[^>]*href="([^"]+)"/);
      const text = decode(inner.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).replace(/[ \t]+\n/g, '\n').trim();
      const cell = {};
      if (text) cell.v = text;
      if (linkM) cell.link = unwrapLink(linkM[1]);
      if (st.bold) cell.bold = true;
      if (st.italic) cell.italic = true;
      if (st.bg && !COLOR_WHITE.test(st.bg)) cell.bg = st.bg;
      if (st.color) cell.color = st.color;
      if (st.align) cell.align = st.align;
      if (st.big) cell.big = true;
      if (span > 1) cell.span = span;
      if (rspan > 1) cell.rspan = rspan;
      row[col] = Object.keys(cell).length ? cell : null;
      for (let r = 0; r < rspan; r++) {
        for (let c = 0; c < span; c++) {
          if (r === 0 && c === 0) continue;
          occupied[rowIdx + r] = occupied[rowIdx + r] || [];
          occupied[rowIdx + r][col + c] = true;
        }
      }
      col += span;
    }
    rows.push(row.slice(0, maxCols));
  }
  // Recorta filas y columnas vacías al final (y columnas solo con bordes).
  const hasContent = (c) => c && (c.v || c.link || c.bg);
  while (rows.length && !rows[rows.length - 1].some(hasContent)) rows.pop();
  let lastCol = -1;
  rows.forEach(r => r.forEach((c, i) => { if (hasContent(c)) lastCol = Math.max(lastCol, i + (c.span || 1) - 1); }));
  const ncols = Math.min(maxCols, lastCol + 1);
  return {
    cols: Array.from({ length: ncols }, (_, i) => ({ width: Math.max(60, Math.min(420, widths[i] || 120)) })),
    rows: rows.map(r => Array.from({ length: ncols }, (_, i) => r[i] || null))
  };
}

module.exports = { extractId, parseTabs, parseDocTitle, parseSheetTable, unwrapLink, decode };
