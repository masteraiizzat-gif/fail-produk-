const { createGas } = require('./gas_mock');
const assert = require('assert');
const g = createGas(require('path').join(__dirname, '..', 'Code_gs_produk.txt'));
g.ctx.setup();
let r = g.get({ action: 'ping' }); assert.equal(r.app, 'produk');
r = g.post({ action: 'batch', changes: [
  { t: 'produk', id: 'P001', record: { id: 'P001', nama: 'Minyak', harga: 15, tolakKedai: 10, aktif: 'Ya' } },
  { t: 'jualan', id: 'J1', record: { id: 'J1', resit: 'R1', tarikh: '2026-12-10', produkId: 'P001', kuantiti: 2, harga: 15, jumlah: 30, kedai: 20, upah: 10 } },
  { t: 'closing', id: 'CL-2026-12-10', record: { id: 'CL-2026-12-10', tarikh: '2026-12-10', status: 'Draf', kiraan: { P001: 3 } } }
] });
assert(r.ok, r.error); assert.equal(r.saved, 3); assert.equal(r.tables.jualan[0].kuantiti, 2);
assert.equal(r.tables.closing[0].kiraan, '{"P001":3}');
// tiada PIN lagi: semua dibenarkan
r = g.post({ action: 'pin_set', newPin: '1234' }); assert(r.ok && r.hasPin);
r = g.post({ action: 'pin_check', pin: '9999' }); assert(!r.ok && /PIN salah/.test(r.error));
// tanpa PIN: produk ditolak, jualan baru diterima, edit jualan ditolak, hantar semula sama diterima
r = g.post({ action: 'batch', changes: [
  { t: 'produk', id: 'P001', record: { id: 'P001', nama: 'Minyak', harga: 99, tolakKedai: 10, aktif: 'Ya' } },
  { t: 'jualan', id: 'J2', record: { id: 'J2', resit: 'R2', tarikh: '2026-12-10', produkId: 'P001', kuantiti: 1, harga: 15, jumlah: 15, kedai: 10, upah: 5 } },
  { t: 'jualan', id: 'J1', record: { id: 'J1', resit: 'R1', tarikh: '2026-12-10', produkId: 'P001', kuantiti: 5, harga: 15, jumlah: 75, kedai: 50, upah: 25 } },
  { t: 'closing', id: 'CL-2026-12-10', record: { id: 'CL-2026-12-10', tarikh: '2026-12-10', status: 'Selesai', kiraan: { P001: 3 } } }
] });
assert(r.ok, r.error);
assert.deepEqual(r.rejected.map(x => x.t + ':' + x.id).sort(), ['jualan:J1', 'produk:P001']);
assert.equal(r.tables.produk[0].harga, 15); assert.equal(r.tables.jualan.find(x => x.id === 'J1').kuantiti, 2);
assert.equal(r.tables.jualan.length, 2); assert.equal(r.tables.closing[0].status, 'Selesai');
r = g.post({ action: 'batch', changes: [{ t: 'jualan', id: 'J2', record: { id: 'J2', resit: 'R2', tarikh: '2026-12-10', produkId: 'P001', kuantiti: 1, harga: 15, jumlah: 15, kedai: 10, upah: 5, updatedAt: 'x' } }] });
assert.equal(r.rejected.length, 0, 'hantar semula rekod sama tidak perlu PIN');
// closing Selesai: ubah perlu PIN; padam jualan perlu PIN
r = g.post({ action: 'batch', changes: [{ t: 'closing', id: 'CL-2026-12-10', record: { id: 'CL-2026-12-10', status: 'Draf' } }, { t: 'jualan', id: 'J2', record: null }] });
assert.equal(r.rejected.length, 2);
// dengan PIN
r = g.post({ action: 'batch', pin: '1234', changes: [{ t: 'jualan', id: 'J2', record: null }, { t: 'produk', id: 'P001', record: { id: 'P001', harga: 16 } }] });
assert.equal(r.rejected.length, 0); assert.equal(r.tables.jualan.length, 1); assert.deepEqual(r.deleted.jualan, ['J2']);
assert.equal(r.tables.produk[0].harga, 16); assert.equal(r.tables.produk[0].nama, 'Minyak');
assert.equal(g.rows('Arkib'), 1);
// padam & simpan semula dalam batch sama
r = g.post({ action: 'batch', pin: '1234', changes: [{ t: 'stok', id: 'S1', record: { id: 'S1', jenis: 'Stok Awal', kuantiti: 5 } }] });
r = g.post({ action: 'batch', pin: '1234', changes: [{ t: 'stok', id: 'S1', record: null }, { t: 'stok', id: 'S1', record: { id: 'S1', jenis: 'Stok Awal', kuantiti: 7 } }] });
assert.equal(r.tables.stok.length, 1); assert.equal(r.tables.stok[0].kuantiti, 7);
// tolakKedai kosong kekal kosong
r = g.post({ action: 'batch', pin: '1234', changes: [{ t: 'produk', id: 'P002', record: { id: 'P002', nama: 'Flexi', harga: 40, tolakKedai: '' } }] });
assert.strictEqual(r.tables.produk.find(p => p.id === 'P002').tolakKedai, '');
// sync GET
r = g.get({ action: 'sync' }); assert(r.ok && r.hasPin && r.tables.produk.length === 2);
console.log('GAS UNIT TESTS PASSED; Log rows:', g.rows('Log'));
