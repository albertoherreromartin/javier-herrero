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

  var bg = document.querySelector('.layer-bg');
  var fg = document.querySelector('.layer-fg');
  var bottom = document.querySelector('.hero-bottom');

  // 1 · Parallax por capas al hacer scroll: el fondo se queda atrás, Javier acompaña
  gsap.to(bg, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to(fg, { yPercent: 2, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
  gsap.to(bottom, { y: -60, opacity: 0, ease: 'none', scrollTrigger: { trigger: hero, start: '35% top', end: '85% top', scrub: true } });

  // 1 · Leve movimiento con el ratón (solo ordenador)
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    var bgX = gsap.quickTo(bg, 'x', { duration: 1.2, ease: 'power3.out' });
    var bgY = gsap.quickTo(bg, 'y', { duration: 1.2, ease: 'power3.out' });
    var fgX = gsap.quickTo(fg, 'x', { duration: 1.2, ease: 'power3.out' });
    var fgY = gsap.quickTo(fg, 'y', { duration: 1.2, ease: 'power3.out' });
    var active = true;
    ScrollTrigger.create({ trigger: hero, start: 'top top', end: 'bottom top', onToggle: function (self) { active = self.isActive; } });
    hero.addEventListener('pointermove', function (e) {
      if (!active) return;
      var nx = e.clientX / window.innerWidth - 0.5;
      var ny = e.clientY / window.innerHeight - 0.5;
      bgX(-nx * 10); bgY(-ny * 6);
      fgX(nx * 16); fgY(ny * 8);
    });
    hero.addEventListener('pointerleave', function () { bgX(0); bgY(0); fgX(0); fgY(0); });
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

  reveal('.section-head, .h-small, .about-text, .about-img, .contact h2, .contact form');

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
