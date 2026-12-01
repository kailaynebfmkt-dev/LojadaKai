// Efeitos de cinema: brilhos, cards em 3D, entrada ao rolar e "voo" até o carrinho.
import { $$ } from './comum.js';

export const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Partículas de luz (bokeh e estrelinhas) subindo no fundo. */
export function brilhos(canvas, quantidade = 46) {
  if (calmo) return;
  const g = canvas.getContext('2d');
  let largura = 0;
  let altura = 0;
  let quadro = 0;
  let visivel = false;
  const novo = (y = Math.random()) => ({
    x: Math.random(), y, r: 1 + Math.random() * 3, v: 0.012 + Math.random() * 0.03,
    fase: Math.random() * 6.28, estrela: Math.random() < 0.22,
  });
  const lista = Array.from({ length: quantidade }, () => novo());
  let antes = performance.now();

  function pintar(agora) {
    quadro = requestAnimationFrame(pintar);
    const dt = Math.min((agora - antes) / 1000, 0.05);
    antes = agora;
    if (canvas.clientWidth !== largura || canvas.clientHeight !== altura) {
      largura = canvas.width = canvas.clientWidth;
      altura = canvas.height = canvas.clientHeight;
    }
    g.clearRect(0, 0, largura, altura);
    for (const p of lista) {
      p.y -= p.v * dt;
      if (p.y < -0.05) Object.assign(p, novo(1.05));
      const x = p.x * largura + Math.sin(agora / 1400 + p.fase) * 14;
      const y = p.y * altura;
      const brilho = 0.25 + 0.6 * Math.abs(Math.sin(agora / 900 + p.fase));
      g.globalAlpha = brilho;
      if (p.estrela) {
        const r = p.r * 3.2;
        g.fillStyle = '#f2c3a4';
        g.beginPath();
        g.moveTo(x, y - r);
        g.quadraticCurveTo(x, y, x + r, y);
        g.quadraticCurveTo(x, y, x, y + r);
        g.quadraticCurveTo(x, y, x - r, y);
        g.quadraticCurveTo(x, y, x, y - r);
        g.fill();
      } else {
        g.fillStyle = '#ffb9c8';
        g.globalAlpha = brilho * 0.6;
        g.beginPath();
        g.arc(x, y, p.r * 1.5, 0, 6.29);
        g.fill();
      }
    }
  }
  // Só anima quando está na tela (poupa bateria).
  const ligar = (sim) => {
    cancelAnimationFrame(quadro);
    if (sim && !document.hidden) { antes = performance.now(); quadro = requestAnimationFrame(pintar); }
  };
  new IntersectionObserver(([e]) => ligar((visivel = e.isIntersecting))).observe(canvas);
  document.addEventListener('visibilitychange', () => ligar(visivel));
}

/** Cards entram deslizando conforme a cliente rola a página. */
const jaVistos = new Set();
let observador;
export function revelar(raiz) {
  observador?.disconnect();
  observador = new IntersectionObserver((entradas) => {
    let ordem = 0;
    for (const e of entradas) {
      if (!e.isIntersecting) continue;
      e.target.style.setProperty('--atraso', `${(ordem++ % 6) * 75}ms`);
      e.target.classList.add('entra');
      jaVistos.add(e.target.dataset.revela);
      observador.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -6% 0px' });
  for (const el of $$('[data-revela]', raiz)) {
    if (calmo || jaVistos.has(el.dataset.revela)) el.classList.add('pronto');
    else observador.observe(el);
  }
}

/** Card inclina em 3D acompanhando o mouse. */
export function inclinar(raiz) {
  if (calmo || !matchMedia('(hover: hover)').matches) return;
  let atual = null;
  const soltar = () => {
    if (!atual) return;
    atual.style.removeProperty('--rx');
    atual.style.removeProperty('--ry');
    atual = null;
  };
  raiz.addEventListener('pointermove', (ev) => {
    const card = ev.target.closest('.card');
    if (card !== atual) soltar();
    if (!card) return;
    atual = card;
    const r = card.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width;
    const y = (ev.clientY - r.top) / r.height;
    card.style.setProperty('--rx', `${(0.5 - y) * 9}deg`);
    card.style.setProperty('--ry', `${(x - 0.5) * 11}deg`);
    card.style.setProperty('--lx', `${x * 100}%`);
    card.style.setProperty('--ly', `${y * 100}%`);
  });
  raiz.addEventListener('pointerleave', soltar);
}

/** A foto do produto "voa" até o carrinho. */
export function voar(origem, destino, foto) {
  if (calmo || !origem || !destino) return;
  const a = origem.getBoundingClientRect();
  const b = destino.getBoundingClientRect();
  const el = document.createElement('img');
  el.src = foto;
  el.alt = '';
  el.className = 'voador';
  const tam = Math.min(a.width, 150);
  Object.assign(el.style, { width: `${tam}px`, height: `${tam}px`, left: `${a.left + (a.width - tam) / 2}px`, top: `${a.top + (a.height - tam) / 2}px` });
  // dentro de um <dialog> aberto o elemento precisa ficar nele para aparecer por cima
  (origem.closest('dialog') || document.body).append(el);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  el.animate([
    { transform: 'translate(0,0) scale(1) rotate(0)', opacity: 1 },
    { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 90}px) scale(.7) rotate(-14deg)`, opacity: 1, offset: 0.5 },
    { transform: `translate(${dx}px, ${dy}px) scale(.12) rotate(18deg)`, opacity: 0.3 },
  ], { duration: 750, easing: 'cubic-bezier(.4,.05,.3,1)' }).finished.finally(() => {
    el.remove();
    destino.animate([{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], { duration: 320 });
  });
}
