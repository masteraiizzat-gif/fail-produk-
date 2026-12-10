# -*- coding: utf-8 -*-
"""Bina pakej edaran Sistem Produk PSD.

  python3 build.py
menghasilkan folder dist/:
  index.html                     - satu fail lengkap (CSS, JS & logo disisip)
  Sistem_Produk_PSD_salin.txt    - salinan teks index.html
  Code_gs_produk.txt             - kod database Apps Script
  Panduan_Sistem_Produk_PSD.pdf  - panduan (perlu Playwright + Chromium)
  Sistem_Produk_PSD_Lengkap.zip  - semua fail di atas
"""
import base64
import html
import os
import re
import shutil
import subprocess
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
DIST = os.path.join(HERE, 'dist')
# URL Web App Apps Script kedai: peranti baru yang membuka dist/index.html terus bersambung.
API_URL = 'https://script.google.com/macros/s/AKfycbwNa51-7XGn3zSfJsfl9NQVGcv0GDmjUcqs2dc9zgo_0HZ391hKu7BsdlIh7zxAg-gk/exec'


def read(name, mode='r'):
    with open(os.path.join(HERE, name), mode, **({} if 'b' in mode else {'encoding': 'utf-8'})) as f:
        return f.read()


def single_file():
    page = read('index.html')
    css = read('style.css')
    js = read('app.js')
    assert "const DEFAULT_API = '';" in js
    js = js.replace("const DEFAULT_API = '';", 'const DEFAULT_API = %r;' % API_URL)
    logo = 'data:image/jpeg;base64,' + base64.b64encode(read('logo-psd.jpg', 'rb')).decode()
    page = page.replace('<link rel="stylesheet" href="style.css">', '<style>\n' + css + '\n</style>')
    page = page.replace('<script src="app.js"></script>', '<script>\n' + js.replace('</script', '<\\/script') + '\n</script>')
    page = page.replace('src="logo-psd.jpg"', 'src="' + logo + '"')
    assert 'href="style.css"' not in page and 'src="app.js"' not in page and 'src="logo-psd.jpg"' not in page
    return page


def md_to_html(md):
    """Penukar markdown ringkas untuk PANDUAN.md (tajuk, senarai, jadual, tebal, kod)."""
    def inline(s):
        s = html.escape(s, quote=False)
        s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
        s = re.sub(r'`(.+?)`', r'<code>\1</code>', s)
        s = re.sub(r'(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])', r'<i>\1</i>', s)
        return s
    out, lines, i = [], md.splitlines(), 0
    while i < len(lines):
        ln = lines[i]
        if ln.startswith('# '):
            out.append('<h1>%s</h1>' % inline(ln[2:]))
        elif ln.startswith('## '):
            out.append('<h2>%s</h2>' % inline(ln[3:]))
        elif ln.startswith('|'):
            rows = []
            while i < len(lines) and lines[i].startswith('|'):
                rows.append([c.strip() for c in lines[i].strip('|').split('|')])
                i += 1
            i -= 1
            out.append('<table><tr>%s</tr>%s</table>' % (''.join('<th>%s</th>' % inline(c) for c in rows[0]),
                       ''.join('<tr>%s</tr>' % ''.join('<td>%s</td>' % inline(c) for c in r) for r in rows[2:])))
        elif re.match(r'^\d+\. ', ln) or ln.startswith('- '):
            tag = 'ol' if ln[0].isdigit() else 'ul'
            items = []
            while i < len(lines) and (re.match(r'^\d+\. ', lines[i]) or lines[i].startswith('- ')):
                items.append(re.sub(r'^(\d+\. |- )', '', lines[i]))
                i += 1
            i -= 1
            out.append('<%s>%s</%s>' % (tag, ''.join('<li>%s</li>' % inline(x) for x in items), tag))
        elif ln.strip():
            out.append('<p>%s</p>' % inline(ln))
        i += 1
    return '\n'.join(out)


def guide_pdf(path):
    body = md_to_html(read('PANDUAN.md'))
    cut = body.index('<h2>')
    head, rest = body[:cut], body[cut:]
    logo = 'data:image/jpeg;base64,' + base64.b64encode(read('logo-psd.jpg', 'rb')).decode()
    doc = '''<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    @page { size: A4; margin: 16mm 15mm; }
    body { font-family: Arial, Helvetica, sans-serif; font-size: 10.5pt; color: #0e1d3a; line-height: 1.45; }
    .hd { display: flex; align-items: center; gap: 14px; border-bottom: 3px solid #0a2463; padding-bottom: 10px; margin-bottom: 6px; }
    .hd img { height: 64px; flex: 0 0 auto; } .hd p { margin: 2px 0 0; color: #3c4c6b; }
    h1 { font-size: 20pt; margin: 0; color: #0a2463; }
    h2 { font-size: 13pt; color: #fff; background: #1565d8; padding: 5px 10px; border-radius: 6px; margin: 18px 0 8px; break-after: avoid; }
    table { width: 100%%; border-collapse: collapse; margin: 6px 0; break-inside: avoid; }
    th, td { border: 1px solid #cdd8e8; padding: 5px 7px; text-align: left; vertical-align: top; }
    th { background: #e8f0fd; }
    code { background: #eef3fb; padding: 0 4px; border-radius: 3px; font-size: 9.5pt; }
    li { margin: 3px 0; } p { margin: 6px 0; }
    </style></head><body><div class="hd"><img src="%s" alt=""><div>%s</div></div>%s</body></html>''' % (logo, head, rest)
    tmp = os.path.join(DIST, '_panduan.html')
    with open(tmp, 'w', encoding='utf-8') as f:
        f.write(doc)
    js = '''const { chromium } = require('playwright');
    (async () => { const b = await chromium.launch(); const p = await b.newPage();
      await p.goto('file://' + process.argv[1]); await p.pdf({ path: process.argv[2], format: 'A4', printBackground: true,
        displayHeaderFooter: true, headerTemplate: '<span></span>',
        footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#888">Sistem Produk PSD - Panduan - <span class="pageNumber"></span>/<span class="totalPages"></span></div>',
        margin: { top: '14mm', bottom: '16mm', left: '14mm', right: '14mm' } }); await b.close(); })();'''
    try:
        subprocess.run(['node', '-e', js, tmp, path], check=True)
    finally:
        os.remove(tmp)


def main():
    if os.path.isdir(DIST):
        shutil.rmtree(DIST)
    os.makedirs(DIST)
    page = single_file()
    for name in ('index.html', 'Sistem_Produk_PSD_salin.txt'):
        with open(os.path.join(DIST, name), 'w', encoding='utf-8') as f:
            f.write(page)
    shutil.copy(os.path.join(HERE, 'Code_gs_produk.txt'), DIST)
    pdf = os.path.join(DIST, 'Panduan_Sistem_Produk_PSD.pdf')
    guide_pdf(pdf)
    files = ['index.html', 'Sistem_Produk_PSD_salin.txt', 'Code_gs_produk.txt', 'Panduan_Sistem_Produk_PSD.pdf']
    with zipfile.ZipFile(os.path.join(DIST, 'Sistem_Produk_PSD_Lengkap.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
        for n in files:
            z.write(os.path.join(DIST, n), n)
    for n in sorted(os.listdir(DIST)):
        print('%-34s %8d bytes' % (n, os.path.getsize(os.path.join(DIST, n))))


if __name__ == '__main__':
    main()
