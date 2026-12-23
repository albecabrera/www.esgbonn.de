/* ESG Home-Studio – slider controls (prev/next, optional autoplay). */
(() => {
  document.querySelectorAll('.esgs-slider').forEach((root) => {
    const view = root.querySelector('.esgs-slider__viewport');
    if (!view) return;
    const step = (dir) => {
      const max = view.scrollWidth - view.clientWidth;
      let next = view.scrollLeft + dir * view.clientWidth;
      if (next > max + 4) next = 0;
      if (next < -4) next = max;
      view.scrollTo({ left: next });
    };
    root.querySelector('.esgs-slider__nav--prev')?.addEventListener('click', () => step(-1));
    root.querySelector('.esgs-slider__nav--next')?.addEventListener('click', () => step(1));
    view.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    });
    if (root.dataset.autoplay === '1' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let paused = false;
      ['mouseenter', 'focusin', 'touchstart'].forEach((ev) => root.addEventListener(ev, () => { paused = true; }, { passive: true }));
      ['mouseleave', 'focusout'].forEach((ev) => root.addEventListener(ev, () => { paused = false; }));
      setInterval(() => { if (!paused && !document.hidden) step(1); }, 5000);
    }
  });
})();

/* Banner clock: days, hours, minutes and seconds until the event starts. */
(() => {
  const clocks = document.querySelectorAll('.esgs-clock[data-target]');
  if (!clocks.length) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fill = (text, values) => text.replace(/%(\d)\$d|%d/g, (m, n) => values[(n ? Number(n) : 1) - 1]);
  const set = (card, value, animate = true) => {
    const text = String(value).padStart(2, '0');
    if (!card || card.textContent === text) return;
    card.textContent = text;
    const label = card.parentElement.querySelector('.esgs-clock__label');
    if (label) label.textContent = value === 1 ? card.dataset.one : card.dataset.many;
    if (animate && !reduced) { card.classList.remove('is-flip'); void card.offsetWidth; card.classList.add('is-flip'); }
  };
  const tick = () => {
    clocks.forEach((clock) => {
      const d = clock.dataset, s = Math.ceil((Number(d.target) * 1000 - Date.now()) / 1000);
      if (s <= 0) {
        clock.className = 'esgs-chip esgs-chip--count';
        clock.removeAttribute('role'); clock.removeAttribute('aria-label');
        clock.textContent = d.fNow;
        return;
      }
      const days = Math.floor(s / 86400), hours = Math.floor((s % 86400) / 3600), minutes = Math.floor((s % 3600) / 60);
      set(clock.querySelector('[data-u="d"]'), days);
      set(clock.querySelector('[data-u="h"]'), hours);
      set(clock.querySelector('[data-u="m"]'), minutes);
      set(clock.querySelector('[data-u="s"]'), s % 60, false);
      clock.setAttribute('aria-label', days > 0 ? fill(d.fDhm, [days, hours, minutes]) : hours > 0 ? fill(d.fHm, [hours, minutes]) : minutes === 0 && d.fS ? fill(d.fS, [s]) : fill(d.fM, [Math.max(1, minutes)]));
    });
  };
  tick();
  setInterval(() => { if (!document.hidden) tick(); }, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
})();

/* Notice snowfall: a light canvas animation that only runs while the banner is on screen. */
(() => {
  const canvases = document.querySelectorAll('canvas[data-esgs-snow]');
  if (!canvases.length) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  canvases.forEach((canvas) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const banner = canvas.closest('.esgs-notice');
    let flakes = [], w = 0, h = 0, raf = 0, visible = false, last = 0;
    const make = (anywhere) => {
      const r = Math.random() * 2.3 + 0.7;
      return { x: Math.random() * w, y: anywhere ? Math.random() * h : -r * 2, r,
        vy: 12 + r * 11 + Math.random() * 8, sway: Math.random() * Math.PI * 2,
        swaySpeed: 0.4 + Math.random() * 0.8, drift: 6 + Math.random() * 14, a: 0.45 + Math.random() * 0.5 };
    };
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(110, Math.max(28, Math.round((w * h) / 7500)));
      flakes = Array.from({ length: count }, () => make(true));
      draw(0);
    };
    const draw = (dt) => {
      ctx.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.vy * dt; f.sway += f.swaySpeed * dt;
        const x = f.x + Math.sin(f.sway) * f.drift;
        if (f.y - f.r > h) Object.assign(f, make(false));
        ctx.globalAlpha = f.a;
        ctx.beginPath(); ctx.arc(x, f.y, f.r, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
      }
      ctx.globalAlpha = 1;
    };
    const loop = (now) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now; draw(dt);
      raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!raf && visible && !document.hidden && !reduced.matches) { last = 0; raf = requestAnimationFrame(loop); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    resize();
    banner?.classList.add('is-snowing');
    new ResizeObserver(() => { if (canvas.clientWidth !== w || canvas.clientHeight !== h) resize(); }).observe(canvas);
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; visible ? start() : stop(); }).observe(canvas);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    reduced.addEventListener?.('change', () => (reduced.matches ? stop() : start()));
  });
})();
