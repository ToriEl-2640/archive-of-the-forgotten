// Optional canvas mist. Not started under prefers-reduced-motion, paused when the tab is hidden.

/**
 * Start the mist animation.
 * @param {HTMLCanvasElement|null} canvas
 * @returns {() => void} stop function
 */
export function startMist(canvas) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!canvas || reduce.matches) return () => {};
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const color = getComputedStyle(document.documentElement).getPropertyValue('--arcane').trim() || '#8E78BA';
  const MAX_PUFFS = 14;
  const puffs = Array.from({ length: MAX_PUFFS }, (_, i) => ({ x: (i * 97) % 100 / 100, y: (i * 61) % 100 / 100, r: 80 + (i * 37) % 120, s: 0.00002 + (i % 5) * 0.00001 }));
  let raf = 0;
  let last = 0;
  function resize() { canvas.width = Math.ceil(window.innerWidth / 2); canvas.height = Math.ceil(window.innerHeight / 2); }
  function frame(t) {
    const dt = Math.min(t - last, 100);
    last = t;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = color;
    for (const p of puffs) {
      p.x = (p.x + p.s * dt + 1) % 1;
      const g = ctx.createRadialGradient(p.x * canvas.width, p.y * canvas.height, 0, p.x * canvas.width, p.y * canvas.height, p.r);
      g.addColorStop(0, `${color}22`);
      g.addColorStop(1, `${color}00`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    raf = requestAnimationFrame(frame);
  }
  function onVisibility() {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  resize();
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', onVisibility);
  raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', onVisibility); };
}
