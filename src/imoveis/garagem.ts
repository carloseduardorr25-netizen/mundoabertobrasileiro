import type * as THREE from 'three';
import { pneus } from '../world/dentro/servicos';
import type { Imoveis } from './Imoveis';
import type { Mobilia } from './mobilia';

/** As vagas da garagem com o que está guardado, a bancada e as ferramentas. */
export function vagasDaGaragem(M: Mobilia<string>, sala: string, vagas: [number, number][], im: Imoveis): void {
  const { p } = M;
  const [x0, z0, x1] = M.predio.o.alas[sala].r;
  const cena = im.ctx.b.scene;
  M.em(sala, () => {
    const { m } = p;
    const carros = M.minha ? (im.garagens?.da(M.id) ?? []) : [];
    vagas.forEach(([x, z], i) => {
      // a vaga pintada no chão
      p.poe(x, z, 0, () => {
        m.mat('tinta');
        for (const s of [-1, 1]) m.bloco([0.08, 0.004, 4.4], [s * 1.12, 0, 0], '#e8d24a', { faces: 'c', tapa: false });
        m.bloco([2.3, 0.004, 0.08], [0, 0, -2.2], '#e8d24a', { faces: 'c', tapa: false });
      });
      const v = carros[i];
      if (!v) return;
      const [hx, hy, hz] = v.spec.half;
      const g: THREE.Object3D = v.group;
      p.alvo.add(g);
      g.position.copy(p.em(x, 0, z));
      g.rotation.set(0, 0, v.kind === 'car' ? 0 : 0.1);
      g.visible = true;
      p.predio!.solto(g, x, z);
      p.solido(hx * 2, hy * 2, hz * 2, x, z);
      // (a casa mudou por dentro: o veículo não vai junto com a desmontagem)
      const pai = p.alvo;
      p.aoSair.push(() => {
        if (g.parent !== pai) return;
        cena.add(g);
        g.visible = !v.guardado;
      });
      p.ponto(v.name, x, 1, z + hz * 0.5, 1.9, () => [{ label: 'Sair com o veículo', run: () => im.garagens!.tira(v) }]);
    });
    const cx = (x0 + x1) / 2;
    // bancada com a morsa, painel de ferramentas e pneus empilhados
    p.movel(cx, z0 + 0.32, 0, [1.8, 0.86, 0.56], () => {
      m.mat('madeira', 0, { gira: true });
      m.bloco([1.8, 0.06, 0.56], [0, 0.8, 0], '#8a5a34', { faces: 'ftdecb' });
      m.mat('madeira');
      for (const s of [-1, 1]) for (const d of [-0.22, 0.22]) m.bloco([0.08, 0.8, 0.08], [s * 0.82, 0, d], '#6f4526', { faces: 'ftde' });
      m.mat('liso', 0, { brilho: 0.4 });
      m.bloco([0.16, 0.13, 0.12], [0.6, 0.86, 0.12], '#2f5f8a');
      m.bloco([0.42, 0.2, 0.2], [-0.45, 0.86, 0], '#c8372d');
    });
    p.poe(cx, z0, 0, () => {
      m.mat('compensado');
      m.bloco([1.7, 0.8, 0.02], [0, 1.15, 0.01], '#d9b98a', { faces: 'fdecb', tapa: false });
      m.mat('inox');
      for (let i = 0; i < 6; i++) {
        m.cano([[-0.7 + i * 0.16, 1.78, 0.035], [-0.7 + i * 0.16, 1.42 - (i % 3) * 0.05, 0.035]], 0.013, '#c9ced2', 5);
        m.bloco([0.05, 0.05, 0.015], [-0.7 + i * 0.16, 1.76, 0.03], '#aeb4b8', { tapa: false });
      }
      m.mat('madeira');
      m.cano([[0.45, 1.75, 0.04], [0.45, 1.4, 0.04]], 0.016, '#a8703f', 5);
      m.mat('inox');
      m.bloco([0.16, 0.05, 0.05], [0.45, 1.73, 0.02], '#8f9598', { tapa: false });
    });
    p.poe(x1 - 0.4, z0 + 0.4, 0, () => pneus(m, 3));
    p.coluna(0.32, 0.7, x1 - 0.4, z0 + 0.4);
    if (vagas[0]) im.naGaragem.set(p, p.em(vagas[0][0] + 0, 0, z0 + 1.25));
  });
}
