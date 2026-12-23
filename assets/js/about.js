/* Sales Forza: About page interactions (runs after main.js) */
(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = navigator.connection && navigator.connection.saveData;

  /* ---------- Hero film: lazy video with play / pause ---------- */
  const video = document.querySelector('[data-ab-video]');
  const toggle = document.querySelector('[data-ab-toggle]');
  if (video && !reduce && !saveData && matchMedia('(min-width: 768px)').matches) {
    let userPaused = false;
    const play = () => { if (!userPaused) video.play().catch(() => {}); };
    const setBtn = () => {
      const paused = video.paused;
      toggle.classList.toggle('is-paused', paused);
      toggle.setAttribute('aria-label', paused ? 'Play background video' : 'Pause background video');
    };
    const init = () => {
      video.querySelectorAll('source[data-src]').forEach((s) => { s.src = s.dataset.src; });
      video.preload = 'auto';
      video.load();
      video.addEventListener('playing', () => { video.classList.add('is-playing'); setBtn(); });
      video.addEventListener('pause', setBtn);
      toggle.hidden = false;
      toggle.addEventListener('click', () => {
        if (video.paused) { userPaused = false; video.play().catch(() => {}); }
        else { userPaused = true; video.pause(); }
      });
      new IntersectionObserver(([e]) => (e.isIntersecting ? play() : video.pause()), { threshold: 0.2 }).observe(video.parentElement);
    };
    const later = () => ('requestIdleCallback' in window ? requestIdleCallback(init, { timeout: 2000 }) : setTimeout(init, 600));
    if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
  } else if (video) {
    video.remove();
  }

  /* ---------- Principles: highlight the panel in view ---------- */
  const prin = document.querySelector('[data-prin]');
  if (prin && 'IntersectionObserver' in window) {
    const links = [...prin.querySelectorAll('.ab-prin__nav a')];
    const panels = links.map((a) => document.querySelector(a.hash)).filter(Boolean);
    const setActive = (id) => links.forEach((a) => a.classList.toggle('is-active', a.hash === '#' + id));
    // sticky stack: active = last panel that has reached its sticky position; covered panels dim slightly
    let tk = false;
    const onPrin = () => {
      tk = false;
      let active = panels[0];
      panels.forEach((p, i) => {
        const r = p.getBoundingClientRect();
        const stick = parseFloat(getComputedStyle(p).top) || 120;
        if (r.top <= stick + 2) active = p;
        const next = panels[i + 1];
        if (next && !reduce) {
          const nr = next.getBoundingClientRect();
          const k = Math.min(Math.max(1 - (nr.top - stick) / r.height, 0), 1);
          p.style.setProperty('--dim', (k * 0.22).toFixed(3));
          p.style.transform = `scale(${(1 - k * 0.04).toFixed(4)})`;
        }
      });
      setActive(active.id);
    };
    window.addEventListener('scroll', () => { if (!tk) { tk = true; requestAnimationFrame(onPrin); } }, { passive: true });
    window.addEventListener('resize', onPrin);
    onPrin();
    links.forEach((a) => a.addEventListener('click', (e) => {
      const t = document.querySelector(a.hash); if (!t) return;
      e.preventDefault();
      t.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    }));
  }

  /* ---------- Steps: curved connector that draws itself on scroll ---------- */
  const tl = document.querySelector('[data-tl]');
  if (tl) {
    const items = [...tl.querySelectorAll('.ab-tl__item')];
    const svg = tl.querySelector('.ab-tl__svg svg');
    const track = svg.querySelector('.ab-tl__track');
    const draw = svg.querySelector('.ab-tl__draw');
    const head = svg.querySelector('.ab-tl__head');
    let L = 0, ticking = false;
    const build = () => {
      const base = tl.getBoundingClientRect();
      svg.setAttribute('viewBox', `0 0 ${base.width} ${base.height}`);
      let d = '';
      items.forEach((it, k) => {
        const r = it.getBoundingClientRect();
        const cx = r.left - base.left + r.width / 2;
        const top = r.top - base.top, bot = top + r.height;
        if (k === 0) d += `M ${cx} ${Math.max(0, top - 40)} L ${cx} ${top}`;
        else {
          const p = items[k - 1].getBoundingClientRect();
          const px = p.left - base.left + p.width / 2, py = p.bottom - base.top;
          const mid = (py + top) / 2;
          d += ` M ${px} ${py} C ${px} ${mid}, ${cx} ${mid}, ${cx} ${top}`;
        }
        if (k === items.length - 1) d += ` M ${cx} ${bot} L ${cx} ${bot + 40}`;
      });
      // one continuous stroke: replace inner moves so the line runs behind each card
      d = d.replace(/ M /g, ' L ').replace(/^L /, 'M ');
      track.setAttribute('d', d); draw.setAttribute('d', d);
      L = draw.getTotalLength();
      draw.style.strokeDasharray = L;
      update();
    };
    const update = () => {
      ticking = false;
      const r = tl.getBoundingClientRect();
      const mid = window.innerHeight * 0.62;
      const p = reduce ? 1 : Math.min(Math.max((mid - r.top) / r.height, 0), 1);
      draw.style.strokeDashoffset = L * (1 - p);
      if (L) { const pt = draw.getPointAtLength(L * p); head.setAttribute('cx', pt.x); head.setAttribute('cy', pt.y); }
      tl.classList.toggle('is-drawing', p > 0 && p < 1);
      items.forEach((it) => {
        const b = it.getBoundingClientRect();
        it.classList.toggle('is-reached', reduce || b.top + 40 < mid);
      });
    };
    const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', build);
    window.addEventListener('load', build);
    if (document.fonts) document.fonts.ready.then(build);
    build();
  }
})();
