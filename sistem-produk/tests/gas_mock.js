// Simulasi minimum Google Apps Script untuk menguji Code_gs_produk.txt
const vm = require('vm'), fs = require('fs'), crypto = require('crypto');
function makeSheet(name) {
  const sh = { name, data: [], maxR: 1000, maxC: 26 };
  const lastRow = () => { for (let i = sh.data.length - 1; i >= 0; i--) if ((sh.data[i] || []).some(v => v !== '' && v != null)) return i + 1; return 0; };
  const lastCol = () => { let m = 0; sh.data.forEach(r => (r || []).forEach((v, j) => { if (v !== '' && v != null) m = Math.max(m, j + 1); })); return m; };
  const range = (r, c, nr = 1, nc = 1) => {
    const R = {
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const row = sh.data[r - 1 + i] || []; const v = row[c - 1 + j]; return v == null ? '' : v; })),
      setValues: vals => { if (vals.length !== nr || vals.some(x => x.length !== nc)) throw new Error('setValues dimension mismatch'); vals.forEach((row, i) => { sh.data[r - 1 + i] = sh.data[r - 1 + i] || []; row.forEach((v, j) => { sh.data[r - 1 + i][c - 1 + j] = v; }); }); return R; },
      clearContent: () => { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) if (sh.data[r - 1 + i]) sh.data[r - 1 + i][c - 1 + j] = ''; return R; },
      setNumberFormat: () => R, setNumberFormats: () => R, setFontWeight: () => R, setBackground: () => R, setFontColor: () => R
    };
    return R;
  };
  return Object.assign(sh, {
    getName: () => name, getLastRow: lastRow, getLastColumn: lastCol, getMaxRows: () => sh.maxR, getMaxColumns: () => sh.maxC,
    insertRowsAfter: (a, n) => { sh.maxR += n; }, insertColumnsAfter: (a, n) => { sh.maxC += n; }, getRange: range, setFrozenRows: () => {}
  });
}
function createGas(codePath) {
  const sheets = new Map();
  const props = new Map();
  const ss = {
    getSheetByName: n => sheets.get(n) || null, insertSheet: n => { const s = makeSheet(n); sheets.set(n, s); return s; },
    getSheets: () => [...sheets.values()], deleteSheet: s => sheets.delete(s.name), setSpreadsheetTimeZone: () => {}, getId: () => 'ID', getUrl: () => 'URL'
  };
  const ctx = {
    console, Logger: { log: () => {} },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, flush: () => {} },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props.has(k) ? props.get(k) : null, setProperty: (k, v) => props.set(k, v), deleteProperty: k => props.delete(k) }) },
    Utilities: { DigestAlgorithm: { SHA_256: 'sha256', MD5: 'md5' }, computeDigest: (a, s) => [...crypto.createHash(a).update(s, 'utf8').digest()].map(b => b > 127 ? b - 256 : b),
      formatDate: (d, tz, f) => f === 'yyyy-MM-dd' ? d.toISOString().slice(0, 10) : d.toISOString().slice(11, 16) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ text: s, setMimeType() { return this; } }) }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(codePath, 'utf8'), ctx);
  return {
    ctx, sheets,
    get: params => JSON.parse(ctx.doGet({ parameter: params }).text),
    post: body => JSON.parse(ctx.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } }).text),
    rows: name => { const s = sheets.get(name); return s ? s.getLastRow() - 1 : -1; }
  };
}
module.exports = { createGas };
