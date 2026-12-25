import { TelaDoOficio } from '../ui/Oficios';

const ACO = '#c9ced4';
const LATAO = '#d8a83a';

/** A fechadura por dentro: cada pino sobe e desce sozinho; é preciso travar quando ele chega na linha. */
export class TelaDaFechadura extends TelaDoOficio {
  private onde: { alvo: number; larg: number; h: () => number } | null = null;

  /** Devolve verdadeiro (abriu), falso (a chave torceu) ou nulo (desistiu). `aula`: explica com mais calma. */
  abreCom(nome: string, pinos: number, aula: boolean, som: (q: 'click' | 'erro' | 'moeda') => void, fim: (r: boolean | null) => void): void {
    const r = this.abre('fechadura', `Chave mestra: ${nome}`, `<div class="bancada-meio"><canvas></canvas><p class="bancada-dica"></p></div><button class="bancada-bate">Travar o pino${this.touch ? '' : ' · Espaço'}</button>`, () => (this.fecha(), fim(null)));
    const q = r.querySelector('canvas')!;
    q.style.cssText = 'width:min(86vw,360px);display:block;margin:0 auto;border-radius:10px';
    const g = this.papel(q, 360, 190);
    const dica = r.querySelector('p')!;
    const explica = 'O pino sobe e desce. Trave quando o topo dele encostar na linha amarela.';
    dica.textContent = explica;
    const travas: number[] = [];
    let [agora, erros, t, treme] = [0, 0, 0, 0];
    // (cada pino é um pouco mais ligeiro que o anterior)
    const vel = () => 1.5 + agora * 0.32 + pinos * 0.12 - (aula ? 0.5 : 0);
    const folga = aula ? 0.13 : 0.1;
    const alvos = Array.from({ length: pinos }, () => 0.45 + Math.random() * 0.35);
    const h = () => 0.5 + 0.5 * Math.sin(t * vel() - 1.5);
    this.onde = { get alvo() { return alvos[agora]; }, larg: folga, h };
    const pinta = () => {
      g.fillStyle = '#23272d';
      g.fillRect(0, 0, 360, 190);
      const k = treme > 0 ? Math.sin(treme * 70) * 3 : 0;
      g.save();
      g.translate(k, 0);
      // o corpo da fechadura cortado ao meio
      g.fillStyle = '#6d7277';
      g.beginPath();
      g.roundRect(24, 14, 312, 150, 14);
      g.fill();
      const [vao, passo] = [280 / pinos, 280 / pinos];
      for (let i = 0; i < pinos; i++) {
        const x = 40 + i * passo;
        const alto = i < agora ? travas[i] : i === agora ? h() : 0;
        g.fillStyle = '#1b1e22';
        g.fillRect(x + vao * 0.18, 24, vao * 0.64, 116);
        const topo = 126 - alto * 88;
        // mola em cima, pino embaixo
        g.strokeStyle = '#9aa0a6';
        g.lineWidth = 2;
        g.beginPath();
        for (let m = 0; m <= 12; m++) g.lineTo(x + vao * (m % 2 ? 0.32 : 0.68), 24 + ((topo - 24) * m) / 12);
        g.stroke();
        g.fillStyle = i < agora ? '#5fbf63' : LATAO;
        g.beginPath();
        g.roundRect(x + vao * 0.24, topo, vao * 0.52, 140 - topo, 5);
        g.fill();
        if (i === agora) {
          const y = 126 - alvos[i] * 88;
          g.fillStyle = 'rgba(255,210,31,.28)';
          g.fillRect(x + vao * 0.1, y - folga * 88, vao * 0.8, folga * 176);
          g.fillStyle = '#ffd21f';
          g.fillRect(x + vao * 0.1, y - 1.5, vao * 0.8, 3);
        }
      }
      // a chave mestra embaixo, com o dente no pino da vez
      g.fillStyle = ACO;
      g.fillRect(0, 148, 60 + (agora + 0.5) * passo - 20, 7);
      g.fillRect(40 + (agora + 0.4) * passo, 138, 7, 14);
      g.restore();
      g.fillStyle = '#e8e8e8';
      g.font = '15px sans-serif';
      g.fillText(`Pino ${Math.min(pinos, agora + 1)} de ${pinos}`, 26, 183);
      for (let i = 0; i < 3; i++) {
        g.fillStyle = i < 3 - erros ? '#5fbf63' : '#7a2a22';
        g.fillRect(280 + i * 20, 172, 14, 10);
      }
    };
    pinta();
    let fimEm = 0;
    this.anda = (dt) => {
      treme = Math.max(0, treme - dt);
      if (fimEm) {
        if ((fimEm -= dt) <= 0) {
          const abriu = agora >= pinos;
          this.fecha();
          fim(abriu);
          return;
        }
      } else t += dt;
      pinta();
    };
    this.bate = (desce) => {
      if (!desce || fimEm || agora >= pinos) return;
      if (Math.abs(h() - alvos[agora]) <= folga) {
        travas.push(h());
        agora++;
        t = 0;
        som('click');
        dica.textContent = agora >= pinos ? 'Abriu!' : aula ? `Isso! ${explica}` : 'Travou. Próximo pino.';
        if (agora >= pinos) (fimEm = 0.5), som('moeda');
      } else {
        erros++;
        treme = 0.3;
        som('erro');
        dica.textContent = erros >= 3 ? 'A chave torceu dentro da fechadura!' : h() > alvos[agora] ? 'Passou da linha. Trave um pouco antes.' : 'Ainda não tinha chegado na linha.';
        if (erros >= 3) fimEm = 0.8;
      }
    };
    r.querySelector('.bancada-bate')!.addEventListener('pointerdown', () => this.bate?.(true));
  }

  /** Para os testes: trava na hora certa. */
  acertaPino(): boolean {
    const o = this.onde;
    if (!this.aberta || !o || Math.abs(o.h() - o.alvo) > o.larg * 0.8) return false;
    this.bate?.(true);
    return true;
  }
}
