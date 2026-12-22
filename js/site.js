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
    var sig = Math.min(side * 0.15, w * 0.225);
    stage.style.setProperty('--sig-size', sig + 'px');
  }
  window.addEventListener('resize', fitStage);
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var canVT = !!document.startViewTransition && !reduceMotion;

  // Título de portada palabra a palabra
  var h1 = document.querySelector('.hero-title');
  h1.innerHTML = HERO_TITLE.split(' ').map(function (w, i) {
    return '<span class="m" aria-hidden="true"><span class="w" style="animation-delay:' + (1.6 + i * 0.12).toFixed(2) + 's">' + esc(w) + '</span></span>';
  }).join(' ');

  fitStage();

  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function fmtShort(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  // Línea de cuaderno: solo lo que la foto tenga
  function noteOf(p) {
    var e = p.exif || {};
    return [p.location, fmtShort(p.taken_at), e.focal, e.aperture].filter(Boolean).map(function (v) {
      return v === p.location ? v : String(v).replace(/ /g, '\u00a0'); // "600 mm" no se parte
    }).join(' · ');
  }

  // Desplazamiento común: con Lenis si está, y si no el del navegador
  function scrollToY(y, now) {
    if (window.jhLenis) { window.jhLenis.resize(); window.jhLenis.scrollTo(y, { immediate: !!now, force: true }); }
    else window.scrollTo({ top: y, behavior: now || reduceMotion ? 'auto' : 'smooth' });
  }
  function topOf(el, gap) { return Math.max(0, el.getBoundingClientRect().top + window.scrollY - (gap || 0)); }
  function layoutChanged() { document.dispatchEvent(new CustomEvent('jh:layout')); }

  // La miniatura mide como mucho 900 px; en pantallas de alta densidad se usa la grande
  function srcset(p, sizes) {
    if (!p.width || !p.height || !p.path_full) return '';
    var tw = Math.round(p.width * Math.min(1, 900 / Math.max(p.width, p.height)));
    if (tw >= p.width) return '';
    return ' srcset="' + esc(jhPhotoUrl(p.path_thumb)) + ' ' + tw + 'w, ' + esc(jhPhotoUrl(p.path_full)) + ' ' + p.width + 'w" sizes="' + sizes + '"';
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
    var note = noteOf(p);
    var r = p.width && p.height ? p.width / p.height : 0.8;
    var sizes = listName === 'latest' ? '(min-width: 901px) ' + Math.round(56 * r) + 'vh, 50vw' : '(min-width: 901px) 320px, 50vw';
    return '<button type="button" class="card" style="--r:' + r.toFixed(4) + '" data-list="' + listName + '" data-i="' + i + '">' +
      '<span class="ph"><img src="' + esc(jhPhotoUrl(p.path_thumb)) + '"' + srcset(p, sizes) + ' alt="' + esc(p.title) + '" style="' + pos(p) + '" loading="lazy" width="' + (p.width || 4) + '" height="' + (p.height || 5) + '"></span>' +
      '<span><span class="t">' + esc(p.title) + '</span>' + (c && listName !== 'album' ? '<span class="s"> · ' + esc(c.name) + '</span>' : '') +
      (note ? '<span class="note">' + esc(note) + '</span>' : '') + '</span></button>';
  }

  var lists = {};

  // Foto que se ve por el telescopio de la portada: la última publicada
  function renderScope() {
    var p = state.photos[0];
    if (!p) return;
    lists.scope = lists.latest;
    var btn = document.getElementById('scopePhoto');
    btn.setAttribute('aria-label', 'Ver la foto ' + p.title);
    btn.innerHTML = '<img src="' + esc(jhPhotoUrl(p.path_thumb)) + '"' + srcset(p, 'min(70vh, 86vw)') + ' alt="" style="' + pos(p) + '">';
    var note = noteOf(p);
    document.getElementById('scopeCap').innerHTML = '<span class="t">' + esc(p.title) + '</span>' + (note ? '<span class="note">' + esc(note) + '</span>' : '');
  }

  function coverOf(c) {
    var ps = photosOf(c.id);
    return ps.filter(function (p) { return p.id === c.cover_photo_id; })[0] || ps[0];
  }
  function countText(n) { return n + (n === 1 ? ' foto' : ' fotos'); }

  function renderAlbums() {
    var el = document.getElementById('albumList');
    var cats = state.categories.filter(function (c) { return photosOf(c.id).length > 0; });
    if (!cats.length) { el.innerHTML = '<p class="empty">Pronto habrá fotos aquí.</p>'; return; }
    el.innerHTML = cats.map(function (c, i) {
      var cover = coverOf(c);
      var n = photosOf(c.id).length;
      return '<a class="album-tile" href="#a/' + esc(c.slug) + '">' +
        '<img src="' + esc(jhPhotoUrl(cover.path_thumb)) + '" alt="" style="' + pos(cover) + '" loading="lazy">' +
        '<span class="frame" aria-hidden="true"></span>' +
        '<span class="label"><span class="kicker">Álbum</span>' +
        '<span class="name">' + esc(c.name) + '</span><span class="rule" aria-hidden="true"></span>' +
        '<span class="count">' + countText(n) + '</span></span></a>';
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

  // Lugares: se agrupan por el texto de localización que escribe Javier
  function renderPlaces() {
    var groups = [], byKey = {};
    state.photos.forEach(function (p) {
      var name = (p.location || '').trim();
      if (!name) return;
      var k = name.toLocaleLowerCase('es');
      if (!byKey[k]) { byKey[k] = { name: name, photos: [] }; groups.push(byKey[k]); }
      byKey[k].photos.push(p); // ya vienen de la más nueva a la más antigua
    });
    var sec = document.getElementById('lugares');
    sec.hidden = !groups.length;
    if (!groups.length) return;
    var list = document.getElementById('placeList');
    list.innerHTML = groups.map(function (g, i) {
      lists['place' + i] = g.photos;
      var p = g.photos[0];
      return '<li><button type="button" class="place" data-list="place' + i + '" data-i="0" aria-label="' + esc(g.name) + ', ver ' + countText(g.photos.length) + '">' +
        '<span class="hand">' + esc(g.name) + '</span><img src="' + esc(jhPhotoUrl(p.path_thumb)) + '" alt="" style="' + pos(p) + '" loading="lazy" width="56" height="56"></button></li>';
    }).join('');
    document.getElementById('placePic').innerHTML = groups.map(function (g) {
      var p = g.photos[0];
      return '<img src="' + esc(jhPhotoUrl(p.path_thumb)) + '" alt="" style="' + pos(p) + '" loading="lazy" width="320" height="400">';
    }).join('');
    function pick(i) {
      list.querySelectorAll('.place').forEach(function (b, n) { b.classList.toggle('on', n === i); });
      document.querySelectorAll('#placePic img').forEach(function (m, n) { m.classList.toggle('on', n === i); });
    }
    ['pointerover', 'focusin'].forEach(function (t) {
      list.addEventListener(t, function (ev) {
        var b = ev.target.closest('.place');
        if (b) pick(+b.getAttribute('data-list').slice(5));
      });
    });
    pick(0);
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

  // Álbum abierto. La tesela y la cabecera comparten nombre de transición,
  // así el navegador hace crecer una hasta convertirse en la otra.
  var albumSec = document.getElementById('album');
  var albumHead = document.getElementById('albumHead');
  var openSlug = null;
  function tileOf(slug) {
    return Array.prototype.filter.call(document.querySelectorAll('.album-tile'), function (t) { return t.getAttribute('href') === '#a/' + slug; })[0];
  }
  function morph(from, to, change) {
    if (!canVT || !from || !isInView(from)) { change(); return false; }
    from.style.viewTransitionName = 'album';
    var t = document.startViewTransition(function () {
      from.style.viewTransitionName = '';
      change();
      if (to) to.style.viewTransitionName = 'album';
    });
    t.finished.finally(function () { if (to) to.style.viewTransitionName = ''; });
    return true;
  }
  function fillAlbum(c) {
    lists.album = photosOf(c.id);
    var cover = coverOf(c);
    var img = document.getElementById('albumCover');
    img.hidden = !cover;
    if (cover) {
      img.style.cssText = pos(cover);
      // la cabecera es muy apaisada: sin punto de encuadre marcado, mejor la parte alta (cabeza del animal)
      if (cover.focus_y == null || cover.focus_y === 50) img.style.objectPosition = (cover.focus_x == null ? 50 : cover.focus_x) + '% 4%';
      img.src = jhPhotoUrl(cover.path_thumb); // ya está en caché; la grande llega después
      var big = new Image();
      big.onload = function () { if (openSlug === c.slug) img.src = big.src; };
      big.src = jhPhotoUrl(cover.path_full);
    }
    document.getElementById('albumTitle').textContent = c.name;
    document.getElementById('albumCount').textContent = countText(lists.album.length);
    document.getElementById('albumGrid').innerHTML = lists.album.map(function (p, i) { return card(p, i, 'album'); }).join('') || '<p class="empty">Este álbum aún está vacío.</p>';
    albumSec.hidden = false;
    layoutChanged();
  }
  function openAlbum(c, first) {
    var tile = tileOf(c.slug);
    var jump = first || (canVT && tile && isInView(tile));
    openSlug = c.slug;
    morph(first ? null : tile, albumHead, function () {
      fillAlbum(c);
      if (jump) scrollToY(topOf(albumSec, 60), true);
      if (!first) document.getElementById('albumTitle').focus({ preventScroll: true });
    });
    if (!jump) scrollToY(topOf(albumSec, 60));
  }
  function closeAlbum(goBack) {
    if (!openSlug) return;
    var tile = tileOf(openSlug);
    openSlug = null;
    var change = function () {
      albumSec.hidden = true;
      layoutChanged();
      if (goBack) scrollToY(topOf(document.getElementById('albumes'), 0), true);
    };
    if (goBack) {
      morph(albumHead, tile, change);
      if (tile) tile.focus({ preventScroll: true });
    } else change();
  }
  function route(first) {
    var m = location.hash.match(/^#a\/(.+)$/);
    var c = null;
    if (m) {
      var slug = m[1];
      try { slug = decodeURIComponent(slug); } catch (err) { /* enlace mal escrito */ }
      c = state.categories.filter(function (x) { return x.slug === slug; })[0];
    }
    if (!c) { closeAlbum(false); return; }
    openAlbum(c, first === true);
  }

  // Visor
  var lb = document.getElementById('lightbox');
  var lastFocus = null;
  var lbImgEl = document.getElementById('lbImg');
  var openThumb = null;
  function thumbFor(listName, i) {
    var imgs = document.querySelectorAll('[data-list="' + listName + '"][data-i="' + i + '"] img');
    for (var n = 0; n < imgs.length; n++) if (imgs[n].getClientRects().length) return imgs[n];
    // en Lugares, con ratón, la miniatura visible es la del recuadro
    return listName.indexOf('place') === 0 && i === 0 ? document.querySelector('#placePic img.on') : null;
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
      if (window.jhLenis) window.jhLenis.stop();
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
      if (window.jhLenis) window.jhLenis.start();
      lbImgEl.style.viewTransitionName = '';
      if (thumb) thumb.style.viewTransitionName = 'foto';
    };
    if (canVT && thumb && isInView(thumb)) {
      lbImgEl.style.viewTransitionName = 'foto';
      var t = document.startViewTransition(hide);
      t.finished.finally(function () { thumb.style.viewTransitionName = ''; if (lastFocus) lastFocus.focus({ preventScroll: true }); });
    } else {
      hide();
      if (thumb) thumb.style.viewTransitionName = '';
      if (lastFocus) lastFocus.focus({ preventScroll: true });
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
    renderSheet(p);
    var multi = state.list.length > 1;
    document.getElementById('lbPrev').hidden = !multi;
    document.getElementById('lbNext').hidden = !multi;
    // precarga la siguiente
    var nxt = state.list[(state.index + 1) % state.list.length];
    if (nxt) { var pre = new Image(); pre.src = jhPhotoUrl(nxt.path_full); }
  }
  // Ficha de campo: filas solo para los datos que trae la foto y, si hay apertura,
  // el diafragma dibujado con su hueco real (1 / número f)
  function irisSvg(f) {
    var R = 34, r = Math.min(R - 3, R / Math.max(1, f)), n = 7, out = '', hole = [];
    for (var k = 0; k < n; k++) {
      var a = k / n * Math.PI * 2, b = a + 1.15;
      var x = 40 + r * Math.cos(a), y = 40 + r * Math.sin(a);
      hole.push(x.toFixed(2) + ',' + y.toFixed(2));
      out += '<path class="iris" pathLength="1" d="M' + x.toFixed(2) + ' ' + y.toFixed(2) + 'L' + (40 + R * Math.cos(b)).toFixed(2) + ' ' + (40 + R * Math.sin(b)).toFixed(2) + '"/>';
    }
    return '<svg aria-hidden="true" width="80" height="80" viewBox="0 0 80 80" fill="none" stroke="#A9B2A4" stroke-width="1"><circle cx="40" cy="40" r="' + R + '"/>' + out + '<polygon points="' + hole.join(' ') + '" stroke="#E8B500"/></svg>';
  }
  function renderSheet(p) {
    var e = p.exif || {};
    var rows = [['Fecha', fmtDate(p.taken_at)], ['Cámara', e.camera], ['Objetivo', e.lens], ['Focal', e.focal], ['Apertura', e.aperture], ['Velocidad', e.exposure], ['ISO', e.iso]].filter(function (r) { return r[1]; });
    document.getElementById('fb').hidden = !rows.length;
    var f = parseFloat(String(e.aperture || '').replace(/^f\//i, '').replace(',', '.'));
    document.getElementById('fbSheet').innerHTML =
      (f > 0 ? '<div class="fb-draw">' + irisSvg(f) + '<span>Diafragma<b>' + esc(e.aperture) + '</b></span></div>' : '') +
      '<dl>' + rows.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd></div>'; }).join('') + '</dl>';
  }
  var fbBtn = document.getElementById('fbBtn');
  fbBtn.addEventListener('click', function () {
    var open = fbBtn.getAttribute('aria-expanded') !== 'true';
    fbBtn.setAttribute('aria-expanded', String(open));
    document.getElementById('fbPanel').classList.toggle('open', open);
  });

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
    var b = ev.target.closest('.card, .place, .scope-photo');
    if (b) openLb(b.getAttribute('data-list'), +b.getAttribute('data-i'));
  });
  document.getElementById('lbClose').addEventListener('click', closeLb);
  document.getElementById('lbPrev').addEventListener('click', function () { step(-1); });
  document.getElementById('lbNext').addEventListener('click', function () { step(1); });
  document.addEventListener('keydown', function (ev) {
    if (lb.hidden) return;
    if (ev.key === 'Escape') closeLb();
    if (ev.key === 'ArrowRight') step(1);
    if (ev.key === 'ArrowLeft') step(-1);
    if (ev.key === 'Tab') { // el foco no sale del visor
      var f = Array.prototype.filter.call(lb.querySelectorAll('button'), function (b) { return b.getClientRects().length; });
      var first = f[0], last = f[f.length - 1], cur = document.activeElement;
      if (!lb.contains(cur)) { ev.preventDefault(); first.focus(); }
      else if (ev.shiftKey && cur === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && cur === last) { ev.preventDefault(); first.focus(); }
    }
  });
  var touch = null;
  lb.addEventListener('touchstart', function (ev) { touch = ev.touches.length === 1 ? { x: ev.touches[0].clientX, y: ev.touches[0].clientY } : null; }, { passive: true });
  lb.addEventListener('touchend', function (ev) {
    if (!touch) return;
    var dx = ev.changedTouches[0].clientX - touch.x, dy = ev.changedTouches[0].clientY - touch.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    touch = null;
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
    renderScope();
    renderPlaces();
    renderSettings();
    // primero se montan las animaciones, que cambian la altura, y luego se va a la sección del enlace
    document.dispatchEvent(new CustomEvent('jh:rendered'));
    route(true);
    var sec = !openSlug && /^#[a-z]+$/.test(location.hash) && location.hash !== '#inicio' && document.querySelector(location.hash);
    if (sec) scrollToY(topOf(sec, sec.id === 'sobre' ? 60 : 0), true);
  }
  window.addEventListener('hashchange', function () { route(); });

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
    if (a.classList.contains('back')) { closeAlbum(true); return; }
    closeAlbum(false);
    scrollToY(id === 'inicio' ? 0 : topOf(target, id === 'sobre' ? 60 : 0));
  });
  load();
})();
