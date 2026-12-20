// Datos públicos del proyecto de Supabase.
// La clave "publishable" está pensada para ir en el navegador: los permisos
// reales los controla la seguridad por filas (supabase/schema.sql).
window.JH_CONFIG = {
  supabaseUrl: 'https://elhltksmtbjppkquifus.supabase.co',
  supabaseKey: 'sb_publishable_0e7QReFqrhD6nR8Rc83feA_i9c3WJYE',
  bucket: 'photos'
};

window.jhClient = supabase.createClient(JH_CONFIG.supabaseUrl, JH_CONFIG.supabaseKey);

window.jhPhotoUrl = function (path) {
  if (!path) return '';
  return jhClient.storage.from(JH_CONFIG.bucket).getPublicUrl(path).data.publicUrl;
};

window.jhEscape = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
};
