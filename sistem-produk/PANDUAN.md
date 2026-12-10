# Sistem Produk PSD — Panduan

Pusat Rawatan Pak Su Den · Stok, Jualan, Closing Harian dan Upah Penjual · Versi 1.0 (Disember 2026)

## 1. Kandungan pakej

| Fail | Kegunaan |
|---|---|
| `index.html` | Sistem lengkap dalam satu fail. Upload ke tempat hosting (contohnya arleta.site, dalam folder baru seperti `/produk/`), atau buka terus dalam Chrome. |
| `Sistem_Produk_PSD_salin.txt` | Kod yang sama dalam bentuk teks. Buka, Ctrl+A, Ctrl+C untuk salin dan tampal. |
| `Code_gs_produk.txt` | Kod database Google Apps Script. Tampal dalam Apps Script Google Sheet **baru** (lihat bahagian 3). |
| `Panduan_Sistem_Produk_PSD.pdf` | Panduan ini. |

**Penting:** sistem ini berasingan daripada Dashboard PSD (rawatan). Gunakan Google Sheet yang **baru** untuk database produk. Jangan tampal kod ini dalam database rawatan.

## 2. Peraturan wang

Setiap produk ada **Harga Jual** dan **Tolak Kedai** (keuntungan kedai):

**Harga Jual = Tolak Kedai (kedai) + Upah**

- Contoh: Minyak Saraf PSD 60ML RM15, tolak kedai RM10, jadi kedai dapat RM10 dan upah RM5.
- Jika tolak kedai sama dengan harga (contohnya Mug MTT RM20 / RM20), tiada upah.
- Upah dibayar kepada **penjual** (staf yang membuat jualan). Jika produk itu milik orang lain (barang konsainan), isi medan **"Upah dibayar kepada"** dalam produk tersebut. Upahnya akan dikira untuk pemilik itu, bukan untuk staf.
- Jika harga diubah semasa jualan (diskaun), diskaun ditolak daripada upah dahulu. Kedai tidak dapat lebih daripada harga jualan sebenar.
- Jika tolak kedai **belum ditetapkan**, seluruh jualan dikira sebagai keuntungan kedai sehingga ia ditetapkan.
- Harga baru hanya untuk jualan baru. Jualan lama kekal dengan harga dan tolak kedai asal.

## 3. Pasang database Google Sheet (sekali sahaja)

Tanpa database, sistem tetap berfungsi tetapi data hanya ada dalam browser peranti itu (**Mod Tempatan**). Dengan database, semua peranti (kaunter, telefon pengurus) berkongsi data yang sama.

1. Buka Google Sheet **"Database Produk PSD"** (sudah dicipta dalam folder Drive ini), atau cipta Google Sheet baru.
2. Menu **Extensions → Apps Script**. Padam semua kod dalam `Code.gs`, tampal isi fail `Code_gs_produk.txt`, kemudian tekan **Save**.
3. Pilih fungsi **setup** di atas, tekan **Run**, dan benarkan akses (Allow). Helaian Produk, Jualan, Stok, Closing, Tetapan, Arkib dan Log akan dicipta.
4. Tekan **Deploy → New deployment → Web app**. Tetapkan *Execute as*: **Me** dan *Who has access*: **Anyone**. Tekan **Deploy**, kemudian salin **Web app URL** (berakhir dengan `/exec`).
5. Dalam sistem, buka tab **Tetapan → Database Google Sheet**. Tampal URL itu, tekan **Uji sambungan**, kemudian **Simpan & Sync**. Semua data dalam browser akan dihantar ke Google Sheet.
6. Cipta **PIN pengurus** di tab Tetapan. PIN disimpan dalam database dan sama untuk semua peranti.
7. (Disyorkan) Dalam Apps Script, pilih **pasangBackupHarian** dan tekan **Run**. Salinan penuh akan dibuat setiap hari jam 2 pagi dalam folder Drive "Backup Database Produk PSD".
8. Pada peranti lain, buka sistem, pergi ke **Tetapan**, tampal URL yang sama, dan tekan **Simpan & Sync**.

**Jika kemas kini `Code.gs` pada masa hadapan:** tampal kod baru, tekan Save, kemudian **Deploy → Manage deployments → Edit → Version: New version → Deploy**. Jangan pilih "New deployment" kerana URL akan bertukar.

## 4. Langkah mula (kotak "Langkah mula" di Dashboard)

1. **Tetapan:** tambah nama semua penjual / staf, kemudian tekan **Simpan Tetapan**.
2. **Stok → Stok Awal:** kira semua barang di kedai dan isi jumlahnya. Ini **wajib**; tanpa stok awal yang betul, baki stok akan salah.
3. **Produk:** isi tolak kedai untuk produk yang bertanda **"Belum set"**: Flexi Oil Herba (Picit) 80ML, Flexi Oil Herba 200ML dan Minyak Kelapa Dara Putih.
4. **Tetapan:** cipta PIN pengurus.

## 5. Rutin harian

| Bila | Apa | Di mana |
|---|---|---|
| Setiap jualan | Tekan **Jualan Baru** (butang + di telefon). Pilih penjual, tekan produk, pilih kaedah bayaran, kemudian **Simpan Jualan**. | Jualan |
| Barang sampai | **Stok Masuk**: isi kuantiti, pembekal dan no. invois. Kos seunit adalah pilihan. | Stok |
| Barang rosak / hilang / luput / guna rawatan / sampel | **Stok Keluar**: pilih jenis dan isi kuantiti. | Stok |
| Tutup kedai | **Closing** (lihat bahagian 6). | Closing |

- Taip nama produk dalam kotak carian dan tekan **Enter** untuk tambah dengan cepat.
- Ikon resit pada setiap jualan boleh **cetak / PDF** atau **hantar ke WhatsApp** pelanggan.

## 6. Closing harian

1. Pastikan semua jualan hari ini sudah direkod.
2. **Semakan tunai:** isi duit float pagi, belanja dari laci, tunai yang dikira, dan jumlah QR / pindahan / TNG dalam aplikasi bank. Sistem kira **Tunai Sepatutnya** dan **Beza** (SEIMBANG / KURANG / LEBIH).
3. **Kiraan stok fizikal:** kira barang di rak dan taip jumlahnya. Tekan Enter untuk turun ke produk seterusnya. Gunakan tapisan "Ada pergerakan hari ini" untuk kira produk yang bergerak sahaja.
4. Pilih **Ditutup oleh**, kemudian tekan **Selesai Closing**.
5. Jika ada beza stok, sistem akan tunjuk senarai produknya. Siasat dahulu (jualan atau stok masuk yang tertinggal?). Selepas itu tekan **Selaraskan** untuk rekod beza itu sebagai "Beza Kiraan", supaya stok sistem sama dengan stok sebenar.
6. **Cetak / PDF** untuk rekod bertandatangan.

## 7. Pantau jualan & upah

- **Dashboard:** jualan, keuntungan kedai, upah, unit, produk terlaris, siapa jual berapa, amaran stok. Boleh pilih Hari Ini / 7 Hari / Bulan Ini / tarikh sendiri.
- **Penjual & Upah:** setiap penjual dengan bilangan transaksi, unit, jumlah jualan, keuntungan kedai dan **upah diterima**. Tekan **Butiran** untuk pecahan ikut produk dan hari. Tekan **Penyata** untuk cetak penyata upah yang boleh ditandatangani.
- **Laporan:** prestasi setiap produk (stok awal, masuk, terjual, keluar, stok akhir, jualan, kedai, upah), ikut kategori, kaedah bayaran, jenis stok keluar, dan ringkasan harian. Setiap jadual boleh dimuat turun sebagai **CSV** (buka dalam Excel / Google Sheets).
- Data juga boleh dilihat terus dalam Google Sheet (helaian Jualan: satu baris untuk setiap produk dalam setiap resit).

## 8. PIN pengurus

PIN diperlukan untuk: tambah / edit produk dan harga, simpan tetapan, **edit atau padam jualan**, padam rekod stok, mengubah closing yang sudah Selesai, tukar sambungan database, dan pulihkan sandaran.

Jualan baru, stok masuk / keluar dan closing **tidak** perlu PIN. Selepas PIN dimasukkan, mod pengurus kekal 10 minit. Tekan ikon mangga di atas untuk mengunci lebih awal.

**Terlupa PIN:** Apps Script → pilih **resetPIN** → Run, kemudian cipta PIN baru di tab Tetapan.

## 9. Keselamatan data

- Setiap perubahan disimpan dalam browser dahulu, kemudian dihantar ke Google Sheet. Jika tiada internet, status menunjukkan **"belum sync"**. Data dihantar automatik apabila sambungan pulih.
- Rekod yang dipadam dipindah ke helaian **Arkib**, bukan dibuang. Setiap simpanan dicatat dalam helaian **Log**.
- Jangan ubah tajuk lajur dalam Google Sheet. Jangan padam baris terus dari Google Sheet; padam melalui sistem.
- **Tetapan → Muat Turun Sandaran** memuat turun salinan .json. Simpan dalam folder Drive ini sebulan sekali.
- Produk yang tidak dijual lagi: tukar status kepada **Tidak aktif**. Jangan padam, kerana rekod jualan lama merujuk kepadanya.
