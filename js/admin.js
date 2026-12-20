(function () {
  var db = window.jhClient;
  var esc = window.jhEscape;
  var BUCKET = JH_CONFIG.bucket;
  var FULL_MAX = 2560, THUMB_MAX = 900;

  var state = { user: null, categories: [], photos: [], editing: null, file: null, processed: null, exif: null, focus: { x: 50, y: 50 }, previewUrl: '' };
  var $ = function (id) { return document.getElementById(id); };

  function show(view) {
    ['viewLogin', 'viewSetPassword', 'viewNoAccess', 'viewApp'].forEach(function (v) { $(v).hidden = v !== view; });
  }
  function toast(text) {
    var t = $('toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.hidden = true; }, 3000);
  }
  function setMsg(id, text, isErr) {
    var el = $(id);
    el.textContent = text || '';
    el.classList.toggle('err', !!isErr);
  }
  function slugify(s) {
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'categoria';
  }
  function uuid() {
    return (crypto.randomUUID && crypto.randomUUID()) || (Date.now().toString(36) + Math.random().toString(36).slice(2));
  }

  // ---------- Acceso ----------
  async function start() {
    var link = window.JH_AUTH_LINK || {};
    if (link.error) {
      show('viewLogin');
      setMsg('loginMsg', 'El enlace no es válido o ha caducado. Pide uno nuevo con "He olvidado mi contraseña".', true);
      history.replaceState(null, '', location.pathname);
      return;
    }
    var s = (await db.auth.getSession()).data.session;
    if (s && (link.type === 'invite' || link.type === 'recovery')) {
      history.replaceState(null, '', location.pathname);
      show('viewSetPassword');
      return;
    }
    if (!s) { show('viewLogin'); return; }
    await enter(s.user);
  }

  async function enter(user) {
    state.user = user;
    var r = await db.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
    if (!r.data) { show('viewNoAccess'); return; }
    $('whoami').textContent = user.email;
    show('viewApp');
    await loadAll();
  }

  $('loginForm').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var fd = new FormData(ev.target);
    setMsg('loginMsg', 'Entrando…');
    var r = await db.auth.signInWithPassword({ email: fd.get('email'), password: fd.get('password') });
    if (r.error) { setMsg('loginMsg', 'Email o contraseña incorrectos.', true); return; }
    setMsg('loginMsg', '');
    ev.target.reset();
    await enter(r.data.user);
  });

  $('forgotBtn').addEventListener('click', async function () {
    var email = $('loginForm').email.value.trim();
    if (!email) { setMsg('loginMsg', 'Escribe tu email arriba y vuelve a pulsar.', true); return; }
    var r = await db.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    setMsg('loginMsg', r.error ? 'No se ha podido enviar el email. Prueba en unos minutos.' : 'Si el email está dado de alta, te llegará un enlace para elegir contraseña.', !!r.error);
  });

  $('setPassForm').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var p1 = ev.target.p1.value, p2 = ev.target.p2.value;
    if (p1.length < 10) { setMsg('setPassMsg', 'Usa al menos 10 caracteres.', true); return; }
    if (p1 !== p2) { setMsg('setPassMsg', 'Las dos contraseñas no coinciden.', true); return; }
    var r = await db.auth.updateUser({ password: p1 });
    if (r.error) { setMsg('setPassMsg', 'No se ha podido guardar: ' + r.error.message, true); return; }
    ev.target.reset();
    $('cancelPass').hidden = true;
    toast('Contraseña guardada');
    await enter(r.data.user);
  });

  $('changePassBtn').addEventListener('click', function () {
    setMsg('setPassMsg', '');
    $('cancelPass').hidden = false;
    show('viewSetPassword');
  });
  $('cancelPass').addEventListener('click', function () { show('viewApp'); });

  document.querySelectorAll('[data-logout]').forEach(function (b) {
    b.addEventListener('click', async function () { await db.auth.signOut(); location.reload(); });
  });

  // ---------- Pestañas ----------
  function openTab(name) {
    document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('active', t.dataset.tab === name || (name === 'editor' && t.dataset.tab === 'fotos')); });
    document.querySelectorAll('.tabpane').forEach(function (p) { p.hidden = p.id !== 'tab-' + name; });
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('.tab').forEach(function (t) {
    t.addEventListener('click', function () {
      openTab(t.dataset.tab);
      if (t.dataset.tab === 'mensajes') loadMessages();
    });
  });

  async function loadAll() {
    await Promise.all([loadCategories(), loadPhotos(), loadSettings(), countUnread()]);
  }

  // ---------- Categorías ----------
  async function loadCategories() {
    var r = await db.from('categories').select('*').order('position').order('name');
    state.categories = r.data || [];
    var opts = state.categories.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('');
    $('catSelect').innerHTML = opts;
    $('filterCat').innerHTML = '<option value="">Todas las categorías</option>' + opts;
    renderCatList();
  }

  function renderCatList() {
    var counts = {};
    state.photos.forEach(function (p) { counts[p.category_id] = (counts[p.category_id] || 0) + 1; });
    $('catList').innerHTML = state.categories.map(function (c, i) {
      return '<li data-id="' + c.id + '">' +
        '<input type="text" value="' + esc(c.name) + '" maxlength="60" aria-label="Nombre de la categoría">' +
        '<span class="cnt">' + (counts[c.id] || 0) + ' fotos</span>' +
        coverSelect(c) +
        '<button type="button" class="ibtn" data-act="up" aria-label="Subir"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button type="button" class="ibtn" data-act="down" aria-label="Bajar"' + (i === state.categories.length - 1 ? ' disabled' : '') + '>↓</button>' +
        '<button type="button" class="ibtn danger" data-act="del" aria-label="Borrar categoría">✕</button></li>';
    }).join('');
  }

  function coverSelect(c) {
    var ps = state.photos.filter(function (p) { return p.category_id === c.id; });
    if (!ps.length) return '';
    return '<select class="cover-sel" aria-label="Foto de portada del álbum ' + esc(c.name) + '">' +
      '<option value="">Portada: la más reciente</option>' +
      ps.map(function (p) { return '<option value="' + p.id + '"' + (c.cover_photo_id === p.id ? ' selected' : '') + '>Portada: ' + esc(p.title) + '</option>'; }).join('') +
      '</select>';
  }

  $('newCatForm').addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var name = ev.target.name.value.trim();
    if (!name) return;
    var slug = slugify(name);
    if (state.categories.some(function (c) { return c.slug === slug; })) slug += '-' + Date.now().toString(36).slice(-4);
    var pos = state.categories.length ? Math.max.apply(null, state.categories.map(function (c) { return c.position; })) + 1 : 1;
    var r = await db.from('categories').insert({ name: name, slug: slug, position: pos });
    if (r.error) { toast('No se ha podido añadir'); return; }
    ev.target.reset();
    toast('Categoría añadida');
    await loadCategories();
  });

  $('catList').addEventListener('change', async function (ev) {
    if (ev.target.classList.contains('cover-sel')) {
      var cid = ev.target.closest('li').dataset.id;
      var rr = await db.from('categories').update({ cover_photo_id: ev.target.value || null }).eq('id', cid);
      toast(rr.error ? 'No se ha podido cambiar la portada' : 'Portada del álbum cambiada');
      await loadCategories();
      return;
    }
    if (ev.target.tagName !== 'INPUT') return;
    var id = ev.target.closest('li').dataset.id;
    var name = ev.target.value.trim();
    if (!name) { renderCatList(); return; }
    var r = await db.from('categories').update({ name: name }).eq('id', id);
    toast(r.error ? 'No se ha podido renombrar' : 'Nombre guardado');
    await loadCategories();
  });

  $('catList').addEventListener('click', async function (ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    var id = b.closest('li').dataset.id;
    var i = state.categories.findIndex(function (c) { return c.id === id; });
    var act = b.dataset.act;
    if (act === 'del') {
      var n = state.photos.filter(function (p) { return p.category_id === id; }).length;
      var txt = n ? '¿Borrar la categoría "' + state.categories[i].name + '"? Sus ' + n + ' fotos se quedarán sin categoría (no se borran).' : '¿Borrar la categoría "' + state.categories[i].name + '"?';
      if (!confirm(txt)) return;
      await db.from('categories').delete().eq('id', id);
      toast('Categoría borrada');
    } else {
      var j = act === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= state.categories.length) return;
      var a = state.categories[i], c = state.categories[j];
      await Promise.all([
        db.from('categories').update({ position: j + 1 }).eq('id', a.id),
        db.from('categories').update({ position: i + 1 }).eq('id', c.id)
      ]);
    }
    await loadCategories();
  });

  // ---------- Fotos ----------
  async function loadPhotos() {
    var r = await db.from('photos').select('*').order('created_at', { ascending: false });
    state.photos = r.data || [];
    renderPhotoList();
    renderCatList();
  }

  function renderPhotoList() {
    var f = $('filterCat').value;
    var list = state.photos.filter(function (p) { return !f || p.category_id === f; });
    if (!list.length) { $('photoList').innerHTML = '<p class="hint">Aún no hay fotos. Pulsa "+ Nueva foto" para subir la primera.</p>'; return; }
    $('photoList').innerHTML = list.map(function (p) {
      var c = state.categories.filter(function (x) { return x.id === p.category_id; })[0];
      return '<button type="button" class="pitem" data-id="' + p.id + '">' +
        '<img src="' + esc(jhPhotoUrl(p.path_thumb)) + '" alt="" loading="lazy" style="object-position:' + (p.focus_x == null ? 50 : p.focus_x) + '% ' + (p.focus_y == null ? 50 : p.focus_y) + '%">' +
        '<span class="pi"><span class="pt">' + esc(p.title) + '</span>' +
        '<span class="pm">' + (c ? esc(c.name) : 'Sin categoría') + '</span>' +
        '<span>' + (p.published ? '<span class="tag pub">Publicada</span>' : '<span class="tag">Borrador</span>') + (p.is_cover ? '<span class="tag cover">Portada</span>' : '') + '</span></span></button>';
    }).join('');
  }
  $('filterCat').addEventListener('change', renderPhotoList);
  $('photoList').addEventListener('click', function (ev) {
    var b = ev.target.closest('.pitem');
    if (b) openEditor(state.photos.filter(function (p) { return p.id === b.dataset.id; })[0]);
  });
  $('newPhotoBtn').addEventListener('click', function () { openEditor(null); });
  $('cancelEdit').addEventListener('click', function () { openTab('fotos'); });

  function openEditor(photo) {
    state.editing = photo;
    state.file = null;
    state.processed = null;
    state.exif = null;
    var f = $('photoForm');
    f.reset();
    $('editorTitle').textContent = photo ? 'Editar foto' : 'Nueva foto';
    $('deletePhoto').hidden = !photo;
    $('dropText').textContent = photo ? 'Cambiar foto · arrastra aquí o pulsa' : 'Elegir foto · arrastra aquí o pulsa';
    setMsg('editorMsg', '');
    if (photo) {
      f.title.value = photo.title || '';
      f.description.value = photo.description || '';
      f.location.value = photo.location || '';
      f.is_cover.checked = !!photo.is_cover;
      if (photo.category_id) $('catSelect').value = photo.category_id;
      state.focus = { x: photo.focus_x == null ? 50 : photo.focus_x, y: photo.focus_y == null ? 50 : photo.focus_y };
      renderPreview(jhPhotoUrl(photo.path_full));
      renderExif(photo.exif, photo.taken_at);
      $('savePublish').textContent = photo.published ? 'Guardar' : 'Publicar';
      $('saveDraft').textContent = photo.published ? 'Pasar a borrador' : 'Guardar borrador';
    } else {
      state.focus = { x: 50, y: 50 };
      $('preview').classList.remove('has-img');
      $('preview').innerHTML = '<span>Ninguna foto elegida</span>';
      $('focusBox').hidden = true;
      $('exifBox').hidden = true;
      $('savePublish').textContent = 'Publicar';
      $('saveDraft').textContent = 'Guardar borrador';
    }
    openTab('editor');
  }

  // ---------- Encuadre ----------
  function renderPreview(url, pill) {
    state.previewUrl = url;
    $('preview').classList.add('has-img');
    $('preview').innerHTML = '<div class="focus-wrap" id="focusWrap"><img src="' + esc(url) + '" alt="Vista previa" draggable="false"><span class="focus-dot" id="focusDot"></span></div>' + (pill ? '<span class="pill">' + esc(pill) + '</span>' : '');
    $('focusBox').hidden = false;
    $('cropSquare').src = url;
    $('cropAlbum').src = url;
    applyFocus();
  }
  function applyFocus() {
    var f = state.focus;
    var dot = $('focusDot');
    if (dot) { dot.style.left = f.x + '%'; dot.style.top = f.y + '%'; }
    var p = f.x + '% ' + f.y + '%';
    $('cropSquare').style.objectPosition = p;
    $('cropAlbum').style.objectPosition = p;
  }
  function setFocusFromEvent(ev) {
    var img = document.querySelector('#focusWrap img');
    if (!img) return;
    var r = img.getBoundingClientRect();
    var pt = ev.touches ? ev.touches[0] : ev;
    state.focus.x = Math.max(0, Math.min(100, Math.round((pt.clientX - r.left) / r.width * 100)));
    state.focus.y = Math.max(0, Math.min(100, Math.round((pt.clientY - r.top) / r.height * 100)));
    applyFocus();
  }
  var dragging = false;
  $('preview').addEventListener('pointerdown', function (ev) {
    if (!ev.target.closest('#focusWrap')) return;
    dragging = true;
    ev.target.closest('#focusWrap').setPointerCapture(ev.pointerId);
    setFocusFromEvent(ev);
    ev.preventDefault();
  });
  $('preview').addEventListener('pointermove', function (ev) { if (dragging) setFocusFromEvent(ev); });
  $('preview').addEventListener('pointerup', function () { dragging = false; });
  $('preview').addEventListener('pointercancel', function () { dragging = false; });
  $('focusReset').addEventListener('click', function () { state.focus = { x: 50, y: 50 }; applyFocus(); });

  function renderExif(e, takenAt) {
    e = e || {};
    var rows = [];
    if (takenAt) rows.push(['Fecha', new Date(takenAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })]);
    var shot = [e.exposure, e.aperture, e.iso ? 'ISO ' + e.iso : ''].filter(Boolean).join(' · ');
    if (shot) rows.push(['Ajustes', shot]);
    if (e.focal) rows.push(['Focal', e.focal]);
    if (e.camera) rows.push(['Cámara', e.camera]);
    if (!rows.length) { $('exifBox').hidden = true; return; }
    $('exifBox').innerHTML = '<span class="ttl">Leído de la foto automáticamente</span>' + rows.map(function (r) { return '<span><span class="k">' + esc(r[0]) + '</span>' + esc(r[1]) + '</span>'; }).join('');
    $('exifBox').hidden = false;
  }

  // Elegir archivo
  var drop = $('drop');
  $('fileInput').addEventListener('change', function (ev) { if (ev.target.files[0]) pickFile(ev.target.files[0]); });
  ['dragenter', 'dragover'].forEach(function (t) { drop.addEventListener(t, function (ev) { ev.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (t) { drop.addEventListener(t, function () { drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (ev) { ev.preventDefault(); if (ev.dataTransfer.files[0]) pickFile(ev.dataTransfer.files[0]); });

  function fmtExposure(t) {
    if (!t) return '';
    return t >= 1 ? t + ' s' : '1/' + Math.round(1 / t) + ' s';
  }

  async function readExif(file) {
    try {
      var e = await exifr.parse(file, ['DateTimeOriginal', 'CreateDate', 'ExposureTime', 'FNumber', 'ISO', 'FocalLength', 'Make', 'Model', 'LensModel']);
      if (!e) return { exif: {}, taken: null };
      var taken = e.DateTimeOriginal || e.CreateDate || null;
      return {
        taken: taken instanceof Date && !isNaN(taken) ? taken.toISOString() : null,
        exif: {
          exposure: fmtExposure(e.ExposureTime),
          aperture: e.FNumber ? 'f/' + (Math.round(e.FNumber * 10) / 10) : '',
          iso: e.ISO || '',
          focal: e.FocalLength ? Math.round(e.FocalLength) + ' mm' : '',
          camera: [e.Make, e.Model].filter(Boolean).join(' ').trim(),
          lens: e.LensModel || ''
        }
      };
    } catch (err) {
      return { exif: {}, taken: null };
    }
  }

  async function decode(file) {
    if (window.createImageBitmap) {
      try { return await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { /* sigue */ }
    }
    return await new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }

  function resize(src, max, quality) {
    var w = src.width, h = src.height;
    var k = Math.min(1, max / Math.max(w, h));
    var cw = Math.round(w * k), ch = Math.round(h * k);
    var c = document.createElement('canvas');
    c.width = cw; c.height = ch;
    var ctx = c.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, cw, ch);
    return new Promise(function (resolve) {
      c.toBlob(function (b) { resolve({ blob: b, width: cw, height: ch }); }, 'image/jpeg', quality);
    });
  }

  function mb(n) { return (n / 1048576).toFixed(1).replace('.', ',') + ' MB'; }

  async function pickFile(file) {
    setMsg('editorMsg', 'Preparando la foto…');
    $('preview').classList.remove('has-img');
    $('preview').innerHTML = '<span>Preparando…</span>';
    try {
      var info = await readExif(file);
      var bmp = await decode(file);
      var full = await resize(bmp, FULL_MAX, 0.9);
      var thumb = await resize(bmp, THUMB_MAX, 0.82);
      state.file = file;
      state.processed = { full: full, thumb: thumb };
      state.exif = info;
      var url = URL.createObjectURL(full.blob);
      state.focus = { x: 50, y: 50 };
      renderPreview(url, mb(file.size) + ' → ' + mb(full.blob.size) + ' · lista');
      renderExif(info.exif, info.taken);
      var f = $('photoForm');
      if (!f.title.value) f.title.value = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      setMsg('editorMsg', '');
    } catch (err) {
      state.processed = null;
      $('preview').innerHTML = '<span>No se ha podido leer</span>';
      setMsg('editorMsg', 'No se ha podido abrir esta foto. Si es HEIC o RAW, expórtala antes a JPG.', true);
    }
  }

  async function save(publish) {
    var f = $('photoForm');
    var title = f.title.value.trim();
    if (!state.editing && !state.processed) { setMsg('editorMsg', 'Elige primero una foto.', true); return; }
    if (!title) { setMsg('editorMsg', 'Ponle un título a la foto.', true); f.title.focus(); return; }
    var btns = [$('savePublish'), $('saveDraft')];
    btns.forEach(function (b) { b.disabled = true; });
    setMsg('editorMsg', 'Guardando…');
    try {
      var row = {
        title: title,
        description: f.description.value.trim() || null,
        location: f.location.value.trim() || null,
        category_id: $('catSelect').value || null,
        is_cover: f.is_cover.checked,
        focus_x: state.focus.x,
        focus_y: state.focus.y,
        published: publish
      };
      var oldPaths = null;
      if (state.processed) {
        var folder = uuid();
        var pFull = folder + '/full.jpg', pThumb = folder + '/thumb.jpg';
        setMsg('editorMsg', 'Subiendo la foto…');
        var u1 = await db.storage.from(BUCKET).upload(pFull, state.processed.full.blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
        if (u1.error) throw u1.error;
        var u2 = await db.storage.from(BUCKET).upload(pThumb, state.processed.thumb.blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
        if (u2.error) throw u2.error;
        row.path_full = pFull;
        row.path_thumb = pThumb;
        row.width = state.processed.full.width;
        row.height = state.processed.full.height;
        row.exif = state.exif ? state.exif.exif : null;
        row.taken_at = state.exif ? state.exif.taken : null;
        if (state.editing) oldPaths = [state.editing.path_full, state.editing.path_thumb];
      }
      var r;
      if (state.editing) r = await db.from('photos').update(row).eq('id', state.editing.id).select().single();
      else r = await db.from('photos').insert(row).select().single();
      if (r.error) throw r.error;
      if (row.is_cover) await db.from('photos').update({ is_cover: false }).neq('id', r.data.id).eq('is_cover', true);
      if (oldPaths) await db.storage.from(BUCKET).remove(oldPaths);
      toast(publish ? 'Foto publicada' : 'Guardada como borrador');
      await loadPhotos();
      openTab('fotos');
    } catch (err) {
      setMsg('editorMsg', 'No se ha podido guardar: ' + (err.message || err), true);
    } finally {
      btns.forEach(function (b) { b.disabled = false; });
    }
  }
  $('savePublish').addEventListener('click', function () { save(true); });
  $('saveDraft').addEventListener('click', function () { save(false); });

  $('deletePhoto').addEventListener('click', async function () {
    var p = state.editing;
    if (!p || !confirm('¿Borrar "' + p.title + '"? Se borra de la web y no se puede deshacer.')) return;
    var r = await db.from('photos').delete().eq('id', p.id);
    if (r.error) { setMsg('editorMsg', 'No se ha podido borrar.', true); return; }
    await db.storage.from(BUCKET).remove([p.path_full, p.path_thumb]);
    toast('Foto borrada');
    await loadPhotos();
    openTab('fotos');
  });

  // ---------- Sobre mí y equipo ----------
  async function loadSettings() {
    var r = await db.from('settings').select('*').eq('id', 1).maybeSingle();
    var s = r.data || {};
    var f = $('settingsForm');
    f.about.value = s.about || '';
    f.gear_camera.value = s.gear_camera || '';
    f.gear_lens.value = s.gear_lens || '';
    f.instagram.value = s.instagram || '';
    if (s.about_photo_path) $('aboutPreview').src = jhPhotoUrl(s.about_photo_path);
    state.settings = s;
  }
  $('saveSettings').addEventListener('click', async function () {
    var f = $('settingsForm');
    var r = await db.from('settings').update({
      about: f.about.value.trim() || null,
      gear_camera: f.gear_camera.value.trim() || null,
      gear_lens: f.gear_lens.value.trim() || null,
      instagram: f.instagram.value.trim() || null,
      updated_at: new Date().toISOString()
    }).eq('id', 1);
    setMsg('settingsMsg', r.error ? 'No se ha podido guardar.' : 'Guardado.', !!r.error);
  });
  $('aboutFile').addEventListener('change', async function (ev) {
    var file = ev.target.files[0];
    if (!file) return;
    setMsg('settingsMsg', 'Subiendo foto…');
    try {
      var bmp = await decode(file);
      var out = await resize(bmp, 1600, 0.88);
      var path = 'about/' + uuid() + '.jpg';
      var u = await db.storage.from(BUCKET).upload(path, out.blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
      if (u.error) throw u.error;
      var old = state.settings && state.settings.about_photo_path;
      var r = await db.from('settings').update({ about_photo_path: path }).eq('id', 1);
      if (r.error) throw r.error;
      if (old) await db.storage.from(BUCKET).remove([old]);
      $('aboutPreview').src = jhPhotoUrl(path);
      state.settings.about_photo_path = path;
      setMsg('settingsMsg', 'Foto cambiada.');
    } catch (err) {
      setMsg('settingsMsg', 'No se ha podido subir la foto.', true);
    }
    ev.target.value = '';
  });

  // ---------- Mensajes ----------
  async function countUnread() {
    var r = await db.from('messages').select('id', { count: 'exact', head: true }).eq('is_read', false);
    var n = r.count || 0;
    $('unread').textContent = n;
    $('unread').hidden = !n;
  }
  async function loadMessages() {
    var r = await db.from('messages').select('*').order('created_at', { ascending: false });
    var list = r.data || [];
    $('msgList').innerHTML = list.length ? list.map(function (m) {
      return '<article class="mitem' + (m.is_read ? '' : ' unread') + '" data-id="' + m.id + '">' +
        '<div class="mh"><span><b>' + esc(m.name) + '</b> · <a href="mailto:' + esc(m.email) + '">' + esc(m.email) + '</a></span><span>' + new Date(m.created_at).toLocaleString('es-ES') + '</span></div>' +
        '<p>' + esc(m.message) + '</p>' +
        '<div class="ma">' + (m.is_read ? '' : '<button type="button" class="link" data-act="read">Marcar como leído</button>') +
        '<a class="link" href="mailto:' + esc(m.email) + '?subject=' + encodeURIComponent('Re: tu mensaje en la web') + '">Responder</a>' +
        '<button type="button" class="link danger" data-act="del">Borrar</button></div></article>';
    }).join('') : '<p class="hint">No hay mensajes.</p>';
  }
  $('msgList').addEventListener('click', async function (ev) {
    var b = ev.target.closest('button[data-act]');
    if (!b) return;
    var id = b.closest('.mitem').dataset.id;
    if (b.dataset.act === 'read') await db.from('messages').update({ is_read: true }).eq('id', id);
    if (b.dataset.act === 'del') {
      if (!confirm('¿Borrar este mensaje?')) return;
      await db.from('messages').delete().eq('id', id);
    }
    await Promise.all([loadMessages(), countUnread()]);
  });

  db.auth.onAuthStateChange(function (event) {
    if (event === 'PASSWORD_RECOVERY') show('viewSetPassword');
  });

  start();
})();
