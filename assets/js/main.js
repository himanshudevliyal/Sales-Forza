/* Sales Forza — interactions (vanilla JS, no dependencies) */
(() => {
  const body = document.body;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const io = (cb, opts) => new IntersectionObserver(cb, opts);

  /* ---------- Intro ---------- */
  const html = document.documentElement;
  const start = () => requestAnimationFrame(() => body.classList.add('is-loaded'));
  const introOn = html.classList.contains('intro-on');
  if (introOn) {
    window.__sfIntro = true;
    const t0 = performance.now();
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);

    const heroEl = document.querySelector('.hero');
    const heroImgs = [...document.querySelectorAll('.hero img')];
    const poster = document.querySelector('.hero__bg img');
    // FIX: sirf in elements ko GPU layer pe promote karo, aur sirf animation ke dauran
    const heavy = [heroEl, poster].filter(Boolean);

    const finish = () => {
      if (!html.classList.contains('intro-on')) return;
      heavy.forEach((n) => { n.style.willChange = ''; });
      html.classList.remove('intro-on', 'intro-play');
      html.classList.add('intro-done');
      start();
      if (lenis) lenis.start();
      window.dispatchEvent(new Event('sf:intro-done'));
    };

    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const loaded = new Promise((r) => (document.readyState === 'complete' ? r() : window.addEventListener('load', r, { once: true })));
    // FIX: hero ki saari images pehle hi decode — animation ke beech decode/raster nahi hoga
    const ready = Promise.all([
      document.fonts ? document.fonts.ready : null,
      ...heroImgs.map((im) => (im.decode ? im.decode().catch(() => {}) : null)),
      loaded,
    ]);

    const play = () => {
      if (html.classList.contains('intro-play') || !html.classList.contains('intro-on')) return;
      html.classList.add('intro-play');
      const anim = heroEl && heroEl.getAnimations().find((a) => /^intro-hero/.test(a.animationName));
      if (anim) {
        /* FIX (recording se): CSS keyframes me scale ~95% time hold rehta tha aur aakhri 1-2 frame me
           snap hota tha. Yahan sirf pehla aur aakhri keyframe rakhke ek continuous easing laga di —
           beech ke hold/step wale keyframes hata diye. ?sfdebug se purane keyframes console me dikhenge. */
        try {
          const kf = anim.effect.getKeyframes();
          if (/sfdebug/.test(location.search)) console.table(kf);
          const pick = (k, off) => { const o = { ...k, offset: off, easing: 'linear' }; delete o.computedOffset; return o; };
          if (kf.length >= 2) anim.effect.setKeyframes([pick(kf[0], 0), pick(kf[kf.length - 1], 1)]);
          anim.effect.updateTiming({ duration: 2200, easing: 'cubic-bezier(0.65, 0.05, 0.2, 1)', fill: 'both' });
        } catch (err) { /* purani CSS animation hi chalegi */ }
        setTimeout(start, 750); // heading reveal framed window ke andar
        anim.finished.then(finish, finish);
      } else {
        setTimeout(finish, 0);
      }
    };

    Promise.race([ready, wait(3000)])
      .then(() => wait(Math.max(0, 900 - (performance.now() - t0)))) // badge dikhne do
      .then(() => { heavy.forEach((n) => { n.style.willChange = 'transform, opacity, clip-path'; }); })
      // FIX: will-change lagne ke baad 2 frame rukke play — layer pehle ban jaye, phir animation seedha chale
      .then(() => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(play))));
    setTimeout(finish, 8000); // safety net
  } else {
    if (document.readyState === 'complete') start(); else window.addEventListener('load', start);
    setTimeout(start, 1500);
  }

  /* ---------- Split headings into words ---------- */
  document.querySelectorAll('.split').forEach((el) => {
    const txt = el.textContent.trim();
    el.setAttribute('aria-label', txt);
    el.innerHTML = txt.split(/\s+/).map((w, i) => `<span class="w" aria-hidden="true"><span style="--i:${i}">${w}</span></span>`).join(' ');
  });

  /* Scroll-lit words (statement + approach quote) */
  const litBlocks = [...document.querySelectorAll('[data-light-words]')].map((el) => {
    const txt = el.textContent.trim();
    el.setAttribute('aria-label', txt);
    el.innerHTML = txt.split(/\s+/).map((w) => `<span class="lw" aria-hidden="true">${w}</span>`).join(' ');
    return { el, words: [...el.querySelectorAll('.lw')] };
  });

  /* ---------- Image block reveal: diagonal tiles, bottom-left to top-right ---------- */
  if (!reduce && 'IntersectionObserver' in window) {
    document.querySelectorAll('.reveal-img').forEach((el) => {
      const r = el.getBoundingClientRect();
      const ratio = r.width && r.height ? r.height / r.width : 0.75;
      const cols = (r.width || 600) < 500 ? 4 : 5;
      const rows = Math.max(3, Math.min(7, Math.round(cols * ratio)));
      const step = 1000 / (cols + rows - 2);
      let cells = '';
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
        const t = Math.round((x + (rows - 1 - y)) * step);
        cells += `<i style="--t:${t}ms"></i>`;
      }
      const px = document.createElement('span');
      px.className = 'px';
      px.setAttribute('aria-hidden', 'true');
      px.style.cssText = `--cols:${cols};--rows:${rows}`;
      px.innerHTML = cells;
      el.appendChild(px);
      el.classList.add('has-px');
    });
  }

  /* ---------- Reveal on scroll ---------- */
  const revealEls = document.querySelectorAll('.reveal, .reveal-img, .split');
  if (!reduce && 'IntersectionObserver' in window) {
    const r = io((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in'); r.unobserve(e.target);
      const px = e.target.querySelector(':scope > .px');
      if (px) setTimeout(() => px.remove(), 2400);
    }), { rootMargin: '0px 0px -10% 0px', threshold: 0.1 });
    revealEls.forEach((el) => r.observe(el));
  } else revealEls.forEach((el) => el.classList.add('is-in'));

  /* ---------- Odometer stats ---------- */
  document.querySelectorAll('[data-odo]').forEach((el) => {
    const digits = String(el.dataset.odo).split('');
    el.setAttribute('aria-label', el.dataset.odo + (el.dataset.suffix || ''));
    el.innerHTML = digits.map((d, i) => {
      const nums = Array.from({ length: 20 + +d + 1 }, (_, k) => `<span>${k % 10}</span>`).join('');
      return `<span class="odo" aria-hidden="true"><span class="odo__col" data-target="${20 + +d}" style="--d:${i * 0.15}s">${nums}</span></span>`;
    }).join('') + (el.dataset.suffix ? `<span class="suffix" aria-hidden="true">${el.dataset.suffix}</span>` : '');
  });
  const runOdo = (el) => el.querySelectorAll('.odo__col').forEach((c) => { c.style.transform = `translateY(-${c.dataset.target}em)`; });
  if (!reduce && 'IntersectionObserver' in window) {
    const o = io((entries) => entries.forEach((e) => { if (e.isIntersecting) { runOdo(e.target); o.unobserve(e.target); } }), { threshold: 0.6 });
    document.querySelectorAll('[data-odo]').forEach((el) => o.observe(el));
  } else document.querySelectorAll('[data-odo]').forEach((el) => { el.querySelectorAll('.odo__col').forEach((c) => { c.style.transition = 'none'; }); runOdo(el); });

  /* ---------- Gauge + counters ---------- */
  const countUp = (el) => {
    const t = +el.dataset.count; if (reduce) { el.textContent = t; return; }
    const t0 = performance.now(), dur = 1800;
    const step = (now) => { const k = Math.min((now - t0) / dur, 1); el.textContent = Math.round(t * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  const g = io((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    e.target.querySelectorAll('[data-count]').forEach(countUp);
    g.unobserve(e.target);
  }), { threshold: 0.5 });
  document.querySelectorAll('[data-gauge]').forEach((el) => g.observe(el));

  /* ---------- Flags marquee (clone template) ---------- */
  const tpl = document.getElementById('flag-set');
  document.querySelectorAll('[data-flags]').forEach((row) => {
    for (let i = 0; i < 4; i++) {
      const node = tpl.content.cloneNode(true);
      if (i > 1) node.firstElementChild.setAttribute('aria-hidden', 'true');
      row.appendChild(node);
    }
  });

  /* ---------- Smooth scrolling (Lenis, with native fallback) ---------- */
  let lenis = null;
  if (!reduce && window.Lenis) {
    lenis = new window.Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    const raf = (time) => { lenis.raf(time); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    if (html.classList.contains('intro-on')) lenis.stop();
    document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id.length < 2 || a.dataset.todo) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: id === '#top' ? 0 : -110, duration: 1.4 });
    }));
  }

  /* ---------- Hover shine: industry cards + large side images only ---------- */
  /* ---------- Footer: as the page lifts off it, the footer content settles down from above ---------- */
  const footer = document.querySelector('.footer');
  const footInner = footer && footer.querySelector('.container');
  if (footer && footInner && !reduce) {
    const curtainMQ = matchMedia('(min-width: 768px) and (min-height: 700px)');
    const footUpdate = () => {
      if (!curtainMQ.matches) { footInner.style.removeProperty('--fy'); footInner.style.removeProperty('--fo'); return; }
      const main = document.getElementById('main');
      const vh = window.innerHeight, fh = footer.offsetHeight;
      const shown = vh - main.getBoundingClientRect().bottom; // px of footer uncovered
      if (shown < -50) return;
      const p = Math.min(Math.max(shown / Math.min(fh, vh), 0), 1);
      footInner.style.setProperty('--fy', (-(1 - p) * 140).toFixed(1) + 'px');
      footInner.style.setProperty('--fo', (0.25 + 0.75 * p).toFixed(3));
    };
    window.addEventListener('scroll', () => requestAnimationFrame(footUpdate), { passive: true });
    if (lenis) lenis.on('scroll', footUpdate);
    window.addEventListener('resize', footUpdate);
    footUpdate();
  }

  /* ---------- Hero: colour reveal that trails the cursor (mouse/trackpad only) ---------- */
  const heroSec = document.querySelector('.hero');
  const reveal = heroSec && heroSec.querySelector('.hero__reveal');
  if (reveal && !reduce && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    // three points chasing the pointer at different speeds = blob + smeared trail
    const pts = [{ x: 0, y: 0, k: 0.2 }, { x: 0, y: 0, k: 0.1 }, { x: 0, y: 0, k: 0.055 }];
    let tx = 0, ty = 0, running = false, inside = false;
    const loop = () => {
      let moving = false;
      pts.forEach((p, i) => {
        p.x += (tx - p.x) * p.k; p.y += (ty - p.y) * p.k;
        if (Math.abs(tx - p.x) > 0.5 || Math.abs(ty - p.y) > 0.5) moving = true;
        reveal.style.setProperty(`--x${i + 1}`, p.x.toFixed(1) + 'px');
        reveal.style.setProperty(`--y${i + 1}`, p.y.toFixed(1) + 'px');
      });
      if (moving || inside) requestAnimationFrame(loop); else running = false;
    };
    heroSec.addEventListener('pointerenter', (e) => {
      const r = heroSec.getBoundingClientRect();
      tx = e.clientX - r.left; ty = e.clientY - r.top;
      pts.forEach((p) => { p.x = tx; p.y = ty; }); // start under the cursor, not sliding in from a corner
      inside = true; heroSec.classList.add('is-revealing');
      if (!running) { running = true; requestAnimationFrame(loop); }
    });
    heroSec.addEventListener('pointermove', (e) => {
      const r = heroSec.getBoundingClientRect();
      tx = e.clientX - r.left; ty = e.clientY - r.top;
      if (!running) { running = true; requestAnimationFrame(loop); }
    }, { passive: true });
    heroSec.addEventListener('pointerleave', () => { inside = false; heroSec.classList.remove('is-revealing'); });
  } else if (reveal) {
    reveal.remove();
  }

  /* ---------- Industries: page scroll drives the card track sideways (desktop) ---------- */
  const indSec = document.querySelector('[data-ind]');
  if (indSec) {
    const track = indSec.querySelector('[data-ind-track]');
    const cards = [...track.children];
    const cur = indSec.querySelector('[data-ind-cur]');
    const bar = indSec.querySelector('[data-ind-bar]');
    const segs = cards.filter((c) => !c.classList.contains('ind-card--cta')).length;
    const pinMQ = matchMedia('(min-width: 992px)');
    let dist = 0, lastIdx = -1;
    const setIdx = (p) => {
      const idx = Math.min(segs - 1, Math.round(p * (segs - 1)));
      if (bar) bar.style.setProperty('--p', Math.max(p, 0.04).toFixed(3));
      if (idx === lastIdx) return;
      lastIdx = idx;
      if (cur) cur.textContent = String(idx + 1).padStart(2, '0');
    };
    const layout = () => {
      const pin = pinMQ.matches && !reduce;
      indSec.classList.toggle('is-pinned', pin);
      track.style.transform = '';
      if (!pin) { dist = 0; indSec.style.removeProperty('--ind-dist'); return; }
      const vp = track.parentElement;
      const padR = parseFloat(getComputedStyle(vp).paddingLeft) || 0;
      dist = Math.max(0, track.scrollWidth + padR * 2 - vp.clientWidth);
      indSec.style.setProperty('--ind-dist', dist + 'px');
      update();
    };
    const update = () => {
      if (!dist) return;
      const top = indSec.getBoundingClientRect().top;
      const p = Math.min(Math.max(-top / dist, 0), 1);
      track.style.transform = `translate3d(${-p * dist}px,0,0)`;
      setIdx(p);
    };
    // mobile: counter follows the swipe position
    track.parentElement.addEventListener('scroll', () => {
      if (dist) return;
      const vp = track.parentElement, max = vp.scrollWidth - vp.clientWidth;
      setIdx(max > 0 ? vp.scrollLeft / max : 0);
    }, { passive: true });
    window.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
    if (lenis) lenis.on('scroll', update);
    window.addEventListener('resize', layout);
    window.addEventListener('load', layout);
    layout();
  }

  document.querySelectorAll('.who__img, .how__media, .ind-card__media, .sv-row__img, .stack__card, .ab-panel__img, .ab-collage__main, .ab-collage__sub').forEach((el) => {
    if (getComputedStyle(el).position === 'static') el.classList.add('is-static');
    el.classList.add('has-shine');
    const s = document.createElement('span');
    s.className = 'shine';
    s.setAttribute('aria-hidden', 'true');
    el.appendChild(s);
  });

  /* ---------- Scroll-driven effects ---------- */
  const header = document.getElementById('header');
  const stackCards = [...document.querySelectorAll('.stack__card')];
  const parallax = [...document.querySelectorAll('[data-parallax]')];
  const heroMedia = [...document.querySelectorAll('.hero__bg img, .hero__reveal img')];

  /* Hero background video: desktop/tablet only, never with reduced motion or data saver */
  const heroVideo = document.querySelector('[data-hero-video]');
  const saveData = navigator.connection && navigator.connection.saveData;
  const initVideo = () => {
    heroVideo.querySelectorAll('source[data-src]').forEach((s) => { s.src = s.dataset.src; });
    heroVideo.preload = 'auto';
    heroVideo.load();
    heroVideo.addEventListener('playing', () => heroVideo.classList.add('is-playing'), { once: true });
    const tryPlay = () => heroVideo.play().catch(() => {});
    // soft loop: fade to the poster (= first frame) before the end, then restart underneath it
    heroVideo.addEventListener('timeupdate', () => {
      if (heroVideo.duration && heroVideo.currentTime > heroVideo.duration - 0.8) heroVideo.classList.add('is-fading');
    });
    heroVideo.addEventListener('ended', () => {
      heroVideo.currentTime = 0;
      tryPlay();
      setTimeout(() => heroVideo.classList.remove('is-fading'), 150);
    });
    tryPlay();
    // pause when the hero is off-screen to save battery
    new IntersectionObserver(([e]) => (e.isIntersecting ? tryPlay() : heroVideo.pause())).observe(heroVideo.parentElement);
  };
  if (heroVideo && !reduce && !saveData && matchMedia('(min-width: 768px)').matches) {
    // FIX: intro khatam hone ke baad bhi video load/play turant nahi — thoda ruk ke, idle time me,
    // taaki hero ke aakhri frames pe hitch na aaye
    const deferVideo = () => {
      const run = () => setTimeout(initVideo, 500);
      if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 1500 }); else run();
    };
    if (html.classList.contains('intro-on')) window.addEventListener('sf:intro-done', deferVideo, { once: true });
    else initVideo();
  } else if (heroVideo) {
    heroVideo.remove();
  }
  let lastY = window.scrollY, ticking = false, stackTop = 140, stackH = 540;
  const measure = () => {
    if (!stackCards.length) return;
    stackTop = parseFloat(getComputedStyle(stackCards[0]).top) || 140;
    stackH = stackCards[0].offsetHeight || 540;
  };
  measure();

  const onScroll = () => {
    const y = window.scrollY, vh = window.innerHeight;

    // hide while scrolling down, bring back on any scroll up
    if (!body.classList.contains('menu-open')) {
      if (y > 160 && y > lastY + 4) header.classList.add('is-hidden');
      else if (y < lastY - 4 || y < 160) header.classList.remove('is-hidden');
    }
    lastY = y;
    header.classList.toggle('is-scrolled', y > 40);

    if (!reduce) {
      // FIX: intro ke dauran hero media pe inline translate mat likho (animation se clash + extra layer)
      if (y < vh * 1.2 && !html.classList.contains('intro-on')) heroMedia.forEach((m) => { m.style.translate = `0 ${y * 0.25}px`; });
      parallax.forEach((p) => {
        const r = p.parentElement.getBoundingClientRect();
        if (r.bottom < 0 || r.top > vh) return;
        const k = (vh - r.top) / (vh + r.height); // 0..1
        p.style.transform = `translateY(${(k - 0.5) * 14}%)`;
      });
      // stacked cards: gently shrink & dim the card being covered
      for (let i = 0; i < stackCards.length - 1; i++) {
        const c = stackCards[i];
        const nr = stackCards[i + 1].getBoundingClientRect();
        const k = Math.min(Math.max(1 - (nr.top - stackTop) / stackH, 0), 1);
        if (c._k === k) continue;
        c._k = k;
        c.style.transform = `translate3d(0,0,0) scale(${1 - k * 0.05})`;
        c.style.setProperty('--dim', (k * 0.45).toFixed(3));
      }
    }

    // word lighting (only touch the DOM when the count changes)
    litBlocks.forEach((b) => {
      const r = b.el.getBoundingClientRect();
      if (r.top > vh || r.bottom < 0) return;
      const k = reduce ? 1 : Math.min(Math.max((vh * 0.85 - r.top) / (r.height + vh * 0.35), 0), 1);
      const n = Math.round(k * b.words.length);
      if (n === b.n) return;
      b.n = n;
      b.words.forEach((w, i) => w.classList.toggle('lit', i < n));
    });
    ticking = false;
  };
  window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener('resize', () => { measure(); onScroll(); });
  if (lenis) lenis.on('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } });
  onScroll();

  /* ---------- Active nav ---------- */
  const links = [...document.querySelectorAll('.nav a')];
  const navEl = document.querySelector('.nav');
  const pill = document.querySelector('.nav__pill');
  let hoverLink = null;
  const movePill = () => {
    if (!pill) return;
    const t = hoverLink || links.find((a) => a.classList.contains('is-active'));
    navEl.classList.toggle('has-pill', !!t);
    if (!t) return;
    pill.style.width = t.offsetWidth + 'px';
    pill.style.transform = `translateX(${t.offsetLeft}px)`;
  };
  links.forEach((a) => {
    a.addEventListener('mouseenter', () => { hoverLink = a; movePill(); });
    a.addEventListener('focus', () => { hoverLink = a; movePill(); });
  });
  navEl && navEl.addEventListener('mouseleave', () => { hoverLink = null; movePill(); });
  window.addEventListener('resize', movePill);
  // clear the active state above the first tracked section
  window.addEventListener('scroll', () => { if (window.scrollY < 200 && links.some((a) => a.classList.contains('is-active'))) { links.forEach((a) => a.classList.remove('is-active')); movePill(); } }, { passive: true });
  const nio = io((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { links.forEach((a) => a.classList.toggle('is-active', a.hash === `#${e.target.id}`)); movePill(); }
  }), { rootMargin: '-45% 0px -50% 0px' });
  links.forEach((a) => {
    // only same-page links (about.html links back to index.html#section)
    if (!a.hash || a.pathname !== location.pathname) return;
    const s = document.querySelector(a.hash); if (s) nio.observe(s);
  });

  /* ---------- Mobile menu ---------- */
  const burger = document.querySelector('.burger');
  const setMenu = (open) => {
    body.classList.toggle('menu-open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) header.classList.remove('is-hidden');
    if (lenis) { if (open) lenis.stop(); else lenis.start(); }
  };
  const panel = document.getElementById('mobile-panel');
  burger.addEventListener('click', () => setMenu(!body.classList.contains('menu-open')));
  document.querySelectorAll('.mobile-panel a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  // click anywhere outside the panel closes it
  document.addEventListener('click', (e) => {
    if (body.classList.contains('menu-open') && panel && !panel.contains(e.target) && !burger.contains(e.target)) setMenu(false);
  });

  /* ---------- Tabs (auto-advancing) ---------- */
  document.querySelectorAll('[data-tabs]').forEach((root) => {
    const tabs = [...root.querySelectorAll('[role="tab"]')];
    const panels = [...root.querySelectorAll('[role="tabpanel"]')];
    const imgs = [...root.querySelectorAll('.how__media img')];
    const stepLabel = root.querySelector('[data-step]');
    const DUR = 6000;
    root.style.setProperty('--tab-dur', DUR + 'ms');
    let idx = 0, timer = null, visible = false;

    const select = (i, focus) => {
      idx = (i + tabs.length) % tabs.length;
      tabs.forEach((t, k) => {
        const on = k === idx;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        // restart the progress animation
        const bar = t.querySelector('.tab__bar i'); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = '';
      });
      panels.forEach((p, k) => { const on = k === idx; p.hidden = !on; p.classList.toggle('is-active', on); });
      imgs.forEach((im, k) => im.classList.toggle('is-active', k === idx));
      if (stepLabel) stepLabel.textContent = String(idx + 1).padStart(2, '0');
      if (focus) tabs[idx].focus();
      schedule();
    };
    const schedule = () => {
      clearTimeout(timer);
      if (!reduce && visible && !root.classList.contains('is-paused')) timer = setTimeout(() => select(idx + 1), DUR);
    };
    tabs.forEach((t, k) => {
      t.addEventListener('click', () => select(k));
      t.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); select(idx + 1, true); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); select(idx - 1, true); }
      });
    });
    root.addEventListener('mouseenter', () => { root.classList.add('is-paused'); clearTimeout(timer); });
    root.addEventListener('mouseleave', () => { root.classList.remove('is-paused'); select(idx); });
    io((entries) => entries.forEach((e) => { visible = e.isIntersecting; if (visible) select(idx); else clearTimeout(timer); }), { threshold: 0.35 }).observe(root);
  });

  /* ---------- Engagement models slider (snap + arrows + drag) ---------- */
  document.querySelectorAll('[data-slider]').forEach((root) => {
    const track = root.querySelector('.slider__track');
    const slides = [...track.querySelectorAll('.slide')];
    const sec = root.closest('section');
    const prev = sec.querySelector('[data-prev]');
    const next = sec.querySelector('[data-next]');
    const cur = sec.querySelector('[data-cur]');
    let idx = -1, raf = 0;

    const target = (s) => s.offsetLeft + s.offsetWidth / 2 - track.clientWidth / 2;
    // desktop: vertical scroll drives the slider while the section is pinned
    const pin = sec.querySelector('[data-pin]');
    const pinMQ = window.matchMedia('(min-width: 992px) and (min-height: 600px)');
    const sticky = sec.querySelector('.eng-sticky');
    let stickTop = 0;
    const PER = 0.75; // viewport heights of scroll per slide
    let pinned = false;
    const pinDist = () => (slides.length - 1) * PER * window.innerHeight;
    const setPinned = () => {
      pinned = !!pin && !reduce && pinMQ.matches;
      sec.classList.toggle('is-pinned', pinned);
      sec.style.setProperty('--pin-dist', pinned ? pinDist() + 'px' : '0px');
      if (pinned) {
        const sh = sticky.offsetHeight;
        // centre the card in the space below the fixed header
        const headSpace = 104;
        const cardTop = root.offsetTop; // layout offset inside the sticky box (ignores reveal transforms)
        const cardH = slides[0].offsetHeight;
        const free = Math.max(0, (window.innerHeight - headSpace - cardH) / 2);
        stickTop = Math.min(0, Math.round(headSpace + free - cardTop));
        sec.style.setProperty('--sh', sh + 'px');
        sec.style.setProperty('--stick-top', stickTop + 'px');
      }
      if (!pinned) track.scrollLeft = target(slides[Math.max(idx, 0)]);
      onPinScroll();
    };
    // pinned motion: scroll sets a goal, a rAF loop eases toward it (inertia, no jumps)
    let goal = 0, pos = -1, loop = 0;
    const depth = () => {
      const mid = pos + track.clientWidth / 2;
      slides.forEach((s) => {
        const d = Math.max(-1, Math.min(1, (s.offsetLeft + s.offsetWidth / 2 - mid) / s.offsetWidth));
        s.style.setProperty('--d', d.toFixed(4));
        s.style.setProperty('--ad', Math.abs(d).toFixed(4));
      });
    };
    const tick = () => {
      const diff = goal - pos;
      pos = Math.abs(diff) < 0.4 ? goal : pos + diff * 0.085;
      track.scrollLeft = pos;
      depth();
      loop = pos === goal ? 0 : requestAnimationFrame(tick);
    };
    const onPinScroll = () => {
      if (!pinned) return;
      const dist = pinDist();
      const top = pin.getBoundingClientRect().top;
      const p = Math.min(Math.max((stickTop - top) / dist, 0), 1);
      const f = p * (slides.length - 1);
      const k = Math.min(Math.floor(f), slides.length - 2);
      let t = f - k;
      t = Math.min(Math.max((t - 0.1) / 0.8, 0), 1); // short hold on each slide
      t = t * t * (3 - 2 * t);
      const a = target(slides[k]), b = target(slides[k + 1]);
      goal = a + (b - a) * t;
      if (pos < 0) pos = goal; // first frame: no fly-in
      if (!loop) loop = requestAnimationFrame(tick);
    };
    const go = (i) => {
      i = Math.max(0, Math.min(slides.length - 1, i));
      if (pinned) {
        const y = window.scrollY + pin.getBoundingClientRect().top - stickTop + (i / (slides.length - 1)) * pinDist() + 2;
        if (lenis) lenis.scrollTo(y, { duration: 1.1 }); else window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
        return;
      }
      track.scrollTo({ left: target(slides[i]), behavior: reduce ? 'auto' : 'smooth' });
    };
    const update = () => {
      raf = 0;
      const mid = track.scrollLeft + track.clientWidth / 2;
      let best = 0, bd = Infinity;
      slides.forEach((s, k) => { const d = Math.abs(s.offsetLeft + s.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = k; } });
      if (best === idx) return;
      idx = best;
      slides.forEach((s, k) => {
        s.classList.toggle('is-active', k === idx);
        s.querySelector('.slide__link').tabIndex = k === idx ? 0 : -1;
      });
      if (cur) cur.textContent = String(idx + 1).padStart(2, '0');
      if (prev) prev.disabled = idx === 0;
      if (next) next.disabled = idx === slides.length - 1;
    };
    track.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
    window.addEventListener('resize', () => { idx = -1; setPinned(); update(); });
    window.addEventListener('scroll', onPinScroll, { passive: true });
    if (lenis) lenis.on('scroll', onPinScroll);
    prev && prev.addEventListener('click', () => go(idx - 1));
    next && next.addEventListener('click', () => go(idx + 1));
    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(idx + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(idx - 1); }
    });
    slides.forEach((s, k) => s.addEventListener('click', (e) => { if (k !== idx) { e.preventDefault(); go(k); } }));

    // mouse drag (touch uses native swipe)
    let down = false, moved = false, sx = 0, sl = 0, si = 0;
    track.addEventListener('pointerdown', (e) => {
      if (pinned || e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = false; sx = e.clientX; sl = track.scrollLeft; si = idx;
    });
    window.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 6) { moved = true; track.classList.add('is-drag'); }
      if (moved) track.scrollLeft = sl - dx;
    });
    window.addEventListener('pointerup', (e) => {
      if (!down) return;
      down = false;
      if (!moved) return;
      const dx = e.clientX - sx;
      track.classList.remove('is-drag');
      go(Math.abs(dx) > 60 && idx === si ? si + (dx < 0 ? 1 : -1) : idx);
    });
    track.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
    track.addEventListener('dragstart', (e) => e.preventDefault());

    setPinned();
    window.addEventListener('load', setPinned);
    update();
  });

  /* ---------- Positioning switch (is / is not) ---------- */
  document.querySelectorAll('[data-pos]').forEach((root) => {
    const sw = root.querySelector('.pos__switch');
    const tabs = [...sw.querySelectorAll('[role="tab"]')];
    const lists = [...root.querySelectorAll('.pos__list')];
    lists.forEach((l) => l.querySelectorAll('li').forEach((li, i) => li.style.setProperty('--i', i)));
    const show = (k, focus) => {
      tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(j === k)); t.tabIndex = j === k ? 0 : -1; });
      sw.classList.toggle('is-not', k === 1);
      lists.forEach((l, j) => {
        if (j === k) { l.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => l.classList.add('is-active'))); }
        else { l.classList.remove('is-active'); l.hidden = true; }
      });
      if (focus) tabs[k].focus();
    };
    tabs.forEach((t, k) => {
      t.addEventListener('click', () => show(k));
      t.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show(k ? 0 : 1, true); } });
    });
    // reveal the first list when scrolled into view
    const first = lists[0]; first.classList.remove('is-active');
    io((entries, obs) => entries.forEach((e) => { if (e.isIntersecting) { first.classList.add('is-active'); obs.disconnect(); } }), { threshold: 0.25 }).observe(root.querySelector('.pos__lists'));
  });

  /* ---------- Accordion ---------- */
  document.querySelectorAll('[data-accordion]').forEach((acc) => {
    acc.addEventListener('click', (e) => {
      const btn = e.target.closest('.acc__btn'); if (!btn) return;
      const item = btn.closest('.acc');
      const open = !item.classList.contains('is-open');
      acc.querySelectorAll('.acc').forEach((a) => { a.classList.remove('is-open'); a.querySelector('.acc__btn').setAttribute('aria-expanded', 'false'); });
      if (open) { item.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true'); }
    });
  });

  /* ---------- Placeholder links (email / LinkedIn not provided yet) ---------- */
  document.querySelectorAll('a[data-todo]').forEach((a) => a.addEventListener('click', (e) => {
    if (a.getAttribute('href') !== '#') return;
    e.preventDefault();
    const f = document.getElementById('enquiry-form');
    if (f) f.scrollIntoView({ behavior: 'smooth', block: 'center' }); else window.location.href = 'contact.html#enquiry';
  }));

  /* ---------- Enquiry form ----------
     No backend yet. Set FORM_ENDPOINT (POST URL, e.g. a PHP handler or form service)
     or FORM_EMAIL (opens the visitor's mail client) to connect it. */
  const FORM_ENDPOINT = '';
  const FORM_EMAIL = '';
  const form = document.getElementById('enquiry-form');
  if (form) {
  const status = form.querySelector('.form__status');
  const show = (msg) => { status.textContent = msg; status.classList.add('is-visible'); };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const data = new FormData(form);
    if (!FORM_ENDPOINT && !FORM_EMAIL) {
      console.warn('Enquiry form not connected: set FORM_ENDPOINT or FORM_EMAIL in assets/js/main.js');
      show('Thank you. Online enquiries are being set up. Please try again shortly.');
      return;
    }
    const btn = form.querySelector('[type="submit"]'); btn.disabled = true;
    try {
      if (FORM_ENDPOINT) {
        const res = await fetch(FORM_ENDPOINT, { method: 'POST', body: data, headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(res.status);
      } else {
        const lines = []; for (const [k, v] of data.entries()) if (v) lines.push(`${k}: ${v}`);
        window.location.href = `mailto:${FORM_EMAIL}?subject=${encodeURIComponent('India expansion enquiry - ' + data.get('company'))}&body=${encodeURIComponent(lines.join('\n'))}`;
      }
      show(`Thank you, ${data.get('name')}. Your enquiry has been received. We'll be in touch to arrange an introductory call.`);
      form.reset();
    } catch (err) {
      show('Sorry, something went wrong sending your enquiry. Please try again.');
    } finally { btn.disabled = false; }
  });
  }

  /* ---------- Image hover: centred zoom (CSS) + soft drift against the cursor, lerped so it never jumps ---------- */
  if (!reduce && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('.ind-card__media, .sv-row__img, .stack__card, .ab-panel__img, .who__img, .ab-collage__main, .ab-collage__sub, .how__media').forEach((box) => {
      const imgs = box.querySelectorAll(':scope > img');
      if (!imgs.length) return;
      box.classList.add('img-fx');
      let raf = 0, tx = 0, ty = 0, x = 0, y = 0;
      const step = () => {
        x += (tx - x) * 0.08; y += (ty - y) * 0.08;
        const v = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
        imgs.forEach((im) => { im.style.translate = v; });
        if (Math.abs(tx - x) > 0.05 || Math.abs(ty - y) > 0.05) raf = requestAnimationFrame(step);
        else { raf = 0; if (!tx && !ty) imgs.forEach((im) => { im.style.translate = ''; }); }
      };
      const run = () => { if (!raf) raf = requestAnimationFrame(step); };
      box.addEventListener('pointerenter', () => box.classList.add('is-hover'));
      box.addEventListener('pointermove', (e) => {
        const r = box.getBoundingClientRect();
        // -1..1 from centre; stay inside the 6% zoom slack so edges never show
        const nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
        const ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
        tx = -nx * r.width * 0.022; ty = -ny * r.height * 0.022;
        run();
      });
      box.addEventListener('pointerleave', () => { box.classList.remove('is-hover'); tx = 0; ty = 0; run(); });
    });
  }

  /* ---------- Context cursor: a label bubble only where it tells you something ---------- */
  if (!reduce && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    // [selector, label, kind] — kind 'go' = whole card clicks through to its own link
    const zones = [
      ['.ind.is-pinned [data-ind-track]', 'Scroll', 'scroll'],
      ['.stack__card', 'Let’s talk', 'go'],
      ['.sv-row__img', 'Discuss', 'go'],
      ['.ind-card--cta', 'Talk to us', 'go'],
      ['.ct-way', 'Open', 'link'],
    ];
    const linkFor = (el, kind) => kind === 'go'
      ? (el.querySelector('a[href]') || el.closest('.sv-row')?.querySelector('a[href]'))
      : null;

    const cur = document.createElement('div');
    cur.className = 'cur';
    cur.setAttribute('aria-hidden', 'true');
    cur.innerHTML = '<i class="cur__l"><svg><use href="#i-arrow"/></svg></i><span class="cur__t"></span><i class="cur__r"><svg><use href="#i-arrow"/></svg></i>';
    document.body.appendChild(cur);
    const txt = cur.querySelector('.cur__t');

    let tx = 0, ty = 0, cx = 0, cy = 0, loop = 0, zone = null;
    const tick = () => {
      cx += (tx - cx) * 0.22; cy += (ty - cy) * 0.22;
      cur.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      loop = (zone || Math.abs(tx - cx) + Math.abs(ty - cy) > 0.3) ? requestAnimationFrame(tick) : 0;
    };
    const find = (t) => {
      // over a real button/link inside a card: give the normal cursor back
      const inner = t.closest('a, button, input, textarea, select, label');
      if (inner && !inner.matches('.ct-way')) return null;
      for (const [sel, label, kind] of zones) {
        const el = t.closest(sel);
        if (el) return { el, label, kind };
      }
      return null;
    };
    document.addEventListener('pointermove', (e) => {
      tx = e.clientX; ty = e.clientY;
      const z = find(e.target);
      if ((z && z.el) !== (zone && zone.el) || (z && zone && z.label !== zone.label)) {
        if (zone) zone.el.classList.remove('has-cur');
        zone = z;
        if (zone) {
          txt.textContent = zone.label;
          cur.dataset.kind = zone.kind;
          zone.el.classList.add('has-cur');
          if (!cur.classList.contains('is-on')) { cx = tx; cy = ty; }
        }
        cur.classList.toggle('is-on', !!zone);
      }
      if (!loop) loop = requestAnimationFrame(tick);
    }, { passive: true });
    document.addEventListener('pointerleave', () => { if (zone) zone.el.classList.remove('has-cur'); zone = null; cur.classList.remove('is-on'); });
    document.addEventListener('pointerdown', () => cur.classList.add('is-press'));
    document.addEventListener('pointerup', () => cur.classList.remove('is-press'));

    // cards that click through to their own CTA
    zones.filter((z) => z[2] === 'go').forEach(([sel, , kind]) => {
      document.querySelectorAll(sel).forEach((el) => el.addEventListener('click', (e) => {
        if (e.target.closest('a, button')) return;
        const a = linkFor(el, kind);
        if (a) a.click();
      }));
    });
  }

  const yr = document.querySelector('[data-year]'); if (yr) yr.textContent = new Date().getFullYear();
})();