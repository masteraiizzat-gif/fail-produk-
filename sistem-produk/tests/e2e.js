const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const { createGas } = require('./gas_mock');
const DIR = path.join(__dirname, '..');
const API = 'https://script.google.com/macros/s/TEST/exec';
const gas = createGas(DIR + '/Code_gs_produk.txt'); gas.ctx.setup();
const SHOT = process.env.SHOT || path.join(__dirname, 'shots');
fs.mkdirSync(SHOT, { recursive: true });
const errors = [];
let fail = 0;
const ok = (c, m) => { if (c) console.log('  ✓ ' + m); else { fail++; console.log('  ✗ ' + m); } };

async function newPage(browser, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, ...opts });
  await ctx.route('http://psd.test/**', r => {
    const f = path.join(DIR, new URL(r.request().url()).pathname.replace(/^\/$/, '/index.html'));
    const type = f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.jpg') ? 'image/jpeg' : 'text/html';
    r.fulfill({ status: 200, contentType: type, body: fs.readFileSync(f) });
  });
  await ctx.route('https://fonts.googleapis.com/**', r => r.abort());
  await ctx.route(API + '**', r => {
    const req = r.request();
    const res = req.method() === 'POST' ? gas.post(req.postData()) : gas.get(Object.fromEntries(new URL(req.url()).searchParams));
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(res) });
  });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_FAILED/.test(m.text())) errors.push('console: ' + m.text()); });
  await page.goto('http://psd.test/');
  return page;
}
const txt = (p, s) => p.locator(s).innerText();
const tab = (p, v) => p.click(`.tab[data-view="${v}"]`);

(async () => {
  const browser = await chromium.launch();
  const A = await newPage(browser);
  console.log('1. Mula');
  ok(await A.locator('#tab-produk-count').innerText() === '43', '43 produk dimuatkan');
  ok(await A.locator('#onboarding li').count() === 5, 'Langkah mula dipaparkan');
  await A.screenshot({ path: SHOT + '/01_dashboard_kosong.png' });

  console.log('2. Tetapan: tambah penjual');
  await tab(A, 'tetapan');
  for (const n of ['Ali', 'Siti']) { await A.click('[data-add="penjual"]'); await A.locator('[data-list="penjual"] input[type=text]').last().fill(n); }
  await A.click('#t-save');
  ok((await A.evaluate(() => penjualAktif())).join() === 'Ali,Siti', 'Penjual disimpan');

  console.log('3. Stok Awal');
  await tab(A, 'stok');
  await A.click('[data-action="stok-awal"]');
  await A.fill('[data-q="P001"]', '20'); await A.fill('[data-q="P034"]', '5'); await A.fill('[data-q="P024"]', '10');
  await A.click('#mv-save');
  const st = await A.evaluate(() => { const m = stockMap(); return [m.get('P001').tutup, m.get('P034').tutup]; });
  ok(st[0] === 20 && st[1] === 5, 'Stok awal: Minyak Saraf 20, Madu 5');

  console.log('4. Jualan oleh Ali (Tunai)');
  await A.click('#btn-new-sale');
  await A.selectOption('#pos-penjual', 'Ali');
  await A.fill('#pos-q', 'saraf psd'); await A.waitForTimeout(200);
  await A.click('#pos-grid .pos-item >> nth=0'); await A.click('#pos-grid .pos-item >> nth=0'); await A.click('[data-inc="0"]');
  ok((await txt(A, '#pos-totals')).includes('RM 45.00'), 'Jumlah 3 × RM15 = RM45');
  await A.screenshot({ path: SHOT + '/02_jualan_baru.png' });
  await A.click('#pos-save');

  console.log('5. Jualan oleh Siti (QR): Madu + Flexi Roll');
  await A.click('#btn-new-sale');
  await A.selectOption('#pos-penjual', 'Siti');
  await A.click('#pos-pay .chip[data-k="QR / DuitNow"]');
  await A.fill('#pos-q', 'madu'); await A.waitForTimeout(200); await A.press('#pos-q', 'Enter');
  await A.fill('#pos-q', 'roll) 10ml'); await A.waitForTimeout(200); await A.press('#pos-q', 'Enter');
  const tot2 = await txt(A, '#pos-totals');
  ok(tot2.includes('RM 102.00') && tot2.includes('RM 82.00') && tot2.includes('RM 20.00'), 'Jumlah 102, kedai 82, upah 20');
  await A.click('#pos-save');
  const sales = await A.evaluate(() => sumSales(T('jualan')));
  ok(sales.jumlah === 147 && sales.kedai === 112 && sales.upah === 35 && sales.transaksi === 2, `Jumlah semua: ${JSON.stringify(sales)}`);

  console.log('6. Stok Keluar: Rosak 1');
  await tab(A, 'stok');
  await A.click('[data-action="stok-keluar"]');
  await A.selectOption('#mv-jenis', 'Rosak'); await A.fill('[data-q="P001"]', '1'); await A.fill('#mv-note', 'botol pecah');
  await A.click('#mv-save');
  ok(await A.evaluate(() => stockMap().get('P001').tutup) === 16, 'Minyak Saraf = 20 - 3 - 1 = 16');
  await A.screenshot({ path: SHOT + '/03_stok.png', fullPage: false });

  console.log('7. Closing');
  await tab(A, 'closing');
  await A.fill('#c-float', '100'); await A.fill('#c-belanja', '10'); await A.fill('#c-tunai', '135'); await A.fill('#c-qr', '102');
  const cash = await txt(A, '#c-cash-result');
  ok(cash.includes('RM 135.00') && (cash.match(/SEIMBANG/g) || []).length === 2, 'Tunai sepatutnya RM135, tunai & QR seimbang');
  await A.fill('[data-count="P001"]', '15'); await A.fill('[data-count="P034"]', '4');
  ok((await A.locator('tr[data-cl="P001"] [data-beza]').innerText()).includes('KURANG 1'), 'Minyak Saraf KURANG 1');
  ok((await A.locator('tr[data-cl="P034"] [data-beza]').innerText()).includes('Sama'), 'Madu Sama');
  await A.selectOption('#c-oleh', 'Siti');
  await A.screenshot({ path: SHOT + '/04_closing.png', fullPage: true });
  await A.click('#c-finish');
  await A.click('#cf-ok');
  ok(await A.evaluate(() => stockMap().get('P001').tutup) === 15, 'Selepas selaras: Minyak Saraf = 15');
  ok((await txt(A, '#c-status')) === 'Selesai', 'Status closing Selesai');
  ok(await A.evaluate(() => closingRecord(today()).bezaTunai) === 0, 'Beza tunai 0 disimpan');

  console.log('8. Penjual & Upah');
  await tab(A, 'penjual');
  const ptab = await txt(A, '#p-table');
  ok(/Ali[\s\S]*45\.00[\s\S]*15\.00/.test(ptab) && /Siti[\s\S]*102\.00[\s\S]*20\.00/.test(ptab), 'Ali RM45 upah RM15; Siti RM102 upah RM20');
  await A.click('[data-penjual="Siti"] >> nth=0');
  await A.screenshot({ path: SHOT + '/05_penjual.png', fullPage: true });

  console.log('9. Laporan & Dashboard');
  await tab(A, 'laporan');
  ok((await txt(A, '#l-stats')).includes('RM 147.00'), 'Laporan bulan: RM147');
  await A.screenshot({ path: SHOT + '/06_laporan.png', fullPage: true });
  await tab(A, 'dashboard');
  await A.screenshot({ path: SHOT + '/07_dashboard.png', fullPage: true });

  console.log('10. PIN tempatan & padam jualan');
  await tab(A, 'tetapan');
  await A.fill('#t-pin-new', '1234'); await A.click('#t-pin-save');
  await A.evaluate(() => lockAdmin());
  await tab(A, 'jualan');
  const resitAli = await A.evaluate(() => T('jualan').find(r => r.penjual === 'Ali').resit);
  await A.click(`[data-del-sale="${resitAli}"]`); await A.click('#cf-ok');
  await A.fill('#pin-in', '0000'); await A.click('#pin-ok'); await A.waitForTimeout(200);
  ok(await A.locator('#pin-err').isVisible(), 'PIN salah ditolak');
  await A.fill('#pin-in', '1234'); await A.click('#pin-ok'); await A.waitForTimeout(200);
  ok(await A.evaluate(r => T('jualan').filter(x => x.resit === r).length, resitAli) === 0, 'Jualan Ali dipadam dengan PIN betul');
  ok(await A.evaluate(() => stockMap().get('P001').tutup) === 18, 'Stok dikembalikan (15 + 3 = 18)');

  console.log('11. Sambung database (peranti A)');
  await tab(A, 'tetapan');
  await A.fill('#t-api', API); await A.click('#t-api-save'); await A.waitForTimeout(1500);
  ok(gas.rows('Produk') === 43 && gas.rows('Jualan') === 2 && gas.rows('Closing') === 1 && gas.rows('Stok') === 5, `Data dihantar ke Google Sheet: produk ${gas.rows('Produk')}, jualan ${gas.rows('Jualan')}, stok ${gas.rows('Stok')}, closing ${gas.rows('Closing')}`);
  ok(gas.rows('Arkib') === 0, 'Jualan yang dipadam semasa luar talian tidak dihantar');
  ok((await txt(A, '#sync-text')) === 'Database Aktif', 'Status: Database Aktif');
  await A.fill('#t-pin-new', '5678'); await A.click('#t-pin-save'); await A.waitForTimeout(300);
  await A.evaluate(() => lockAdmin());

  console.log('12. Peranti B (telefon pengurus)');
  const B = await newPage(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await B.evaluate(api => { S.apiUrl = api; saveState(); }, API);
  await B.reload(); await B.waitForTimeout(1500);
  ok(await B.evaluate(() => sumSales(T('jualan')).jumlah) === 102, 'Peranti B nampak jualan yang sama (RM102)');
  ok(await B.evaluate(() => stockMap().get('P001').tutup) === 18, 'Peranti B: stok Minyak Saraf 18');
  await B.screenshot({ path: SHOT + '/08_telefon_dashboard.png' });
  // B edit harga produk -> perlu PIN server
  await tab(B, 'produk');
  await B.click('[data-edit-produk="P025"]');
  ok(await B.locator('#pin-in').isVisible(), 'Edit produk minta PIN');
  await B.fill('#pin-in', '5678'); await B.click('#pin-ok'); await B.waitForTimeout(300);
  await B.fill('#f-tolak', '0'); await B.click('#f-save'); await B.waitForTimeout(1800);
  ok(gas.sheets.get('Produk').data.find(r => r[0] === 'P025')[5] === 0, 'Tolak kedai Flexi 80ML = 0 disimpan di Google Sheet');
  // B buat jualan; A sync dan nampak
  await B.click('#fab-new-sale'); await B.selectOption('#pos-penjual', 'Ali');
  await B.fill('#pos-q', 'yeo'); await B.waitForTimeout(200); await B.press('#pos-q', 'Enter');
  await B.screenshot({ path: SHOT + '/09_telefon_jualan.png' });
  await B.click('#pos-save'); await B.waitForTimeout(1800);
  await A.evaluate(() => syncNow()); await A.waitForTimeout(500);
  ok(await A.evaluate(() => sumSales(T('jualan')).jumlah) === 103.5, 'Peranti A nampak jualan dari B (RM103.50)');
  ok(await A.evaluate(() => byId('produk', 'P025').tolakKedai) === 0, 'Peranti A nampak harga baru');
  // A cuba padam tanpa PIN melalui server terus (tanpa UI) -> ditolak
  const rej = await A.evaluate(async () => { const r = await cloudRequest('', { action: 'batch', changes: [{ t: 'jualan', id: T('jualan')[0].id, record: null }] }); return r.rejected.length; });
  ok(rej === 1, 'Server tolak padam jualan tanpa PIN');

  console.log('13. Luar talian');
  await A.context().setOffline(true);
  await A.evaluate(() => { S.apiUrl = 'https://script.google.com/macros/s/OFFLINE/exec'; });
  await A.evaluate(() => commit([{ t: 'stok', id: 'S-OFF', record: { id: 'S-OFF', tarikh: today(), jenis: 'Stok Masuk', arah: 1, produkId: 'P002', produk: 'Roll', kuantiti: 4 } }]));
  await A.waitForTimeout(2000);
  ok((await txt(A, '#sync-text')).includes('belum sync'), 'Luar talian: perubahan disimpan & ditanda belum sync');
  await A.evaluate(api => { S.apiUrl = api; }, API);
  await A.context().setOffline(false);
  await A.evaluate(() => syncNow()); await A.waitForTimeout(500);
  ok(gas.sheets.get('Stok').data.some(r => r[0] === 'S-OFF'), 'Sambungan pulih: rekod dihantar');

  await browser.close();
  console.log('\nRalat console/page:', errors.length ? errors : 'tiada');
  console.log(fail ? `\n${fail} UJIAN GAGAL` : '\nSEMUA UJIAN LULUS');
  process.exit(fail || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
