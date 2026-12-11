const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const S = require('../sheetImport');

test('extrae el id de distintos formatos de link', () => {
  assert.strictEqual(S.extractId('https://docs.google.com/spreadsheets/u/0/d/1x1gimz6H2_p3lDMbkzNu-HDoe6zqe_Af808JNoXsef0/htmlview?pli=1'), '1x1gimz6H2_p3lDMbkzNu-HDoe6zqe_Af808JNoXsef0');
  assert.strictEqual(S.extractId('https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/edit#gid=0'), '1AbCdEfGhIjKlMnOpQrStUvWxYz012345');
  assert.strictEqual(S.extractId('https://youtube.com/x'), null);
});

test('pestañas y título', () => {
  const main = '<title>Rutina Ana - Google Drive</title><script>items.push({name: "DATOS", pageUrl: "x", gid: "11",initialSheet: true});items.push({name: "Octubre \\/ Nov", pageUrl: "y", gid: "0",initialSheet: false});</script>';
  assert.deepStrictEqual(S.parseTabs(main), [{ name: 'DATOS', gid: '11' }, { name: 'Octubre / Nov', gid: '0' }]);
  assert.strictEqual(S.parseDocTitle(main), 'Rutina Ana');
});

test('celdas: texto, links de YouTube, estilos, combinadas y recorte de vacías', () => {
  const t = S.parseSheetTable(fs.readFileSync(path.join(__dirname, 'fixtures/sheet.html'), 'utf8'));
  assert.strictEqual(t.rows.length, 3, 'la última fila vacía se recorta');
  assert.deepStrictEqual(t.cols.map(c => c.width), [300, 200, 100]);
  assert.deepStrictEqual(t.rows[0][0], { v: 'LUNES & MARTES', bold: true, bg: '#356854', color: '#ffffff', align: 'center', span: 2 });
  assert.strictEqual(t.rows[0][1], null, 'tapada por la combinada');
  assert.strictEqual(t.rows[0][2].v, 'X');
  assert.strictEqual(t.rows[1][0].link, 'https://www.youtube.com/shorts/abc123?feature=share');
  assert.strictEqual(t.rows[1][0].italic, true);
  assert.strictEqual(t.rows[1][1].v, 'Press\n12');
  assert.strictEqual(t.rows[1][1].rspan, 2);
  assert.strictEqual(t.rows[2][1], null, 'tapada por el rowspan');
  assert.strictEqual(t.rows[2][2].v, 'Fin');
});
