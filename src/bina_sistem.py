# -*- coding: utf-8 -*-
"""Bina fail Excel 'Sistem Stok & Closing Harian PSD'.
Jalankan: python3 src/bina_sistem.py  -> menghasilkan Sistem_Stok_Closing_PSD.xlsx
"""
import datetime as dt
import sys
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter as CL
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import FormulaRule
from openpyxl.comments import Comment

OUT = sys.argv[1] if len(sys.argv) > 1 else "Sistem_Stok_Closing_PSD.xlsx"

# ---------------------------------------------------------------- saiz
P0, P1 = 5, 304          # baris produk dalam PRODUK (300 produk)
NP = P1 - P0 + 1
J_ROWS = 5000            # baris jualan siap formula
M_ROWS = 2000            # baris stok masuk
K_ROWS = 2000            # baris stok keluar
T_ROWS = 1000            # baris tunai harian
R_END = 20000            # had julat formula (beri ruang tarik formula ke bawah)

# nama sheet
S_PAN, S_RING, S_CLO = "PANDUAN", "RINGKASAN", "CLOSING HARIAN"
S_JUAL, S_MAS, S_KEL = "JUALAN", "STOK MASUK", "STOK KELUAR"
S_KIR, S_TUN, S_LAP = "KIRAAN STOK", "TUNAI HARIAN", "LAPORAN BULANAN"
S_PRO, S_SET = "PRODUK", "TETAPAN"

def q(s):
    return "'%s'" % s

def rng(sheet, col, a=5, b=R_END):
    return "%s!$%s$%d:$%s$%d" % (q(sheet), col, a, col, b)

# julat yang digunakan berulang kali
JD, JP, JK, JQ = rng(S_JUAL, "A"), rng(S_JUAL, "C"), rng(S_JUAL, "D"), rng(S_JUAL, "E")
JG, JH, JI, JJ, JKU = (rng(S_JUAL, c) for c in "GHIJK")
MD, MP, MQ, MG = rng(S_MAS, "A"), rng(S_MAS, "C"), rng(S_MAS, "E"), rng(S_MAS, "G")
KD, KP, KJ, KQ, KF, KG = (rng(S_KEL, c) for c in "ABDEFG")
TA, TB, TC, TE, TF, TI, TK = (rng(S_TUN, c, 5, 5000) for c in "ABCEFIK")
PRO_NAME = "%s!$C$%d:$C$%d" % (q(S_PRO), P0, P1)
PRO_COL = lambda c: "%s!$%s$%d:$%s$%d" % (q(S_PRO), c, P0, c, P1)
SET_KAT = "%s!$A$8:$A$27" % q(S_SET)
SET_BAYAR = "%s!$C$8:$C$17" % q(S_SET)
SET_JENIS = "%s!$E$8:$E$27" % q(S_SET)
SET_KESAN = "%s!$F$8:$F$27" % q(S_SET)
SET_STAFF = "%s!$H$8:$H$27" % q(S_SET)
TUNAI_ = "%s!$C$8" % q(S_SET)
QR_ = "%s!$C$9" % q(S_SET)
BANK_ = "%s!$C$10" % q(S_SET)

def lookup(col, key):
    """Cari nilai lajur PRODUK ikut nama produk."""
    return "INDEX(%s,MATCH(%s,%s,0))" % (PRO_COL(col), key, PRO_NAME)

# ---------------------------------------------------------------- gaya
FONT = "Arial"
NAVY, GOLD = "1F3864", "FFD966"
F_BASE = Font(name=FONT, size=10)
F_BOLD = Font(name=FONT, size=10, bold=True)
F_TITLE = Font(name=FONT, size=16, bold=True, color=NAVY)
F_SUB = Font(name=FONT, size=10, italic=True, color="595959")
F_HDR_W = Font(name=FONT, size=10, bold=True, color="FFFFFF")
F_HDR_D = Font(name=FONT, size=10, bold=True, color="000000")
F_SEC = Font(name=FONT, size=11, bold=True, color="FFFFFF")
F_BIG = Font(name=FONT, size=14, bold=True, color=NAVY)
FILL_NAVY = PatternFill("solid", fgColor=NAVY)
FILL_GOLD = PatternFill("solid", fgColor=GOLD)
FILL_AUTO = PatternFill("solid", fgColor="EEF3FA")
FILL_IN = PatternFill("solid", fgColor="FFF8E1")
FILL_SEC = PatternFill("solid", fgColor="2E75B6")
FILL_TOT = PatternFill("solid", fgColor="D9E1F2")
FILL_RED = PatternFill("solid", fgColor="F8CBAD")
FILL_ORG = PatternFill("solid", fgColor="FCE4D6")
FILL_GRN = PatternFill("solid", fgColor="C6EFCE")
FILL_YEL = PatternFill("solid", fgColor="FFFF99")
THIN = Side(style="thin", color="BFBFBF")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
CENTER = Alignment(horizontal="center", vertical="center", wrap_text=True)
LEFT = Alignment(horizontal="left", vertical="center", wrap_text=False)
WRAP = Alignment(horizontal="left", vertical="top", wrap_text=True)

RM = '#,##0.00;[Red]-#,##0.00;"-"'
RM0 = '#,##0.00;[Red]-#,##0.00;0.00'
QTY = '#,##0.##;[Red]-#,##0.##;"-"'
STK = '#,##0.##;[Red]-#,##0.##;0'
DATE = "dd/mm/yyyy"
PCT = '0.0%;[Red]-0.0%;"-"'

wb = Workbook()
wb.remove(wb.active)
sheets = {}
for name, color in [(S_PAN, "7F7F7F"), (S_RING, NAVY), (S_CLO, "C00000"), (S_JUAL, "548235"),
                    (S_MAS, "2E75B6"), (S_KEL, "BF8F00"), (S_KIR, "7030A0"), (S_TUN, "548235"),
                    (S_LAP, NAVY), (S_PRO, "C55A11"), (S_SET, "7F7F7F")]:
    ws = wb.create_sheet(name)
    ws.sheet_properties.tabColor = color
    ws.sheet_view.showGridLines = False
    sheets[name] = ws

def title(ws, text, sub=None, legend=True):
    ws["A1"] = text
    ws["A1"].font = F_TITLE
    ws.row_dimensions[1].height = 24
    if sub:
        ws["A2"] = sub
        ws["A2"].font = F_SUB
    if legend:
        ws["A3"] = "Kuning = anda isi  |  Biru muda = automatik (formula, jangan padam/taip)"
        ws["A3"].font = Font(name=FONT, size=9, color="7F6000", bold=True)

def header(ws, row, cols, widths=None):
    """cols: list of (teks, jenis) jenis 'in' = input, 'auto' = formula"""
    for i, (txt, kind) in enumerate(cols, start=1):
        c = ws.cell(row=row, column=i, value=txt)
        c.font = F_HDR_D if kind == "in" else F_HDR_W
        c.fill = FILL_GOLD if kind == "in" else FILL_NAVY
        c.alignment = CENTER
        c.border = BORDER
    ws.row_dimensions[row].height = 36
    if widths:
        for i, w in enumerate(widths, start=1):
            ws.column_dimensions[CL(i)].width = w

def style_cell(c, fmt=None, auto=False, bold=False, align=None):
    c.font = F_BOLD if bold else F_BASE
    c.border = BORDER
    if auto:
        c.fill = FILL_AUTO
    if fmt:
        c.number_format = fmt
    if align:
        c.alignment = align

def section(ws, ref, text, span=None):
    c = ws[ref]
    c.value = text
    c.font = F_SEC
    c.fill = FILL_SEC
    c.alignment = LEFT
    if span:
        ws.merge_cells("%s:%s" % (ref, span))

def add_dv(ws, dv, ref):
    ws.add_data_validation(dv)
    dv.add(ref)

def dv_list(src, allow_other=False, prompt=None):
    dv = DataValidation(type="list", formula1="=" + src, allow_blank=True)
    dv.showErrorMessage = not allow_other
    dv.error = "Sila pilih daripada senarai."
    dv.errorTitle = "Pilihan tidak sah"
    if prompt:
        dv.prompt, dv.showInputMessage = prompt, True
    return dv

def dv_date():
    dv = DataValidation(type="date", operator="greaterThan", formula1="DATE(2020,1,1)", allow_blank=True)
    dv.error = "Masukkan tarikh yang sah, contoh 10/12/2026"
    dv.errorTitle = "Tarikh tidak sah"
    dv.showErrorMessage = True
    return dv

def dv_num(min_val=0, strict=False):
    dv = DataValidation(type="decimal", operator="greaterThan" if strict else "greaterThanOrEqual",
                        formula1=str(min_val), allow_blank=True)
    dv.error = "Masukkan nombor sahaja (tanpa 'RM' atau 'unit')."
    dv.errorTitle = "Nombor tidak sah"
    dv.showErrorMessage = True
    return dv

def cf(ws, ref, formula, fill, bold=False, color=None):
    ws.conditional_formatting.add(ref, FormulaRule(formula=[formula], fill=fill,
                                  font=Font(name=FONT, bold=bold, color=color) if (bold or color) else None))

# ================================================================ TETAPAN
ws = sheets[S_SET]
title(ws, "TETAPAN SISTEM", "Senarai pilihan (dropdown) untuk seluruh sistem. Boleh tambah di ruang kosong.")
ws["A4"], ws["B4"] = "Nama Kedai", "PSD - Akademi & Pusat Rawatan Holistik & Komplementari Pak Su Den"
ws["A5"], ws["B5"] = "Tarikh Mula Sistem", dt.date(2026, 12, 11)
for r in (4, 5):
    ws.cell(r, 1).font = F_BOLD
    style_cell(ws.cell(r, 2))
    ws.cell(r, 2).fill = FILL_IN
ws["B5"].number_format = DATE
ws["C5"] = "Tarikh 'Stok Awal' dalam PRODUK dikira (stok pada pagi tarikh ini)."
ws["C5"].font = F_SUB
kat = ["Minyak, Herba & Aromaterapi", "Jamu, Majun & Kapsul", "Jus & Minuman Kesihatan",
       "Air Minuman", "Merchandise", "Produk Lain-lain"]
bayar = ["Tunai", "QR / DuitNow", "Pindahan Bank", "Kad Debit/Kredit", "Lain-lain"]
jenis = [("Rosak", "KELUAR"), ("Hilang", "KELUAR"), ("Luput / Expired", "KELUAR"),
         ("Guna untuk Rawatan", "KELUAR"), ("Sampel / Percuma", "KELUAR"),
         ("Pulang ke Pembekal", "KELUAR"), ("Beza Kiraan (Kurang)", "KELUAR"),
         ("Beza Kiraan (Lebih)", "TAMBAH"), ("Pembetulan Rekod (+)", "TAMBAH")]
for col, txt in [("A", "KATEGORI"), ("C", "KAEDAH BAYARAN"), ("E", "JENIS STOK KELUAR"), ("F", "KESAN"), ("H", "PEKERJA / STAF")]:
    c = ws["%s7" % col]
    c.value, c.font, c.fill, c.alignment, c.border = txt, F_HDR_W, FILL_NAVY, CENTER, BORDER
for i in range(20):
    r = 8 + i
    for col in "ACEFH":
        if col == "C" and i >= 10:
            continue
        style_cell(ws["%s%d" % (col, r)])
        ws["%s%d" % (col, r)].fill = FILL_IN
    if i < len(kat):
        ws["A%d" % r] = kat[i]
    if i < len(bayar):
        ws["C%d" % r] = bayar[i]
    if i < len(jenis):
        ws["E%d" % r], ws["F%d" % r] = jenis[i]
    ws["H%d" % r] = "Staf %d" % (i + 1) if i < 3 else None
add_dv(ws, dv_list('"KELUAR,TAMBAH"'), "F8:F27")
notes = [
    "NOTA:",
    "1. Kaedah bayaran baris 1-3 (Tunai, QR / DuitNow, Pindahan Bank) digunakan dalam semakan tunai - jangan ubah susunannya. Nama boleh dieja semula.",
    "2. KESAN: KELUAR = mengurangkan stok, TAMBAH = menambah stok.",
    "3. Tukar 'Staf 1/2/3' kepada nama pekerja sebenar.",
]
for i, t in enumerate(notes):
    ws["J%d" % (8 + i)] = t
    ws["J%d" % (8 + i)].font = F_BOLD if i == 0 else F_BASE
for col, w in zip("ABCDEFGHIJ", [30, 34, 20, 3, 24, 11, 3, 18, 3, 60]):
    ws.column_dimensions[col].width = w
ws.column_dimensions["B"].width = 30

# ================================================================ PRODUK
ws = sheets[S_PRO]
title(ws, "SENARAI PRODUK (MASTER)", "Tambah produk baru di baris kosong paling bawah. Jangan isih (sort) atau padam baris yang sudah ada rekod.")
cols = [("Kod", "auto"), ("Kategori", "in"), ("Nama Produk", "in"), ("Harga Jual (RM)", "in"),
        ("Harga Modal / Tolak Kedai (RM)", "in"), ("Untung / Unit (RM)", "auto"), ("Margin %", "auto"),
        ("Stok Awal (unit)", "in"), ("Stok Minimum (unit)", "in"), ("Status", "in"),
        ("Jumlah Masuk", "auto"), ("Jumlah Terjual", "auto"), ("Jumlah Keluar (rosak/hilang dll)", "auto"),
        ("Jumlah Tambah (pelarasan)", "auto"), ("STOK SEMASA", "auto"), ("Nilai Stok @ Modal (RM)", "auto"),
        ("Nilai Stok @ Harga Jual (RM)", "auto"), ("Status Stok", "auto"), ("Catatan", "in")]
header(ws, 4, cols, [7, 26, 44, 11, 13, 11, 9, 10, 10, 11, 10, 10, 12, 11, 11, 13, 13, 16, 44])
produk = [
    # (kategori index, nama, harga, modal, catatan)
    (0, "Minyak Saraf PSD 60ML", 15, 10, None),
    (0, "Roll Herba Sinus PSD 10ML", 7, 7, None),
    (0, "Minyak Panas Serai Wangi 60ML", 20, 15, None),
    (0, "Minyak Urutan Badan PSD 1 Liter", 50, 50, None),
    (0, "Minyak Panas Buah Pala 60ML", 20, 15, None),
    (0, "Minyak Angin Kayu Putih 60ML", 15, 10, None),
    (0, "Roll Aromaterapi Minyak Cengkih PSD 10ML", 10, 7, None),
    (0, "Minyak Lintah Gunung 30ML", 50, 30, None),
    (0, "Minyak Panas Kayu Sepang 60ML", 20, 15, None),
    (0, "Minyak Angin Jerangau Merah 60ML", 20, 15, None),
    (0, "Minyak Habbatus Sauda 30ML", 10, 5, None),
    (0, "Roll Minyak Migrain 10ML", 10, 8, None),
    (0, "Minyak Lintah 60ML", 100, 80, None),
    (0, "Minyak Kuda Putih 30ML", 15, 10, None),
    (0, "Seri Semambu 15ML", 25, 15, None),
    (0, "Roll Minyak Resdung 10ML", 10, 8, None),
    (0, "Aroma Terapi Herbanika Hidu", 5, 5, None),
    (0, "Minyak Luka Pak Long 30ML", 5, 5, None),
    (0, "Roll Minyak Mak Su Saraf 10ML", 10, 8.5, None),
    (0, "Minyak Daun Bidara Asli 30ML", 10, 5, None),
    (0, "Ummi Aromaterapi Cengkih Putih 10ML", 10, 8, None),
    (0, "PSD Roll Minyak Resdung 10ML", 10, 8, None),
    (0, "Pak Ali Minyak Cengkih 30ML", 10, 5, None),
    (0, "Hanisah Roll Minyak Kelapa Dara (Flexi Oil) 10ML", 12, 2, "Sila sahkan: senarai harga tulis Tolak Kedai RM2.00 (untung RM10)."),
    (0, "Hanisah Picit Minyak Kelapa Dara (Flexi Oil) 80ML", 40, None, "Senarai harga: 'Tiada tolak keuntungan kedai'. Sila isi Harga Modal."),
    (0, "Minyak Kelapa Dara Putih", 30, None, "Tolak kedai belum ditetapkan. Sila isi Harga Modal."),
    (0, "Minyak Kelapa Dara (Flexi Oil) 200ML", 90, None, "Tolak kedai belum ditetapkan. Sila isi Harga Modal."),
    (1, "Jamu Wanita Mak Ram", 50, 38, None),
    (1, "Jamu Lelaki Mak Ram", 50, 38, None),
    (1, "Majun Botol 60 Kapsul", 50, 40, None),
    (1, "Majun 3 PCS", 2, 2, None),
    (2, "Jus Apple Pak Su Den 500ML", 20, 15, None),
    (2, "Jus Kunyit 250ML", 20, 15, None),
    (2, "Madu Kelulut", 90, 80, None),
    (3, "Air Yeo's", 1.5, 1, None),
    (3, "Air Milo Kotak", 2, 1.5, None),
    (3, "Air Dutch Lady Kotak", 2, 1.5, None),
    (3, "100Plus Tin 325ML", 2.5, 2, None),
    (3, "Mineral Spritzer 250ML", 1, 0.7, None),
    (4, "Mug MTT (Kuning)", 20, 20, None),
    (4, "Mug MTT (Biru)", 20, 20, None),
    (4, "Mug MTT (Merah)", 20, 20, None),
    (5, "Cincin Zakar", 15, 15, None),
]
for i in range(NP):
    r = P0 + i
    C = "$C%d" % r
    f = {
        "A": '=IF(%s="","","P"&TEXT(ROW()-4,"000"))' % C,
        "F": '=IF(OR(%s="",D%d="",E%d=""),"",D%d-E%d)' % (C, r, r, r, r),
        "G": '=IF(F%d="","",IF(D%d=0,"",F%d/D%d))' % (r, r, r, r),
        "K": '=IF(%s="","",SUMIFS(%s,%s,%s))' % (C, MQ, MP, C),
        "L": '=IF(%s="","",SUMIFS(%s,%s,%s))' % (C, JQ, JP, C),
        "M": '=IF(%s="","",SUMIFS(%s,%s,%s,%s,"KELUAR"))' % (C, KQ, KP, C, KF),
        "N": '=IF(%s="","",SUMIFS(%s,%s,%s,%s,"TAMBAH"))' % (C, KQ, KP, C, KF),
        "O": '=IF(%s="","",N(H%d)+K%d-L%d-M%d+N%d)' % (C, r, r, r, r, r),
        "P": '=IF(OR(%s="",E%d=""),"",O%d*E%d)' % (C, r, r, r),
        "Q": '=IF(OR(%s="",D%d=""),"",O%d*D%d)' % (C, r, r, r),
        "R": '=IF(%s="","",IF(O%d<0,"RALAT: NEGATIF",IF(O%d=0,"HABIS",IF(O%d<=N(I%d),"PERLU ORDER","OK"))))' % (C, r, r, r, r),
    }
    for col, formula in f.items():
        ws["%s%d" % (col, r)] = formula
    if i < len(produk):
        k, nama, harga, modal, cat = produk[i]
        ws["B%d" % r], ws["C%d" % r], ws["D%d" % r] = kat[k], nama, harga
        ws["E%d" % r] = modal
        ws["H%d" % r] = 0
        ws["I%d" % r] = 5
        ws["J%d" % r] = "Aktif"
        ws["S%d" % r] = cat
    fmts = {"A": None, "B": None, "C": None, "D": RM0, "E": RM0, "F": RM, "G": PCT, "H": STK, "I": STK,
            "J": None, "K": QTY, "L": QTY, "M": QTY, "N": QTY, "O": STK, "P": RM, "Q": RM, "R": None, "S": None}
    for col, fmt in fmts.items():
        style_cell(ws["%s%d" % (col, r)], fmt, auto=(dict(cols)[cols["ABCDEFGHIJKLMNOPQRS".index(col)][0]] == "auto"),
                   bold=(col == "O"))
    ws["R%d" % r].alignment = Alignment(horizontal="center")
ws["I4"].comment = Comment("Bila stok semasa <= nilai ini, status jadi PERLU ORDER. Nilai 5 hanya anggaran awal - sila ubah ikut produk.", "Sistem")
ws["E4"].comment = Comment("Diambil daripada lajur 'Tolak Kedai' dalam Senarai Produk PSD. Dianggap sebagai kos/modal kedai bagi setiap unit.", "Sistem")
ws["H4"].comment = Comment("Kiraan fizikal stok pada pagi Tarikh Mula Sistem (lihat TETAPAN). WAJIB diisi sebelum mula guna.", "Sistem")
pr = "%d:%s%d" % (P0, "S", P1)
add_dv(ws, dv_list(SET_KAT), "B%d:B%d" % (P0, P1))
add_dv(ws, dv_list('"Aktif,Tidak Aktif"'), "J%d:J%d" % (P0, P1))
add_dv(ws, dv_num(), "D%d:E%d" % (P0, P1))
add_dv(ws, dv_num(), "H%d:I%d" % (P0, P1))
dvu = DataValidation(type="custom", formula1="COUNTIF($C$%d:$C$%d,C%d)=1" % (P0, P1, P0), allow_blank=True)
dvu.error, dvu.errorTitle, dvu.showErrorMessage = "Nama produk ini sudah wujud. Setiap produk mesti nama unik.", "Nama berulang", True
add_dv(ws, dvu, "C%d:C%d" % (P0, P1))
R_ = "R%d:R%d" % (P0, P1)
cf(ws, R_, '$R%d="RALAT: NEGATIF"' % P0, PatternFill("solid", fgColor="C00000"), True, "FFFFFF")
cf(ws, R_, '$R%d="HABIS"' % P0, FILL_RED, True)
cf(ws, R_, '$R%d="PERLU ORDER"' % P0, FILL_ORG, True)
cf(ws, R_, '$R%d="OK"' % P0, FILL_GRN)
cf(ws, "E%d:E%d" % (P0, P1), 'AND($C%d<>"",$E%d="")' % (P0, P0), FILL_RED)
cf(ws, "C%d:S%d" % (P0, P1), '$J%d="Tidak Aktif"' % P0, PatternFill("solid", fgColor="D9D9D9"))
ws.freeze_panes = "D5"
ws.auto_filter.ref = "A4:S%d" % P1

# ================================================================ log helpers
def log_sheet(ws, nrows, cols, widths, formulas, fmts, sub):
    """formulas: {col: fn(r)->str}; fmts: {col: fmt}"""
    title(ws, ws.title, sub)
    header(ws, 4, cols, widths)
    kinds = {CL(i + 1): k for i, (_, k) in enumerate(cols)}
    for r in range(5, 5 + nrows):
        for col, fn in formulas.items():
            ws["%s%d" % (col, r)] = fn(r)
        for col, kind in kinds.items():
            c = ws["%s%d" % (col, r)]
            c.font, c.border = F_BASE, BORDER
            if kind == "auto":
                c.fill = FILL_AUTO
            if col in fmts:
                c.number_format = fmts[col]
    ws.freeze_panes = "A5"
    ws.auto_filter.ref = "A4:%s%d" % (CL(len(cols)), 4 + nrows)

# ================================================================ JUALAN
ws = sheets[S_JUAL]
cols = [("Tarikh", "in"), ("No. Resit (pilihan)", "in"), ("Produk", "in"), ("Kategori", "auto"),
        ("Kuantiti", "in"), ("Harga Seunit (RM)", "auto"), ("Diskaun (RM)", "in"), ("Jumlah Jualan (RM)", "auto"),
        ("Kaedah Bayaran", "in"), ("Kos Modal (RM)", "auto"), ("Untung (RM)", "auto"), ("Direkod Oleh", "in"), ("Catatan", "in")]
log_sheet(ws, J_ROWS, cols, [12, 12, 44, 24, 9, 11, 10, 12, 16, 11, 11, 14, 30], {
    "D": lambda r: '=IF(C%d="","",IFERROR(%s,""))' % (r, lookup("B", "C%d" % r)),
    "F": lambda r: '=IF(C%d="","",IFERROR(%s,""))' % (r, lookup("D", "C%d" % r)),
    "H": lambda r: '=IF(OR(E%d="",F%d=""),"",E%d*F%d-N(G%d))' % (r, r, r, r, r),
    "J": lambda r: '=IF(OR(C%d="",E%d=""),"",IFERROR(E%d*%s,""))' % (r, r, r, lookup("E", "C%d" % r)),
    "K": lambda r: '=IF(OR(H%d="",J%d=""),"",H%d-J%d)' % (r, r, r, r),
}, {"A": DATE, "E": QTY, "F": RM0, "G": RM, "H": RM, "J": RM, "K": RM},
   "Satu baris = satu produk dijual (atau jumlah harian satu produk). Harga diisi automatik; boleh ditaip jika harga berbeza.")
E = 4 + J_ROWS
add_dv(ws, dv_date(), "A5:A%d" % E)
add_dv(ws, dv_list(PRO_NAME), "C5:C%d" % E)
add_dv(ws, dv_num(0, strict=True), "E5:E%d" % E)
add_dv(ws, dv_num(), "G5:G%d" % E)
add_dv(ws, dv_list(SET_BAYAR), "I5:I%d" % E)
add_dv(ws, dv_list(SET_STAFF, allow_other=True), "L5:L%d" % E)
cf(ws, "A5:A%d" % E, 'AND($C5<>"",$A5="")', FILL_RED)
cf(ws, "E5:E%d" % E, 'AND($C5<>"",$E5="")', FILL_RED)
cf(ws, "I5:I%d" % E, 'AND($C5<>"",$I5="")', FILL_ORG)

# ================================================================ STOK MASUK
ws = sheets[S_MAS]
cols = [("Tarikh", "in"), ("No. Invois / DO", "in"), ("Produk", "in"), ("Kategori", "auto"), ("Kuantiti Masuk", "in"),
        ("Kos Seunit (RM)", "auto"), ("Jumlah Kos (RM)", "auto"), ("Pembekal", "in"), ("Direkod Oleh", "in"), ("Catatan", "in")]
log_sheet(ws, M_ROWS, cols, [12, 16, 44, 24, 10, 11, 12, 22, 14, 30], {
    "D": lambda r: '=IF(C%d="","",IFERROR(%s,""))' % (r, lookup("B", "C%d" % r)),
    "F": lambda r: '=IF(C%d="","",IFERROR(%s,""))' % (r, lookup("E", "C%d" % r)),
    "G": lambda r: '=IF(OR(E%d="",F%d=""),"",E%d*F%d)' % (r, r, r, r),
}, {"A": DATE, "E": QTY, "F": RM0, "G": RM},
   "Rekod setiap stok yang diterima (dari pembekal / kilang). Kos seunit ikut Harga Modal; taip harga sebenar invois jika berbeza.")
E = 4 + M_ROWS
add_dv(ws, dv_date(), "A5:A%d" % E)
add_dv(ws, dv_list(PRO_NAME), "C5:C%d" % E)
add_dv(ws, dv_num(0, strict=True), "E5:E%d" % E)
add_dv(ws, dv_list(SET_STAFF, allow_other=True), "I5:I%d" % E)
cf(ws, "A5:A%d" % E, 'AND($C5<>"",$A5="")', FILL_RED)
cf(ws, "E5:E%d" % E, 'AND($C5<>"",$E5="")', FILL_RED)

# ================================================================ STOK KELUAR
ws = sheets[S_KEL]
cols = [("Tarikh", "in"), ("Produk", "in"), ("Kategori", "auto"), ("Jenis", "in"), ("Kuantiti", "in"),
        ("Kesan pada Stok", "auto"), ("Nilai @ Modal (RM)", "auto"), ("Sebab / Butiran", "in"), ("Direkod Oleh", "in")]
log_sheet(ws, K_ROWS, cols, [12, 44, 24, 22, 9, 11, 12, 40, 14], {
    "C": lambda r: '=IF(B%d="","",IFERROR(%s,""))' % (r, lookup("B", "B%d" % r)),
    "F": lambda r: '=IF(D%d="","",IFERROR(INDEX(%s,MATCH(D%d,%s,0)),"KELUAR"))' % (r, SET_KESAN, r, SET_JENIS),
    "G": lambda r: '=IF(OR(B%d="",E%d=""),"",IFERROR(E%d*%s,""))' % (r, r, r, lookup("E", "B%d" % r)),
}, {"A": DATE, "E": QTY, "G": RM},
   "Semua stok yang keluar BUKAN kerana jualan: rosak, hilang, luput, guna untuk rawatan, sampel, pulang ke pembekal, beza kiraan.")
E = 4 + K_ROWS
add_dv(ws, dv_date(), "A5:A%d" % E)
add_dv(ws, dv_list(PRO_NAME), "B5:B%d" % E)
add_dv(ws, dv_list(SET_JENIS), "D5:D%d" % E)
add_dv(ws, dv_num(0, strict=True), "E5:E%d" % E)
add_dv(ws, dv_list(SET_STAFF, allow_other=True), "I5:I%d" % E)
cf(ws, "A5:A%d" % E, 'AND($B5<>"",$A5="")', FILL_RED)
cf(ws, "D5:E%d" % E, 'AND($B5<>"",D5="")', FILL_RED)
cf(ws, "F5:F%d" % E, '$F5="TAMBAH"', FILL_GRN)

# ================================================================ KIRAAN STOK
ws = sheets[S_KIR]
title(ws, "KIRAAN STOK FIZIKAL", "Semasa closing, kira stok di rak & taip jumlahnya di lajur tarikh hari ini (lajur kuning terang). Kosong = tidak dikira.")
d0, d1 = dt.date(2026, 12, 1), dt.date(2027, 12, 31)
ndays = (d1 - d0).days + 1
DC0 = 5
DC1 = DC0 + ndays - 1
for i, (txt, kind) in enumerate([("No", "auto"), ("Produk", "auto"), ("Kategori", "auto"), ("Stok Sistem Semasa", "auto")], 1):
    c = ws.cell(4, i, txt)
    c.font, c.fill, c.alignment, c.border = F_HDR_W, FILL_NAVY, CENTER, BORDER
for j in range(ndays):
    c = ws.cell(4, DC0 + j, d0 + dt.timedelta(days=j))
    c.font, c.fill, c.alignment, c.border, c.number_format = F_HDR_D, FILL_GOLD, CENTER, BORDER, "dd/mm/yy"
    ws.column_dimensions[CL(DC0 + j)].width = 9
ws.row_dimensions[4].height = 30
for col, w in zip("ABCD", [5, 44, 22, 11]):
    ws.column_dimensions[col].width = w
for i in range(NP):
    r = P0 + i
    ws["A%d" % r] = '=IF(%s!$C%d="","",ROW()-4)' % (q(S_PRO), r)
    ws["B%d" % r] = '=IF(%s!$C%d="","",%s!$C%d)' % (q(S_PRO), r, q(S_PRO), r)
    ws["C%d" % r] = '=IF(%s!$C%d="","",%s!$B%d)' % (q(S_PRO), r, q(S_PRO), r)
    ws["D%d" % r] = '=IF(%s!$C%d="","",%s!$O%d)' % (q(S_PRO), r, q(S_PRO), r)
    for col in "ABCD":
        style_cell(ws["%s%d" % (col, r)], STK if col == "D" else None, auto=True)
    for j in range(ndays):
        c = ws.cell(r, DC0 + j)
        c.border, c.font, c.number_format = BORDER, F_BASE, STK
LASTC = CL(DC1)
cf(ws, "%s4:%s%d" % (CL(DC0), LASTC, P1), '%s$4=TODAY()' % CL(DC0), FILL_YEL, True)
add_dv(ws, dv_num(), "%s5:%s%d" % (CL(DC0), LASTC, P1))
ws.freeze_panes = "E5"
KIR_BODY = "%s!$E$5:$ZZ$%d" % (q(S_KIR), P1)
KIR_DATES = "%s!$E$4:$ZZ$4" % q(S_KIR)
KIR_NAMES = "%s!$B$5:$B$%d" % (q(S_KIR), P1)

# ================================================================ TUNAI HARIAN
ws = sheets[S_TUN]
cols = [("Tarikh", "in"), ("Duit Float / Modal Laci Pagi (RM)", "in"), ("Belanja Dibayar dari Laci (RM)", "in"),
        ("Butiran Belanja", "in"), ("Tunai Dikira Semasa Tutup (RM)", "in"), ("QR + Pindahan Diterima ikut Apl Bank (RM)", "in"),
        ("Jualan Tunai (Sistem)", "auto"), ("Tunai Sepatutnya dalam Laci", "auto"), ("BEZA TUNAI (+lebih / -kurang)", "auto"),
        ("Jualan QR + Pindahan (Sistem)", "auto"), ("BEZA QR / PINDAHAN", "auto"), ("Tunai Dibank-in / Disimpan (RM)", "in"),
        ("Ditutup Oleh", "in"), ("Catatan", "in")]
log_sheet(ws, T_ROWS, cols, [12, 13, 13, 26, 13, 15, 12, 13, 14, 13, 13, 13, 14, 30], {
    "G": lambda r: '=IF(A%d="","",SUMIFS(%s,%s,A%d,%s,%s))' % (r, JH, JD, r, JI, TUNAI_),
    "H": lambda r: '=IF(A%d="","",N(B%d)+G%d-N(C%d))' % (r, r, r, r),
    "I": lambda r: '=IF(OR(A%d="",E%d=""),"",E%d-H%d)' % (r, r, r, r),
    "J": lambda r: '=IF(A%d="","",SUMIFS(%s,%s,A%d,%s,%s)+SUMIFS(%s,%s,A%d,%s,%s))' % (r, JH, JD, r, JI, QR_, JH, JD, r, JI, BANK_),
    "K": lambda r: '=IF(OR(A%d="",F%d=""),"",F%d-J%d)' % (r, r, r, r),
}, {"A": DATE, "B": RM, "C": RM, "E": RM, "F": RM, "G": RM, "H": RM, "I": RM0, "J": RM, "K": RM0, "L": RM},
   "Satu baris untuk setiap hari. Isi semasa tutup kedai selepas semua jualan direkod.")
E = 4 + T_ROWS
add_dv(ws, dv_date(), "A5:A%d" % E)
add_dv(ws, dv_num(), "B5:C%d" % E)
add_dv(ws, dv_num(), "E5:F%d" % E)
add_dv(ws, dv_list(SET_STAFF, allow_other=True), "M5:M%d" % E)
dvd = DataValidation(type="custom", formula1="COUNTIF($A$5:$A$%d,A5)=1" % E, allow_blank=True)
dvd.error, dvd.errorTitle, dvd.showErrorMessage = "Tarikh ini sudah ada. Satu tarikh satu baris sahaja.", "Tarikh berulang", True
ws.add_data_validation(dvd); dvd.add("A5:A%d" % E)
for col in "IK":
    cf(ws, "%s5:%s%d" % (col, col, E), 'AND(ISNUMBER(%s5),%s5<0)' % (col, col), FILL_RED, True)
    cf(ws, "%s5:%s%d" % (col, col, E), 'AND(ISNUMBER(%s5),%s5>0)' % (col, col), FILL_ORG, True)
    cf(ws, "%s5:%s%d" % (col, col, E), 'AND(ISNUMBER(%s5),%s5=0)' % (col, col), FILL_GRN, True)

# ================================================================ CLOSING HARIAN
ws = sheets[S_CLO]
title(ws, "CLOSING HARIAN", "Pilih tarikh di sel kuning. Semua angka dikira automatik daripada JUALAN, STOK MASUK, STOK KELUAR, KIRAAN STOK dan TUNAI HARIAN.", legend=False)
ws["B4"], ws["C4"] = "TARIKH CLOSING:", "=TODAY()"
ws["B4"].font = F_BIG
ws["C4"].font, ws["C4"].fill, ws["C4"].number_format, ws["C4"].border = F_BIG, FILL_GOLD, "dd/mm/yyyy (dddd)", BORDER
ws["D4"] = "<- taip tarikh lain (cth 09/12/2026) untuk lihat closing hari lepas"
ws["D4"].font = F_SUB
add_dv(ws, dv_date(), "C4")
D = "$C$4"
for col, w in zip("ABCDEFGHIJKLMN", [5, 26, 44, 13, 11, 11, 12, 11, 13, 12, 13, 13, 13, 16]):
    ws.column_dimensions[col].width = w

def kv(ws, r, lab_ref, val_ref, label, formula, fmt=RM, bold=False, merge_lab=None, merge_val=None):
    ws[lab_ref % r] = label
    ws[val_ref % r] = formula
    lc, vc = ws[lab_ref % r], ws[val_ref % r]
    style_cell(lc, bold=bold)
    style_cell(vc, fmt, auto=True, bold=bold)
    if merge_lab:
        ws.merge_cells(merge_lab % (r, r))
    if merge_val:
        ws.merge_cells(merge_val % (r, r))
    if bold:
        lc.fill = vc.fill = FILL_TOT

# blok kiri: jualan
section(ws, "C6", "RINGKASAN JUALAN", "D6")
rows = [("Jumlah Jualan (RM)", "=SUMIFS(%s,%s,%s)" % (JH, JD, D), RM, True),
        ("Unit Terjual", "=SUMIFS(%s,%s,%s)" % (JQ, JD, D), QTY, False),
        ("Kos Modal Barang Dijual (RM)", "=SUMIFS(%s,%s,%s)" % (JJ, JD, D), RM, False),
        ("UNTUNG KASAR (RM)", "=D7-D9", RM, True),
        ("Diskaun Diberi (RM)", "=SUMIFS(%s,%s,%s)" % (JG, JD, D), RM, False),
        ("Bil. Baris Jualan", '=COUNTIFS(%s,%s,%s,"<>")' % (JD, D, JP), "0", False)]
for i, (lab, f, fmt, b) in enumerate(rows):
    kv(ws, 7 + i, "C%d", "D%d", lab, f, fmt, b)
section(ws, "C14", "KUTIPAN IKUT KAEDAH BAYARAN", "D14")
for i in range(5):
    r = 15 + i
    kv(ws, r, "C%d", "D%d", None, "=SUMIFS(%s,%s,%s,%s,C%d)" % (JH, JD, D, JI, r))
    ws["C%d" % r] = "=%s!C%d" % (q(S_SET), 8 + i)
kv(ws, 20, "C%d", "D%d", "Kaedah tidak direkod", "=D7-SUM(D15:D19)")
cf(ws, "D20", "ABS(D20)>0.005", FILL_ORG, True)
kv(ws, 21, "C%d", "D%d", "JUMLAH KUTIPAN", "=SUM(D15:D20)", RM, True)

# blok kanan: stok & tunai  (label F:I, nilai J:K)
section(ws, "F6", "PERGERAKAN STOK", "K6")
ML, MV = "F%d:I%d", "J%d:K%d"
rows = [("Stok Masuk (unit)", "=SUMIFS(%s,%s,%s)" % (MQ, MD, D), QTY, False),
        ("Kos Stok Masuk (RM)", "=SUMIFS(%s,%s,%s)" % (MG, MD, D), RM, False),
        ("Stok Keluar selain jualan - rosak/hilang dll (unit)", '=SUMIFS(%s,%s,%s,%s,"KELUAR")' % (KQ, KD, D, KF), QTY, False),
        ("Nilai Stok Keluar @ modal (RM)", '=SUMIFS(%s,%s,%s,%s,"KELUAR")' % (KG, KD, D, KF), RM, False),
        ("Bil. produk dikira (KIRAAN STOK)", "=COUNT(J25:J%d)" % (24 + NP), "0", False),
        ("Bil. produk ada BEZA kiraan", '=COUNTIF(K25:K%d,">0")+COUNTIF(K25:K%d,"<0")' % (24 + NP, 24 + NP), "0", True)]
for i, (lab, f, fmt, b) in enumerate(rows):
    kv(ws, 7 + i, "F%d", "J%d", lab, f, fmt, b, ML, MV)
cf(ws, "J12", "J12>0", FILL_RED, True)

section(ws, "F14", "SEMAKAN TUNAI (dari TUNAI HARIAN)", "K14")
MT = "MATCH(%s,%s,0)" % (D, TA)
rows = [("Duit Float Pagi", '=IFERROR(INDEX(%s,%s),0)' % (TB, MT), RM0, False),
        ("+ Jualan Tunai (sistem)", "=D15", RM0, False),
        ("- Belanja dari Laci", '=IFERROR(INDEX(%s,%s),0)' % (TC, MT), RM0, False),
        ("Tunai Sepatutnya dalam Laci", "=N(J15)+J16-N(J17)", RM0, True),
        ("Tunai Sebenar Dikira", '=IFERROR(IF(INDEX(%s,%s)="","",INDEX(%s,%s)),"")' % (TE, MT, TE, MT), RM0, False),
        ("BEZA TUNAI (+lebih / -kurang)", '=IF(J19="","",J19-J18)', RM0, True),
        ("Status", '=IF(ISNA(%s),"Belum isi TUNAI HARIAN",IF(J19="","Tunai belum dikira",IF(ABS(J20)<0.005,"SEIMBANG",IF(J20<0,"TUNAI KURANG","TUNAI LEBIH"))))' % MT, None, True),
        ("Beza QR / Pindahan (ikut Apl Bank)", '=IFERROR(IF(INDEX(%s,%s)="","",INDEX(%s,%s)),"")' % (TK, MT, TK, MT), RM0, False)]
for i, (lab, f, fmt, b) in enumerate(rows):
    kv(ws, 15 + i, "F%d", "J%d", lab, f, fmt, b, ML, MV)
ws["J21"].alignment = Alignment(horizontal="center")
cf(ws, "J21", 'J21="SEIMBANG"', FILL_GRN, True)
cf(ws, "J21", 'OR(J21="TUNAI KURANG",J21="TUNAI LEBIH")', FILL_RED, True)
cf(ws, "J20", 'AND(ISNUMBER(J20),ABS(J20)>=0.005)', FILL_RED, True)
cf(ws, "J22", 'AND(ISNUMBER(J22),ABS(J22)>=0.005)', FILL_RED, True)

# jadual produk
HR = 24
cols = [("No", "auto"), ("Kategori", "auto"), ("Produk", "auto"), ("Stok Buka (pagi)", "auto"), ("+ Masuk", "auto"),
        ("- Terjual", "auto"), ("- Keluar (rosak/ hilang dll)", "auto"), ("+ Tambah (pelarasan)", "auto"),
        ("STOK TUTUP (sistem)", "auto"), ("Kiraan Fizikal", "auto"), ("BEZA (fizikal - sistem)", "auto"),
        ("Jualan (RM)", "auto"), ("Untung (RM)", "auto"), ("Status Kiraan", "auto")]
section(ws, "A%d" % (HR - 1), "STOK SETIAP PRODUK PADA TARIKH CLOSING", "N%d" % (HR - 1))
for i, (txt, _) in enumerate(cols, 1):
    c = ws.cell(HR, i, txt)
    c.font, c.fill, c.alignment, c.border = F_HDR_W, FILL_NAVY, CENTER, BORDER
ws.row_dimensions[HR].height = 40

def stock_formulas(r, p, cname, before, on):
    """before: kriteria tarikh untuk baki pembukaan; on: kriteria untuk tempoh."""
    def s(qr, pr, dr, crit, extra=""):
        return "SUMIFS(%s,%s,%s,%s%s)" % (qr, pr, cname, crit(dr), extra)
    ex_k = ',%s,"KELUAR"' % KF
    ex_t = ',%s,"TAMBAH"' % KF
    open_ = "N(%s!$H$%d)+%s-%s-%s+%s" % (q(S_PRO), p, s(MQ, MP, MD, before), s(JQ, JP, JD, before),
                                          s(KQ, KP, KD, before, ex_k), s(KQ, KP, KD, before, ex_t))
    return open_, s(MQ, MP, MD, on), s(JQ, JP, JD, on), s(KQ, KP, KD, on, ex_k), s(KQ, KP, KD, on, ex_t), \
        (lambda col: s(col, JP, JD, on)), s(MG, MP, MD, on), s(KG, KP, KD, on, ex_k)

before = lambda dr: '%s,"<"&%s' % (dr, D)
on = lambda dr: "%s,%s" % (dr, D)
for i in range(NP):
    r, p = HR + 1 + i, P0 + i
    C = "$C%d" % r
    o, m, j, k, t, js, _, _ = stock_formulas(r, p, C, before, on)
    w = lambda f: '=IF(%s="","",%s)' % (C, f)
    ws["A%d" % r] = '=IF(%s="","",ROW()-%d)' % (C, HR)
    ws["B%d" % r] = '=IF(%s!$C%d="","",%s!$B%d)' % (q(S_PRO), p, q(S_PRO), p)
    ws["C%d" % r] = '=IF(%s!$C%d="","",%s!$C%d)' % (q(S_PRO), p, q(S_PRO), p)
    ws["D%d" % r] = w(o)
    ws["E%d" % r] = w(m)
    ws["F%d" % r] = w(j)
    ws["G%d" % r] = w(k)
    ws["H%d" % r] = w(t)
    ws["I%d" % r] = '=IF(%s="","",D%d+E%d-F%d-G%d+H%d)' % (C, r, r, r, r, r)
    idx = "INDEX(%s,MATCH(%s,%s,0),MATCH(%s,%s,0))" % (KIR_BODY, C, KIR_NAMES, D, KIR_DATES)
    ws["J%d" % r] = '=IF(%s="","",IFERROR(IF(%s="","",%s),""))' % (C, idx, idx)
    ws["K%d" % r] = '=IF(OR(%s="",J%d=""),"",J%d-I%d)' % (C, r, r, r)
    ws["L%d" % r] = w(js(JH))
    ws["M%d" % r] = w(js(JKU))
    ws["N%d" % r] = ('=IF(%s="","",IF(J%d="","Belum dikira",IF(ABS(K%d)<0.0001,"Sama",IF(K%d<0,"KURANG "&ABS(K%d),"LEBIH "&K%d))))'
                     % (C, r, r, r, r, r))
    for col, fmt in zip("ABCDEFGHIJKLMN", [None, None, None, STK, QTY, QTY, QTY, QTY, STK, STK, STK, RM, RM, None]):
        style_cell(ws["%s%d" % (col, r)], fmt, auto=True, bold=(col in "IK"))
    ws["N%d" % r].alignment = Alignment(horizontal="center")
LR = HR + NP
NR = "N%d:N%d" % (HR + 1, LR)
cf(ws, NR, 'LEFT($N%d,6)="KURANG"' % (HR + 1), FILL_RED, True)
cf(ws, NR, 'LEFT($N%d,5)="LEBIH"' % (HR + 1), FILL_ORG, True)
cf(ws, NR, '$N%d="Sama"' % (HR + 1), FILL_GRN)
cf(ws, "K%d:K%d" % (HR + 1, LR), 'AND(ISNUMBER($K%d),$K%d<>0)' % (HR + 1, HR + 1), FILL_RED, True)
cf(ws, "I%d:I%d" % (HR + 1, LR), 'AND(ISNUMBER($I%d),$I%d<0)' % (HR + 1, HR + 1), FILL_RED, True)
ws.auto_filter.ref = "A%d:N%d" % (HR, LR)

# ================================================================ LAPORAN BULANAN
ws = sheets[S_LAP]
title(ws, "LAPORAN BULANAN", "Taip mana-mana tarikh dalam bulan yang dikehendaki di sel kuning (cth 01/12/2026).", legend=False)
ws["B4"], ws["C4"] = "BULAN:", "=DATE(YEAR(TODAY()),MONTH(TODAY()),1)"
ws["B4"].font = F_BIG
ws["C4"].font, ws["C4"].fill, ws["C4"].number_format, ws["C4"].border = F_BIG, FILL_GOLD, "mmmm yyyy", BORDER
add_dv(ws, dv_date(), "C4")
ws["B5"], ws["C5"] = "Dari", "=DATE(YEAR(C4),MONTH(C4),1)"
ws["B6"], ws["C6"] = "Hingga", "=EOMONTH(C5,0)"
for r in (5, 6):
    style_cell(ws["C%d" % r], DATE, auto=True)
    ws["B%d" % r].font = F_BOLD
for col, w in zip("ABCDEFGHIJKLMNO", [5, 22, 44, 12, 11, 12, 11, 13, 13, 13, 12, 11, 13, 12, 14]):
    ws.column_dimensions[col].width = w
S5, S6 = "$C$5", "$C$6"
per = lambda dr: '%s,">="&%s,%s,"<="&%s' % (dr, S5, dr, S6)
pre = lambda dr: '%s,"<"&%s' % (dr, S5)

section(ws, "C8", "RINGKASAN BULAN", "D8")
rows = [("Jumlah Jualan (RM)", "=SUMIFS(%s,%s)" % (JH, per(JD)), RM, True),
        ("Unit Terjual", "=SUMIFS(%s,%s)" % (JQ, per(JD)), QTY, False),
        ("Kos Modal Barang Dijual (RM)", "=SUMIFS(%s,%s)" % (JJ, per(JD)), RM, False),
        ("UNTUNG KASAR (RM)", "=D9-D11", RM, True),
        ("Margin Untung Kasar", '=IF(D9=0,"",D12/D9)', PCT, False),
        ("Diskaun Diberi (RM)", "=SUMIFS(%s,%s)" % (JG, per(JD)), RM, False),
        ("Nilai Stok Keluar - rosak/hilang dll (RM)", '=SUMIFS(%s,%s,%s,"KELUAR")' % (KG, per(KD), KF), RM, False),
        ("UNTUNG SELEPAS STOK KELUAR (RM)", "=D12-D15", RM, True),
        ("Kos Pembelian Stok Masuk (RM)", "=SUMIFS(%s,%s)" % (MG, per(MD)), RM, False),
        ("Belanja dari Laci (RM)", "=SUMIFS(%s,%s)" % (TC, per(TA)), RM, False),
        ("Jumlah Beza Tunai Bulan Ini (RM)", "=SUMIFS(%s,%s)" % (TI, per(TA)), RM0, True),
        ("Bil. hari closing tunai direkod", '=COUNTIFS(%s)' % per(TA), "0", False),
        ("Nilai Stok Akhir Bulan @ Modal (RM)", "=SUM(O33:O%d)" % (32 + NP), RM, True)]
for i, (lab, f, fmt, b) in enumerate(rows):
    kv(ws, 9 + i, "C%d", "D%d", lab, f, fmt, b)
cf(ws, "D19", "ABS(D19)>=0.005", FILL_RED, True)

section(ws, "F8", "KAEDAH BAYARAN", "I8")
for i in range(5):
    r = 9 + i
    kv(ws, r, "F%d", "I%d", None, "=SUMIFS(%s,%s,%s,F%d)" % (JH, per(JD), JI, r), RM, False, "F%d:H%d")
    ws["F%d" % r] = "=%s!C%d" % (q(S_SET), 8 + i)
kv(ws, 14, "F%d", "I%d", "Tidak direkod", "=D9-SUM(I9:I13)", RM, False, "F%d:H%d")
kv(ws, 15, "F%d", "I%d", "JUMLAH", "=SUM(I9:I14)", RM, True, "F%d:H%d")
section(ws, "F17", "JUALAN IKUT KATEGORI", "I17")
for i in range(12):
    r = 18 + i
    kv(ws, r, "F%d", "I%d", None, '=IF(F%d="","",SUMIFS(%s,%s,%s,F%d))' % (r, JH, per(JD), JK, r), RM, False, "F%d:H%d")
    ws["F%d" % r] = '=IF(%s!A%d="","",%s!A%d)' % (q(S_SET), 8 + i, q(S_SET), 8 + i)

section(ws, "K8", "STOK KELUAR IKUT JENIS", "N8")
ws["K9"], ws["M9"], ws["N9"] = "Jenis", "Unit", "Nilai (RM)"
for c in ("K9", "M9", "N9"):
    ws[c].font, ws[c].fill, ws[c].border, ws[c].alignment = F_HDR_W, FILL_NAVY, BORDER, CENTER
ws.merge_cells("K9:L9")
for i in range(12):
    r = 10 + i
    ws["K%d" % r] = '=IF(%s!E%d="","",%s!E%d)' % (q(S_SET), 8 + i, q(S_SET), 8 + i)
    ws["M%d" % r] = '=IF(K%d="","",SUMIFS(%s,%s,%s,K%d))' % (r, KQ, per(KD), KJ, r)
    ws["N%d" % r] = '=IF(K%d="","",SUMIFS(%s,%s,%s,K%d))' % (r, KG, per(KD), KJ, r)
    style_cell(ws["K%d" % r]); ws.merge_cells("K%d:L%d" % (r, r))
    style_cell(ws["M%d" % r], QTY, auto=True); style_cell(ws["N%d" % r], RM, auto=True)

HR = 32
section(ws, "A%d" % (HR - 1), "PRESTASI SETIAP PRODUK", "O%d" % (HR - 1))
cols = ["No", "Kategori", "Produk", "Stok Awal Bulan", "+ Masuk", "Kos Masuk (RM)", "- Terjual", "Jualan (RM)",
        "Kos Jualan (RM)", "Untung Kasar (RM)", "- Keluar (rosak/ hilang dll)", "+ Tambah (pelarasan)",
        "Nilai Keluar (RM)", "Stok Akhir Bulan", "Nilai Stok Akhir @ Modal (RM)"]
for i, txt in enumerate(cols, 1):
    c = ws.cell(HR, i, txt)
    c.font, c.fill, c.alignment, c.border = F_HDR_W, FILL_NAVY, CENTER, BORDER
ws.row_dimensions[HR].height = 40
for i in range(NP):
    r, p = HR + 1 + i, P0 + i
    C = "$C%d" % r
    o, m, j, k, t, js, mg, kg = stock_formulas(r, p, C, pre, per)
    w = lambda f: '=IF(%s="","",%s)' % (C, f)
    ws["A%d" % r] = '=IF(%s="","",ROW()-%d)' % (C, HR)
    ws["B%d" % r] = '=IF(%s!$C%d="","",%s!$B%d)' % (q(S_PRO), p, q(S_PRO), p)
    ws["C%d" % r] = '=IF(%s!$C%d="","",%s!$C%d)' % (q(S_PRO), p, q(S_PRO), p)
    ws["D%d" % r], ws["E%d" % r], ws["F%d" % r] = w(o), w(m), w(mg)
    ws["G%d" % r], ws["H%d" % r], ws["I%d" % r] = w(j), w(js(JH)), w(js(JJ))
    ws["J%d" % r] = '=IF(%s="","",H%d-I%d)' % (C, r, r)
    ws["K%d" % r], ws["L%d" % r], ws["M%d" % r] = w(k), w(t), w(kg)
    ws["N%d" % r] = '=IF(%s="","",D%d+E%d-G%d-K%d+L%d)' % (C, r, r, r, r, r)
    ws["O%d" % r] = '=IF(%s="","",N%d*N(%s!$E$%d))' % (C, r, q(S_PRO), p)
    for col, fmt in zip("ABCDEFGHIJKLMNO", [None, None, None, STK, QTY, RM, QTY, RM, RM, RM, QTY, QTY, RM, STK, RM]):
        style_cell(ws["%s%d" % (col, r)], fmt, auto=True, bold=(col in "N"))
LR = HR + NP
ws.auto_filter.ref = "A%d:O%d" % (HR, LR)
cf(ws, "N%d:N%d" % (HR + 1, LR), 'AND(ISNUMBER($N%d),$N%d<0)' % (HR + 1, HR + 1), FILL_RED, True)

# ================================================================ RINGKASAN
ws = sheets[S_RING]
title(ws, "RINGKASAN / DASHBOARD", "Gambaran keseluruhan kedai. Dikemaskini automatik.", legend=False)
ws["B4"], ws["C4"] = "Hari ini:", "=TODAY()"
ws["B4"].font = F_BIG
ws["C4"].font, ws["C4"].number_format = F_BIG, "dd/mm/yyyy (dddd)"
ws["C4"].alignment = Alignment(horizontal="left")
ws.merge_cells("C4:F4")
for col, w in zip("ABCDEFGHIJ", [3, 40, 16, 3, 16, 14, 14, 14, 14, 14]):
    ws.column_dimensions[col].width = w
T = "TODAY()"
m0, m1 = "DATE(YEAR(TODAY()),MONTH(TODAY()),1)", "TODAY()"
mtd = lambda dr: '%s,">="&%s,%s,"<="&%s' % (dr, m0, dr, m1)
section(ws, "B6", "HARI INI", "C6")
rows = [("Jualan Hari Ini (RM)", "=SUMIFS(%s,%s,%s)" % (JH, JD, T), RM, True),
        ("Untung Kasar Hari Ini (RM)", "=SUMIFS(%s,%s,%s)" % (JKU, JD, T), RM, False),
        ("Unit Terjual Hari Ini", "=SUMIFS(%s,%s,%s)" % (JQ, JD, T), QTY, False),
        ("Closing tunai hari ini", '=IF(COUNTIF(%s,%s)=0,"BELUM",IF(INDEX(%s,MATCH(%s,%s,0))="","Belum kira tunai","SUDAH"))' % (TA, T, TE, T, TA), None, False)]
for i, (lab, f, fmt, b) in enumerate(rows):
    kv(ws, 7 + i, "B%d", "C%d", lab, f, fmt, b)
cf(ws, "C10", 'C10="SUDAH"', FILL_GRN, True)
cf(ws, "C10", 'C10<>"SUDAH"', FILL_ORG, True)
section(ws, "B12", "BULAN INI (setakat hari ini)", "C12")
rows = [("Jualan (RM)", "=SUMIFS(%s,%s)" % (JH, mtd(JD)), RM, True),
        ("Untung Kasar (RM)", "=SUMIFS(%s,%s)" % (JKU, mtd(JD)), RM, False),
        ("Kos Pembelian Stok (RM)", "=SUMIFS(%s,%s)" % (MG, mtd(MD)), RM, False),
        ("Nilai Stok Keluar - rosak/hilang dll (RM)", '=SUMIFS(%s,%s,%s,"KELUAR")' % (KG, mtd(KD), KF), RM, False),
        ("Jumlah Beza Tunai (RM)", "=SUMIFS(%s,%s)" % (TI, mtd(TA)), RM0, False)]
for i, (lab, f, fmt, b) in enumerate(rows):
    kv(ws, 13 + i, "B%d", "C%d", lab, f, fmt, b)
cf(ws, "C17", "ABS(C17)>=0.005", FILL_RED, True)
PC = lambda c: "%s!%s%d:%s%d" % (q(S_PRO), c, P0, c, P1)
section(ws, "B19", "STOK", "C19")
rows = [("Bil. Produk Didaftar", '=COUNTIF(%s,"?*")' % PC("C"), "0", False),
        ("Jumlah Unit Stok Semasa", "=SUM(%s)" % PC("O"), STK, False),
        ("Nilai Stok @ Modal (RM)", "=SUM(%s)" % PC("P"), RM, True),
        ("Nilai Stok @ Harga Jual (RM)", "=SUM(%s)" % PC("Q"), RM, False),
        ("Produk PERLU ORDER", '=COUNTIF(%s,"PERLU ORDER")' % PC("R"), "0", False),
        ("Produk HABIS stok", '=COUNTIF(%s,"HABIS")' % PC("R"), "0", False),
        ("Produk stok NEGATIF (ada rekod tertinggal)", '=COUNTIF(%s,"RALAT: NEGATIF")' % PC("R"), "0", False),
        ("Produk belum ada Harga Modal", '=COUNTIFS(%s,"?*",%s,"")' % (PC("C"), PC("E")), "0", False)]
for i, (lab, f, fmt, b) in enumerate(rows):
    kv(ws, 20 + i, "B%d", "C%d", lab, f, fmt, b)
cf(ws, "C24:C25", "C24>0", FILL_ORG, True)
cf(ws, "C26:C27", "C26>0", FILL_RED, True)
ws["B29"] = "Tip: Buka sheet PRODUK > tapis (filter) lajur 'Status Stok' untuk lihat produk yang perlu di-order."
ws["B29"].font = F_SUB

section(ws, "E6", "7 HARI TERAKHIR", "H6")
for i, t in enumerate(["Tarikh", "Jualan (RM)", "Untung (RM)", "Unit"]):
    c = ws.cell(7, 5 + i, t)
    c.font, c.fill, c.border, c.alignment = F_HDR_W, FILL_NAVY, BORDER, CENTER
for i in range(7):
    r = 8 + i
    ws["E%d" % r] = "=TODAY()-%d" % (6 - i)
    ws["F%d" % r] = "=SUMIFS(%s,%s,E%d)" % (JH, JD, r)
    ws["G%d" % r] = "=SUMIFS(%s,%s,E%d)" % (JKU, JD, r)
    ws["H%d" % r] = "=SUMIFS(%s,%s,E%d)" % (JQ, JD, r)
    for col, fmt in zip("EFGH", ["ddd dd/mm", RM, RM, QTY]):
        style_cell(ws["%s%d" % (col, r)], fmt, auto=True)
kv_r = 15
for col, f, fmt in [("E", "JUMLAH", None), ("F", "=SUM(F8:F14)", RM), ("G", "=SUM(G8:G14)", RM), ("H", "=SUM(H8:H14)", QTY)]:
    ws["%s%d" % (col, kv_r)] = f
    style_cell(ws["%s%d" % (col, kv_r)], fmt, bold=True)
    ws["%s%d" % (col, kv_r)].fill = FILL_TOT

section(ws, "E17", "PRESTASI BULANAN TAHUN INI", "J17")
for i, t in enumerate(["Bulan", "Jualan (RM)", "Untung Kasar (RM)", "Kos Stok Masuk (RM)", "Stok Keluar (RM)", "Beza Tunai (RM)"]):
    c = ws.cell(18, 5 + i, t)
    c.font, c.fill, c.border, c.alignment = F_HDR_W, FILL_NAVY, BORDER, CENTER
ws.row_dimensions[18].height = 30
for i in range(12):
    r = 19 + i
    ws["E%d" % r] = "=DATE(YEAR(TODAY()),%d,1)" % (i + 1)
    pm = lambda dr: '%s,">="&$E%d,%s,"<="&EOMONTH($E%d,0)' % (dr, r, dr, r)
    ws["F%d" % r] = "=SUMIFS(%s,%s)" % (JH, pm(JD))
    ws["G%d" % r] = "=SUMIFS(%s,%s)" % (JKU, pm(JD))
    ws["H%d" % r] = "=SUMIFS(%s,%s)" % (MG, pm(MD))
    ws["I%d" % r] = '=SUMIFS(%s,%s,%s,"KELUAR")' % (KG, pm(KD), KF)
    ws["J%d" % r] = "=SUMIFS(%s,%s)" % (TI, pm(TA))
    for col, fmt in zip("EFGHIJ", ["mmm yyyy", RM, RM, RM, RM, RM]):
        style_cell(ws["%s%d" % (col, r)], fmt, auto=True)
for col, f, fmt in [("E", "JUMLAH", None)] + [(c, "=SUM(%s19:%s30)" % (c, c), RM) for c in "FGHIJ"]:
    ws["%s31" % col] = f
    style_cell(ws["%s31" % col], fmt, bold=True)
    ws["%s31" % col].fill = FILL_TOT

# ================================================================ PANDUAN
ws = sheets[S_PAN]
ws.column_dimensions["A"].width = 3
ws.column_dimensions["B"].width = 120
ws["B1"] = "SISTEM STOK & CLOSING HARIAN - PSD (Pak Su Den)"
ws["B1"].font = F_TITLE
ws["B2"] = "Panduan penggunaan. Baca sekali sebelum mula; selepas itu ikut 'RUTIN HARIAN' sahaja."
ws["B2"].font = F_SUB
lines = [
    ("H", "APA YANG SISTEM INI BUAT"),
    ("", "Setiap pergerakan stok direkod sebagai satu baris: jualan (JUALAN), barang masuk (STOK MASUK), dan barang keluar bukan jualan seperti rosak, hilang, luput atau guna untuk rawatan (STOK KELUAR)."),
    ("", "Daripada rekod ini sistem kira sendiri: stok semasa, stok buka & tutup setiap hari, jualan, kos modal, untung, nilai kerugian, dan semakan tunai."),
    ("", "Kiraan fizikal (KIRAAN STOK) dibandingkan dengan stok sistem. BEZA = barang hilang atau terlepas rekod. Inilah cara dapat jumlah SEBENAR."),
    ("H", "MAKSUD WARNA"),
    ("", "Tajuk lajur KUNING = anda isi.   Tajuk lajur BIRU GELAP + sel biru muda = automatik (formula). Jangan taip atau padam sel automatik."),
    ("", "Sel bertukar MERAH = ada maklumat tertinggal atau ada beza (contoh: produk dipilih tapi kuantiti kosong; tunai kurang)."),
    ("H", "LANGKAH PERTAMA (SEKALI SAHAJA)"),
    ("", "1. TETAPAN: semak Tarikh Mula Sistem, dan tukar 'Staf 1/2/3' kepada nama pekerja."),
    ("", "2. PRODUK: semak harga jual & harga modal. Senarai 43 produk sudah dimasukkan daripada 'Senarai Produk PSD'."),
    ("", "   - Lajur 'Harga Modal / Tolak Kedai' diambil daripada lajur 'Tolak Kedai' senarai harga dan dianggap sebagai kos kedai seunit. Untung = Harga Jual - Harga Modal."),
    ("", "   - 3 produk belum ada harga modal (sel merah): Flexi Oil 80ML, Minyak Kelapa Dara Putih, Flexi Oil 200ML. Sila isi."),
    ("", "   - Sila sahkan Hanisah Roll Flexi Oil 10ML: modal RM2.00 (untung RM10) - nampak luar biasa."),
    ("", "3. PRODUK: kira semua stok di kedai pada pagi Tarikh Mula Sistem, dan isi lajur 'Stok Awal'. INI WAJIB - tanpa stok awal yang betul, semua baki stok akan salah."),
    ("", "4. PRODUK: ubah 'Stok Minimum' ikut produk (nilai 5 hanya anggaran). Bila stok semasa sampai paras ini, status jadi PERLU ORDER."),
    ("H", "RUTIN HARIAN"),
    ("", "PAGI (buka kedai)  -> TUNAI HARIAN: tambah baris baru, isi Tarikh dan Duit Float (duit modal dalam laci)."),
    ("", "SEPANJANG HARI   -> JUALAN: setiap kali jual, isi Tarikh, Produk (pilih dari senarai), Kuantiti, Kaedah Bayaran. Harga & untung keluar sendiri."),
    ("", "                              (Jika sibuk, boleh rekod dalam buku resit dahulu, kemudian masukkan sebelum closing. Satu baris boleh jadi jumlah harian satu produk.)"),
    ("", "                    -> STOK MASUK: bila barang sampai, isi Tarikh, Produk, Kuantiti, Pembekal."),
    ("", "                    -> STOK KELUAR: bila barang rosak / hilang / luput / diguna untuk rawatan / diberi sampel, rekod di sini dengan Jenis yang betul."),
    ("", "CLOSING (tutup kedai):"),
    ("", "   a) Pastikan semua jualan hari ini sudah dimasukkan ke JUALAN."),
    ("", "   b) KIRAAN STOK: kira stok di rak dan taip di lajur tarikh hari ini (lajur kuning terang). Boleh kira semua produk setiap hari, atau sekurang-kurangnya produk laku/mahal."),
    ("", "   c) TUNAI HARIAN: kira duit dalam laci, isi 'Tunai Dikira', 'Belanja dari Laci' dan jumlah QR/Pindahan ikut aplikasi bank."),
    ("", "   d) CLOSING HARIAN: semak. Jika BEZA TUNAI = 0 dan semua produk 'Sama', closing selesai."),
    ("", "   e) Jika ada BEZA stok (contoh KURANG 2): siasat dahulu (jualan tertinggal rekod? barang masuk belum rekod?). Jika memang hilang, rekod di STOK KELUAR"),
    ("", "      dengan Jenis 'Beza Kiraan (Kurang)' (atau 'Beza Kiraan (Lebih)' jika lebih) supaya stok sistem sama dengan stok sebenar. BEZA akan jadi 0."),
    ("H", "TAMBAH PRODUK BARU"),
    ("", "PRODUK: isi di baris kosong PALING BAWAH (Kategori, Nama, Harga Jual, Harga Modal, Stok Awal = 0, Stok Minimum, Status = Aktif)."),
    ("", "Produk baru terus muncul dalam senarai pilihan JUALAN / STOK MASUK / STOK KELUAR, dalam KIRAAN STOK, CLOSING HARIAN dan LAPORAN. Tidak perlu ubah apa-apa lagi."),
    ("", "Stok produk baru dimasukkan melalui STOK MASUK (bukan Stok Awal), supaya tarikh dan kosnya direkod."),
    ("", "Produk yang tidak dijual lagi: tukar Status kepada 'Tidak Aktif'. JANGAN padam baris produk yang sudah ada rekod."),
    ("H", "PERATURAN PENTING (supaya angka sentiasa tepat)"),
    ("", "1. Jangan isih (sort), padam atau sisip baris di tengah-tengah sheet PRODUK. Kiraan stok disusun ikut baris produk."),
    ("", "2. Jangan tukar nama produk yang sudah ada rekod. Rekod lama dipadankan ikut nama."),
    ("", "3. TUKAR HARGA: harga & kos dalam JUALAN dikira daripada PRODUK. Sebelum menukar harga dalam PRODUK, pergi ke JUALAN, pilih lajur F (Harga Seunit) dan J (Kos Modal)"),
    ("", "   untuk semua baris lama yang sudah diisi > Salin (Ctrl+C) > Tampal Nilai Sahaja (Ctrl+Shift+V). Buat perkara sama untuk lajur F di STOK MASUK. Kemudian baru tukar harga."),
    ("", "   Ini mengunci harga lama supaya laporan bulan lepas tidak berubah."),
    ("", "4. Tarikh mesti ditaip sebagai tarikh (contoh 10/12/2026). Kuantiti & RM ditaip sebagai nombor sahaja (tanpa 'RM' atau 'unit')."),
    ("", "5. Satu tarikh = satu baris dalam TUNAI HARIAN."),
    ("", "6. Baris siap formula: JUALAN 5,000 baris, STOK MASUK & STOK KELUAR 2,000 baris, TUNAI HARIAN 1,000 baris. Bila hampir penuh, pilih baris terakhir dan tarik (drag) ke bawah."),
    ("", "   KIRAAN STOK disediakan sehingga 31/12/2027; selepas itu tambah lajur tarikh baru di sebelah kanan (format tarikh)."),
    ("", "7. Stok NEGATIF dalam PRODUK = ada stok masuk yang belum direkod, atau Stok Awal salah. Betulkan rekod tersebut."),
    ("H", "MAKSUD SETIAP SHEET"),
    ("", "RINGKASAN       : dashboard - jualan hari ini & bulan ini, nilai stok, produk perlu order, 7 hari terakhir, prestasi bulanan."),
    ("", "CLOSING HARIAN : laporan closing satu hari - stok buka/masuk/terjual/keluar/tutup setiap produk, beza kiraan, kutipan ikut kaedah bayaran, semakan tunai."),
    ("", "JUALAN          : rekod jualan.                STOK MASUK : rekod barang diterima.          STOK KELUAR : rekod rosak/hilang/luput/rawatan/sampel/pulang."),
    ("", "KIRAAN STOK    : kiraan fizikal harian.       TUNAI HARIAN : float, tunai dikira, belanja laci, semakan QR."),
    ("", "LAPORAN BULANAN: untung rugi stok sebulan, kerugian ikut jenis, jualan ikut kategori & kaedah bayaran, prestasi setiap produk."),
    ("", "PRODUK          : senarai induk produk & stok semasa.   TETAPAN : senarai kategori, kaedah bayaran, jenis stok keluar, nama staf."),
    ("H", "CONTOH SATU HARI"),
    ("", "Stok Awal Minyak Saraf PSD 60ML = 20.  10/12: STOK MASUK +12, JUALAN 5 unit (RM75, untung RM25), STOK KELUAR 1 'Rosak'."),
    ("", "CLOSING HARIAN 10/12 -> Stok Buka 20, +12, -5, -1, Stok Tutup 26. Kiraan fizikal 25 -> 'KURANG 1'. Siasat; jika hilang, rekod STOK KELUAR 1 'Beza Kiraan (Kurang)'."),
]
r = 4
for kind, text in lines:
    c = ws["B%d" % r]
    c.value = text
    if kind == "H":
        r += 1
        c = ws["B%d" % r]
        ws["B%d" % (r - 1)].value = None
        c.value = text
        c.font, c.fill = F_SEC, FILL_SEC
    else:
        c.font = F_BASE
    c.alignment = Alignment(vertical="center", wrap_text=True)
    r += 1

wb.active = wb.sheetnames.index(S_CLO)
for name in wb.sheetnames:
    wb[name].sheet_view.tabSelected = (name == S_CLO)
wb.calculation.fullCalcOnLoad = True
wb.save(OUT)
print("Saved", OUT)
