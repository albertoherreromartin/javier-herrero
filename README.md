# Javier Herrero · Fotografía

Web de fotografía de naturaleza de Javier Herrero.

- Web pública: `index.html`
- Panel para gestionar fotos: `admin.html`

## Cómo funciona

| Pieza | Para qué |
|---|---|
| GitHub Pages | Sirve la web (HTML, CSS y JS, sin servidor) |
| Supabase · base de datos | Fotos, categorías, textos y mensajes |
| Supabase · Auth | Acceso al panel con email y contraseña (solo usuarios invitados) |
| Supabase · Storage | Archivos de las fotos (versión grande y miniatura) |

- Al subir una foto, el navegador la reduce a 2560 px (calidad alta) y genera una miniatura de 900 px. Lee fecha y ajustes del EXIF.
- La marca de agua es una capa encima de la foto en el visor; el archivo no se modifica.
- La seguridad está en `supabase/schema.sql`: cualquiera puede ver lo publicado y escribir un mensaje; solo los usuarios de la tabla `admins` pueden cambiar algo.
- `.github/workflows/keepalive.yml` evita que el proyecto gratuito de Supabase se pause por inactividad.

## Dar acceso a alguien al panel

1. Supabase → Authentication → Users → Add user → Send invitation (con su email).
2. En SQL Editor: `insert into public.admins (user_id) select id from auth.users where email = 'SU_EMAIL';`
3. Le llega un email; al abrirlo elige su contraseña en el panel.
