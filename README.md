# Sistem Produk PSD (Pak Su Den)

## 1. `sistem-produk/` — Sistem web (HTML, JavaScript & CSS vanilla)

Sistem stok, jualan, closing harian dan upah penjual. Ia berfungsi terus dalam browser (mod tempatan), atau disambung ke Google Sheet melalui Google Apps Script supaya semua peranti berkongsi data.

- `index.html`, `style.css`, `app.js`, `logo-psd.jpg`: kod sumber.
- `Code_gs_produk.txt`: kod database Google Apps Script (tampal dalam Google Sheet "Database Produk PSD").
- `PANDUAN.md`: panduan pemasangan dan penggunaan.
- `build.py`: jalankan `python3 build.py` untuk menghasilkan `dist/`. Folder itu mengandungi `index.html` satu fail (CSS, JS dan logo disisip), panduan PDF dan zip lengkap.
- `tests/`: `node tests/unit_gas.js` (database) dan `node tests/e2e.js` (ujian browser penuh dengan Playwright).

Peraturan wang: **Harga Jual = Tolak Kedai (keuntungan kedai) + Upah** (upah untuk penjual, atau untuk pemilik produk jika ditetapkan).

## 2. `Sistem_Stok_Closing_PSD.xlsx` — versi Excel / Google Sheets (awal)

Versi spreadsheet pertama. Nota: dalam fail ini "Tolak Kedai" dianggap sebagai harga modal. Untuk peraturan sebenar (tolak kedai = keuntungan kedai), gunakan sistem web di atas.
