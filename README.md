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

## Datos
Todos son inventados y se guardan en tu navegador. Para empezar de cero borra los datos del sitio.
La capa de datos esta en `src/operaciones/store.js` (oficinas, personal, produccion) y `src/lib/eda.js`;
ahi se conectara Supabase cuando apruebes la interfaz.
Formatos de Excel nuevos: `src/lib/excel/formatos.js`.
