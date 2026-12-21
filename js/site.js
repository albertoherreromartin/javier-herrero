(function () {
  var db = window.jhClient;
  var esc = window.jhEscape;
  var state = { categories: [], photos: [], settings: {}, list: [], index: 0 };

  var HERO_TITLE = 'El monte, visto por quien lo cuida';

  // Escenario cuadrado de la portada: cubre la pantalla igual que object-fit: cover,
  // para que las capas (fondo, nombre, Javier, plantas) coincidan siempre entre sí.
  var hero = document.querySelector('.hero');
  var stage = document.getElementById('heroStage');
  function fitStage() {
    var w = hero.clientWidth, h = hero.clientHeight;
    var side = Math.max(w, h);
    stage.style.width = side + 'px';
    stage.style.height = side + 'px';
    stage.style.left = ((w - side) / 2) + 'px';
    stage.style.top = ((h - side) * 0.45) + 'px';
    var sig = Math.min(side * 0.15, w * 0.24);
    stage.style.setProperty('--sig-size', sig + 'px');
  }
  fitStage();
  window.addEventListener('resize', fitStage);
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Título de portada palabra a palabra
  var h1 = document.querySelector('.hero-title');
  h1.innerHTML = HERO_TITLE.split(' ').map(function (w, i) {
    return '<span class="m" aria-hidden="true"><span class="w" style="animation-delay:' + (1.6 + i * 0.12).toFixed(2) + 's">' + esc(w) + '</span></span>';
  }).join(' ');

  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function catById(id) {
    for (var i = 0; i < state.categories.length; i++) if (state.categories[i].id === id) return state.categories[i];
    return null;
  }

  function photosOf(catId) {
    return state.photos.filter(function (p) { return p.category_id === catId; });
  }

  function pos(p) {
    var x = p.focus_x == null ? 50 : p.focus_x, y = p.focus_y == null ? 50 : p.focus_y;
    return 'object-position:' + x + '% ' + y + '%';
  }

  function card(p, i, listName) {
    var c = catById(p.category_id);
    return '<button type="button" class="card" data-list="' + listName + '" data-i="' + i + '">' +
      '<span class="ph"><img src="' + esc(jhPhotoUrl(p.path_thumb)) + '" alt="' + esc(p.title) + '" style="' + pos(p) + '" loading="lazy" width="' + (p.width || '') + '" height="' + (p.height || '') + '"></span>' +
      '<span><span class="t">' + esc(p.title) + '</span><span class="s">' + (c ? ' · ' + esc(c.name) : '') + '</span>' +
      (p.location ? '<span class="s" style="display:block">' + esc(p.location) + '</span>' : '') + '</span></button>';
  }

  var lists = {};

  function renderAlbums() {
    var el = document.getElementById('albumList');
    var cats = state.categories.filter(function (c) { return photosOf(c.id).length > 0; });
    if (!cats.length) { el.innerHTML = '<p class="empty">Pronto habrá fotos aquí.</p>'; return; }
    el.innerHTML = cats.map(function (c, i) {
      var ps = photosOf(c.id);
      var cover = ps.filter(function (p) { return p.id === c.cover_photo_id; })[0] || ps[0];
      var n = ps.length;
      return '<a class="album-tile" href="#a/' + esc(c.slug) + '">' +
        '<img src="' + esc(jhPhotoUrl(cover.path_thumb)) + '" alt="" style="' + pos(cover) + '" loading="lazy">' +
        '<span class="frame" aria-hidden="true"></span>' +
        '<span class="label"><span class="kicker">Álbum</span>' +
        '<span class="name">' + esc(c.name) + '</span><span class="rule" aria-hidden="true"></span>' +
        '<span class="count">' + n + (n === 1 ? ' foto' : ' fotos') + '</span></span></a>';
    }).join('');

    var lines = document.getElementById('heroLines');
    lines.innerHTML = cats.slice(0, 3).map(function (c, i) {
      return '<li style="animation-delay:' + (2.6 + i * 0.2).toFixed(1) + 's"><a href="#a/' + esc(c.slug) + '">' + esc(c.name) + '</a></li>';
    }).join('');
  }

  function renderLatest() {
    lists.latest = state.photos.slice(0, 8);
    var el = document.getElementById('latestGrid');
    el.innerHTML = lists.latest.length ? lists.latest.map(function (p, i) { return card(p, i, 'latest'); }).join('') : '<p class="empty">Pronto habrá fotos aquí.</p>';
  }

  function renderSettings() {
    var s = state.settings || {};
    if (s.about) {
      document.getElementById('aboutText').innerHTML = s.about.split(/\n\s*\n/).map(function (p) { return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>'; }).join('');
    }
    if (s.about_photo_path) document.getElementById('aboutImg').src = jhPhotoUrl(s.about_photo_path);
    var gear = [s.gear_camera, s.gear_lens].filter(Boolean).join(' · ');
    if (gear) {
      document.getElementById('gearText').textContent = 'Equipo: ' + gear;
      document.getElementById('gear').hidden = false;
    }
    if (s.instagram) {
      var a = document.getElementById('instaLink');
      a.href = s.instagram;
      a.hidden = false;
    }
    var cover = state.photos.filter(function (p) { return p.is_cover; })[0];
    if (cover) {
      var img = document.getElementById('heroImg');
      img.src = jhPhotoUrl(cover.path_full);
      img.alt = cover.title;
      document.querySelector('.hero').classList.add('single');
    }
  }

  function route() {
    var m = location.hash.match(/^#a\/(.+)$/);
    var albumSec = document.getElementById('album');
    if (!m) { albumSec.hidden = true; return; }
    var slug = decodeURIComponent(m[1]);
    var c = state.categories.filter(function (x) { return x.slug === slug; })[0];
    if (!c) { albumSec.hidden = true; return; }
    lists.album = photosOf(c.id);
    document.getElementById('albumTitle').textContent = c.name;
    document.getElementById('albumGrid').innerHTML = lists.album.map(function (p, i) { return card(p, i, 'album'); }).join('') || '<p class="empty">Este álbum aún está vacío.</p>';
    albumSec.hidden = false;
    albumSec.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  // Visor
  var lb = document.getElementById('lightbox');
  var lastFocus = null;
  var canVT = !!document.startViewTransition && !reduceMotion;
  var lbImgEl = document.getElementById('lbImg');
  var openThumb = null;
  function thumbFor(listName, i) {
    return document.querySelector('.card[data-list="' + listName + '"][data-i="' + i + '"] img');
  }
  function openLb(listName, i) {
    state.list = lists[listName] || [];
    state.listName = listName;
    state.index = i;
    lastFocus = document.activeElement;
    var thumb = thumbFor(listName, i);
    var reveal = function () {
      if (thumb) thumb.style.viewTransitionName = '';
      lbImgEl.style.viewTransitionName = 'foto';
      // la miniatura ya está en caché: el paso se ve al instante y luego carga la grande
      if (thumb) lbImgEl.src = thumb.currentSrc || thumb.src;
      showLb();
      lb.hidden = false;
      document.body.style.overflow = 'hidden';
    };
    if (canVT && thumb) {
      thumb.style.viewTransitionName = 'foto';
      var t = document.startViewTransition(reveal);
      t.finished.finally(function () { lbImgEl.style.viewTransitionName = ''; document.getElementById('lbClose').focus(); });
    } else {
      reveal();
      document.getElementById('lbClose').focus();
    }
  }
  function closeLb() {
    var thumb = thumbFor(state.listName, state.index);
    var hide = function () {
      lb.hidden = true;
      document.body.style.overflow = '';
      lbImgEl.style.viewTransitionName = '';
      if (thumb) thumb.style.viewTransitionName = 'foto';
    };
    if (canVT && thumb && isInView(thumb)) {
      lbImgEl.style.viewTransitionName = 'foto';
      var t = document.startViewTransition(hide);
      t.finished.finally(function () { thumb.style.viewTransitionName = ''; if (lastFocus) lastFocus.focus(); });
    } else {
      hide();
      if (thumb) thumb.style.viewTransitionName = '';
      if (lastFocus) lastFocus.focus();
    }
  }
  function isInView(el) {
    var r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  }
  function showLb() {
    var p = state.list[state.index];
    if (!p) return;
    var c = catById(p.category_id);
    var img = document.getElementById('lbImg');
    var full = jhPhotoUrl(p.path_full);
    var pre0 = new Image();
    pre0.onload = function () { if (state.list[state.index] === p) img.src = full; };
    pre0.src = full;
    if (!img.src || img.getAttribute('data-id') !== p.id) img.setAttribute('data-id', p.id);
    img.alt = p.title;
    document.getElementById('lbTitle').textContent = p.title;
    var cat = document.getElementById('lbCat');
    cat.textContent = c ? c.name : '';
    cat.hidden = !c;
    var desc = document.getElementById('lbDesc');
    desc.textContent = p.description || '';
    desc.hidden = !p.description;
    var loc = document.getElementById('lbLoc');
    loc.querySelector('span').textContent = p.location || '';
    loc.hidden = !p.location;
    var meta = [];
    if (p.taken_at) meta.push(['Fecha', fmtDate(p.taken_at)]);
    var e = p.exif || {};
    var shot = [e.exposure, e.aperture, e.iso ? 'ISO ' + e.iso : ''].filter(Boolean).join(' · ');
    if (shot) meta.push(['Ajustes', shot]);
    if (e.focal) meta.push(['Focal', e.focal]);
    document.getElementById('lbMeta').innerHTML = meta.map(function (m) { return '<div><dt>' + esc(m[0]) + '</dt><dd>' + esc(m[1]) + '</dd></div>'; }).join('');
    var multi = state.list.length > 1;
    document.getElementById('lbPrev').hidden = !multi;
    document.getElementById('lbNext').hidden = !multi;
    // precarga la siguiente
    var nxt = state.list[(state.index + 1) % state.list.length];
    if (nxt) { var pre = new Image(); pre.src = jhPhotoUrl(nxt.path_full); }
  }
  function step(d) {
    if (state.list.length < 2) return;
    var frame = document.querySelector('.lb-frame');
    var go = function () {
      state.index = (state.index + d + state.list.length) % state.list.length;
      var p = state.list[state.index];
      lbImgEl.src = jhPhotoUrl(p.path_thumb);
      showLb();
    };
    if (reduceMotion || !frame.animate) { go(); return; }
    var out = frame.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(' + (-d * 40) + 'px)' }], { duration: 140, easing: 'cubic-bezier(.4,0,1,1)' });
    out.onfinish = function () {
      go();
      frame.animate([{ opacity: 0, transform: 'translateX(' + (d * 40) + 'px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.23,1,.32,1)' });
    };
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest('.card');
    if (b) openLb(b.getAttribute('data-list'), +b.getAttribute('data-i'));
  });
  document.getElementById('lbClose').addEventListener('click', closeLb);
  document.getElementById('lbPrev').addEventListener('click', function () { step(-1); });
  document.getElementById('lbNext').addEventListener('click', function () { step(1); });
  lb.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') closeLb();
    if (ev.key === 'ArrowRight') step(1);
    if (ev.key === 'ArrowLeft') step(-1);
  });
  var tx = null;
  lb.addEventListener('touchstart', function (ev) { tx = ev.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', function (ev) {
    if (tx == null) return;
    var dx = ev.changedTouches[0].clientX - tx;
    if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
    tx = null;
  });
  document.getElementById('lbImg').addEventListener('contextmenu', function (ev) { ev.preventDefault(); });

  // Contacto
  var form = document.getElementById('contactForm');
  form.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var status = document.getElementById('contactStatus');
    var fd = new FormData(form);
    if (fd.get('website')) return;
    var name = String(fd.get('name') || '').trim();
    var email = String(fd.get('email') || '').trim();
    var message = String(fd.get('message') || '').trim();
    if (!name || !message || !/^\S+@\S+\.\S+$/.test(email)) {
      status.textContent = 'Revisa el nombre, el email y el mensaje.';
      return;
    }
    var btn = form.querySelector('button');
    btn.disabled = true;
    status.textContent = 'Enviando…';
    var res = await db.from('messages').insert({ name: name, email: email, message: message });
    btn.disabled = false;
    if (res.error) {
      status.textContent = 'No se ha podido enviar. Prueba de nuevo en un rato.';
    } else {
      form.reset();
      status.textContent = 'Mensaje enviado. ¡Gracias!';
      btn.classList.add('sent');
      btn.querySelector('.lbl').textContent = 'Enviado';
      setTimeout(function () { btn.classList.remove('sent'); btn.querySelector('.lbl').textContent = 'Enviar'; }, 3200);
    }
  });

  async function load() {
    var r = await Promise.all([
      db.from('categories').select('*').order('position').order('name'),
      db.from('photos').select('*').eq('published', true).order('created_at', { ascending: false }),
      db.from('settings').select('*').eq('id', 1).maybeSingle()
    ]);
    state.categories = r[0].data || [];
    state.photos = r[1].data || [];
    state.settings = r[2].data || {};
    renderAlbums();
    renderLatest();
    renderSettings();
    route();
    document.dispatchEvent(new CustomEvent('jh:rendered'));
  }
  window.addEventListener('hashchange', route);

  // Enlaces internos (Álbumes, Sobre mí, Contacto…): hacemos nosotros el desplazamiento
  // para que no lo corten las animaciones y baste un solo clic.
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
    var id = a.getAttribute('href').slice(1);
    if (!id || id.indexOf('a/') === 0) return; // los álbumes van por la ruta
    var target = document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    if (location.hash !== '#' + id) history.pushState(null, '', '#' + id);
    document.getElementById('album').hidden = true;
    var y = id === 'inicio' ? 0 : target.getBoundingClientRect().top + window.scrollY - 70;
    window.scrollTo({ top: y, behavior: reduceMotion ? 'auto' : 'smooth' });
  });
  load();
})();
