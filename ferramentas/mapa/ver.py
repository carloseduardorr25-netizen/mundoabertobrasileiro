import sys
regs = sys.argv[1].split(',')
html = '<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:10px;background:#fff">' + ''.join(
    f'<h3 style="font:14px sans-serif;margin:10px 0 4px">{r}</h3><img src="fachada_{r}.svg" style="width:1400px;display:block">' for r in regs) + '</body></html>'
open('out/ver.html', 'w').write(html)
