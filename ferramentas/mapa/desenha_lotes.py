import pickle, sys, random
import gen
from render import poly_d
from base import REGIOES
from render import COR_REGIAO

COR_MIOLO = {'estacionamento': '#cfcfcf', 'bosque': '#a9cf98', 'quintais': '#d8e6c4', 'patio': '#d9d4cc', 'roca': '#c9d98f'}

def desenhar_lotes(c, qs, ls, nome, vb, w=1400, miolos=()):
    gen.desenhar(c, nome, vb=vb, w=w, grade=False, rotulos=False)
    s = open(f'out/{nome}.svg').read()
    rnd = random.Random(1)
    camada = []
    for q in qs:
        camada.append(f'<path d="{poly_d(q["geom"])}" fill="#f4efe6" stroke="none"/>')
    for m in miolos:
        camada.append(f'<path d="{poly_d(m["geom"])}" fill="{COR_MIOLO[m["uso"]]}" stroke="none"/>')
    for l in ls:
        cor = COR_REGIAO[REGIOES[l['regiao']]['classe']]
        camada.append(f'<path d="{poly_d(l["geom"])}" fill="{cor}" stroke="#7a6a5a" stroke-width="0.35"/>')
        fx, fz = l['frente']
    # coloca os lotes antes das vias: insere logo depois das faces (antes do mar)
    i = s.index('<path d="M', s.index('fill="#5aa9d6"') - 200) if False else s.index('fill="#5aa9d6"')
    i = s.rfind('<path', 0, i)
    s = s[:i] + '\n'.join(camada) + '\n' + s[i:]
    open(f'out/{nome}.svg', 'w').write(s)

if __name__ == '__main__':
    c = gen.montar()
    qs, ls, miolos = pickle.load(open('out/lotes.pkl', 'rb'))
    for nome, vb in [('l_centro_res', (1000, 520, 700, 500)), ('l_vilanova', (340, 570, 700, 450)),
                     ('l_alto', (1480, 230, 900, 520)), ('l_morro', (760, 240, 800, 400))]:
        desenhar_lotes(c, qs, ls, nome, vb, miolos=miolos)
