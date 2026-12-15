"""Etapa 6: desenha uma frente de rua de exemplo por região."""
import kits

REGS = ['vilanova', 'morro', 'esperanca', 'residencial', 'palmeiras', 'alto', 'jardim', 'centro',
        'praia', 'publica', 'lagoa', 'rural', 'distrito', 'industrial', 'serra']
LARG = {'alto': 120, 'jardim': 120, 'industrial': 130, 'rural': 120, 'publica': 130, 'serra': 100, 'distrito': 110}
SEED = {r: 7 + i for i, r in enumerate(REGS)}
SEED['jardim'] = 15
# a Área Pública mostra os serviços de verdade (posto, escola, delegacia) e uma repartição comum
SEQ = {'publica': ['posto', 'escola', 'delegacia', 'reparticao']}


def gerar_todas(pasta='out'):
    tam = {}
    for r in REGS:
        svg = kits.rua_svg(r, LARG.get(r, 90), seed=SEED[r], sequencia=SEQ.get(r))
        open(f'{pasta}/fachada_{r}.svg', 'w').write(svg)
        tam[r] = len(svg)
    return tam


if __name__ == '__main__':
    tam = gerar_todas()
    for r, t in tam.items():
        print(r, t)
    partes = ['<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:10px;background:#fff">']
    for r in REGS:
        partes.append(f'<h3 style="font:14px sans-serif;margin:14px 0 4px">{r}</h3>'
                      f'<img src="fachada_{r}.svg" style="width:1400px;display:block">')
    partes.append('</body></html>')
    open('out/fachadas.html', 'w').write(''.join(partes))
