// Animaciones de la web pública: parallax del hero, entradas al hacer scroll y cabecera compacta.
// Todo se desactiva si el visitante tiene activado "reducir movimiento".
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hero = document.querySelector('.hero');
  var minibar = document.getElementById('minibar');

  // 5 · Cabecera compacta: aparece cuando la portada sale de pantalla
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      minibar.classList.toggle('on', !entries[0].isIntersecting);
    }, { rootMargin: '-120px 0px 0px 0px' }).observe(hero);
  }

  if (reduce || !window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  var L = {};
  ['bg', 'name', 'javier', 'front'].forEach(function (k) { L[k] = document.querySelector('[data-depth="' + k + '"]'); });
  var bottom = document.querySelector('.hero-bottom');
  var single = function () { return hero.classList.contains('single'); };

  // 1 · Parallax por capas al hacer scroll. Cada capa va a su ritmo:
  // el fondo se queda atrás, el nombre se esconde detrás de Javier y las plantas suben más rápido.
  var st = { trigger: hero, start: 'top top', end: 'bottom top', scrub: true };
  gsap.to(L.bg, { yPercent: 10, ease: 'none', scrollTrigger: st });
  gsap.to(L.name, { yPercent: 16, ease: 'none', scrollTrigger: st });
  gsap.to(L.name, { opacity: 0, ease: 'none', scrollTrigger: { trigger: hero, start: '20% top', end: '70% top', scrub: true } });
  gsap.to(L.javier, { yPercent: 3, ease: 'none', scrollTrigger: st });
  gsap.to(L.front, { yPercent: -7, ease: 'none', scrollTrigger: st });
  gsap.to(bottom, { y: -60, opacity: 0, ease: 'none', scrollTrigger: { trigger: hero, start: '35% top', end: '85% top', scrub: true } });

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

  reveal('.section-head, .h-small, .about-text, .contact h2, .contact form');

  function onRendered() {
    revealGroup('#albumList', '.album-tile');
    revealGroup('#latestGrid', '.card');
    revealGroup('#albumGrid', '.card');
    ScrollTrigger.refresh();
  }
  document.addEventListener('jh:rendered', onRendered);
  window.addEventListener('hashchange', function () { setTimeout(onRendered, 50); });
  // las fotos cambian la altura de la página al cargar
  window.addEventListener('load', function () { ScrollTrigger.refresh(); });
})();
