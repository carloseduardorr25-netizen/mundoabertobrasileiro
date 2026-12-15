import pickle, math
import gen
from render import poly_d, line_d
from desenha_lotes import desenhar_lotes, COR_MIOLO
import servicos

COR_GRUPO = {'comercio': '#d04a2f', 'publico': '#2f6fd0', 'lazer': '#2f9e5b', 'veiculo': '#7a5230',
             'trabalho': '#6b6b6b', 'marco': '#b8860b'}

def camadas5(d, c, fs=6):
    s = []
    for l in d['linhas']:
        pts = l['geom']
        s.append(f'<path d="M' + 'L'.join(f'{x:.1f} {z:.1f}' for x, z in pts) +
                 f'" fill="none" stroke="{l["cor"]}" stroke-width="3" opacity=".85"/>')
    for p in d['paradas']:
        x, z = p['xz']
        s.append(f'<rect x="{x-3.5:.1f}" y="{z-3.5:.1f}" width="7" height="7" fill="#fff" stroke="#222" stroke-width="1.2"/>')
    for j in d['juncoes']:
        if j['tipo'] == 'rotatoria':
            s.append(f'<circle cx="{j["x"]:.1f}" cy="{j["z"]:.1f}" r="{j["raio"]}" fill="#9cc98a" stroke="#333" stroke-width="2"/>')
        elif j['tipo'] == 'semaforo':
            s.append(f'<circle cx="{j["x"]:.1f}" cy="{j["z"]:.1f}" r="4" fill="#f2c200" stroke="#222" stroke-width="1"/>')
    for p in d['pois']:
        g = servicos.CATALOGO.get(p['tipo'], ('', 'marco'))[1] if p['tipo'] != 'casa_jogador' else 'marco'
        cor = COR_GRUPO[g]
        s.append(f'<circle cx="{p["x"]}" cy="{p["z"]}" r="{fs}" fill="{cor}" stroke="#fff" stroke-width="1.5"/>')
    return s

if __name__ == '__main__':
    import sys
    c = gen.montar()
    d = pickle.load(open('out/etapa5.pkl', 'rb'))
    vistas = [('e5_geral', (0, 0, 3000, 2000), 1500, 9), ('e5_inicio', (640, 760, 330, 230), 1400, 2.5),
              ('e5_centro', (1000, 760, 1000, 520), 1400, 5)]
    for nome, vb, w, fs in vistas:
        desenhar_lotes(c, d['qs'], d['ls'], nome, vb, w, miolos=d['miolos'])
        svg = open(f'out/{nome}.svg').read()
        extra = camadas5(d, c, fs)
        if nome == 'e5_inicio':
            for p in d['pois']:
                if math.dist((p['x'], p['z']), (800, 870)) < 200:
                    extra.append(f'<text x="{p["x"]}" y="{p["z"]-4}" font-size="5" text-anchor="middle" font-family="sans-serif" paint-order="stroke" stroke="#fff" stroke-width="1.2">{p["nome"]}</text>')
        svg = svg.replace('</svg>', '\n'.join(extra) + '\n</svg>')
        open(f'out/{nome}.svg', 'w').write(svg)
