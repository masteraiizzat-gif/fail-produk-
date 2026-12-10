/* =====================================================================
   SISTEM PRODUK PSD — Pak Su Den
   Stok · Jualan · Closing Harian · Upah Penjual
   Vanilla JavaScript (tiada library). Data disimpan dalam browser
   (localStorage) dan, jika disambung, ke Google Sheet melalui Apps Script.
   ===================================================================== */
'use strict';

const APP_VERSION = '1.0';
// URL database lalai untuk peranti baru (diisi oleh build.py). Kosong = mod tempatan.
const DEFAULT_API = '';
const DB_KEY = 'psdproduk_db_v1';
const TABLES = ['produk', 'jualan', 'stok', 'closing', 'tetapan'];
const PIN_SESSION_MS = 10 * 60 * 1000;

/* Jenis pergerakan stok. arah: +1 menambah stok, -1 mengurangkan stok. */
const JENIS_STOK = [
    { k: 'Stok Awal', arah: 1, grup: 'masuk' },
    { k: 'Stok Masuk', arah: 1, grup: 'masuk' },
    { k: 'Rosak', arah: -1, grup: 'keluar' },
    { k: 'Hilang', arah: -1, grup: 'keluar' },
    { k: 'Luput / Expired', arah: -1, grup: 'keluar' },
    { k: 'Guna untuk Rawatan', arah: -1, grup: 'keluar' },
    { k: 'Sampel / Percuma', arah: -1, grup: 'keluar' },
    { k: 'Pulang ke Pembekal', arah: -1, grup: 'keluar' },
    { k: 'Beza Kiraan (Kurang)', arah: -1, grup: 'keluar' },
    { k: 'Beza Kiraan (Lebih)', arah: 1, grup: 'tambah' },
    { k: 'Pembetulan (+)', arah: 1, grup: 'tambah' },
    { k: 'Pembetulan (-)', arah: -1, grup: 'keluar' }
];
const JENIS_KELUAR = JENIS_STOK.filter(j => j.arah < 0).map(j => j.k);

const DEFAULT_KATEGORI = ['Minyak, Herba & Aromaterapi', 'Jamu, Majun & Kapsul', 'Jus & Minuman Kesihatan',
    'Air Minuman', 'Merchandise', 'Produk Lain-lain'];
const DEFAULT_KAEDAH = ['Tunai', 'QR / DuitNow', 'Pindahan Bank', 'TNG eWallet', 'Kad Debit/Kredit'];
const KAEDAH_TUNAI = 'Tunai';
const KAEDAH_DIGITAL = ['QR / DuitNow', 'Pindahan Bank', 'TNG eWallet'];

/* Senarai Produk PSD (harga jual, tolak kedai = keuntungan kedai). null = belum ditetapkan. */
const SEED_PRODUK = [
    [0, 'Minyak Saraf PSD 60ML', 15, 10], [0, 'Roll Herba Sinus PSD 10ML', 7, 7],
    [0, 'Minyak Panas Serai Wangi 60ML', 20, 15], [0, 'Minyak Urutan Badan PSD 1 Liter', 50, 50],
    [0, 'Minyak Panas Buah Pala 60ML', 20, 15], [0, 'Minyak Angin Kayu Putih 60ML', 15, 10],
    [0, 'Roll Aromaterapi Minyak Cengkih PSD 10ML', 10, 7], [0, 'Minyak Lintah Gunung 30ML', 50, 30],
    [0, 'Minyak Panas Kayu Sepang 60ML', 20, 15], [0, 'Minyak Angin Jerangau Merah 60ML', 20, 15],
    [0, 'Minyak Habbatus Sauda 30ML', 10, 5], [0, 'Roll Minyak Migrain 10ML', 10, 8],
    [0, 'Minyak Lintah 60ML', 100, 80], [0, 'Minyak Kuda Putih 30ML', 15, 10],
    [0, 'Seri Semambu 15ML', 25, 15], [0, 'Roll Minyak Resdung 10ML', 10, 8],
    [0, 'Aroma Terapi Herbanika Hidu', 5, 5], [0, 'Minyak Luka Pak Long 30ML', 5, 5],
    [0, 'Roll Minyak Mak Su Saraf 10ML', 10, 8.5], [0, 'Minyak Daun Bidara Asli 30ML', 10, 5],
    [0, 'Ummi Aromaterapi Cengkih Putih 10ML', 10, 8], [0, 'PSD Roll Minyak Resdung 10ML', 10, 8],
    [0, 'Pak Ali Minyak Cengkih 30ML', 10, 5],
    [0, 'Flexi Oil Minyak Kelapa Dara (Roll) 10ML', 12, 2],
    [0, 'Flexi Oil Minyak Kelapa Dara Herba (Picit) 80ML', 40, null],
    [0, 'Flexi Oil Minyak Kelapa Dara Herba 200ML', 90, null],
    [0, 'Minyak Kelapa Dara Putih', 30, null],
    [1, 'Jamu Wanita Mak Ram', 50, 38], [1, 'Jamu Lelaki Mak Ram', 50, 38],
    [1, 'Majun Botol 60 Kapsul', 50, 40], [1, 'Majun 3 PCS', 2, 2],
    [2, 'Jus Apple Pak Su Den 500ML', 20, 15], [2, 'Jus Kunyit 250ML', 20, 15], [2, 'Madu Kelulut', 90, 80],
    [3, "Air Yeo's", 1.5, 1], [3, 'Air Milo Kotak', 2, 1.5], [3, 'Air Dutch Lady Kotak', 2, 1.5],
    [3, '100Plus Tin 325ML', 2.5, 2], [3, 'Mineral Spritzer 250ML', 1, 0.7],
    [4, 'Mug MTT (Kuning)', 20, 20], [4, 'Mug MTT (Biru)', 20, 20], [4, 'Mug MTT (Merah)', 20, 20],
    [5, 'Cincin Zakar', 15, 15]
];

/* =====================================================================
   1. UTILITI
   ===================================================================== */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const isBlank = v => v === undefined || v === null || String(v).trim() === '';
const num = v => { if (isBlank(v)) return 0; const n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : 0; };
const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const fmtRM = n => 'RM ' + round2(num(n)).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtN = n => { const v = round2(num(n)); return v.toLocaleString('en-MY', { maximumFractionDigits: 2 }); };
const fmtSigned = n => (num(n) > 0 ? '+' : '') + fmtN(n);
const pad2 = n => String(n).padStart(2, '0');
const dstr = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const today = () => dstr(new Date());
const nowTime = () => { const d = new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
const addDays = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return dstr(d); };
const parseD = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const monthStart = s => s.slice(0, 8) + '01';
const monthEnd = s => { const d = parseD(s); return dstr(new Date(d.getFullYear(), d.getMonth() + 1, 0)); };
const BULAN = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
const HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const fmtD = s => { if (!s) return '-'; const d = parseD(s); return pad2(d.getDate()) + ' ' + BULAN[d.getMonth()] + ' ' + d.getFullYear(); };
const fmtDLong = s => { const d = parseD(s); return HARI[d.getDay()] + ', ' + fmtD(s); };
const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nowISO = () => new Date().toISOString();

function debounce(fn, ms = 200) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

async function sha256(text) {
    if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 0; for (const c of text) h = (h * 31 + c.charCodeAt(0)) | 0; return 'x' + h; // fallback (file:// lama)
}

function toast(msg, type = '', ms = 3500) {
    const el = document.createElement('div');
    el.className = 'toast ' + type;
    el.textContent = msg;
    $('#toast-wrap').appendChild(el);
    setTimeout(() => el.remove(), ms);
}

function download(filename, text, mime = 'text/csv;charset=utf-8') {
    const blob = new Blob([mime.startsWith('text/csv') ? '﻿' + text : text], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const csvCell = v => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };

/* ---------- ikon SVG (garisan) ---------- */
const ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    sync: '<path d="M21 12a9 9 0 0 1-15.5 6.2M3 12A9 9 0 0 1 18.5 5.8"/><path d="M21 4v5h-5M3 20v-5h5"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    moon: '<path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    gauge: '<path d="M12 14l4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0z"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.5L22 7H6"/>',
    box: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8M12 13v8"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    users: '<circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    tag: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>', upload: '<path d="M12 21V9M7 14l5-5 5 5M4 3h16"/>',
    print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
    flag: '<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    receipt: '<path d="M5 2h14v20l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.8 7L3 21l2-5.6A8 8 0 1 1 21 12z"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>'
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
function paintIcons(root = document) { $$('[data-icon]', root).forEach(el => { if (!el.dataset.painted) { el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)); el.dataset.painted = '1'; } }); }

/* =====================================================================
   2. DATA (localStorage)
   ===================================================================== */
let S = null; // keadaan aplikasi

function emptyState() {
    return { tables: { produk: [], jualan: [], stok: [], closing: [], tetapan: [] }, pending: [], apiUrl: DEFAULT_API,
        lastSync: '', cloudHasPin: false, localPinHash: '', onboardHidden: false, lastPenjual: '' };
}

function seedState() {
    const st = emptyState();
    const t = nowISO();
    st.tables.produk = SEED_PRODUK.map(([k, nama, harga, tolak], i) => ({
        id: 'P' + String(i + 1).padStart(3, '0'), kod: 'P' + String(i + 1).padStart(3, '0'), nama,
        kategori: DEFAULT_KATEGORI[k], harga, tolakKedai: tolak === null ? '' : tolak, pemilik: '',
        stokMin: 5, aktif: 'Ya', sort: i + 1, catatan: tolak === null ? 'Tolak kedai belum ditetapkan' : '',
        createdAt: t, updatedAt: t
    }));
    st.tables.tetapan = [{ id: 'config', namaKedai: 'Pusat Rawatan Pak Su Den', penjual: [], kaedah: DEFAULT_KAEDAH.slice(),
        kategori: DEFAULT_KATEGORI.slice(), updatedAt: t }];
    return st;
}

function loadState() {
    try {
        const raw = localStorage.getItem(DB_KEY);
        if (raw) {
            const st = Object.assign(emptyState(), JSON.parse(raw));
            TABLES.forEach(t => { if (!Array.isArray(st.tables[t])) st.tables[t] = []; });
            return st;
        }
    } catch (e) {
        console.error(e);
        toast('Data browser tidak dapat dibaca. Sistem dimulakan semula dengan data asal.', 'error', 8000);
    }
    return seedState();
}

function saveState() {
    try { localStorage.setItem(DB_KEY, JSON.stringify(S)); }
    catch (e) { toast('Simpanan browser penuh / gagal. Sila muat turun sandaran di Tetapan.', 'error', 8000); }
}

const T = name => S.tables[name];
const byId = (name, id) => T(name).find(r => String(r.id) === String(id));

function parseList(v) {
    if (Array.isArray(v)) return v;
    if (isBlank(v)) return [];
    try { const x = JSON.parse(v); return Array.isArray(x) ? x : []; } catch (e) { return String(v).split(',').map(s => s.trim()).filter(Boolean); }
}
function config() {
    const c = byId('tetapan', 'config') || {};
    const penjual = parseList(c.penjual).map(p => typeof p === 'string' ? { nama: p, aktif: true } : { nama: p.nama, aktif: p.aktif !== false && p.aktif !== 'false' });
    return {
        namaKedai: c.namaKedai || 'Pusat Rawatan Pak Su Den',
        penjual,
        kaedah: parseList(c.kaedah).length ? parseList(c.kaedah) : DEFAULT_KAEDAH.slice(),
        kategori: parseList(c.kategori).length ? parseList(c.kategori) : DEFAULT_KATEGORI.slice()
    };
}
const penjualAktif = () => config().penjual.filter(p => p.aktif).map(p => p.nama);
const produkAktif = () => T('produk').filter(p => p.aktif !== 'Tidak').sort((a, b) => num(a.sort) - num(b.sort) || String(a.nama).localeCompare(b.nama));
const produkSorted = () => T('produk').slice().sort((a, b) => num(a.sort) - num(b.sort) || String(a.nama).localeCompare(b.nama));
const tolakSet = p => !isBlank(p.tolakKedai);

/* Rekod satu perubahan: simpan setempat + masuk baris gilir untuk database. */
function commit(changes) {
    const at = nowISO();
    changes.forEach(ch => {
        const list = T(ch.t);
        const i = list.findIndex(r => String(r.id) === String(ch.id));
        if (ch.record === null) { if (i >= 0) list.splice(i, 1); }
        else {
            ch.record.updatedAt = at;
            if (!ch.record.createdAt) ch.record.createdAt = i >= 0 ? (list[i].createdAt || at) : at;
            if (i >= 0) list[i] = ch.record; else list.push(ch.record);
        }
        S.pending = S.pending.filter(p => !(p.t === ch.t && String(p.id) === String(ch.id)));
        S.pending.push({ t: ch.t, id: String(ch.id), record: ch.record === null ? null : ch.record, at });
    });
    saveState();
    refresh();
    scheduleSync();
}

/* =====================================================================
   3. DATABASE CLOUD (Google Apps Script)
   ===================================================================== */
let syncBusy = null;
let syncTimer = null;
let cloudOk = false;

function setSync(state, text) {
    const pill = $('#sync-pill');
    pill.className = 'sync-pill ' + state;
    $('#sync-text').textContent = text;
    const n = S.pending.length;
    $('#net-banner').hidden = !(S.apiUrl && n && state !== 'busy');
    $('#net-banner').textContent = n ? `${n} perubahan belum dihantar ke database. Ia selamat dalam browser ini dan akan dihantar automatik.` : '';
    $('#foot-cloud').textContent = S.apiUrl ? ' & Google Sheet' : ' (mod tempatan)';
}

async function cloudRequest(params, body, timeoutMs = 30000) {
    const ctrl = new AbortController();
    const to = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
        const url = S.apiUrl + (params ? (S.apiUrl.includes('?') ? '&' : '?') + params : '');
        const opt = body ? { method: 'POST', body: JSON.stringify(body), signal: ctrl.signal } : { cache: 'no-store', signal: ctrl.signal };
        const res = await fetch(url, opt);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const json = await res.json();
        if (!json || json.ok !== true) throw new Error((json && json.error) || 'Jawapan database tidak sah.');
        return json;
    } finally { clearTimeout(to); }
}

function scheduleSync(ms = 1200) {
    if (!S.apiUrl) { updateSyncPill(); return; }
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => syncNow(), ms);
}

function updateSyncPill() {
    if (!S.apiUrl) setSync(S.pending.length ? '' : '', 'Mod Tempatan');
    else if (S.pending.length) setSync('warn', S.pending.length + ' belum sync');
    else setSync(cloudOk ? 'ok' : 'warn', cloudOk ? 'Database Aktif' : 'Belum sync');
}

function normalizeCloudRow(t, r) {
    const o = Object.assign({}, r);
    o.id = String(o.id);
    if (t === 'closing' && typeof o.kiraan === 'string') { try { o.kiraan = JSON.parse(o.kiraan || '{}'); } catch (e) { o.kiraan = {}; } }
    if (t === 'tetapan') { ['penjual', 'kaedah', 'kategori'].forEach(k => { o[k] = parseList(o[k]); }); }
    return o;
}

async function syncNow(silent = true) {
    if (!S.apiUrl) { updateSyncPill(); return; }
    if (syncBusy) return syncBusy;
    syncBusy = (async () => {
        setSync('busy', 'Menyegerak...');
        try {
            const state = await cloudRequest('action=sync');
            const cloud = state.tables || {};
            const deleted = state.deleted || {};
            // Rekod tempatan yang belum ada dalam database (cth. guna sistem sebelum sambung) — hantar sekali
            const sentKeys = new Set(S.pending.map(p => p.t + '|' + p.id));
            const heal = [];
            TABLES.forEach(t => {
                const ids = new Set((cloud[t] || []).map(r => String(r.id)));
                const del = new Set((deleted[t] || []).map(String));
                T(t).forEach(r => {
                    const id = String(r.id);
                    if (!ids.has(id) && !del.has(id) && !sentKeys.has(t + '|' + id)) heal.push({ t, id, record: r });
                });
            });
            const sent = S.pending.slice();
            let result = state;
            const changes = sent.map(p => ({ t: p.t, id: p.id, record: p.record })).concat(heal);
            if (changes.length) {
                result = await cloudRequest('', { action: 'batch', changes, pin: adminPin || '' }, 90000);
            }
            const rejected = result.rejected || [];
            if (rejected.length) {
                toast(`${rejected.length} perubahan ditolak oleh database (${rejected[0].reason}). Sila ulang dengan PIN pengurus.`, 'error', 9000);
            }
            const done = new Set(sent.map(p => p.t + '|' + p.id + '|' + p.at));
            const remaining = S.pending.filter(p => !done.has(p.t + '|' + p.id + '|' + p.at));
            // Gantikan data tempatan dengan database, kemudian tindih perubahan yang dibuat semasa sync
            TABLES.forEach(t => { S.tables[t] = (result.tables && result.tables[t] || []).map(r => normalizeCloudRow(t, r)); });
            remaining.forEach(p => {
                const list = T(p.t);
                const i = list.findIndex(r => String(r.id) === p.id);
                if (p.record === null) { if (i >= 0) list.splice(i, 1); } else if (i >= 0) list[i] = p.record; else list.push(p.record);
            });
            if (!byId('tetapan', 'config')) S.tables.tetapan.push(seedState().tables.tetapan[0]);
            S.pending = remaining;
            S.cloudHasPin = !!result.hasPin;
            S.lastSync = nowISO();
            cloudOk = true;
            saveState();
            refresh();
            if (!silent) toast(changes.length ? `Disimpan ke database (${changes.length - rejected.length} perubahan).` : 'Data dimuatkan dari database.', 'success');
        } catch (err) {
            cloudOk = false;
            console.warn(err);
            setSync(S.pending.length ? 'warn' : 'error', S.pending.length ? S.pending.length + ' belum sync' : 'Luar talian');
            if (!silent) toast('Database tidak dapat dihubungi: ' + err.message + '. Data selamat dalam browser ini.', 'error', 7000);
            syncBusy = null;
            return;
        }
        syncBusy = null;
        updateSyncPill();
        if (S.pending.length) scheduleSync(4000);
    })();
    return syncBusy;
}

/* =====================================================================
   4. PIN PENGURUS
   ===================================================================== */
let adminPin = '';
let adminUntil = 0;
const pinIsSet = () => S.apiUrl ? S.cloudHasPin : !!S.localPinHash;
const adminActive = () => Date.now() < adminUntil;

function lockAdmin() { adminPin = ''; adminUntil = 0; $('#btn-lock').hidden = true; }

async function verifyPin(pin) {
    if (S.apiUrl) {
        await cloudRequest('', { action: 'pin_check', pin });
        return true;
    }
    return (await sha256('psd-produk:' + pin)) === S.localPinHash;
}

/* Minta PIN pengurus sebelum tindakan dilindungi. Jika PIN belum dicipta, benarkan. */
function requirePin(reason) {
    if (!pinIsSet()) return Promise.resolve(true);
    if (adminActive()) { adminUntil = Date.now() + PIN_SESSION_MS; return Promise.resolve(true); }
    return new Promise(resolve => {
        let done = false;
        openModal({
            title: 'PIN Pengurus', size: 'narrow',
            body: `<p class="muted">${esc(reason || 'Tindakan ini perlu PIN pengurus.')}</p>
                <label class="form-grid" style="grid-template-columns:1fr"><span style="font-weight:700;font-size:.78rem">PIN</span>
                <input type="password" inputmode="numeric" id="pin-in" autocomplete="off" maxlength="8"></label>
                <p class="note bad" id="pin-err" hidden></p>`,
            foot: `<button class="btn" data-close>Batal</button><button class="btn btn-primary" id="pin-ok">${icon('lock')} Sahkan</button>`,
            onClose: () => { if (!done) resolve(false); }
        });
        const go = async () => {
            const pin = $('#pin-in').value.trim();
            if (!pin) return;
            $('#pin-ok').disabled = true;
            try {
                if (await verifyPin(pin)) {
                    done = true; adminPin = pin; adminUntil = Date.now() + PIN_SESSION_MS; $('#btn-lock').hidden = false;
                    closeModal(); resolve(true);
                } else throw new Error('PIN salah.');
            } catch (e) {
                $('#pin-err').hidden = false; $('#pin-err').textContent = e.message || 'PIN salah.';
                $('#pin-ok').disabled = false; $('#pin-in').select();
            }
        };
        $('#pin-ok').onclick = go;
        $('#pin-in').onkeydown = e => { if (e.key === 'Enter') go(); };
        setTimeout(() => $('#pin-in').focus(), 50);
    });
}

/* =====================================================================
   5. PENGIRAAN
   ===================================================================== */
/* Pecahan satu baris jualan: kedai dapat tolak kedai; selebihnya upah. */
function splitLine(harga, tolakKedai, qty) {
    const h = num(harga), q = num(qty);
    const tk = isBlank(tolakKedai) ? h : Math.min(h, num(tolakKedai));
    return { jumlah: round2(h * q), kedai: round2(tk * q), upah: round2((h - tk) * q) };
}

const jenisInfo = k => JENIS_STOK.find(j => j.k === k) || { k, arah: -1, grup: 'keluar' };
const arahOf = r => num(r.arah) || jenisInfo(r.jenis).arah;

function salesIn(from, to) { return T('jualan').filter(r => r.tarikh >= from && r.tarikh <= to); }
function movesIn(from, to) { return T('stok').filter(r => r.tarikh >= from && r.tarikh <= to); }

/* Stok setiap produk: buka (sebelum 'from'), pergerakan dalam tempoh, dan tutup. */
function stockMap(from = '0000-01-01', to = '9999-12-31') {
    const m = new Map();
    const get = id => { if (!m.has(id)) m.set(id, { buka: 0, masuk: 0, jual: 0, keluar: 0, tambah: 0, tutup: 0, jualRM: 0, kedai: 0, upah: 0, kosMasuk: 0, byJenis: {} }); return m.get(id); };
    T('produk').forEach(p => get(String(p.id)));
    T('stok').forEach(r => {
        if (r.tarikh > to) return;
        const o = get(String(r.produkId));
        const q = num(r.kuantiti) * arahOf(r);
        if (r.tarikh < from) { o.buka += q; return; }
        const g = jenisInfo(r.jenis).grup;
        if (g === 'masuk' && q > 0) { o.masuk += q; o.kosMasuk += num(r.jumlahKos); }
        else if (q > 0) o.tambah += q;
        else o.keluar += -q;
        if (q < 0) o.byJenis[r.jenis] = (o.byJenis[r.jenis] || 0) + (-q);
    });
    T('jualan').forEach(r => {
        if (r.tarikh > to) return;
        const o = get(String(r.produkId));
        const q = num(r.kuantiti);
        if (r.tarikh < from) { o.buka -= q; return; }
        o.jual += q; o.jualRM += num(r.jumlah); o.kedai += num(r.kedai); o.upah += num(r.upah);
    });
    m.forEach(o => { o.tutup = round2(o.buka + o.masuk + o.tambah - o.jual - o.keluar); });
    return m;
}

function stockStatus(p, qty) {
    if (qty < 0) return { k: 'NEGATIF', c: 'bad' };
    if (qty === 0) return { k: 'HABIS', c: 'bad' };
    if (qty <= num(p.stokMin)) return { k: 'PERLU ORDER', c: 'warn' };
    return { k: 'OK', c: 'ok' };
}

function sumSales(rows) {
    const resit = new Set();
    let jumlah = 0, kedai = 0, upah = 0, unit = 0;
    rows.forEach(r => { resit.add(r.resit); jumlah += num(r.jumlah); kedai += num(r.kedai); upah += num(r.upah); unit += num(r.kuantiti); });
    return { transaksi: resit.size, jumlah: round2(jumlah), kedai: round2(kedai), upah: round2(upah), unit: round2(unit) };
}

function groupBy(rows, keyFn) {
    const m = new Map();
    rows.forEach(r => { const k = keyFn(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
    return m;
}

function lossValue(rows) {
    // Nilai stok keluar dikira pada harga jual semasa produk
    let v = 0;
    rows.forEach(r => { if (arahOf(r) < 0) { const p = byId('produk', r.produkId); v += num(r.kuantiti) * num(p ? p.harga : 0); } });
    return round2(v);
}

/* =====================================================================
   6. JADUAL & EKSPORT
   ===================================================================== */
const TBL = {}; // data jadual untuk eksport CSV

/* cols: [{k, l, t:'rm'|'n'|'d'|'text'|'html', f:(row)=>value}] */
function renderTable(id, cols, rows, opts = {}) {
    TBL[id] = { cols, rows, name: opts.name || id };
    if (!rows.length) return `<div class="empty">${esc(opts.empty || 'Tiada data untuk tempoh / tapisan ini.')}</div>`;
    const val = (c, r) => c.f ? c.f(r) : r[c.k];
    const cell = (c, r) => {
        const v = val(c, r);
        if (c.t === 'rm') return `<td class="num">${fmtRM(v)}</td>`;
        if (c.t === 'n') return `<td class="num">${fmtN(v)}</td>`;
        if (c.t === 'd') return `<td class="nowrap">${fmtD(v)}</td>`;
        if (c.t === 'html') return `<td class="${c.cls || ''}">${c.h ? c.h(r) : v}</td>`;
        return `<td class="${c.cls || ''}">${esc(v)}</td>`;
    };
    const head = cols.map(c => `<th class="${['rm', 'n'].includes(c.t) ? 'num' : ''} ${c.cls || ''}">${esc(c.l)}</th>`).join('');
    const body = rows.map(r => `<tr ${opts.rowAttr ? opts.rowAttr(r) : ''}>${cols.map(c => cell(c, r)).join('')}</tr>`).join('');
    let foot = '';
    if (opts.total) {
        foot = '<tfoot><tr>' + cols.map((c, i) => {
            if (i === 0) return `<td>${esc(opts.totalLabel || 'JUMLAH')}</td>`;
            if (c.sum) { const s = rows.reduce((a, r) => a + num(val(c, r)), 0); return `<td class="num">${c.t === 'rm' ? fmtRM(s) : fmtN(s)}</td>`; }
            return '<td></td>';
        }).join('') + '</tr></tfoot>';
    }
    const csvBtn = opts.csv === false ? '' : `<div style="text-align:right;padding:6px 10px"><button type="button" class="btn btn-sm" data-csv="${id}">${icon('download')} CSV</button></div>`;
    return `<table class="t"><thead><tr>${head}</tr></thead><tbody>${body}</tbody>${foot}</table>${opts.csvTop ? '' : csvBtn}`;
}

function exportTable(id) {
    const d = TBL[id];
    if (!d) return;
    const cols = d.cols.filter(c => c.l && c.k !== '_act');
    const lines = [cols.map(c => csvCell(c.l)).join(',')];
    d.rows.forEach(r => lines.push(cols.map(c => {
        let v = c.csv ? c.csv(r) : (c.f ? c.f(r) : r[c.k]);
        if (c.t === 'rm' || c.t === 'n') v = round2(num(v));
        return csvCell(v);
    }).join(',')));
    download(`PSD_${d.name}_${today()}.csv`, lines.join('\n'));
}

function printDoc(title, html) {
    const cfg = config();
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(frame);
    const logo = $('#logo-psd').src;
    frame.contentDocument.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
        body{font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#111;margin:16px}
        h1{font-size:16px;margin:0}h2{font-size:13px;margin:14px 0 6px}h3{font-size:12px;margin:10px 0 4px}
        .hd{display:flex;gap:12px;align-items:center;border-bottom:2px solid #0a2463;padding-bottom:8px;margin-bottom:10px}
        .hd img{height:44px}.muted{color:#666}table{width:100%;border-collapse:collapse;margin:4px 0 10px}
        th,td{border:1px solid #bbb;padding:4px 6px;text-align:left}th{background:#e8eef8}
        .num{text-align:right;white-space:nowrap}tfoot td{font-weight:bold;background:#f0f0f0}
        .kv{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:6px 0}.kv div{border:1px solid #ccc;padding:5px 7px}
        .kv small{display:block;color:#666}.kv b{font-size:13px}button,.btn{display:none!important}.sub{display:block;color:#666;font-size:10px}
        .badge{font-weight:bold}.sign{margin-top:40px;display:flex;justify-content:space-between}.sign div{border-top:1px solid #000;width:40%;padding-top:4px;text-align:center}
        </style></head><body><div class="hd"><img src="${logo}" alt=""><div><h1>${esc(cfg.namaKedai)}</h1>
        <div class="muted">${esc(title)} · Dicetak ${fmtD(today())} ${nowTime()}</div></div></div>${html}</body></html>`);
    frame.contentDocument.close();
    setTimeout(() => { frame.contentWindow.focus(); frame.contentWindow.print(); setTimeout(() => frame.remove(), 2000); }, 300);
}

/* =====================================================================
   7. MODAL
   ===================================================================== */
let modalOnClose = null;
function openModal({ title, body, foot = '', size = '', onClose = null }) {
    if (modalOnClose) { const f = modalOnClose; modalOnClose = null; f(); }
    $('#modal-title').textContent = title;
    $('#modal-body').oninput = null;
    $('#modal-body').innerHTML = body;
    $('#modal-foot').innerHTML = foot;
    $('#modal').className = 'modal ' + size;
    $('#modal-back').hidden = false;
    document.body.style.overflow = 'hidden';
    modalOnClose = onClose;
    paintIcons($('#modal'));
    $$('[data-close]', $('#modal')).forEach(b => b.onclick = closeModal);
}
function closeModal() {
    $('#modal-back').hidden = true;
    document.body.style.overflow = '';
    const f = modalOnClose; modalOnClose = null;
    if (f) f();
}
function confirmBox(title, msg, okLabel = 'Ya, teruskan', danger = true) {
    return new Promise(resolve => {
        let done = false;
        openModal({ title, size: 'narrow', body: `<p>${msg}</p>`,
            foot: `<button class="btn" data-close>Batal</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="cf-ok">${esc(okLabel)}</button>`,
            onClose: () => { if (!done) resolve(false); } });
        $('#cf-ok').onclick = () => { done = true; closeModal(); resolve(true); };
    });
}

/* =====================================================================
   8. NAVIGASI & PAPARAN
   ===================================================================== */
let currentView = 'dashboard';
const UI = { dashPeriod: 'hari', pPeriod: 'bulan', lPeriod: 'bulan', closingFilter: 'semua', closingDraft: {}, penjualDetail: '' };

function showView(v) {
    currentView = v;
    $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === v));
    $$('.view').forEach(p => p.classList.toggle('active', p.dataset.panel === v));
    try { localStorage.setItem('psdproduk_view', v); } catch (e) {}
    renderView(v);
    window.scrollTo({ top: 0 });
}

function refresh() {
    const cfg = config();
    $('#brand-name').textContent = cfg.namaKedai;
    $('#tab-produk-count').textContent = produkAktif().length;
    renderToday();
    const a = document.activeElement;
    const typing = a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && a.closest(`[data-panel="${currentView}"]`);
    if (!typing) renderView(currentView);
    updateSyncPill();
}

function renderView(v) {
    ({ dashboard: renderDashboard, jualan: renderJualan, stok: renderStok, closing: renderClosing, penjual: renderPenjual,
        laporan: renderLaporan, produk: renderProduk, tetapan: renderTetapan })[v]();
    paintIcons($(`[data-panel="${v}"]`));
}

function periodRange(key, fromId, toId) {
    const t = today();
    switch (key) {
        case 'hari': return [t, t];
        case 'semalam': return [addDays(t, -1), addDays(t, -1)];
        case '7': return [addDays(t, -6), t];
        case '30': return [addDays(t, -29), t];
        case 'bulan': return [monthStart(t), t];
        case 'bulanlepas': { const s = monthStart(addDays(monthStart(t), -1)); return [s, monthEnd(s)]; }
        case 'tahun': return [t.slice(0, 4) + '-01-01', t];
        default: {
            const f = fromId && $(fromId).value || monthStart(t), to = toId && $(toId).value || t;
            return f <= to ? [f, to] : [to, f];
        }
    }
}
const PERIODS = [['hari', 'Hari Ini'], ['semalam', 'Semalam'], ['7', '7 Hari'], ['30', '30 Hari'], ['bulan', 'Bulan Ini'], ['bulanlepas', 'Bulan Lepas'], ['tahun', 'Tahun Ini'], ['custom', 'Pilih Tarikh']];
function periodChips(el, active, onPick) {
    el.innerHTML = PERIODS.map(([k, l]) => `<button type="button" class="chip ${k === active ? 'active' : ''}" data-p="${k}">${l}</button>`).join('');
    $$('.chip', el).forEach(b => b.onclick = () => onPick(b.dataset.p));
}

function statCard(label, value, sub = '', cls = '') {
    return `<div class="stat ${cls}"><h4>${esc(label)}</h4><div class="v">${value}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div>`;
}

function miniBars(items, fmt = fmtRM, empty = 'Tiada jualan.') {
    if (!items.length) return `<div class="empty">${empty}</div>`;
    const max = Math.max(...items.map(i => i.v), 1);
    return '<div class="mini-list">' + items.map(i => `<div class="mini-row"><span class="name" title="${esc(i.l)}">${esc(i.l)}</span><b class="num">${fmt(i.v)}${i.sub ? ` <span class="muted" style="font-weight:500">${esc(i.sub)}</span>` : ''}</b><span class="bar"><i style="width:${Math.max(2, i.v / max * 100)}%"></i></span></div>`).join('') + '</div>';
}

/* ---------- Hari ini (topbar strip) ---------- */
function renderToday() {
    const t = today();
    const s = sumSales(salesIn(t, t));
    $('#t-jualan').textContent = fmtRM(s.jumlah);
    $('#t-kedai').textContent = fmtRM(s.kedai);
    $('#t-upah').textContent = fmtRM(s.upah);
    $('#t-unit').textContent = fmtN(s.unit);
    const h = new Date().getHours();
    $('#greeting').textContent = (h < 12 ? 'Selamat pagi' : h < 15 ? 'Selamat tengah hari' : h < 19 ? 'Selamat petang' : 'Selamat malam');
    $('#head-date').textContent = fmtDLong(t);
}

/* ---------- DASHBOARD ---------- */
function renderDashboard() {
    renderOnboarding();
    periodChips($('#dash-period'), UI.dashPeriod, p => { UI.dashPeriod = p; renderDashboard(); paintIcons($('[data-panel="dashboard"]')); });
    $('#dash-range').hidden = UI.dashPeriod !== 'custom';
    const [from, to] = periodRange(UI.dashPeriod, '#dash-from', '#dash-to');
    if (UI.dashPeriod !== 'custom') { $('#dash-from').value = from; $('#dash-to').value = to; }
    const rows = salesIn(from, to);
    const s = sumSales(rows);
    const moves = movesIn(from, to);
    const kosMasuk = moves.filter(r => r.jenis === 'Stok Masuk').reduce((a, r) => a + num(r.jumlahKos), 0);
    const keluarUnit = moves.filter(r => arahOf(r) < 0).reduce((a, r) => a + num(r.kuantiti), 0);
    const closings = T('closing').filter(c => c.tarikh >= from && c.tarikh <= to);
    const bezaTunai = closings.reduce((a, c) => a + num(c.bezaTunai), 0);
    $('#dash-stats').innerHTML = [
        statCard('Jumlah Jualan', fmtRM(s.jumlah), `${s.transaksi} transaksi`),
        statCard('Keuntungan Kedai', fmtRM(s.kedai), s.jumlah ? (s.kedai / s.jumlah * 100).toFixed(1) + '% daripada jualan' : '', 'green'),
        statCard('Upah Penjual', fmtRM(s.upah), 'perlu dibayar', 'violet'),
        statCard('Unit Terjual', fmtN(s.unit), `${new Set(rows.map(r => r.produkId)).size} jenis produk`),
        statCard('Stok Keluar (rosak/hilang dll)', fmtN(keluarUnit) + ' unit', 'Nilai ' + fmtRM(lossValue(moves)) + ' @ harga jual', 'red'),
        statCard('Beza Tunai Closing', `<span class="${bezaTunai < 0 ? 'neg' : bezaTunai > 0 ? 'pos' : ''}">${fmtRM(bezaTunai)}</span>`, `${closings.filter(c => c.status === 'Selesai').length} closing selesai` + (kosMasuk ? ' · Kos stok masuk ' + fmtRM(kosMasuk) : ''), 'amber')
    ].join('');
    renderChart($('#dash-chart'), rows, from, to);
    // siapa jual berapa
    const byP = [...groupBy(rows, r => r.penjual || '(tiada nama)')].map(([k, v]) => ({ k, ...sumSales(v) })).sort((a, b) => b.jumlah - a.jumlah);
    $('#dash-penjual').innerHTML = renderTable('dash_penjual', [
        { k: 'k', l: 'Penjual' }, { k: 'transaksi', l: 'Transaksi', t: 'n', sum: 1 }, { k: 'unit', l: 'Unit', t: 'n', sum: 1 },
        { k: 'jumlah', l: 'Jualan', t: 'rm', sum: 1 }, { k: 'upah', l: 'Upah', t: 'rm', sum: 1 }
    ], byP, { total: true, name: 'penjual', empty: 'Tiada jualan dalam tempoh ini.', csv: false });
    const byProd = [...groupBy(rows, r => r.produk)].map(([k, v]) => ({ l: k, v: v.reduce((a, r) => a + num(r.kuantiti), 0), rm: v.reduce((a, r) => a + num(r.jumlah), 0) }))
        .sort((a, b) => b.v - a.v).slice(0, 10).map(x => ({ l: x.l, v: x.v, sub: fmtRM(x.rm) }));
    $('#dash-top').innerHTML = miniBars(byProd, v => fmtN(v) + ' unit');
    $('#dash-kat').innerHTML = miniBars([...groupBy(rows, r => r.kategori || '-')].map(([k, v]) => ({ l: k, v: v.reduce((a, r) => a + num(r.jumlah), 0) })).sort((a, b) => b.v - a.v));
    $('#dash-bayar').innerHTML = miniBars([...groupBy(rows, r => r.kaedah || '-')].map(([k, v]) => ({ l: k, v: v.reduce((a, r) => a + num(r.jumlah), 0) })).sort((a, b) => b.v - a.v));
    // amaran stok
    const sm = stockMap();
    const alerts = produkAktif().map(p => ({ p, q: sm.get(String(p.id)).tutup })).map(x => ({ ...x, st: stockStatus(x.p, x.q) })).filter(x => x.st.k !== 'OK')
        .sort((a, b) => a.q - b.q);
    $('#dash-alert').innerHTML = alerts.length ? `<div class="chips">${alerts.slice(0, 40).map(x => `<span class="badge ${x.st.c}" title="${esc(x.st.k)}">${esc(x.p.nama)}: ${fmtN(x.q)}</span>`).join('')}</div>${alerts.length > 40 ? `<p class="muted">+${alerts.length - 40} lagi</p>` : ''}` : '<div class="empty">Semua stok mencukupi.</div>';
}

function renderOnboarding() {
    const el = $('#onboarding');
    if (S.onboardHidden) { el.innerHTML = ''; return; }
    const cfg = config();
    const noTolak = T('produk').filter(p => p.aktif !== 'Tidak' && !tolakSet(p));
    const steps = [
        { done: cfg.penjual.length > 0, html: 'Tambah <b>nama penjual / staf</b> di <button class="link" data-goto="tetapan">Tetapan</button>.' },
        { done: T('stok').some(r => r.jenis === 'Stok Awal'), html: 'Kira stok di kedai dan isi <b>Stok Awal</b> di <button class="link" data-goto="stok">Stok</button>.' },
        { done: noTolak.length === 0, html: `Tetapkan <b>Tolak Kedai</b> untuk ${noTolak.length} produk (${esc(noTolak.map(p => p.nama).join(', '))}) di <button class="link" data-goto="produk">Produk</button>.` },
        { done: pinIsSet(), html: 'Cipta <b>PIN pengurus</b> di <button class="link" data-goto="tetapan">Tetapan</button> (untuk lindungi harga, padam &amp; edit jualan).' },
        { done: !!S.apiUrl, html: '(Pilihan) Sambung <b>database Google Sheet</b> supaya data boleh dibuka di semua peranti — lihat PANDUAN.' }
    ];
    if (steps.every(s => s.done)) { el.innerHTML = ''; return; }
    el.innerHTML = `<div class="card onboard"><div class="card-head"><h3>${icon('flag')} Langkah mula</h3><button class="link" id="ob-hide">Sembunyi</button></div>
        <ol>${steps.map(s => `<li class="${s.done ? 'done' : ''}">${s.html}</li>`).join('')}</ol></div>`;
    $('#ob-hide').onclick = () => { S.onboardHidden = true; saveState(); renderOnboarding(); };
}

function renderChart(el, rows, from, to) {
    const days = Math.round((parseD(to) - parseD(from)) / 864e5) + 1;
    const monthly = days > 62;
    const buckets = [];
    if (monthly) {
        let d = monthStart(from);
        while (d <= to) { buckets.push({ k: d.slice(0, 7), l: BULAN[parseD(d).getMonth()] + ' ' + d.slice(2, 4), a: 0, b: 0 }); d = addDays(monthEnd(d), 1); }
    } else {
        for (let d = from; d <= to; d = addDays(d, 1)) buckets.push({ k: d, l: String(parseD(d).getDate()), full: fmtD(d), a: 0, b: 0 });
    }
    const idx = new Map(buckets.map((b, i) => [b.k, i]));
    rows.forEach(r => { const i = idx.get(monthly ? r.tarikh.slice(0, 7) : r.tarikh); if (i !== undefined) { buckets[i].a += num(r.kedai); buckets[i].b += num(r.upah); } });
    const max = Math.max(...buckets.map(b => b.a + b.b), 1);
    const W = 600, H = 220, P = 34, n = buckets.length, bw = (W - P - 6) / n;
    const nice = Math.pow(10, Math.floor(Math.log10(max)));
    const top = Math.ceil(max / nice) * nice;
    const y = v => H - 22 - (v / top) * (H - 36);
    let svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Carta jualan">`;
    for (let g = 0; g <= 4; g++) { const v = top * g / 4, yy = y(v); svg += `<line x1="${P}" x2="${W}" y1="${yy}" y2="${yy}" stroke="var(--border)" /><text x="${P - 4}" y="${yy + 3}" font-size="9" text-anchor="end" fill="var(--muted)">${v >= 1000 ? (v / 1000).toFixed(1) + 'k' : Math.round(v)}</text>`; }
    buckets.forEach((b, i) => {
        const x = P + i * bw + bw * 0.15, w = Math.max(1, bw * 0.7);
        const ya = y(b.a), yb = y(b.a + b.b);
        svg += `<g><title>${esc(b.full || b.l)}: Jualan ${fmtRM(b.a + b.b)} (Kedai ${fmtRM(b.a)}, Upah ${fmtRM(b.b)})</title>
            <rect x="${x}" y="${ya}" width="${w}" height="${H - 22 - ya}" fill="var(--bar-a)" rx="2"/>
            <rect x="${x}" y="${yb}" width="${w}" height="${ya - yb}" fill="var(--bar-b)" rx="2"/>
            <rect x="${P + i * bw}" y="0" width="${bw}" height="${H}" fill="transparent"/></g>`;
        if (n <= 16 || i % Math.ceil(n / 16) === 0) svg += `<text x="${x + w / 2}" y="${H - 8}" font-size="9" text-anchor="middle" fill="var(--muted)">${esc(b.l)}</text>`;
    });
    el.innerHTML = svg + '</svg>';
}

/* ---------- JUALAN ---------- */
function fillSelect(sel, items, allLabel, keep = true) {
    const cur = sel.value;
    sel.innerHTML = (allLabel ? `<option value="">${esc(allLabel)}</option>` : '') + items.map(i => `<option value="${esc(i)}">${esc(i)}</option>`).join('');
    if (keep && items.includes(cur)) sel.value = cur;
}

function renderJualan() {
    if (!$('#j-from').value) { $('#j-from').value = monthStart(today()); $('#j-to').value = today(); }
    const cfg = config();
    const allPenjual = [...new Set(cfg.penjual.map(p => p.nama).concat(T('jualan').map(r => r.penjual).filter(Boolean)))];
    fillSelect($('#j-penjual'), allPenjual, 'Semua');
    fillSelect($('#j-kaedah'), [...new Set(cfg.kaedah.concat(T('jualan').map(r => r.kaedah).filter(Boolean)))], 'Semua');
    let [from, to] = [$('#j-from').value, $('#j-to').value];
    if (from > to) [from, to] = [to, from];
    const fp = $('#j-penjual').value, fk = $('#j-kaedah').value, q = $('#j-cari').value.trim().toLowerCase();
    let rows = salesIn(from, to).filter(r => (!fp || r.penjual === fp) && (!fk || r.kaedah === fk));
    if (q) {
        const hit = new Set(rows.filter(r => [r.produk, r.resit, r.pelanggan, r.telefon, r.catatan].some(v => String(v || '').toLowerCase().includes(q))).map(r => r.resit));
        rows = rows.filter(r => hit.has(r.resit));
    }
    const s = sumSales(rows);
    $('#j-summary').innerHTML = `<span>Transaksi <b>${s.transaksi}</b></span><span>Unit <b>${fmtN(s.unit)}</b></span><span>Jualan <b>${fmtRM(s.jumlah)}</b></span><span>Kedai <b>${fmtRM(s.kedai)}</b></span><span>Upah <b>${fmtRM(s.upah)}</b></span>`;
    const groups = [...groupBy(rows, r => r.resit)].map(([resit, lines]) => {
        const f = lines[0];
        return { resit, tarikh: f.tarikh, masa: f.masa, penjual: f.penjual, kaedah: f.kaedah, pelanggan: f.pelanggan, lines, ...sumSales(lines) };
    }).sort((a, b) => (b.tarikh + b.masa).localeCompare(a.tarikh + a.masa));
    const shown = groups.slice(0, 500);
    $('#j-table').innerHTML = renderTable('jualan_resit', [
        { k: 'tarikh', l: 'Tarikh', t: 'html', h: r => `${fmtD(r.tarikh)}<span class="sub">${esc(r.masa || '')}</span>`, csv: r => r.tarikh },
        { k: 'resit', l: 'No. Resit', t: 'html', h: r => `<b>${esc(r.resit)}</b>${r.pelanggan ? `<span class="sub">${esc(r.pelanggan)}</span>` : ''}` , csv: r => r.resit },
        { k: 'penjual', l: 'Penjual' },
        { k: 'item', l: 'Produk', t: 'html', h: r => r.lines.map(l => `${esc(l.produk)} × ${fmtN(l.kuantiti)}`).join('<br>'), csv: r => r.lines.map(l => l.produk + ' x' + l.kuantiti).join('; ') },
        { k: 'kaedah', l: 'Kaedah' },
        { k: 'jumlah', l: 'Jumlah', t: 'rm', sum: 1 }, { k: 'kedai', l: 'Kedai', t: 'rm', sum: 1 }, { k: 'upah', l: 'Upah', t: 'rm', sum: 1 },
        { k: '_act', l: '', t: 'html', cls: 'act', h: r => `<button class="icon-btn sm" title="Resit" data-resit="${esc(r.resit)}">${icon('receipt')}</button>
            <button class="icon-btn sm" title="Edit" data-edit-sale="${esc(r.resit)}">${icon('edit')}</button>
            <button class="icon-btn sm danger" title="Padam" data-del-sale="${esc(r.resit)}">${icon('trash')}</button>` }
    ], shown, { total: true, name: 'jualan', empty: 'Tiada jualan. Tekan "Jualan Baru" untuk rekod.', csv: false }) +
        (groups.length > 500 ? `<p class="muted" style="padding:8px 12px">Memaparkan 500 daripada ${groups.length} transaksi. Kecilkan julat tarikh atau muat turun CSV.</p>` : '');
    TBL.jualan_lines = { name: 'jualan', rows: rows.slice().sort((a, b) => (a.tarikh + a.masa).localeCompare(b.tarikh + b.masa)), cols: [
        { k: 'tarikh', l: 'Tarikh' }, { k: 'masa', l: 'Masa' }, { k: 'resit', l: 'No Resit' }, { k: 'penjual', l: 'Penjual' }, { k: 'kaedah', l: 'Kaedah' },
        { k: 'pelanggan', l: 'Pelanggan' }, { k: 'telefon', l: 'Telefon' }, { k: 'kategori', l: 'Kategori' }, { k: 'produk', l: 'Produk' },
        { k: 'kuantiti', l: 'Kuantiti', t: 'n' }, { k: 'harga', l: 'Harga Seunit', t: 'rm' }, { k: 'tolakKedai', l: 'Tolak Kedai Seunit', t: 'rm' },
        { k: 'jumlah', l: 'Jumlah', t: 'rm' }, { k: 'kedai', l: 'Keuntungan Kedai', t: 'rm' }, { k: 'upah', l: 'Upah', t: 'rm' },
        { k: 'penerimaUpah', l: 'Penerima Upah' }, { k: 'catatan', l: 'Catatan' }] };
}

/* ---------- Modal Jualan Baru / Edit (POS) ---------- */
let POS = null;
function openSale(resit = null) {
    const cfg = config();
    const sellers = penjualAktif();
    if (!sellers.length && !resit) {
        toast('Tambah nama penjual dahulu di Tetapan.', 'error');
        showView('tetapan');
        return;
    }
    const lines = resit ? T('jualan').filter(r => r.resit === resit) : [];
    const f = lines[0] || {};
    POS = {
        resit, original: lines,
        cart: lines.map(l => ({ lineId: l.id, produkId: l.produkId, nama: l.produk, kategori: l.kategori, harga: num(l.harga), tolakKedai: l.tolakKedai, kuantiti: num(l.kuantiti), pemilik: l.penerimaUpah !== l.penjual ? l.penerimaUpah : '' })),
        kaedah: f.kaedah || cfg.kaedah[0] || KAEDAH_TUNAI, kat: ''
    };
    const sellerOpts = [...new Set(sellers.concat(f.penjual ? [f.penjual] : []))];
    const defSeller = f.penjual || (sellers.includes(S.lastPenjual) ? S.lastPenjual : (sellers.length === 1 ? sellers[0] : ''));
    openModal({
        title: resit ? 'Edit Jualan ' + resit : 'Jualan Baru', size: 'wide',
        body: `<div class="pos-wrap">
            <div>
                <div class="pos-search"><input type="search" id="pos-q" placeholder="Cari produk... (Enter untuk tambah)" autocomplete="off"></div>
                <div class="chips small" id="pos-kat"></div>
                <div class="pos-grid" id="pos-grid"></div>
            </div>
            <div class="cart">
                <div class="form-grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr)">
                    <label>Tarikh<input type="date" id="pos-date" value="${esc(f.tarikh || today())}"></label>
                    <label>Penjual *<select id="pos-penjual"><option value="">— pilih —</option>${sellerOpts.map(s => `<option ${s === defSeller ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
                </div>
                <div><div style="font-size:.76rem;font-weight:700;color:var(--text-soft);margin-bottom:5px">Kaedah bayaran</div><div class="chips pay-chips" id="pos-pay"></div></div>
                <div class="cart-list" id="pos-cart"></div>
                <div class="totals" id="pos-totals"></div>
                <div class="form-grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr)">
                    <label>Pelanggan (pilihan)<input type="text" id="pos-cust" value="${esc(f.pelanggan || '')}"></label>
                    <label>No. telefon (pilihan)<input type="tel" id="pos-tel" value="${esc(f.telefon || '')}" placeholder="01xxxxxxxx"></label>
                    <label class="span-4" style="grid-column:1/-1">Catatan<input type="text" id="pos-note" value="${esc(f.catatan || '')}"></label>
                </div>
                <p class="note warn" id="pos-warn" hidden></p>
            </div></div>`,
        foot: `<span class="muted" style="font-size:.76rem">Harga boleh diubah untuk jualan ini sahaja. Diskaun ditolak daripada upah dahulu.</span><span class="spacer"></span>
            <button class="btn" data-close>Batal</button><button class="btn btn-primary" id="pos-save">${icon('save')} ${resit ? 'Simpan Perubahan' : 'Simpan Jualan'}</button>`
    });
    const katEl = $('#pos-kat');
    katEl.innerHTML = [''].concat(cfg.kategori).map(k => `<button type="button" class="chip ${k === '' ? 'active' : ''}" data-k="${esc(k)}">${esc(k || 'Semua')}</button>`).join('');
    $$('.chip', katEl).forEach(b => b.onclick = () => { POS.kat = b.dataset.k; $$('.chip', katEl).forEach(x => x.classList.toggle('active', x === b)); posGrid(); });
    $('#pos-pay').innerHTML = cfg.kaedah.map(k => `<button type="button" class="chip ${k === POS.kaedah ? 'active' : ''}" data-k="${esc(k)}">${esc(k)}</button>`).join('');
    $$('#pos-pay .chip').forEach(b => b.onclick = () => { POS.kaedah = b.dataset.k; $$('#pos-pay .chip').forEach(x => x.classList.toggle('active', x === b)); });
    $('#pos-q').oninput = debounce(posGrid, 120);
    $('#pos-q').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); const first = $('#pos-grid .pos-item'); if (first) { first.click(); $('#pos-q').select(); } } };
    $('#pos-date').onchange = posCart;
    $('#pos-save').onclick = saveSale;
    posGrid(); posCart();
    setTimeout(() => $('#pos-q').focus(), 60);
}

function posGrid() {
    const q = $('#pos-q').value.trim().toLowerCase();
    const sm = stockMap();
    const list = produkAktif().filter(p => (!POS.kat || p.kategori === POS.kat) && (!q || p.nama.toLowerCase().includes(q) || String(p.kod).toLowerCase() === q));
    $('#pos-grid').innerHTML = list.length ? list.map(p => {
        const st = sm.get(String(p.id)).tutup;
        return `<button type="button" class="pos-item" data-pid="${esc(p.id)}"><b>${esc(p.nama)}</b><span class="st ${st <= 0 ? 'low' : ''}">Stok: ${fmtN(st)}${tolakSet(p) ? '' : ' · tolak kedai belum set'}</span><span class="p">${fmtRM(p.harga)}</span></button>`;
    }).join('') : '<div class="empty">Tiada produk sepadan.</div>';
    $$('#pos-grid .pos-item').forEach(b => b.onclick = () => {
        const p = byId('produk', b.dataset.pid);
        const ex = POS.cart.find(c => c.produkId === p.id && num(c.harga) === num(p.harga) && !c.lineId);
        if (ex) ex.kuantiti = num(ex.kuantiti) + 1;
        else POS.cart.push({ produkId: p.id, nama: p.nama, kategori: p.kategori, harga: num(p.harga), tolakKedai: p.tolakKedai, kuantiti: 1, pemilik: p.pemilik || '' });
        posCart();
    });
}

function posCart() {
    const el = $('#pos-cart');
    if (!POS.cart.length) { el.innerHTML = '<div class="empty" style="padding:16px">Tekan produk di sebelah untuk tambah ke jualan.</div>'; }
    else {
        el.innerHTML = POS.cart.map((c, i) => {
            const sp = splitLine(c.harga, c.tolakKedai, c.kuantiti);
            return `<div class="cart-row"><span class="nm">${esc(c.nama)}</span><b class="num">${fmtRM(sp.jumlah)}</b>
                <div class="ctl"><span class="qty"><button type="button" data-dec="${i}" aria-label="Kurang">−</button><input type="number" min="0" step="1" inputmode="decimal" value="${c.kuantiti}" data-qty="${i}" aria-label="Kuantiti"><button type="button" data-inc="${i}" aria-label="Tambah">+</button></span>
                × RM <input type="number" class="price" min="0" step="0.01" inputmode="decimal" value="${c.harga}" data-price="${i}" aria-label="Harga seunit">
                <span class="split">Kedai ${fmtRM(sp.kedai)} · Upah ${fmtRM(sp.upah)}${c.pemilik ? ' (' + esc(c.pemilik) + ')' : ''}</span>
                <button type="button" class="icon-btn sm danger" data-rm="${i}" aria-label="Buang" style="margin-left:auto">${icon('x')}</button></div></div>`;
        }).join('');
    }
    $$('[data-inc]', el).forEach(b => b.onclick = () => { POS.cart[b.dataset.inc].kuantiti = num(POS.cart[b.dataset.inc].kuantiti) + 1; posCart(); });
    $$('[data-dec]', el).forEach(b => b.onclick = () => { const c = POS.cart[b.dataset.dec]; c.kuantiti = Math.max(0, num(c.kuantiti) - 1); if (c.kuantiti === 0) POS.cart.splice(b.dataset.dec, 1); posCart(); });
    $$('[data-rm]', el).forEach(b => b.onclick = () => { POS.cart.splice(b.dataset.rm, 1); posCart(); });
    $$('[data-qty]', el).forEach(inp => inp.onchange = () => { POS.cart[inp.dataset.qty].kuantiti = Math.max(0, num(inp.value)); posCart(); });
    $$('[data-price]', el).forEach(inp => inp.onchange = () => { POS.cart[inp.dataset.price].harga = Math.max(0, num(inp.value)); posCart(); });
    let jumlah = 0, kedai = 0, upah = 0, unit = 0;
    POS.cart.forEach(c => { const sp = splitLine(c.harga, c.tolakKedai, c.kuantiti); jumlah += sp.jumlah; kedai += sp.kedai; upah += sp.upah; unit += num(c.kuantiti); });
    $('#pos-totals').innerHTML = `<span>Unit</span><b class="num">${fmtN(unit)}</b><span>Keuntungan kedai</span><b class="num">${fmtRM(kedai)}</b>
        <span>Upah penjual</span><b class="num">${fmtRM(upah)}</b><span class="big">JUMLAH</span><span class="big num">${fmtRM(jumlah)}</span>`;
    // amaran stok tidak cukup
    const sm = stockMap();
    const need = {};
    POS.cart.forEach(c => { need[c.produkId] = (need[c.produkId] || 0) + num(c.kuantiti); });
    POS.original.forEach(l => { need[l.produkId] = (need[l.produkId] || 0) - num(l.kuantiti); });
    const short = Object.entries(need).filter(([pid, q]) => q > 0 && sm.get(String(pid)) && sm.get(String(pid)).tutup - q < 0).map(([pid]) => byId('produk', pid)?.nama || pid);
    const noTk = POS.cart.filter(c => isBlank(c.tolakKedai)).map(c => c.nama);
    const warn = [];
    if (short.length) warn.push('Stok dalam sistem tidak cukup untuk: ' + short.join(', ') + '. Semak Stok Masuk yang belum direkod.');
    if (noTk.length) warn.push('Tolak kedai belum ditetapkan untuk: ' + noTk.join(', ') + ' — semua jualan dikira sebagai keuntungan kedai.');
    $('#pos-warn').hidden = !warn.length;
    $('#pos-warn').innerHTML = warn.map(esc).join('<br>');
}

async function saveSale() {
    const penjual = $('#pos-penjual').value;
    const tarikh = $('#pos-date').value;
    const cart = POS.cart.filter(c => num(c.kuantiti) > 0);
    if (!penjual) { toast('Pilih penjual.', 'error'); $('#pos-penjual').focus(); return; }
    if (!tarikh) { toast('Pilih tarikh.', 'error'); return; }
    if (!cart.length) { toast('Tambah sekurang-kurangnya satu produk.', 'error'); return; }
    const pos = POS;
    const f = pos.original[0] || {};
    const resit = pos.resit || ('R' + tarikh.slice(2).replace(/-/g, '') + '-' + Math.random().toString(36).slice(2, 6).toUpperCase());
    const masa = f.masa || nowTime();
    const common = { resit, tarikh, masa, penjual, kaedah: pos.kaedah, pelanggan: $('#pos-cust').value.trim(), telefon: $('#pos-tel').value.trim(), catatan: $('#pos-note').value.trim() };
    if (pos.resit && !(await requirePin('Edit jualan yang sudah disimpan perlu PIN pengurus.'))) return;
    const changes = [];
    const keep = new Set();
    cart.forEach(c => {
        const sp = splitLine(c.harga, c.tolakKedai, c.kuantiti);
        const id = c.lineId || uid('J');
        keep.add(id);
        const old = c.lineId ? byId('jualan', c.lineId) : null;
        changes.push({ t: 'jualan', id, record: Object.assign({}, old || {}, common, {
            id, produkId: c.produkId, produk: c.nama, kategori: c.kategori, kuantiti: num(c.kuantiti), harga: num(c.harga),
            tolakKedai: isBlank(c.tolakKedai) ? '' : num(c.tolakKedai), jumlah: sp.jumlah, kedai: sp.kedai, upah: sp.upah,
            penerimaUpah: c.pemilik || penjual
        }) });
    });
    pos.original.forEach(l => { if (!keep.has(l.id)) changes.push({ t: 'jualan', id: l.id, record: null }); });
    S.lastPenjual = penjual;
    const total = changes.filter(c => c.record).reduce((a, c) => a + c.record.jumlah, 0);
    closeModal();
    commit(changes);
    toast(`Jualan ${resit} disimpan: ${fmtRM(total)}.`, 'success');
}

async function deleteSale(resit) {
    const lines = T('jualan').filter(r => r.resit === resit);
    if (!lines.length) return;
    const s = sumSales(lines);
    if (!(await confirmBox('Padam jualan?', `Padam resit <b>${esc(resit)}</b> (${fmtRM(s.jumlah)}, ${esc(lines[0].penjual)})? Stok akan dikembalikan. Rekod disimpan dalam Arkib database.`, 'Padam'))) return;
    if (!(await requirePin('Padam jualan perlu PIN pengurus.'))) return;
    commit(lines.map(l => ({ t: 'jualan', id: l.id, record: null })));
    toast('Jualan dipadam.', 'success');
}

function receiptHTML(resit) {
    const lines = T('jualan').filter(r => r.resit === resit);
    const f = lines[0];
    const s = sumSales(lines);
    return { f, s, lines, html: `<table><thead><tr><th>Produk</th><th class="num">Unit</th><th class="num">Harga</th><th class="num">Jumlah</th></tr></thead><tbody>
        ${lines.map(l => `<tr><td>${esc(l.produk)}</td><td class="num">${fmtN(l.kuantiti)}</td><td class="num">${fmtRM(l.harga)}</td><td class="num">${fmtRM(l.jumlah)}</td></tr>`).join('')}
        </tbody><tfoot><tr><td colspan="3">JUMLAH</td><td class="num">${fmtRM(s.jumlah)}</td></tr></tfoot></table>
        <p>No. resit: <b>${esc(resit)}</b><br>Tarikh: ${fmtD(f.tarikh)} ${esc(f.masa || '')}<br>Penjual: ${esc(f.penjual)}<br>Bayaran: ${esc(f.kaedah)}${f.pelanggan ? '<br>Pelanggan: ' + esc(f.pelanggan) : ''}</p><p class="muted">Terima kasih.</p>` };
}

function openReceipt(resit) {
    const r = receiptHTML(resit);
    if (!r.f) return;
    const text = `*${config().namaKedai}*\nResit ${resit} · ${fmtD(r.f.tarikh)} ${r.f.masa || ''}\n\n` + r.lines.map(l => `${l.produk} x${fmtN(l.kuantiti)} = ${fmtRM(l.jumlah)}`).join('\n') + `\n\n*JUMLAH: ${fmtRM(r.s.jumlah)}*\nBayaran: ${r.f.kaedah}\nTerima kasih!`;
    let tel = String(r.f.telefon || '').replace(/\D/g, '');
    if (tel.startsWith('0')) tel = '6' + tel;
    openModal({ title: 'Resit ' + resit, body: r.html + `<p class="muted">Upah: ${fmtRM(r.s.upah)} · Kedai: ${fmtRM(r.s.kedai)} (tidak dicetak pada resit pelanggan)</p>`,
        foot: `<a class="btn" target="_blank" rel="noopener" href="https://wa.me/${tel}?text=${encodeURIComponent(text)}">${icon('chat')} WhatsApp</a>
            <button class="btn btn-primary" id="rc-print">${icon('print')} Cetak / PDF</button>` });
    $('#rc-print').onclick = () => printDoc('Resit ' + resit, r.html);
}

/* ---------- STOK ---------- */
function renderStok() {
    const cfg = config();
    fillSelect($('#s-kat'), cfg.kategori, 'Semua');
    const sm = stockMap();
    const t = today();
    const sm30 = stockMap(addDays(t, -29), t);
    const all = produkAktif().map(p => { const q = sm.get(String(p.id)).tutup; return { p, q, st: stockStatus(p, q), j30: sm30.get(String(p.id)).jual }; });
    const cnt = k => all.filter(x => x.st.k === k).length;
    $('#s-stats').innerHTML = [
        statCard('Produk Aktif', all.length),
        statCard('Jumlah Unit Stok', fmtN(all.reduce((a, x) => a + Math.max(0, x.q), 0))),
        statCard('Nilai Stok @ Harga Jual', fmtRM(all.reduce((a, x) => a + Math.max(0, x.q) * num(x.p.harga), 0)), '', 'green'),
        statCard('Perlu Order', cnt('PERLU ORDER'), 'stok ≤ minimum', 'amber'),
        statCard('Habis / Negatif', cnt('HABIS') + cnt('NEGATIF'), cnt('NEGATIF') ? cnt('NEGATIF') + ' negatif — ada rekod tertinggal' : '', 'red')
    ].join('');
    const q = $('#s-cari').value.trim().toLowerCase(), fk = $('#s-kat').value, fs = $('#s-status').value;
    const rows = all.filter(x => (!q || x.p.nama.toLowerCase().includes(q)) && (!fk || x.p.kategori === fk) && (!fs || x.st.k === fs));
    $('#s-table').innerHTML = renderTable('stok', [
        { k: 'kod', l: 'Kod', f: r => r.p.kod }, { k: 'nama', l: 'Produk', t: 'html', h: r => `<b>${esc(r.p.nama)}</b><span class="sub">${esc(r.p.kategori)}</span>`, csv: r => r.p.nama },
        { k: 'kategori', l: 'Kategori', f: r => r.p.kategori, cls: 'hide' },
        { k: 'q', l: 'Stok Semasa', t: 'n', sum: 1 }, { k: 'min', l: 'Minimum', t: 'n', f: r => r.p.stokMin },
        { k: 'j30', l: 'Terjual 30 hari', t: 'n', sum: 1 },
        { k: 'hari', l: 'Anggaran cukup', f: r => r.j30 > 0 ? Math.floor(Math.max(0, r.q) / (r.j30 / 30)) + ' hari' : '-' },
        { k: 'nilai', l: 'Nilai @ Harga Jual', t: 'rm', sum: 1, f: r => Math.max(0, r.q) * num(r.p.harga) },
        { k: 'st', l: 'Status', t: 'html', h: r => `<span class="badge ${r.st.c}">${r.st.k}</span>`, csv: r => r.st.k }
    ].filter(c => c.cls !== 'hide'), rows, { total: true, name: 'stok_semasa', csv: false });
    TBL.stok.cols.splice(2, 0, { k: 'kategori', l: 'Kategori', f: r => r.p.kategori });

    // sejarah pergerakan
    if (!$('#m-from').value) { $('#m-from').value = addDays(t, -30); $('#m-to').value = t; }
    fillSelect($('#m-jenis'), JENIS_STOK.map(j => j.k), 'Semua');
    let [mf, mt] = [$('#m-from').value, $('#m-to').value];
    if (mf > mt) [mf, mt] = [mt, mf];
    const fj = $('#m-jenis').value, mq = $('#m-cari').value.trim().toLowerCase();
    const moves = movesIn(mf, mt).filter(r => (!fj || r.jenis === fj) && (!mq || [r.produk, r.pembekal, r.catatan, r.oleh, r.rujukan].some(v => String(v || '').toLowerCase().includes(mq))))
        .sort((a, b) => (b.tarikh + b.createdAt).localeCompare(a.tarikh + a.createdAt));
    $('#m-table').innerHTML = renderTable('pergerakan', [
        { k: 'tarikh', l: 'Tarikh', t: 'd', csv: r => r.tarikh }, { k: 'jenis', l: 'Jenis', t: 'html', h: r => `<span class="badge ${arahOf(r) > 0 ? 'ok' : 'bad'}">${esc(r.jenis)}</span>`, csv: r => r.jenis },
        { k: 'produk', l: 'Produk' }, { k: 'kuantiti', l: 'Kuantiti', t: 'html', cls: 'num', h: r => `<b class="${arahOf(r) > 0 ? 'pos' : 'neg'}">${arahOf(r) > 0 ? '+' : '−'}${fmtN(r.kuantiti)}</b>`, csv: r => num(r.kuantiti) * arahOf(r) },
        { k: 'jumlahKos', l: 'Kos (RM)', t: 'rm' }, { k: 'pembekal', l: 'Pembekal / Rujukan', f: r => [r.pembekal, r.rujukan].filter(Boolean).join(' · ') },
        { k: 'catatan', l: 'Catatan' }, { k: 'oleh', l: 'Oleh' },
        { k: '_act', l: '', t: 'html', cls: 'act', h: r => `<button class="icon-btn sm danger" title="Padam" data-del-move="${esc(r.id)}">${icon('trash')}</button>` }
    ], moves, { name: 'pergerakan_stok', empty: 'Tiada pergerakan stok dalam tempoh ini.' });
}

/* Modal pergerakan stok: senarai semua produk dengan ruang kuantiti */
function openMove(mode) {
    const titles = { awal: 'Stok Awal (kiraan pertama)', masuk: 'Stok Masuk', keluar: 'Stok Keluar (bukan jualan)' };
    const sm = stockMap();
    const cfg = config();
    const sellers = penjualAktif();
    const jenisOpts = mode === 'keluar' ? JENIS_STOK.filter(j => j.k !== 'Stok Awal' && j.k !== 'Stok Masuk') : [];
    const prods = produkAktif();
    openModal({
        title: titles[mode], size: 'wide',
        body: `${mode === 'awal' ? '<p class="note">Kira semua barang di kedai dan isi jumlahnya. Biasanya dibuat <b>sekali sahaja</b> pada hari pertama guna sistem. Selepas itu guna Stok Masuk / Stok Keluar / Closing.</p>' : ''}
            ${mode === 'keluar' ? '<p class="note">Untuk barang rosak, hilang, luput, diguna untuk rawatan, sampel, atau dipulang. <b>Jualan tidak direkod di sini.</b></p>' : ''}
            <div class="form-grid">
                <label>Tarikh<input type="date" id="mv-date" value="${today()}"></label>
                ${mode === 'keluar' ? `<label>Jenis<select id="mv-jenis">${jenisOpts.map(j => `<option>${esc(j.k)}</option>`).join('')}</select></label>` : ''}
                ${mode === 'masuk' ? '<label>Pembekal<input type="text" id="mv-pembekal" list="dl-pembekal"></label><label>No. invois / DO<input type="text" id="mv-ruj"></label>' : ''}
                <label>Direkod oleh<select id="mv-oleh"><option value="">—</option>${sellers.map(s => `<option ${s === S.lastPenjual ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
                <label class="${mode === 'masuk' ? 'span-4' : 'span-2'}">Catatan / sebab<input type="text" id="mv-note"></label>
            </div>
            <datalist id="dl-pembekal">${[...new Set(T('stok').map(r => r.pembekal).filter(Boolean))].map(p => `<option value="${esc(p)}">`).join('')}</datalist>
            <div class="filters" style="margin-top:12px"><label class="grow">Cari produk<input type="search" id="mv-q" placeholder="Taip untuk tapis..."></label>
            <label>Kategori<select id="mv-kat"><option value="">Semua</option>${cfg.kategori.map(k => `<option>${esc(k)}</option>`).join('')}</select></label></div>
            <div class="table-wrap" style="max-height:46vh;overflow-y:auto;border:1px solid var(--border);border-radius:12px">
            <table class="t entry-table"><thead><tr><th>Produk</th><th class="num">Stok sistem</th><th class="num">Kuantiti</th>${mode !== 'keluar' ? '<th class="num">Kos seunit (RM)<span class="sub" style="text-transform:none">pilihan</span></th>' : ''}</tr></thead>
            <tbody>${prods.map(p => `<tr data-row="${esc(p.id)}" data-kat="${esc(p.kategori)}" data-name="${esc(p.nama.toLowerCase())}"><td><b>${esc(p.nama)}</b><span class="sub">${esc(p.kategori)}</span></td>
                <td class="num">${fmtN(sm.get(String(p.id)).tutup)}</td>
                <td class="num"><input type="number" min="0" step="1" inputmode="decimal" data-q="${esc(p.id)}"></td>
                ${mode !== 'keluar' ? `<td class="num"><input type="number" min="0" step="0.01" inputmode="decimal" data-k="${esc(p.id)}"></td>` : ''}</tr>`).join('')}</tbody></table></div>
            <p class="muted" id="mv-count">0 produk diisi</p>`,
        foot: `<button class="btn" data-close>Batal</button><button class="btn ${mode === 'keluar' ? 'btn-danger' : 'btn-success'}" id="mv-save">${icon('save')} Simpan</button>`
    });
    const filt = () => {
        const q = $('#mv-q').value.trim().toLowerCase(), k = $('#mv-kat').value;
        $$('[data-row]').forEach(tr => { tr.hidden = !((!q || tr.dataset.name.includes(q)) && (!k || tr.dataset.kat === k)); });
    };
    $('#mv-q').oninput = filt; $('#mv-kat').onchange = filt;
    $('#modal-body').oninput = () => { $('#mv-count').textContent = $$('[data-q]').filter(i => num(i.value) > 0).length + ' produk diisi'; };
    $('#mv-save').onclick = () => {
        const tarikh = $('#mv-date').value;
        if (!tarikh) { toast('Pilih tarikh.', 'error'); return; }
        const jenis = mode === 'awal' ? 'Stok Awal' : mode === 'masuk' ? 'Stok Masuk' : $('#mv-jenis').value;
        const arah = jenisInfo(jenis).arah;
        const common = { tarikh, jenis, arah, oleh: $('#mv-oleh').value, catatan: $('#mv-note').value.trim(),
            pembekal: mode === 'masuk' ? $('#mv-pembekal').value.trim() : '', rujukan: mode === 'masuk' ? $('#mv-ruj').value.trim() : '' };
        const changes = [];
        $$('[data-q]').forEach(inp => {
            const q = num(inp.value);
            if (q <= 0) return;
            const p = byId('produk', inp.dataset.q);
            const kosInp = $(`[data-k="${CSS.escape(inp.dataset.q)}"]`);
            const kos = kosInp ? num(kosInp.value) : 0;
            const id = uid('S');
            changes.push({ t: 'stok', id, record: Object.assign({ id, produkId: p.id, produk: p.nama, kuantiti: q, kosSeunit: kos || '', jumlahKos: kos ? round2(kos * q) : '' }, common) });
        });
        if (!changes.length) { toast('Isi kuantiti sekurang-kurangnya satu produk.', 'error'); return; }
        if (mode === 'awal' && T('stok').some(r => r.jenis === 'Stok Awal' && changes.some(c => c.record.produkId === r.produkId))) {
            toast('Nota: sebahagian produk sudah ada Stok Awal. Rekod baru akan DITAMBAH kepada yang lama.', '', 6000);
        }
        if ($('#mv-oleh').value) S.lastPenjual = $('#mv-oleh').value;
        closeModal();
        commit(changes);
        toast(`${changes.length} rekod ${jenis} disimpan.`, 'success');
    };
}

async function deleteMove(id) {
    const r = byId('stok', id);
    if (!r) return;
    if (!(await confirmBox('Padam rekod stok?', `Padam <b>${esc(r.jenis)}</b> ${esc(r.produk)} × ${fmtN(r.kuantiti)} (${fmtD(r.tarikh)})?`, 'Padam'))) return;
    if (!(await requirePin('Padam rekod stok perlu PIN pengurus.'))) return;
    commit([{ t: 'stok', id, record: null }]);
}

/* ---------- CLOSING ---------- */
function closingRecord(d) { return byId('closing', 'CL-' + d); }

function closingCalc(d) {
    const rows = salesIn(d, d);
    const s = sumSales(rows);
    const draft = UI.closingDraft[d] || {};
    const rec = closingRecord(d) || {};
    const v = k => (draft[k] !== undefined ? draft[k] : rec[k]);
    const tunaiSale = rows.filter(r => r.kaedah === KAEDAH_TUNAI).reduce((a, r) => a + num(r.jumlah), 0);
    const qrSale = rows.filter(r => KAEDAH_DIGITAL.includes(r.kaedah)).reduce((a, r) => a + num(r.jumlah), 0);
    const sepatutnya = round2(num(v('float')) + tunaiSale - num(v('belanja')));
    const bezaTunai = isBlank(v('tunaiDikira')) ? '' : round2(num(v('tunaiDikira')) - sepatutnya);
    const bezaQr = isBlank(v('qrDiterima')) ? '' : round2(num(v('qrDiterima')) - qrSale);
    const kiraan = Object.assign({}, rec.kiraan || {}, draft.kiraan || {});
    const sm = stockMap(d, d);
    let bezaStok = 0;
    Object.entries(kiraan).forEach(([pid, q]) => { if (!isBlank(q) && sm.has(pid) && Math.abs(num(q) - sm.get(pid).tutup) > 1e-9) bezaStok++; });
    return { rows, s, v, rec, tunaiSale: round2(tunaiSale), qrSale: round2(qrSale), sepatutnya, bezaTunai, bezaQr, kiraan, sm, bezaStok };
}

function renderClosing() {
    const dEl = $('#c-date');
    if (!dEl.value) dEl.value = today();
    const d = dEl.value;
    const c = closingCalc(d);
    const status = c.rec.status || 'Belum';
    $('#c-status').className = 'badge ' + (status === 'Selesai' ? 'ok' : status === 'Draf' ? 'warn' : '');
    $('#c-status').textContent = status === 'Selesai' ? 'Selesai' : status === 'Draf' ? 'Draf' : 'Belum closing';
    const moves = movesIn(d, d);
    $('#c-stats').innerHTML = [
        statCard('Jualan', fmtRM(c.s.jumlah), `${c.s.transaksi} transaksi · ${fmtN(c.s.unit)} unit`),
        statCard('Keuntungan Kedai', fmtRM(c.s.kedai), '', 'green'),
        statCard('Upah Penjual', fmtRM(c.s.upah), '', 'violet'),
        statCard('Stok Masuk', fmtN(moves.filter(r => jenisInfo(r.jenis).grup === 'masuk').reduce((a, r) => a + num(r.kuantiti), 0)) + ' unit'),
        statCard('Stok Keluar', fmtN(moves.filter(r => arahOf(r) < 0).reduce((a, r) => a + num(r.kuantiti), 0)) + ' unit', 'rosak/hilang/rawatan dll', 'red')
    ].join('');
    const cfg = config();
    const kaedahList = [...new Set(cfg.kaedah.concat(c.rows.map(r => r.kaedah).filter(Boolean)))];
    $('#c-bayar').innerHTML = renderTable('closing_bayar', [{ k: 'k', l: 'Kaedah' }, { k: 'n', l: 'Transaksi', t: 'n', sum: 1 }, { k: 'v', l: 'Jumlah', t: 'rm', sum: 1 }],
        kaedahList.map(k => { const r = c.rows.filter(x => x.kaedah === k); return { k, n: new Set(r.map(x => x.resit)).size, v: r.reduce((a, x) => a + num(x.jumlah), 0) }; }), { total: true, csv: false });
    $('#c-penjual').innerHTML = renderTable('closing_penjual', [{ k: 'k', l: 'Penjual' }, { k: 'unit', l: 'Unit', t: 'n', sum: 1 }, { k: 'jumlah', l: 'Jualan', t: 'rm', sum: 1 }, { k: 'upah', l: 'Upah', t: 'rm', sum: 1 }],
        [...groupBy(c.rows, r => r.penjual)].map(([k, v]) => ({ k, ...sumSales(v) })).sort((a, b) => b.jumlah - a.jumlah), { total: true, csv: false, empty: 'Tiada jualan pada tarikh ini.' });
    // borang tunai
    [['float', '#c-float'], ['belanja', '#c-belanja'], ['butiranBelanja', '#c-butiran'], ['tunaiDikira', '#c-tunai'], ['qrDiterima', '#c-qr'], ['catatan', '#c-catatan']].forEach(([k, sel]) => {
        const val = c.v(k); $(sel).value = isBlank(val) ? '' : val;
    });
    const sellers = [...new Set(penjualAktif().concat(c.v('oleh') ? [c.v('oleh')] : []))];
    $('#c-oleh').innerHTML = '<option value="">— pilih —</option>' + sellers.map(s => `<option ${s === c.v('oleh') ? 'selected' : ''}>${esc(s)}</option>`).join('');
    renderCashResult(c);
    renderClosingTable(d, c);
    // sejarah
    const hist = T('closing').slice().sort((a, b) => b.tarikh.localeCompare(a.tarikh)).slice(0, 60);
    $('#c-history').innerHTML = renderTable('closing_sejarah', [
        { k: 'tarikh', l: 'Tarikh', t: 'd', csv: r => r.tarikh }, { k: 'status', l: 'Status', t: 'html', h: r => `<span class="badge ${r.status === 'Selesai' ? 'ok' : 'warn'}">${esc(r.status)}</span>`, csv: r => r.status },
        { k: 'jualan', l: 'Jualan', t: 'rm' }, { k: 'kedai', l: 'Kedai', t: 'rm' }, { k: 'upah', l: 'Upah', t: 'rm' },
        { k: 'bezaTunai', l: 'Beza Tunai', t: 'html', cls: 'num', h: r => isBlank(r.bezaTunai) ? '-' : `<span class="${num(r.bezaTunai) < 0 ? 'neg' : num(r.bezaTunai) > 0 ? 'pos' : ''}">${fmtRM(r.bezaTunai)}</span>`, csv: r => r.bezaTunai },
        { k: 'bezaStok', l: 'Produk Ada Beza', t: 'n' }, { k: 'oleh', l: 'Ditutup Oleh' },
        { k: '_act', l: '', t: 'html', cls: 'act', h: r => `<button class="btn btn-sm" data-open-closing="${esc(r.tarikh)}">Buka</button>` }
    ], hist, { name: 'sejarah_closing', empty: 'Belum ada closing disimpan.' });
}

function renderCashResult(c) {
    const box = (label, val, cls = '') => `<div class="cash-box ${cls}"><small>${label}</small><b>${val}</b></div>`;
    const bt = c.bezaTunai, bq = c.bezaQr;
    $('#c-cash-result').innerHTML = [
        box('Jualan tunai (sistem)', fmtRM(c.tunaiSale)),
        box('Tunai sepatutnya dalam laci', fmtRM(c.sepatutnya)),
        box('BEZA TUNAI', bt === '' ? 'Belum dikira' : (Math.abs(bt) < 0.005 ? 'SEIMBANG ✓' : (bt < 0 ? 'KURANG ' : 'LEBIH ') + fmtRM(Math.abs(bt))), bt === '' ? '' : Math.abs(bt) < 0.005 ? 'ok' : 'bad'),
        box('Jualan QR / pindahan / e-wallet (sistem)', fmtRM(c.qrSale)),
        box('BEZA QR / PINDAHAN', bq === '' ? 'Belum disemak' : (Math.abs(bq) < 0.005 ? 'SEIMBANG ✓' : (bq < 0 ? 'KURANG ' : 'LEBIH ') + fmtRM(Math.abs(bq))), bq === '' ? '' : Math.abs(bq) < 0.005 ? 'ok' : 'bad')
    ].join('');
}

function renderClosingTable(d, c) {
    const f = UI.closingFilter;
    const prods = produkAktif().filter(p => {
        const o = c.sm.get(String(p.id));
        const k = c.kiraan[p.id];
        if (f === 'gerak') return o.masuk || o.jual || o.keluar || o.tambah;
        if (f === 'beza') return !isBlank(k) && Math.abs(num(k) - o.tutup) > 1e-9;
        return true;
    });
    const rowHTML = p => {
        const o = c.sm.get(String(p.id));
        const k = c.kiraan[p.id];
        const beza = isBlank(k) ? '' : round2(num(k) - o.tutup);
        return `<tr data-cl="${esc(p.id)}"><td><b>${esc(p.nama)}</b><span class="sub">${esc(p.kategori)}</span></td>
            <td class="num">${fmtN(o.buka)}</td><td class="num">${o.masuk + o.tambah ? '+' + fmtN(o.masuk + o.tambah) : '-'}</td>
            <td class="num">${o.jual ? '−' + fmtN(o.jual) : '-'}</td><td class="num">${o.keluar ? '−' + fmtN(o.keluar) : '-'}</td>
            <td class="num"><b>${fmtN(o.tutup)}</b></td>
            <td class="num"><input class="cnt" type="number" min="0" step="1" inputmode="decimal" data-count="${esc(p.id)}" value="${isBlank(k) ? '' : esc(k)}" aria-label="Kiraan fizikal ${esc(p.nama)}"></td>
            <td class="num" data-beza>${bezaCell(beza)}</td></tr>`;
    };
    $('#c-table').innerHTML = prods.length ? `<table class="t"><thead><tr><th>Produk</th><th class="num">Stok Buka</th><th class="num">+ Masuk</th><th class="num">− Terjual</th><th class="num">− Keluar</th>
        <th class="num">Stok Tutup (sistem)</th><th class="num">Kiraan Fizikal</th><th class="num">Beza</th></tr></thead><tbody>${prods.map(rowHTML).join('')}</tbody></table>`
        : '<div class="empty">Tiada produk untuk tapisan ini.</div>';
    $$('#c-filter .chip').forEach(b => b.classList.toggle('active', b.dataset.f === f));
    $$('[data-count]').forEach(inp => inp.oninput = () => {
        const dr = UI.closingDraft[d] = UI.closingDraft[d] || {};
        dr.kiraan = dr.kiraan || {};
        dr.kiraan[inp.dataset.count] = inp.value === '' ? '' : num(inp.value);
        const o = c.sm.get(inp.dataset.count);
        $('[data-beza]', inp.closest('tr')).innerHTML = bezaCell(inp.value === '' ? '' : round2(num(inp.value) - o.tutup));
    });
    $$('[data-count]').forEach(inp => inp.onkeydown = e => {
        if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); const all = $$('[data-count]'); const n = all[all.indexOf(inp) + 1]; if (n) n.focus(); }
        if (e.key === 'ArrowUp') { e.preventDefault(); const all = $$('[data-count]'); const n = all[all.indexOf(inp) - 1]; if (n) n.focus(); }
    });
}
function bezaCell(b) {
    if (b === '') return '<span class="muted">-</span>';
    if (Math.abs(b) < 1e-9) return '<span class="badge ok">Sama</span>';
    return `<span class="badge bad">${b < 0 ? 'KURANG ' + fmtN(-b) : 'LEBIH ' + fmtN(b)}</span>`;
}

function readClosingForm(d) {
    const dr = UI.closingDraft[d] = UI.closingDraft[d] || {};
    const g = sel => $(sel).value;
    dr.float = g('#c-float'); dr.belanja = g('#c-belanja'); dr.butiranBelanja = g('#c-butiran'); dr.tunaiDikira = g('#c-tunai');
    dr.qrDiterima = g('#c-qr'); dr.catatan = g('#c-catatan'); dr.oleh = g('#c-oleh');
    return dr;
}

async function saveClosing(finish) {
    const d = $('#c-date').value;
    if (!d) return;
    readClosingForm(d);
    const existing = closingRecord(d);
    if (existing && existing.status === 'Selesai' && !(await requirePin('Closing ini sudah Selesai. Perubahan perlu PIN pengurus.'))) return;
    const c = closingCalc(d);
    if (finish) {
        if (!c.v('oleh')) { toast('Pilih "Ditutup oleh".', 'error'); $('#c-oleh').focus(); return; }
        if (isBlank(c.v('tunaiDikira'))) { if (!(await confirmBox('Tunai belum dikira', 'Tunai dalam laci belum diisi. Teruskan closing tanpa semakan tunai?', 'Teruskan', false))) return; }
    }
    const changes = [];
    if (finish && c.bezaStok) {
        const list = produkAktif().filter(p => !isBlank(c.kiraan[p.id]) && Math.abs(num(c.kiraan[p.id]) - c.sm.get(String(p.id)).tutup) > 1e-9)
            .map(p => ({ p, beza: round2(num(c.kiraan[p.id]) - c.sm.get(String(p.id)).tutup) }));
        const ok = await confirmBox('Selaraskan stok?', `${list.length} produk ada beza antara kiraan fizikal dan sistem:<br><br>${list.map(x => `• ${esc(x.p.nama)}: <b>${x.beza < 0 ? 'KURANG ' + fmtN(-x.beza) : 'LEBIH ' + fmtN(x.beza)}</b>`).join('<br>')}
            <br><br>Pastikan tiada jualan / stok masuk yang tertinggal. Tekan <b>Selaraskan</b> untuk rekod beza ini sebagai "Beza Kiraan" supaya stok sistem = stok sebenar.`, 'Selaraskan & Selesai', false);
        if (!ok) return;
        list.forEach(x => {
            const jenis = x.beza < 0 ? 'Beza Kiraan (Kurang)' : 'Beza Kiraan (Lebih)';
            const id = uid('S');
            changes.push({ t: 'stok', id, record: { id, tarikh: d, jenis, arah: jenisInfo(jenis).arah, produkId: x.p.id, produk: x.p.nama, kuantiti: Math.abs(x.beza),
                kosSeunit: '', jumlahKos: '', pembekal: '', rujukan: 'CL-' + d, catatan: 'Penyelarasan semasa closing', oleh: c.v('oleh') } });
        });
    }
    const rec = Object.assign({}, existing || {}, {
        id: 'CL-' + d, tarikh: d, status: finish ? 'Selesai' : (existing && existing.status === 'Selesai' ? 'Selesai' : 'Draf'),
        float: isBlank(c.v('float')) ? '' : num(c.v('float')), belanja: isBlank(c.v('belanja')) ? '' : num(c.v('belanja')), butiranBelanja: c.v('butiranBelanja') || '',
        tunaiDikira: isBlank(c.v('tunaiDikira')) ? '' : num(c.v('tunaiDikira')), qrDiterima: isBlank(c.v('qrDiterima')) ? '' : num(c.v('qrDiterima')),
        jualan: c.s.jumlah, kedai: c.s.kedai, upah: c.s.upah, jualanTunai: c.tunaiSale, jualanQr: c.qrSale, tunaiSepatutnya: c.sepatutnya,
        bezaTunai: c.bezaTunai, bezaQr: c.bezaQr, bezaStok: finish ? 0 : c.bezaStok, kiraan: c.kiraan, oleh: c.v('oleh') || '', catatan: c.v('catatan') || '',
        selesaiPada: finish ? nowISO() : (existing && existing.selesaiPada) || ''
    });
    if (finish && changes.length) rec.catatan = (rec.catatan ? rec.catatan + ' · ' : '') + `${changes.length} produk diselaraskan`;
    changes.push({ t: 'closing', id: rec.id, record: rec });
    delete UI.closingDraft[d];
    commit(changes);
    toast(finish ? `Closing ${fmtD(d)} selesai.` : 'Draf closing disimpan.', 'success');
}

function printClosing() {
    const d = $('#c-date').value;
    readClosingForm(d);
    const c = closingCalc(d);
    const cfg = config();
    const kaedah = [...new Set(cfg.kaedah.concat(c.rows.map(r => r.kaedah)))].map(k => ({ k, v: c.rows.filter(r => r.kaedah === k).reduce((a, r) => a + num(r.jumlah), 0) })).filter(x => x.v);
    const byP = [...groupBy(c.rows, r => r.penjual)].map(([k, v]) => ({ k, ...sumSales(v) }));
    const prods = produkAktif().map(p => ({ p, o: c.sm.get(String(p.id)), k: c.kiraan[p.id] })).filter(x => x.o.buka || x.o.masuk || x.o.jual || x.o.keluar || x.o.tambah || x.o.tutup || !isBlank(x.k));
    const html = `<h2>Closing Harian — ${fmtDLong(d)}</h2>
        <div class="kv"><div><small>Jualan</small><b>${fmtRM(c.s.jumlah)}</b></div><div><small>Keuntungan kedai</small><b>${fmtRM(c.s.kedai)}</b></div>
        <div><small>Upah penjual</small><b>${fmtRM(c.s.upah)}</b></div><div><small>Transaksi / unit</small><b>${c.s.transaksi} / ${fmtN(c.s.unit)}</b></div></div>
        <h3>Semakan tunai</h3><table><tbody>
        <tr><td>Duit float pagi</td><td class="num">${fmtRM(c.v('float'))}</td></tr><tr><td>+ Jualan tunai</td><td class="num">${fmtRM(c.tunaiSale)}</td></tr>
        <tr><td>− Belanja dari laci ${c.v('butiranBelanja') ? '(' + esc(c.v('butiranBelanja')) + ')' : ''}</td><td class="num">${fmtRM(c.v('belanja'))}</td></tr>
        <tr><td><b>Tunai sepatutnya</b></td><td class="num"><b>${fmtRM(c.sepatutnya)}</b></td></tr><tr><td>Tunai dikira</td><td class="num">${isBlank(c.v('tunaiDikira')) ? '-' : fmtRM(c.v('tunaiDikira'))}</td></tr>
        <tr><td><b>Beza tunai</b></td><td class="num"><b>${c.bezaTunai === '' ? '-' : fmtRM(c.bezaTunai)}</b></td></tr>
        <tr><td>QR/pindahan (sistem / diterima)</td><td class="num">${fmtRM(c.qrSale)} / ${isBlank(c.v('qrDiterima')) ? '-' : fmtRM(c.v('qrDiterima'))}</td></tr></tbody></table>
        <h3>Kutipan ikut kaedah</h3><table><tbody>${kaedah.map(x => `<tr><td>${esc(x.k)}</td><td class="num">${fmtRM(x.v)}</td></tr>`).join('') || '<tr><td colspan="2">Tiada</td></tr>'}</tbody></table>
        <h3>Jualan ikut penjual</h3><table><thead><tr><th>Penjual</th><th class="num">Unit</th><th class="num">Jualan</th><th class="num">Upah</th></tr></thead><tbody>
        ${byP.map(x => `<tr><td>${esc(x.k)}</td><td class="num">${fmtN(x.unit)}</td><td class="num">${fmtRM(x.jumlah)}</td><td class="num">${fmtRM(x.upah)}</td></tr>`).join('') || '<tr><td colspan="4">Tiada</td></tr>'}</tbody></table>
        <h3>Stok</h3><table><thead><tr><th>Produk</th><th class="num">Buka</th><th class="num">Masuk</th><th class="num">Terjual</th><th class="num">Keluar</th><th class="num">Tutup</th><th class="num">Kiraan</th><th class="num">Beza</th></tr></thead><tbody>
        ${prods.map(x => { const b = isBlank(x.k) ? '' : round2(num(x.k) - x.o.tutup); return `<tr><td>${esc(x.p.nama)}</td><td class="num">${fmtN(x.o.buka)}</td><td class="num">${fmtN(x.o.masuk + x.o.tambah)}</td><td class="num">${fmtN(x.o.jual)}</td><td class="num">${fmtN(x.o.keluar)}</td><td class="num">${fmtN(x.o.tutup)}</td><td class="num">${isBlank(x.k) ? '' : fmtN(x.k)}</td><td class="num">${b === '' ? '' : fmtSigned(b)}</td></tr>`; }).join('')}</tbody></table>
        <p>Ditutup oleh: <b>${esc(c.v('oleh') || '-')}</b> ${c.v('catatan') ? '· ' + esc(c.v('catatan')) : ''}</p>
        <div class="sign"><div>Tandatangan staf</div><div>Tandatangan pengurus</div></div>`;
    printDoc('Closing Harian ' + fmtD(d), html);
}

/* ---------- PENJUAL & UPAH ---------- */
function renderPenjual() {
    periodChips($('#p-period'), UI.pPeriod, p => { UI.pPeriod = p; UI.penjualDetail = ''; renderPenjual(); paintIcons($('[data-panel="penjual"]')); });
    let [from, to] = periodRange(UI.pPeriod, '#p-from', '#p-to');
    if (UI.pPeriod !== 'custom') { $('#p-from').value = from; $('#p-to').value = to; }
    const rows = salesIn(from, to);
    const names = [...new Set(config().penjual.map(p => p.nama).concat(rows.map(r => r.penjual)))];
    const data = names.map(n => {
        const mine = rows.filter(r => r.penjual === n);
        const upahDiterima = rows.filter(r => r.penerimaUpah === n).reduce((a, r) => a + num(r.upah), 0);
        return { nama: n, ...sumSales(mine), upahDiterima: round2(upahDiterima) };
    }).filter(x => x.jumlah || x.upahDiterima || penjualAktif().includes(x.nama)).sort((a, b) => b.jumlah - a.jumlah);
    $('#p-table').innerHTML = renderTable('penjual', [
        { k: 'nama', l: 'Penjual', t: 'html', h: r => `<button class="link" data-penjual="${esc(r.nama)}">${esc(r.nama)}</button>`, csv: r => r.nama },
        { k: 'transaksi', l: 'Transaksi', t: 'n', sum: 1 }, { k: 'unit', l: 'Unit Dijual', t: 'n', sum: 1 },
        { k: 'jumlah', l: 'Jumlah Jualan', t: 'rm', sum: 1 }, { k: 'kedai', l: 'Keuntungan Kedai', t: 'rm', sum: 1 },
        { k: 'upahDiterima', l: 'Upah Diterima', t: 'rm', sum: 1 },
        { k: '_act', l: '', t: 'html', cls: 'act', h: r => `<button class="btn btn-sm" data-penjual="${esc(r.nama)}">Butiran</button> <button class="btn btn-sm" data-slip="${esc(r.nama)}">${icon('print')} Penyata</button>` }
    ], data, { total: true, name: `penjual_${from}_${to}`, empty: 'Tiada penjual / jualan.' });
    // penerima upah selain penjual (cth. pemilik produk)
    const others = [...groupBy(rows.filter(r => r.penerimaUpah && r.penerimaUpah !== r.penjual && num(r.upah)), r => r.penerimaUpah)]
        .map(([k, v]) => ({ k, unit: v.reduce((a, r) => a + num(r.kuantiti), 0), upah: v.reduce((a, r) => a + num(r.upah), 0) }));
    $('#p-recipient').innerHTML = others.length ? `<h3 class="section-title">Bayaran kepada Pemilik Produk</h3><div class="card flush">${renderTable('pemilik', [
        { k: 'k', l: 'Pemilik Produk' }, { k: 'unit', l: 'Unit Terjual', t: 'n', sum: 1 }, { k: 'upah', l: 'Perlu Dibayar', t: 'rm', sum: 1 }], others, { total: true, name: 'bayaran_pemilik' })}</div>` : '';
    renderPenjualDetail(rows, from, to);
}

function renderPenjualDetail(rows, from, to) {
    const n = UI.penjualDetail;
    const el = $('#p-detail');
    if (!n) { el.innerHTML = ''; return; }
    const mine = rows.filter(r => r.penjual === n);
    const byProd = [...groupBy(mine, r => r.produk)].map(([k, v]) => ({ k, ...sumSales(v) })).sort((a, b) => b.jumlah - a.jumlah);
    const byDay = [...groupBy(mine, r => r.tarikh)].map(([k, v]) => ({ k, ...sumSales(v) })).sort((a, b) => a.k.localeCompare(b.k));
    el.innerHTML = `<h3 class="section-title">${esc(n)} · ${fmtD(from)} – ${fmtD(to)}</h3><div class="grid-2">
        <div class="card flush"><div class="card-head pad"><h3>Ikut Produk</h3></div>${renderTable('penjual_produk', [{ k: 'k', l: 'Produk' }, { k: 'unit', l: 'Unit', t: 'n', sum: 1 }, { k: 'jumlah', l: 'Jualan', t: 'rm', sum: 1 }, { k: 'upah', l: 'Upah', t: 'rm', sum: 1 }], byProd, { total: true, name: 'penjual_' + n + '_produk' })}</div>
        <div class="card flush"><div class="card-head pad"><h3>Ikut Hari</h3></div>${renderTable('penjual_hari', [{ k: 'k', l: 'Tarikh', t: 'd', csv: r => r.k }, { k: 'transaksi', l: 'Transaksi', t: 'n', sum: 1 }, { k: 'unit', l: 'Unit', t: 'n', sum: 1 }, { k: 'jumlah', l: 'Jualan', t: 'rm', sum: 1 }, { k: 'upah', l: 'Upah', t: 'rm', sum: 1 }], byDay, { total: true, name: 'penjual_' + n + '_hari' })}</div></div>`;
    paintIcons(el);
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function printSlip(n) {
    const [from, to] = [$('#p-from').value, $('#p-to').value];
    const rows = salesIn(from, to);
    const mine = rows.filter(r => r.penjual === n);
    const upahRows = rows.filter(r => r.penerimaUpah === n);
    const s = sumSales(mine);
    const upah = round2(upahRows.reduce((a, r) => a + num(r.upah), 0));
    const lines = mine.slice().sort((a, b) => (a.tarikh + a.masa).localeCompare(b.tarikh + b.masa));
    printDoc('Penyata Jualan & Upah', `<h2>Penyata Jualan &amp; Upah — ${esc(n)}</h2><p>Tempoh: <b>${fmtD(from)} – ${fmtD(to)}</b></p>
        <div class="kv"><div><small>Transaksi</small><b>${s.transaksi}</b></div><div><small>Unit dijual</small><b>${fmtN(s.unit)}</b></div>
        <div><small>Jumlah jualan</small><b>${fmtRM(s.jumlah)}</b></div><div><small>UPAH DITERIMA</small><b>${fmtRM(upah)}</b></div></div>
        <table><thead><tr><th>Tarikh</th><th>Resit</th><th>Produk</th><th class="num">Unit</th><th class="num">Harga</th><th class="num">Jumlah</th><th class="num">Upah</th></tr></thead><tbody>
        ${lines.map(l => `<tr><td>${fmtD(l.tarikh)}</td><td>${esc(l.resit)}</td><td>${esc(l.produk)}</td><td class="num">${fmtN(l.kuantiti)}</td><td class="num">${fmtRM(l.harga)}</td><td class="num">${fmtRM(l.jumlah)}</td><td class="num">${l.penerimaUpah === n ? fmtRM(l.upah) : '-'}</td></tr>`).join('')}
        </tbody><tfoot><tr><td colspan="3">JUMLAH</td><td class="num">${fmtN(s.unit)}</td><td></td><td class="num">${fmtRM(s.jumlah)}</td><td class="num">${fmtRM(upah)}</td></tr></tfoot></table>
        <div class="sign"><div>Diterima oleh (${esc(n)})</div><div>Disahkan oleh pengurus</div></div>`);
}

/* ---------- LAPORAN ---------- */
function renderLaporan() {
    periodChips($('#l-period'), UI.lPeriod, p => { UI.lPeriod = p; renderLaporan(); paintIcons($('[data-panel="laporan"]')); });
    const [from, to] = periodRange(UI.lPeriod, '#l-from', '#l-to');
    if (UI.lPeriod !== 'custom') { $('#l-from').value = from; $('#l-to').value = to; }
    const rows = salesIn(from, to);
    const s = sumSales(rows);
    const moves = movesIn(from, to);
    const sm = stockMap(from, to);
    const closings = T('closing').filter(c => c.tarikh >= from && c.tarikh <= to);
    const kosMasuk = moves.filter(r => r.jenis === 'Stok Masuk').reduce((a, r) => a + num(r.jumlahKos), 0);
    const bezaTunai = closings.reduce((a, c) => a + num(c.bezaTunai), 0);
    const days = Math.round((parseD(to) - parseD(from)) / 864e5) + 1;
    $('#l-stats').innerHTML = [
        statCard('Jumlah Jualan', fmtRM(s.jumlah), `${s.transaksi} transaksi · purata ${fmtRM(s.jumlah / days)}/hari`),
        statCard('Keuntungan Kedai', fmtRM(s.kedai), '', 'green'),
        statCard('Upah Penjual', fmtRM(s.upah), '', 'violet'),
        statCard('Unit Terjual', fmtN(s.unit)),
        statCard('Kos Stok Masuk', fmtRM(kosMasuk), 'jika kos diisi semasa stok masuk', 'amber'),
        statCard('Stok Keluar (nilai @ harga jual)', fmtRM(lossValue(moves)), fmtN(moves.filter(r => arahOf(r) < 0).reduce((a, r) => a + num(r.kuantiti), 0)) + ' unit', 'red'),
        statCard('Beza Tunai (closing)', `<span class="${bezaTunai < 0 ? 'neg' : bezaTunai > 0 ? 'pos' : ''}">${fmtRM(bezaTunai)}</span>`, `${closings.filter(c => c.status === 'Selesai').length} / ${days} hari closing selesai`, 'amber')
    ].join('');
    const prodRows = produkSorted().map(p => ({ p, ...sm.get(String(p.id)) })).filter(x => x.p.aktif !== 'Tidak' || x.jual || x.masuk || x.keluar || x.buka || x.tutup);
    const katRows = [...groupBy(rows, r => r.kategori || '-')].map(([k, v]) => ({ k, ...sumSales(v) })).sort((a, b) => b.jumlah - a.jumlah);
    const bayarRows = [...groupBy(rows, r => r.kaedah || '-')].map(([k, v]) => ({ k, ...sumSales(v) })).sort((a, b) => b.jumlah - a.jumlah);
    const jenisRows = JENIS_STOK.map(j => { const v = moves.filter(r => r.jenis === j.k); return { k: j.k, arah: j.arah, n: v.length, unit: v.reduce((a, r) => a + num(r.kuantiti), 0), nilai: j.arah < 0 ? lossValue(v) : 0, kos: v.reduce((a, r) => a + num(r.jumlahKos), 0) }; }).filter(x => x.n);
    const dayRows = [];
    for (let d = from; d <= to && dayRows.length < 400; d = addDays(d, 1)) {
        const v = rows.filter(r => r.tarikh === d);
        const cl = closingRecord(d);
        dayRows.push({ d, ...sumSales(v), cl: cl ? cl.status : '', bt: cl ? cl.bezaTunai : '' });
    }
    $('#l-body').innerHTML = `
        <div class="card flush"><div class="card-head pad"><h3>Prestasi Setiap Produk</h3></div>${renderTable('lap_produk', [
            { k: 'kod', l: 'Kod', f: r => r.p.kod }, { k: 'nama', l: 'Produk', f: r => r.p.nama }, { k: 'kat', l: 'Kategori', f: r => r.p.kategori },
            { k: 'buka', l: 'Stok Awal Tempoh', t: 'n', sum: 1 }, { k: 'masuk', l: '+ Masuk', t: 'n', sum: 1, f: r => r.masuk + r.tambah },
            { k: 'jual', l: '− Terjual', t: 'n', sum: 1 }, { k: 'keluar', l: '− Keluar', t: 'n', sum: 1 }, { k: 'tutup', l: 'Stok Akhir', t: 'n', sum: 1 },
            { k: 'jualRM', l: 'Jualan', t: 'rm', sum: 1 }, { k: 'kedai', l: 'Kedai', t: 'rm', sum: 1 }, { k: 'upah', l: 'Upah', t: 'rm', sum: 1 }
        ], prodRows, { total: true, name: `produk_${from}_${to}` })}</div>
        <div class="grid-3">
            <div class="card flush"><div class="card-head pad"><h3>Ikut Kategori</h3></div>${renderTable('lap_kat', [{ k: 'k', l: 'Kategori' }, { k: 'unit', l: 'Unit', t: 'n', sum: 1 }, { k: 'jumlah', l: 'Jualan', t: 'rm', sum: 1 }, { k: 'kedai', l: 'Kedai', t: 'rm', sum: 1 }], katRows, { total: true, name: 'kategori' })}</div>
            <div class="card flush"><div class="card-head pad"><h3>Ikut Kaedah Bayaran</h3></div>${renderTable('lap_bayar', [{ k: 'k', l: 'Kaedah' }, { k: 'transaksi', l: 'Transaksi', t: 'n', sum: 1 }, { k: 'jumlah', l: 'Jualan', t: 'rm', sum: 1 }], bayarRows, { total: true, name: 'kaedah_bayaran' })}</div>
            <div class="card flush"><div class="card-head pad"><h3>Pergerakan Stok Ikut Jenis</h3></div>${renderTable('lap_jenis', [{ k: 'k', l: 'Jenis' }, { k: 'unit', l: 'Unit', t: 'n' }, { k: 'nilai', l: 'Nilai @ Harga Jual', t: 'rm', sum: 1 }, { k: 'kos', l: 'Kos', t: 'rm', sum: 1 }], jenisRows, { total: true, name: 'stok_ikut_jenis', empty: 'Tiada pergerakan stok.' })}</div>
        </div>
        <div class="card flush"><div class="card-head pad"><h3>Ringkasan Harian</h3></div>${renderTable('lap_hari', [
            { k: 'd', l: 'Tarikh', t: 'html', h: r => fmtDLong(r.d), csv: r => r.d }, { k: 'transaksi', l: 'Transaksi', t: 'n', sum: 1 }, { k: 'unit', l: 'Unit', t: 'n', sum: 1 },
            { k: 'jumlah', l: 'Jualan', t: 'rm', sum: 1 }, { k: 'kedai', l: 'Kedai', t: 'rm', sum: 1 }, { k: 'upah', l: 'Upah', t: 'rm', sum: 1 },
            { k: 'cl', l: 'Closing', t: 'html', h: r => r.cl ? `<span class="badge ${r.cl === 'Selesai' ? 'ok' : 'warn'}">${esc(r.cl)}</span>` : '<span class="badge">Belum</span>', csv: r => r.cl || 'Belum' },
            { k: 'bt', l: 'Beza Tunai', t: 'rm', sum: 1 }
        ], dayRows.reverse(), { total: true, name: `harian_${from}_${to}` })}</div>`;
}

function printLaporan() {
    const from = $('#l-from').value, to = $('#l-to').value;
    const stats = $$('#l-stats .stat').map(s => `<div><small>${esc($('h4', s).textContent)}</small><b>${esc($('.v', s).textContent)}</b></div>`).join('');
    const clone = $('#l-body').cloneNode(true);
    $$('button', clone).forEach(b => b.remove());
    printDoc('Laporan ' + fmtD(from) + ' – ' + fmtD(to), `<h2>Laporan ${fmtD(from)} – ${fmtD(to)}</h2><div class="kv">${stats}</div>${clone.innerHTML.replace(/<div class="card-head pad"><h3>/g, '<h3>').replace(/<\/h3><\/div>/g, '</h3>')}`);
}

/* ---------- PRODUK ---------- */
function renderProduk() {
    const cfg = config();
    fillSelect($('#pr-kat'), cfg.kategori, 'Semua');
    const q = $('#pr-cari').value.trim().toLowerCase(), fk = $('#pr-kat').value, fa = $('#pr-aktif').value;
    const sm = stockMap();
    const rows = produkSorted().filter(p => (!q || p.nama.toLowerCase().includes(q) || String(p.kod).toLowerCase().includes(q)) && (!fk || p.kategori === fk) && (fa === '' || (fa === '1') === (p.aktif !== 'Tidak')));
    $('#pr-table').innerHTML = renderTable('produk', [
        { k: 'kod', l: 'Kod' }, { k: 'nama', l: 'Produk', t: 'html', h: p => `<b>${esc(p.nama)}</b>${p.catatan ? `<span class="sub">${esc(p.catatan)}</span>` : ''}`, csv: p => p.nama },
        { k: 'kategori', l: 'Kategori' }, { k: 'harga', l: 'Harga Jual', t: 'rm' },
        { k: 'tolakKedai', l: 'Tolak Kedai', t: 'html', cls: 'num', h: p => tolakSet(p) ? fmtRM(p.tolakKedai) : '<span class="badge warn">Belum set</span>', csv: p => p.tolakKedai },
        { k: 'upah', l: 'Upah / Unit', t: 'html', cls: 'num', h: p => tolakSet(p) ? fmtRM(Math.max(0, num(p.harga) - num(p.tolakKedai))) : '-', csv: p => tolakSet(p) ? round2(Math.max(0, num(p.harga) - num(p.tolakKedai))) : '' },
        { k: 'pemilik', l: 'Upah Kepada', f: p => p.pemilik || 'Penjual' },
        { k: 'stok', l: 'Stok', t: 'n', f: p => sm.get(String(p.id)).tutup }, { k: 'stokMin', l: 'Min', t: 'n' },
        { k: 'aktif', l: 'Status', t: 'html', h: p => p.aktif === 'Tidak' ? '<span class="badge">Tidak aktif</span>' : '<span class="badge ok">Aktif</span>', csv: p => p.aktif },
        { k: '_act', l: '', t: 'html', cls: 'act', h: p => `<button class="icon-btn sm" title="Edit" data-edit-produk="${esc(p.id)}">${icon('edit')}</button>` }
    ], rows, { name: 'senarai_produk', empty: 'Tiada produk.' });
}

async function openProduk(id = null) {
    if (!(await requirePin(id ? 'Edit produk / harga perlu PIN pengurus.' : 'Tambah produk perlu PIN pengurus.'))) return;
    const cfg = config();
    const p = id ? byId('produk', id) : null;
    const nextNo = T('produk').reduce((m, x) => Math.max(m, parseInt(String(x.kod).replace(/\D/g, ''), 10) || 0), 0) + 1;
    const kod = p ? p.kod : 'P' + String(nextNo).padStart(3, '0');
    const owners = [...new Set(T('produk').map(x => x.pemilik).filter(Boolean))];
    openModal({
        title: p ? 'Edit Produk' : 'Tambah Produk',
        body: `<div class="form-grid">
            <label>Kod<input type="text" id="f-kod" value="${esc(kod)}"></label>
            <label class="span-3">Nama produk *<input type="text" id="f-nama" value="${esc(p ? p.nama : '')}" placeholder="cth. Minyak Saraf PSD 60ML"></label>
            <label class="span-2">Kategori<select id="f-kat">${cfg.kategori.map(k => `<option ${p && p.kategori === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></label>
            <label>Harga jual (RM) *<input type="number" min="0" step="0.01" id="f-harga" value="${p ? esc(p.harga) : ''}"></label>
            <label>Tolak kedai (RM)<input type="number" min="0" step="0.01" id="f-tolak" value="${p && tolakSet(p) ? esc(p.tolakKedai) : ''}"><span class="hint">Keuntungan kedai seunit</span></label>
            <div class="span-4 note" id="f-split"></div>
            <label class="span-2">Upah dibayar kepada<input type="text" id="f-pemilik" list="dl-owner" value="${esc(p ? p.pemilik : '')}" placeholder="Kosong = penjual yang jual"><span class="hint">Isi nama pemilik produk jika upah bukan untuk staf yang jual (cth. barang konsainan)</span></label>
            <datalist id="dl-owner">${owners.map(o => `<option value="${esc(o)}">`).join('')}</datalist>
            <label>Stok minimum<input type="number" min="0" step="1" id="f-min" value="${p ? esc(p.stokMin) : 5}"><span class="hint">Amaran "Perlu Order"</span></label>
            <label>Status<select id="f-aktif"><option value="Ya">Aktif</option><option value="Tidak" ${p && p.aktif === 'Tidak' ? 'selected' : ''}>Tidak aktif</option></select></label>
            <label class="span-4">Catatan<input type="text" id="f-catatan" value="${esc(p ? p.catatan : '')}"></label>
        </div>
        <p class="muted" style="font-size:.78rem">Perubahan harga hanya untuk jualan baru — jualan lama kekal dengan harga asal. Produk yang sudah ada jualan tidak boleh dipadam; tukar status kepada "Tidak aktif".</p>`,
        foot: `<button class="btn" data-close>Batal</button><button class="btn btn-primary" id="f-save">${icon('save')} Simpan</button>`
    });
    const upd = () => {
        const h = num($('#f-harga').value), t = $('#f-tolak').value;
        $('#f-split').innerHTML = isBlank(t) ? 'Tolak kedai belum ditetapkan — seluruh harga dikira sebagai keuntungan kedai sehingga ditetapkan.'
            : num(t) > h ? '<b>Tolak kedai lebih besar daripada harga jual.</b>'
            : `Setiap unit: Harga <b>${fmtRM(h)}</b> = Kedai <b>${fmtRM(num(t))}</b> + Upah <b>${fmtRM(h - num(t))}</b>${num(t) === h ? ' (tiada upah)' : ''}`;
    };
    $('#f-harga').oninput = upd; $('#f-tolak').oninput = upd; upd();
    $('#f-save').onclick = () => {
        const nama = $('#f-nama').value.trim();
        if (!nama) { toast('Isi nama produk.', 'error'); return; }
        if (isBlank($('#f-harga').value)) { toast('Isi harga jual.', 'error'); return; }
        if (T('produk').some(x => x.nama.toLowerCase() === nama.toLowerCase() && x.id !== (p && p.id))) { toast('Nama produk ini sudah wujud.', 'error'); return; }
        const tk = $('#f-tolak').value;
        if (!isBlank(tk) && num(tk) > num($('#f-harga').value)) { toast('Tolak kedai tidak boleh melebihi harga jual.', 'error'); return; }
        const pid = p ? p.id : 'P' + Date.now().toString(36).toUpperCase();
        const rec = Object.assign({}, p || { sort: T('produk').length + 1 }, {
            id: pid, kod: $('#f-kod').value.trim() || pid, nama, kategori: $('#f-kat').value, harga: num($('#f-harga').value),
            tolakKedai: isBlank(tk) ? '' : num(tk), pemilik: $('#f-pemilik').value.trim(), stokMin: num($('#f-min').value), aktif: $('#f-aktif').value,
            catatan: $('#f-catatan').value.trim()
        });
        if (rec.catatan === 'Tolak kedai belum ditetapkan' && !isBlank(tk)) rec.catatan = '';
        closeModal();
        commit([{ t: 'produk', id: pid, record: rec }]);
        toast(p ? 'Produk dikemaskini.' : 'Produk ditambah. Masukkan stoknya melalui Stok Masuk.', 'success');
    };
    setTimeout(() => $('#f-nama').focus(), 50);
}

/* ---------- TETAPAN ---------- */
let TDRAFT = null;
function renderTetapan() {
    const cfg = config();
    if (!TDRAFT) TDRAFT = JSON.parse(JSON.stringify(cfg));
    const listEditor = (key, items, isPenjual) => `<div class="list-edit" data-list="${key}">${items.map((it, i) => `<div class="row">
        <input type="text" value="${esc(isPenjual ? it.nama : it)}" data-i="${i}" aria-label="Nama">
        ${isPenjual ? `<label class="check" style="font-size:.76rem"><input type="checkbox" data-aktif="${i}" ${it.aktif ? 'checked' : ''}> Aktif</label>` : ''}
        <button type="button" class="icon-btn sm danger" data-del="${i}" aria-label="Buang">${icon('x')}</button></div>`).join('')}
        <button type="button" class="btn btn-sm" data-add="${key}" style="align-self:flex-start">${icon('plus')} Tambah</button></div>`;
    $('#t-body').innerHTML = `<div class="t-grid">
        <div class="card"><div class="card-head"><h3>Penjual / Staf</h3></div>
            <p class="muted" style="margin-top:0">Nama yang dipilih semasa rekod jualan. Nyahaktif staf yang berhenti — rekod lama kekal.</p>${listEditor('penjual', TDRAFT.penjual, true)}</div>
        <div class="card"><div class="card-head"><h3>Kedai</h3></div>
            <div class="form-grid" style="grid-template-columns:1fr"><label>Nama kedai<input type="text" id="t-nama" value="${esc(TDRAFT.namaKedai)}"></label></div>
            <h3 style="font-size:.9rem;margin:16px 0 8px">Kaedah Bayaran</h3>
            <p class="muted" style="margin-top:0;font-size:.78rem">"Tunai" disemak dengan duit laci. "QR / DuitNow", "Pindahan Bank" &amp; "TNG eWallet" disemak dengan apl bank semasa closing.</p>${listEditor('kaedah', TDRAFT.kaedah)}</div>
        <div class="card"><div class="card-head"><h3>Kategori Produk</h3></div>${listEditor('kategori', TDRAFT.kategori)}</div>
        <div class="card"><div class="card-head"><h3>PIN Pengurus</h3><span class="badge ${pinIsSet() ? 'ok' : 'warn'}">${pinIsSet() ? 'Sudah dicipta' : 'Belum dicipta'}</span></div>
            <p class="muted" style="margin-top:0">PIN diperlukan untuk: tambah/edit produk &amp; harga, simpan tetapan, edit/padam jualan, padam rekod stok, ubah closing yang sudah selesai.${S.apiUrl ? ' PIN disimpan dalam database (sama untuk semua peranti).' : ' PIN disimpan dalam browser ini sahaja (mod tempatan).'}</p>
            <div class="form-grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr)">
                ${pinIsSet() ? '<label>PIN lama<input type="password" inputmode="numeric" id="t-pin-old" maxlength="8" autocomplete="off"></label>' : ''}
                <label>PIN baru (4–8 digit)<input type="password" inputmode="numeric" id="t-pin-new" maxlength="8" autocomplete="off"></label>
            </div>
            <div class="actions-row"><button class="btn" id="t-pin-save">${icon('lock')} ${pinIsSet() ? 'Tukar PIN' : 'Cipta PIN'}</button></div></div>
    </div>
    <div class="actions-row" style="margin:0 0 20px"><button class="btn" id="t-reset">Batal perubahan</button><button class="btn btn-primary" id="t-save">${icon('save')} Simpan Tetapan</button></div>
    <div class="t-grid">
        <div class="card"><div class="card-head"><h3>Database Google Sheet</h3><span class="badge ${S.apiUrl ? (cloudOk ? 'ok' : 'warn') : ''}">${S.apiUrl ? (cloudOk ? 'Bersambung' : 'Belum sync') : 'Mod tempatan'}</span></div>
            <p class="muted" style="margin-top:0">Tanpa database, data hanya ada dalam browser ini. Sambung ke Google Sheet supaya semua peranti (kaunter, telefon pengurus) berkongsi data yang sama. Cara pasang: lihat PANDUAN.</p>
            <div class="form-grid" style="grid-template-columns:1fr"><label>URL Web App Apps Script<input type="url" id="t-api" value="${esc(S.apiUrl)}" placeholder="https://script.google.com/macros/s/.../exec"></label></div>
            <p class="muted" style="font-size:.78rem">Sync terakhir: ${S.lastSync ? new Date(S.lastSync).toLocaleString('en-MY') : '-'} · Belum dihantar: ${S.pending.length}</p>
            <div class="actions-row"><button class="btn" id="t-api-test">Uji sambungan</button><button class="btn btn-primary" id="t-api-save">${icon('save')} Simpan &amp; Sync</button></div></div>
        <div class="card"><div class="card-head"><h3>Sandaran Data</h3></div>
            <p class="muted" style="margin-top:0">Muat turun salinan penuh (.json) dan simpan dalam Google Drive sebulan sekali. Pulihkan hanya menambah rekod yang tiada — tidak memadam apa-apa.</p>
            <div class="actions-row" style="justify-content:flex-start"><button class="btn" id="t-backup">${icon('download')} Muat Turun Sandaran</button>
            <label class="btn">${icon('upload')} Pulihkan dari Fail<input type="file" accept=".json,application/json" id="t-restore" hidden></label></div>
            <h3 style="font-size:.9rem;margin:18px 0 8px">Paparan</h3>
            <div class="actions-row" style="justify-content:flex-start"><button class="btn" id="t-theme2">${icon('moon')} Tukar tema terang / gelap</button><button class="btn" id="t-onboard">Tunjuk "Langkah mula"</button></div>
            <h3 style="font-size:.9rem;margin:18px 0 8px;color:var(--danger)">Zon Bahaya</h3>
            <p class="muted" style="margin-top:0;font-size:.78rem">Padam data dalam browser ini sahaja (database Google Sheet tidak terjejas). Muat turun sandaran dahulu.</p>
            <button class="btn btn-danger" id="t-wipe">${icon('trash')} Padam Data Browser Ini</button></div>
    </div>`;
    paintIcons($('#t-body'));
    // penyuntingan senarai
    $$('[data-list]').forEach(box => {
        const key = box.dataset.list;
        $$('input[type=text]', box).forEach(inp => inp.oninput = () => { if (key === 'penjual') TDRAFT.penjual[inp.dataset.i].nama = inp.value; else TDRAFT[key][inp.dataset.i] = inp.value; });
        $$('[data-aktif]', box).forEach(cb => cb.onchange = () => { TDRAFT.penjual[cb.dataset.aktif].aktif = cb.checked; });
        $$('[data-del]', box).forEach(b => b.onclick = () => { TDRAFT[key].splice(b.dataset.del, 1); renderTetapan(); });
        $('[data-add]', box).onclick = () => { TDRAFT[key].push(key === 'penjual' ? { nama: '', aktif: true } : ''); renderTetapan(); const ins = $$(`[data-list="${key}"] input[type=text]`); ins[ins.length - 1].focus(); };
    });
    $('#t-nama').oninput = e => { TDRAFT.namaKedai = e.target.value; };
    $('#t-reset').onclick = () => { TDRAFT = null; renderTetapan(); };
    $('#t-save').onclick = saveTetapan;
    $('#t-pin-save').onclick = savePin;
    $('#t-api-test').onclick = async () => {
        const url = $('#t-api').value.trim();
        if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) { toast('URL mesti bermula dengan https://script.google.com/', 'error'); return; }
        const old = S.apiUrl; S.apiUrl = url;
        try { const r = await cloudRequest('action=ping'); toast(`Sambungan berjaya. Database versi ${r.version}${r.app === 'produk' ? '' : ' (AMARAN: bukan database produk!)'}.`, r.app === 'produk' ? 'success' : 'error', 6000); }
        catch (e) { toast('Gagal: ' + e.message, 'error', 6000); }
        finally { S.apiUrl = old; }
    };
    $('#t-api-save').onclick = async () => {
        const url = $('#t-api').value.trim();
        if (url && !/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) { toast('URL mesti bermula dengan https://script.google.com/', 'error'); return; }
        if (url !== S.apiUrl && !(await requirePin('Tukar sambungan database perlu PIN pengurus.'))) return;
        S.apiUrl = url; cloudOk = false; saveState();
        if (url) { await syncNow(false); } else toast('Mod tempatan. Data hanya dalam browser ini.', '');
        TDRAFT = null; renderTetapan();
    };
    $('#t-backup').onclick = () => download(`Sandaran_Produk_PSD_${today()}.json`, JSON.stringify({ app: 'psd-produk', version: APP_VERSION, exported: nowISO(), tables: S.tables }, null, 1), 'application/json');
    $('#t-restore').onchange = restoreBackup;
    $('#t-theme2').onclick = toggleTheme;
    $('#t-onboard').onclick = () => { S.onboardHidden = false; saveState(); showView('dashboard'); };
    $('#t-wipe').onclick = async () => {
        if (!(await confirmBox('Padam data browser?', 'Semua data dalam browser ini akan dipadam dan sistem dimulakan semula dengan senarai produk asal. ' + (S.pending.length ? `<b>${S.pending.length} perubahan belum dihantar ke database akan hilang.</b>` : ''), 'Padam'))) return;
        if (!(await requirePin('Padam data perlu PIN pengurus.'))) return;
        const api = S.apiUrl;
        S = seedState(); S.apiUrl = api; saveState(); TDRAFT = null; lockAdmin();
        if (api) await syncNow(false);
        refresh(); toast('Data browser dipadam.', 'success');
    };
}

async function saveTetapan() {
    const clean = a => [...new Set(a.map(s => String(s).trim()).filter(Boolean))];
    const penjual = []; const seen = new Set();
    TDRAFT.penjual.forEach(p => { const n = String(p.nama).trim(); if (n && !seen.has(n.toLowerCase())) { seen.add(n.toLowerCase()); penjual.push({ nama: n, aktif: !!p.aktif }); } });
    const kaedah = clean(TDRAFT.kaedah), kategori = clean(TDRAFT.kategori);
    if (!kaedah.length || !kategori.length) { toast('Kaedah bayaran dan kategori tidak boleh kosong.', 'error'); return; }
    if (!(await requirePin('Simpan tetapan perlu PIN pengurus.'))) return;
    const old = byId('tetapan', 'config') || { id: 'config' };
    commit([{ t: 'tetapan', id: 'config', record: Object.assign({}, old, { id: 'config', namaKedai: String(TDRAFT.namaKedai).trim() || 'Pusat Rawatan Pak Su Den', penjual, kaedah, kategori }) }]);
    TDRAFT = null;
    renderTetapan();
    toast('Tetapan disimpan.', 'success');
}

async function savePin() {
    const np = $('#t-pin-new').value.trim();
    const op = $('#t-pin-old') ? $('#t-pin-old').value.trim() : '';
    if (!/^\d{4,8}$/.test(np)) { toast('PIN mesti 4 hingga 8 digit nombor.', 'error'); return; }
    try {
        if (S.apiUrl) {
            const r = await cloudRequest('', { action: 'pin_set', newPin: np, oldPin: op });
            S.cloudHasPin = !!r.hasPin;
        } else {
            if (S.localPinHash && (await sha256('psd-produk:' + op)) !== S.localPinHash) throw new Error('PIN lama salah.');
            S.localPinHash = await sha256('psd-produk:' + np);
        }
        saveState();
        adminPin = np; adminUntil = Date.now() + PIN_SESSION_MS; $('#btn-lock').hidden = false;
        toast('PIN pengurus disimpan.', 'success');
        renderTetapan();
    } catch (e) { toast(e.message || 'Gagal simpan PIN.', 'error'); }
}

async function restoreBackup(e) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let data;
    try { data = JSON.parse(await file.text()); } catch (x) { toast('Fail sandaran tidak sah.', 'error'); return; }
    if (!data || !data.tables) { toast('Fail ini bukan sandaran Sistem Produk PSD.', 'error'); return; }
    if (!(await requirePin('Pulihkan sandaran perlu PIN pengurus.'))) return;
    const changes = [];
    TABLES.forEach(t => (data.tables[t] || []).forEach(r => { if (r && r.id && !byId(t, r.id)) changes.push({ t, id: String(r.id), record: r }); }));
    if (!changes.length) { toast('Tiada rekod baru dalam sandaran — semua sudah ada.', ''); return; }
    commit(changes);
    toast(`${changes.length} rekod dipulihkan.`, 'success');
}

function toggleTheme() {
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = t;
    try { localStorage.setItem('psdproduk_theme', t); } catch (e) {}
    const b = $('#btn-theme'); b.innerHTML = icon(t === 'dark' ? 'sun' : 'moon');
}

/* =====================================================================
   9. PERMULAAN
   ===================================================================== */
function wire() {
    $$('.tab').forEach(t => t.onclick = () => showView(t.dataset.view));
    $('#btn-new-sale').onclick = () => openSale();
    $('#fab-new-sale').onclick = () => openSale();
    $('#btn-theme').onclick = toggleTheme;
    $('#btn-sync').onclick = () => S.apiUrl ? syncNow(false) : toast('Mod tempatan — sambung database di Tetapan untuk sync.', '');
    $('#btn-lock').onclick = () => { lockAdmin(); toast('Mod pengurus dikunci.', ''); };
    $('#modal-close').onclick = closeModal;
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal-back').hidden && !$('#modal').classList.contains('wide')) closeModal(); });

    // tindakan umum (delegasi)
    document.addEventListener('click', e => {
        const b = e.target.closest('button, a');
        if (!b) return;
        const d = b.dataset;
        if (d.goto) showView(d.goto);
        else if (d.action === 'new-sale') openSale();
        else if (d.action === 'stok-awal') openMove('awal');
        else if (d.action === 'stok-masuk') openMove('masuk');
        else if (d.action === 'stok-keluar') openMove('keluar');
        else if (d.action === 'new-produk') openProduk();
        else if (d.csv) exportTable(d.csv);
        else if (d.resit) openReceipt(d.resit);
        else if (d.editSale) requirePin('Edit jualan perlu PIN pengurus.').then(ok => ok && openSale(d.editSale));
        else if (d.delSale) deleteSale(d.delSale);
        else if (d.delMove) deleteMove(d.delMove);
        else if (d.editProduk) openProduk(d.editProduk);
        else if (d.penjual) { UI.penjualDetail = d.penjual; renderPenjual(); paintIcons($('[data-panel="penjual"]')); }
        else if (d.slip) printSlip(d.slip);
        else if (d.openClosing) { $('#c-date').value = d.openClosing; renderClosing(); paintIcons($('[data-panel="closing"]')); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    });

    // tapisan
    ['#j-from', '#j-to', '#j-penjual', '#j-kaedah'].forEach(s => $(s).onchange = renderJualan);
    $('#j-cari').oninput = debounce(renderJualan, 200);
    $('#j-export').onclick = () => exportTable('jualan_lines');
    ['#s-kat', '#s-status', '#m-from', '#m-to', '#m-jenis'].forEach(s => $(s).onchange = () => { renderStok(); paintIcons($('[data-panel="stok"]')); });
    $('#s-cari').oninput = debounce(() => { renderStok(); paintIcons($('[data-panel="stok"]')); }, 200);
    $('#m-cari').oninput = debounce(() => { renderStok(); paintIcons($('[data-panel="stok"]')); }, 200);
    $('#s-export').onclick = () => exportTable('stok');
    ['#dash-from', '#dash-to'].forEach(s => $(s).onchange = () => { UI.dashPeriod = 'custom'; renderDashboard(); });
    ['#p-from', '#p-to'].forEach(s => $(s).onchange = () => { UI.pPeriod = 'custom'; renderPenjual(); paintIcons($('[data-panel="penjual"]')); });
    ['#l-from', '#l-to'].forEach(s => $(s).onchange = () => { UI.lPeriod = 'custom'; renderLaporan(); paintIcons($('[data-panel="laporan"]')); });
    $('#l-print').onclick = printLaporan;
    ['#pr-kat', '#pr-aktif'].forEach(s => $(s).onchange = () => { renderProduk(); paintIcons($('[data-panel="produk"]')); });
    $('#pr-cari').oninput = debounce(() => { renderProduk(); paintIcons($('[data-panel="produk"]')); }, 200);
    $('#pr-export').onclick = () => exportTable('produk');

    // closing
    $('#c-date').onchange = () => { renderClosing(); paintIcons($('[data-panel="closing"]')); };
    ['#c-float', '#c-belanja', '#c-tunai', '#c-qr', '#c-butiran', '#c-catatan'].forEach(s => $(s).oninput = () => { const d = $('#c-date').value; readClosingForm(d); renderCashResult(closingCalc(d)); });
    $('#c-oleh').onchange = () => readClosingForm($('#c-date').value);
    $$('#c-filter .chip').forEach(b => b.onclick = () => { UI.closingFilter = b.dataset.f; const d = $('#c-date').value; readClosingForm(d); renderClosingTable(d, closingCalc(d)); });
    $('#c-draft').onclick = () => saveClosing(false);
    $('#c-finish').onclick = () => saveClosing(true);
    $('#c-print').onclick = printClosing;

    window.addEventListener('online', () => scheduleSync(500));
    window.addEventListener('focus', () => { if (S.apiUrl && !S.pending.length && (!S.lastSync || Date.now() - new Date(S.lastSync) > 60000)) scheduleSync(300); });
    window.addEventListener('storage', e => { if (e.key === DB_KEY && e.newValue) { S = loadState(); refresh(); } }); // tab lain
    setInterval(() => { if (S.apiUrl) scheduleSync(0); }, 5 * 60 * 1000);
    setInterval(() => { if (adminUntil && !adminActive()) lockAdmin(); }, 30000);
}

function init() {
    S = loadState();
    saveState();
    paintIcons();
    if (document.documentElement.dataset.theme === 'dark') $('#btn-theme').innerHTML = icon('sun');
    $('#foot-version').textContent = 'versi ' + APP_VERSION;
    wire();
    let v = 'dashboard';
    try { v = localStorage.getItem('psdproduk_view') || 'dashboard'; } catch (e) {}
    if (!$(`[data-panel="${v}"]`)) v = 'dashboard';
    showView(v);
    refresh();
    if (S.apiUrl) syncNow(true);
}

document.addEventListener('DOMContentLoaded', init);
