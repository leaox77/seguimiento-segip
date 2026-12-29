# SEGIP Operaciones (version local)

Requisitos: Node 18 o superior.

    npm install
    npm run dev

Abre http://localhost:3200 y entra eligiendo donde trabajas y tu puesto.

## Que hay
- Panel nacional con la alerta de produccion en cero.
- Ingresos de operaciones: el operador sube su dia (por defecto ayer) y el responsable aprueba.
- Oficinas, mapa y brigadas. Nada se modifica sin presionar "Editar".
- Operadores y personal, con memorandums (el anterior queda "No vigente").
- Cajeros EDA con el detalle en ventana, historico, catalogo y parametros.
- Cargar Excel: detecta el formato, permite revisar y editar antes de guardar. Ejemplos en `muestras/`.

## Datos (modo demo)
Por defecto todo es inventado y se guarda en tu navegador.

## Pasar a Supabase
1. Crea un proyecto Supabase vacio.
2. En SQL Editor ejecuta `supabase/migrations/20261229000000_esquema.sql` y despues `supabase/storage.sql`. No insertan datos.
3. En Authentication crea los usuarios (correo y contrasena) y desactiva el registro publico (Sign Ups).
4. Copia `.env.example` a `.env`, pon `VITE_DATOS=supabase`, la URL y la clave publica (anon). Nunca la service_role.
5. `npm run dev`. La primera vez se crean las 118 oficinas del catalogo y un "Administrador inicial".

Limites de esta version, a resolver antes de produccion real:
- Cualquier usuario con sesion puede leer y escribir todo; los permisos por puesto solo estan en la interfaz.
- El puesto se sigue eligiendo en la pantalla de ingreso, no esta ligado al usuario.
- Con varias personas a la vez, gana el ultimo cambio de cada fila y hay que recargar para ver lo de otros.

Formatos de Excel nuevos: `src/lib/excel/formatos.js`.
