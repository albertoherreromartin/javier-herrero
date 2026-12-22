// Animaciones de la web pública: parallax del hero, entradas al hacer scroll y cabecera compacta.
// Todo se desactiva si el visitante tiene activado "reducir movimiento".
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hero = document.querySelector('.hero');
  var minibar = document.getElementById('minibar');
  var scoped = false; // la portada termina mirando por el telescopio

  // 5 · Cabecera compacta: aparece cuando la portada sale de pantalla
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      if (!scoped) minibar.classList.toggle('on', !entries[0].isIntersecting);
    }, { rootMargin: '-120px 0px 0px 0px' }).observe(hero);
  }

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
  var lastDay = '';
  function paintDay() {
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
  var parallax = gsap.context(function () {
    var st = { trigger: hero, start: 'top top', end: 'bottom top', scrub: true };
    gsap.to(L.bg, { yPercent: 10, ease: 'none', scrollTrigger: st });
    gsap.to(L.name, { yPercent: 16, ease: 'none', scrollTrigger: st });
    gsap.to(L.name, { opacity: 0, ease: 'none', scrollTrigger: { trigger: hero, start: '20% top', end: '70% top', scrub: true } });
    gsap.to(L.javier, { yPercent: 3, ease: 'none', scrollTrigger: st });
    gsap.to(L.front, { yPercent: -7, ease: 'none', scrollTrigger: st });
    gsap.to(bottom, { y: -60, opacity: 0, ease: 'none', scrollTrigger: { trigger: hero, start: '35% top', end: '85% top', scrub: true } });
  });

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
      if (!active || single() || (scoped && window.scrollY > window.innerHeight * 0.5)) return;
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

  // Mirar por el telescopio: la portada se queda fija, la cámara entra en la lente,
  // la escena se cierra en un círculo y la última foto se enfoca dentro.
  function buildScope() {
    var photo = document.getElementById('scopePhoto');
    if (scoped || single() || !photo.firstChild || hero.clientHeight > window.innerHeight + 80) return;
    scoped = true;
    parallax.revert();
    var box = document.getElementById('scope'), mask = document.getElementById('scopeMask'), stage = document.getElementById('heroStage');
    var before = window.scrollY, heroH = hero.clientHeight;
    var LENS = { x: 0.325, y: 0.602 }; // centro de la lente dentro de la escena
    box.hidden = false;
    var dia = function () { return Math.round(Math.min(hero.clientHeight * 0.66, hero.clientWidth * 0.82)); };
    var setD = function () { box.style.setProperty('--d', dia() + 'px'); };
    setD();
    ScrollTrigger.addEventListener('refreshInit', setD);
    var len = function () { return Math.round(window.innerHeight * 1.7); };
    var tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: {
      trigger: hero, start: 'top top', end: function () { return '+=' + len(); }, pin: true, scrub: true,
      invalidateOnRefresh: true, refreshPriority: 2,
      onUpdate: function (self) { minibar.classList.toggle('on', self.progress > 0.3); }
    } });
    tl.to([bottom, '.hero-top', '.hint'], { autoAlpha: 0, duration: 0.14 }, 0.02)
      .to(L.name, { yPercent: 7, duration: 0.4 }, 0)
      .to(L.name, { opacity: 0, duration: 0.2 }, 0.1)
      .to(L.front, { yPercent: 6, duration: 0.5 }, 0)
      .fromTo(stage, { scale: 1, x: 0, y: 0, transformOrigin: LENS.x * 100 + '% ' + LENS.y * 100 + '%' }, {
        scale: 3.2,
        x: function () { return hero.clientWidth / 2 - (stage.offsetLeft + stage.offsetWidth * LENS.x); },
        y: function () { return hero.clientHeight * 0.47 - (stage.offsetTop + stage.offsetHeight * LENS.y); },
        ease: 'power2.inOut', duration: 0.5
      }, 0)
      .set(mask, { visibility: 'visible' }, 0.001)
      .fromTo(mask, { '--r': function () { return Math.ceil(Math.hypot(hero.clientWidth, hero.clientHeight) * 0.56) + 'px'; } },
        { '--r': function () { return dia() / 2 + 'px'; }, ease: 'power2.inOut', duration: 0.5 }, 0.02)
      .fromTo(photo, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.14 }, 0.42)
      .fromTo(photo.firstChild, { filter: 'blur(18px)', scale: 1.16 }, { filter: 'blur(0px)', scale: 1, ease: 'power1.out', duration: 0.3 }, 0.44)
      .set([stage, '.hero-shade'], { visibility: 'hidden' }, 0.6) // ya tapada por la foto
      .fromTo('#scopeCap', { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.1 }, 0.72)
      .to({}, { duration: 0.18 }, 0.82);
    // si ya se había bajado de la portada, el contenido no salta
    if (before > heroH * 0.6) window.scrollTo(0, before + len());
  }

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
  document.addEventListener('jh:rendered', function () { buildScope(); buildRail(); onRendered(); });
  // al abrir o cerrar un álbum cambia la altura de la página
  document.addEventListener('jh:layout', function () {
    if (window.jhLenis) window.jhLenis.resize();
    onRendered();
  });
  // las fotos cambian la altura de la página al cargar
  window.addEventListener('load', function () { ScrollTrigger.refresh(); });
})();
