// Animaciones de la web pública: parallax del hero, entradas al hacer scroll y cabecera compacta.
// Todo se desactiva si el visitante tiene activado "reducir movimiento".
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hero = document.querySelector('.hero');
  var minibar = document.getElementById('minibar');

  // La jornada: el fondo va del amanecer a la noche. Se calcula por la posición de cada
  // sección, sin saltos, y funciona también con "reducir movimiento" (solo cambia el color).
  var root = document.documentElement;
  var DAY = [
    ['#inicio', [18, 26, 36]],    // amanecer
    ['#albumes', [18, 27, 30]],
    ['#ultimas', [22, 34, 24]],   // mediodía
    ['#sobre', [39, 31, 19]],     // tarde
    ['#contacto', [10, 16, 32]]   // noche
  ].map(function (d) { return { el: document.querySelector(d[0]), c: d[1] }; });
  // Portada "noche": al llegar a los álbumes ya es de noche, y desde ahí amanece otra vez
  if (!reduce && /[?&]portada=noche/.test(location.search)) {
    DAY[0].c = [12, 19, 38];
    DAY[1].c = [12, 19, 38];
  }
  var lastDay = '';
  var main = document.querySelector('main');
  function paintDay() {
    // la cabecera compacta aparece cuando la página llega arriba
    minibar.classList.toggle('on', main.getBoundingClientRect().top < 120);
    var mid = window.innerHeight * 0.55, prev = null, col = DAY[0].c;
    for (var i = 0; i < DAY.length; i++) {
      var r = DAY[i].el.getBoundingClientRect();
      // cada color se alcanza cuando la sección está centrada (las muy altas, en su primer tramo)
      var y = r.top + Math.min(r.height / 2, window.innerHeight / 2);
      if (y > mid) {
        if (prev) {
          var t = (mid - prev.y) / Math.max(1, y - prev.y);
          col = prev.c.map(function (v, k) { return Math.round(v + (DAY[i].c[k] - v) * t); });
        }
        break;
      }
      prev = { y: y, c: DAY[i].c };
      col = DAY[i].c;
    }
    var s = 'rgb(' + col.join(',') + ')';
    if (s !== lastDay) { lastDay = s; root.style.setProperty('--day', s); }
  }
  var queued = false;
  function askDay() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; paintDay(); });
  }
  window.addEventListener('scroll', askDay, { passive: true });
  window.addEventListener('resize', askDay);
  document.addEventListener('jh:rendered', askDay);
  document.addEventListener('jh:layout', askDay);
  paintDay();

  // Estrellas del contacto: pocas, muy lentas, y paradas si no se ven
  (function () {
    var cv = document.getElementById('stars'), ctx = cv.getContext('2d');
    var stars = [], w = 0, h = 0, raf = 0, seen = false, last = 0;
    function size() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw(0);
    }
    for (var i = 0; i < 60; i++) stars.push({ x: Math.random(), y: Math.random(), r: 0.5 + Math.random() * 0.9, a: 0.3 + Math.random() * 0.5, v: 0.6 + Math.random() * 1.2, p: Math.random() * 6.28 });
    function draw(t) {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#EEEBE2';
      var n = w < 700 ? 32 : stars.length;
      for (var i = 0; i < n; i++) {
        var s = stars[i];
        ctx.globalAlpha = s.a * (0.8 + 0.2 * Math.sin(t / 2600 + s.p));
        ctx.beginPath();
        ctx.arc((s.x * w + t / 1000 * s.v) % w, s.y * h, s.r, 0, 6.2832);
        ctx.fill();
      }
    }
    function loop(t) {
      raf = requestAnimationFrame(loop);
      if (t - last < 40) return; // 25 cuadros bastan para algo tan lento
      last = t;
      draw(t);
    }
    function toggle() {
      var run = seen && !document.hidden && !reduce;
      if (run && !raf) raf = requestAnimationFrame(loop);
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
    }
    if ('ResizeObserver' in window) new ResizeObserver(size).observe(cv); else size();
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { seen = e[e.length - 1].isIntersecting; toggle(); }).observe(cv);
    document.addEventListener('visibilitychange', toggle);
  })();

  if (reduce || !window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  // Scroll suave. Si el CDN no responde, la web sigue con el scroll normal.
  if (window.Lenis) {
    var lenis = window.jhLenis = new Lenis({ lerp: 0.12 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }

  var L = {};
  ['bg', 'name', 'javier', 'front'].forEach(function (k) { L[k] = document.querySelector('[data-depth="' + k + '"]'); });
  var bottom = document.querySelector('.hero-bottom');
  var single = function () { return hero.classList.contains('single'); };

  // 1 · Parallax por capas al hacer scroll. Cada capa va a su ritmo:
  // el fondo se queda atrás, el nombre se esconde detrás de Javier y las plantas suben más rápido.
  // Variantes para comparar: ?portada=telon y ?portada=luz. Sin nada, la sencilla.
  var variant = (location.search.match(/[?&]portada=(\w+)/) || [])[1];
  var st = { trigger: hero, start: 'top top', end: 'bottom top', scrub: true };
  if (variant === 'telon') {
    // La foto se queda quieta y se acerca despacio; la página sube y la tapa
    root.classList.add('telon');
    gsap.timeline({ defaults: { ease: 'none', duration: 1 }, scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', pin: true, pinSpacing: false, scrub: true, refreshPriority: 2 } })
      .to(L.bg, { scale: 1.05 }, 0)
      .to(L.name, { yPercent: 7 }, 0)
      .to(L.javier, { scale: 1.1, transformOrigin: '55% 100%' }, 0)
      .to(L.front, { scale: 1.2, yPercent: 3, transformOrigin: '50% 100%' }, 0);
  } else if (variant === 'noche') {
    // La escena se queda quieta mientras anochece; los álbumes suben fundidos con ella
    root.classList.add('noche');
    var nights = [['bg', 'fondo'], ['javier', 'javier'], ['front', 'delante']].map(function (n) {
      var img = new Image();
      img.className = 'layer-img night-img in-' + n[0];
      img.alt = '';
      img.src = 'assets/noche-' + n[1] + '.webp';
      L[n[0]].appendChild(img);
      return img;
    });
    var dusk = document.createElement('div');
    dusk.className = 'sunset tint';
    document.getElementById('heroStage').appendChild(dusk);
    var span = function () { return '+=' + Math.round(hero.clientHeight + window.innerHeight * 0.45); };
    gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: hero, start: 'top top', end: span, pin: true, pinSpacing: false, scrub: true, refreshPriority: 2 } })
      .to(L.bg, { scale: 1.04, duration: 1 }, 0)
      .to(L.javier, { scale: 1.07, transformOrigin: '55% 100%', duration: 1 }, 0)
      .to(L.front, { scale: 1.14, yPercent: 2, transformOrigin: '50% 100%', duration: 1 }, 0)
      .to(dusk, { opacity: 0.62, duration: 0.15 }, 0)
      .to(nights, { opacity: 1, duration: 0.26 }, 0.11)
      .to(dusk, { opacity: 0, duration: 0.2 }, 0.17)
      .to([bottom, '.hint'], { autoAlpha: 0, duration: 0.14 }, 0.12);
  } else {
    gsap.to(L.bg, { yPercent: 10, ease: 'none', scrollTrigger: st });
    gsap.to(L.name, { yPercent: 16, ease: 'none', scrollTrigger: st });
    gsap.to(L.name, { opacity: 0, ease: 'none', scrollTrigger: { trigger: hero, start: '20% top', end: '70% top', scrub: true } });
    gsap.to(L.javier, { yPercent: 3, ease: 'none', scrollTrigger: st });
    gsap.to(L.front, { yPercent: -7, ease: 'none', scrollTrigger: st });
    gsap.to(bottom, { y: -60, opacity: 0, ease: 'none', scrollTrigger: { trigger: hero, start: '35% top', end: '85% top', scrub: true } });
  }
  if (variant === 'luz') {
    ['tint', 'glow'].forEach(function (k) {
      var d = document.createElement('div');
      d.className = 'sunset ' + k;
      document.getElementById('heroStage').appendChild(d);
      gsap.to(d, { opacity: k === 'tint' ? 0.72 : 1, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: '55% top', scrub: true } });
    });
  }

  // 1 · Movimiento con el ratón (solo ordenador): cuanto más cerca, más se mueve
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var depth = { bg: -8, name: 4, javier: 12, front: 22 };
    var mv = {};
    Object.keys(depth).forEach(function (k) {
      mv[k] = { x: gsap.quickTo(L[k], 'x', { duration: 1.2, ease: 'power3.out' }), y: gsap.quickTo(L[k], 'y', { duration: 1.2, ease: 'power3.out' }) };
    });
    var active = true;
    ScrollTrigger.create({ trigger: hero, start: 'top top', end: 'bottom top', onToggle: function (self) { active = self.isActive; } });
    hero.addEventListener('pointermove', function (e) {
      if (!active || single()) return;
      var nx = e.clientX / window.innerWidth - 0.5;
      var ny = e.clientY / window.innerHeight - 0.5;
      Object.keys(depth).forEach(function (k) { mv[k].x(nx * depth[k]); mv[k].y(ny * depth[k] * 0.5); });
    });
    hero.addEventListener('pointerleave', function () {
      Object.keys(depth).forEach(function (k) { mv[k].x(0); mv[k].y(0); });
    });
  }

  // Sobre mí: la foto de fondo se desplaza un poco más lenta que la página
  if (window.matchMedia('(min-width: 901px)').matches) gsap.fromTo('.about-img', { yPercent: -6 }, { yPercent: 6, ease: 'none', scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: true } });

  // Sobre mí: el texto entra línea a línea. Se parte en palabras solo mientras dura
  // la animación y después se deja el texto original.
  (function () {
    var box = document.querySelector('.about-text');
    gsap.set(box, { opacity: 0 });
    ScrollTrigger.create({ trigger: box, start: 'top 80%', once: true, onEnter: function () {
      var parts = [box.querySelector('h2')].concat(gsap.utils.toArray(box.querySelectorAll('.about-body p')));
      var originals = parts.map(function (el) { return el.innerHTML; });
      var words = [];
      parts.forEach(function (el) {
        var walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
        while (walk.nextNode()) nodes.push(walk.currentNode);
        nodes.forEach(function (n) {
          var frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(function (w) {
            if (!w) return;
            if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(' ')); return; }
            var s = document.createElement('span');
            s.style.display = 'inline-block';
            s.textContent = w;
            frag.appendChild(s);
            words.push(s);
          });
          n.parentNode.replaceChild(frag, n);
        });
      });
      var line = -1, top = null;
      var delays = words.map(function (s) {
        var y = s.getBoundingClientRect().bottom;
        if (top === null || Math.abs(y - top) > 8) { line++; top = y; }
        return line * 0.11;
      });
      gsap.set(box, { opacity: 1 });
      gsap.from(box.querySelectorAll('.eyebrow, .insta'), { opacity: 0, duration: 0.6 });
      gsap.from(words, { y: '0.9em', opacity: 0, duration: 0.8, ease: 'power3.out', delay: function (i) { return delays[i]; },
        onComplete: function () { parts.forEach(function (el, i) { el.innerHTML = originals[i]; }); } });
    } });
  })();

  // Últimas fotos: en ordenador la fila avanza en horizontal con el scroll.
  // Si las fotos caben en pantalla no hace falta y se queda en cuadrícula.
  function buildRail() {
    var sec = document.getElementById('ultimas'), pin = document.getElementById('latestPin'), track = document.getElementById('latestGrid');
    if (!track.querySelector('.card')) return;
    gsap.matchMedia().add('(min-width: 901px) and (min-height: 560px)', function () {
      sec.classList.add('rail');
      var dist = function () { return Math.max(0, track.scrollWidth - document.documentElement.clientWidth); };
      if (dist() < 80) { sec.classList.remove('rail'); return; }
      var tw = gsap.to(track, { x: function () { return -dist(); }, ease: 'none', scrollTrigger: {
        trigger: pin, start: 'top top', end: function () { return '+=' + dist(); }, pin: true, scrub: true,
        invalidateOnRefresh: true, refreshPriority: 1
      } });
      gsap.to('#railLine', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: pin, start: 'top top', end: function () { return '+=' + dist(); }, scrub: true } });
      // con el teclado, la foto enfocada entra en pantalla
      var onFocus = function (ev) {
        var card = ev.target.closest('.card');
        if (!card || !card.matches(':focus-visible')) return;
        var s = tw.scrollTrigger;
        var want = card.offsetLeft - (document.documentElement.clientWidth - card.offsetWidth) / 2;
        var y = s.start + Math.min(Math.max(want, 0), dist());
        if (window.jhLenis) window.jhLenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y);
      };
      track.addEventListener('focusin', onFocus);
      return function () { track.removeEventListener('focusin', onFocus); sec.classList.remove('rail'); };
    });
    ScrollTrigger.sort();
  }

  // 4 · Entradas al hacer scroll, una sola vez
  function reveal(targets, opts) {
    gsap.utils.toArray(targets).forEach(function (el) {
      if (el.dataset.rv) return;
      el.dataset.rv = '1';
      gsap.from(el, Object.assign({ y: 16, opacity: 0, duration: 0.6, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } }, opts || {}));
    });
  }
  function revealGroup(container, items) {
    var box = document.querySelector(container);
    if (!box) return;
    var els = box.querySelectorAll(items);
    var fresh = Array.prototype.filter.call(els, function (el) { return !el.dataset.rv; });
    if (!fresh.length) return;
    fresh.forEach(function (el) { el.dataset.rv = '1'; });
    ScrollTrigger.batch(fresh, {
      start: 'top 90%',
      once: true,
      onEnter: function (batch) { gsap.from(batch, { y: 16, opacity: 0, duration: 0.55, ease: 'power3.out', stagger: 0.05, overwrite: true }); }
    });
  }

  reveal('.section-head, .contact h2, .contact form');

  function onRendered() {
    revealGroup('#albumList', '.album-tile');
    revealGroup('#albumGrid', '.card');
    ScrollTrigger.refresh();
  }
  document.addEventListener('jh:rendered', function () { buildRail(); onRendered(); });
  // al abrir o cerrar un álbum cambia la altura de la página
  document.addEventListener('jh:layout', function () {
    if (window.jhLenis) window.jhLenis.resize();
    onRendered();
  });
  // las fotos cambian la altura de la página al cargar
  window.addEventListener('load', function () { ScrollTrigger.refresh(); });
})();
