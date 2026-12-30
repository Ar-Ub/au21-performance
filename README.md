# AU21 Performance

App web instalable para evaluar y entrenar jugadores a distancia: control diario, plan asignado, reloj de entrenamiento, tests grabados con guía de encuadre, chat y panel del entrenador.

- La app está en la raíz (`index.html`, `app.js`, `sw.js`).
- Datos en Supabase, tablas `au21_*` y bucket privado `au21-videos` (`supabase/sql/01_au21_schema.sql`).
- Las cuentas de jugadores se crean desde el panel del entrenador con la función `supabase/functions/au21-jugadores`.

La clave de Supabase que aparece en `app.js` es la clave publicable: está pensada para ir en el navegador. Los permisos los controla la seguridad por filas de la base.
