# SEGIP Operaciones

Panel de operaciones: oficinas, brigadas, operadores, personal, producción, EDA, carga de Excel y panel nacional.
Funciona en tu máquina con **datos inventados** (se guardan en tu navegador). La capa de datos ya está lista para pasar a Supabase.

## Cómo verlo (Windows)

1. Instala Node.js 20 o superior (https://nodejs.org).
2. En esta carpeta, abre una terminal y ejecuta:
   ```
   npm install
   npm run dev
   ```
3. Abre http://localhost:3200

Entras eligiendo un puesto y una persona (por ejemplo *Director Nacional de Operaciones*, un *Director Departamental* o un *Operador*). Cada rol ve y puede hacer cosas distintas.
Para volver a los datos de prueba: Configuración → reiniciar datos.

## Probar la carga de Excel

En `muestras/` hay 7 reportes de ejemplo (uno por formato) y 2 listas (oficinas y operadores), todos inventados.
Entra a **Cargar Excel**, arrastra los archivos y revisa la vista previa: detecta formato, fecha y tipo de producción, y te deja corregir antes de confirmar.
- Si el archivo no trae fecha, asume **ayer**; si trae una anterior (o el nombre del archivo la indica), usa esa.
- Lo que no reconoce (oficina o persona nueva) lo ves en la pestaña *Sin identificar* para crearlo o asociarlo.
- Cargar de nuevo el mismo formato y fecha reemplaza lo anterior.
- El Excel manda sobre lo que declaró el operador en Ingresos.

## Agregar un formato nuevo

Todo está en `src/lib/formatos.js`. Copia un formato parecido dentro de `FORMATOS` y cambia: columnas requeridas, patrón del título y la función `extraer(fila)`. No hay que tocar nada más.

## Pasar a Supabase

1. Instala la CLI de Supabase y ejecuta `supabase start` (o crea un proyecto).
2. Aplica `supabase/migrations/20261229000000_esquema.sql`. Opcional: `supabase/seed.sql` (datos inventados; se regenera con `npm run seed`).
3. Copia `.env.example` a `.env`, pon `VITE_DATOS=supabase` y la URL y la clave **anon**.
4. `npm run dev`.

Pendiente antes de producción: las políticas RLS de la migración son abiertas (`acceso_dev`) y el inicio de sesión es de demostración; hay que pasar a Supabase Auth y restringir por rol/departamento.

## Pruebas

`npm test` (incluye validar el SQL en un Postgres real embebido).

## Estructura

- `src/data/` adaptadores `demo` y `supabase` (misma interfaz) y semilla.
- `src/lib/` reglas: formatos, importador, cálculos, permisos, servicios.
- `src/pages/` pantallas. `supabase/` esquema y seed. `muestras/` Excel de ejemplo.
