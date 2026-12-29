-- Esquema de segip-ops. Los nombres de tablas y columnas son los mismos que usa el adaptador "demo" (localStorage),
-- por eso el paso a Supabase no toca las pantallas.
-- (gen_random_uuid() ya viene incluido en Postgres 13+)

create table if not exists oficinas (
  id bigint generated always as identity primary key,
  nombre text not null,
  dep text not null,                       -- BE CH CB LP OR PD PT SC TJ EXT
  pais text not null default 'Bolivia',
  tipo text not null default 'oficina' check (tipo in ('oficina', 'brigada')),
  lat double precision,
  lng double precision,
  direccion text,
  principal boolean not null default false,
  activa boolean not null default true,
  habilitados jsonb not null default '[]',  -- tipos de produccion que sus operadores pueden declarar
  alias jsonb not null default '[]',        -- otros nombres con los que aparece en los reportes
  creado timestamptz not null default now()
);
create unique index if not exists oficinas_nombre_dep on oficinas (lower(nombre), dep);

create table if not exists personas (
  id bigint generated always as identity primary key,
  ci text,                                  -- clave para ubicar a la persona aunque el nombre cambie; puede faltar por ahora
  nombre text not null,
  alias jsonb not null default '[]',        -- variantes de nombre y usuarios del sistema (ej. mcartagena)
  telefono text,
  activo boolean not null default true,
  creado timestamptz not null default now()
);
create unique index if not exists personas_ci on personas (ci) where ci is not null and ci <> '';

create table if not exists puestos (
  codigo text primary key,
  nombre text not null,
  rol text not null default 'consulta',
  orden int not null default 99
);

create table if not exists asignaciones (
  id bigint generated always as identity primary key,
  persona_id bigint not null references personas (id) on delete cascade,
  puesto text not null references puestos (codigo),
  dep text,
  oficina_id bigint references oficinas (id) on delete set null,
  desde date not null,
  hasta date,
  vigente boolean not null default true,
  memorando_id bigint
);
create index if not exists asignaciones_persona on asignaciones (persona_id);
create index if not exists asignaciones_oficina on asignaciones (oficina_id) where vigente;

create table if not exists memorandos (
  id bigint generated always as identity primary key,
  persona_id bigint not null references personas (id) on delete cascade,
  asignacion_id bigint references asignaciones (id) on delete set null,
  nro text,
  fecha date not null,
  puesto text,
  oficina_id bigint references oficinas (id) on delete set null,
  estado text not null default 'vigente' check (estado in ('vigente', 'no_vigente')),
  archivo_nombre text,
  archivo_tipo text,
  archivo_ruta text,                        -- ruta en el bucket "memorandos"
  creado timestamptz not null default now()
);
alter table asignaciones add constraint asignaciones_memo foreign key (memorando_id) references memorandos (id) on delete set null;

create table if not exists importaciones (
  id bigint generated always as identity primary key,
  formato text not null,
  fecha_desde date,
  fecha_hasta date,
  archivo text,
  filas int not null default 0,
  usuario text,
  creado timestamptz not null default now()
);

create table if not exists produccion (
  id bigint generated always as identity primary key,
  fecha date not null,
  oficina_id bigint references oficinas (id) on delete cascade,
  persona_id bigint references personas (id) on delete set null,
  tipo text not null,                       -- CI LC CIE DUP_CI_DIG ... (ver catalogo)
  cantidad int not null default 0,
  origen text not null default 'EXCEL' check (origen in ('EXCEL', 'INGRESO')),
  importacion_id bigint references importaciones (id) on delete cascade
);
create index if not exists produccion_fecha on produccion (fecha);
create index if not exists produccion_persona on produccion (persona_id, fecha);
create index if not exists produccion_oficina on produccion (oficina_id, fecha);

create table if not exists eda_tramites (
  id bigint generated always as identity primary key,
  fecha date not null,
  hora_inicio text,
  hora_fin text,
  documento text not null check (documento in ('CI', 'LC')),
  depto text,
  regional text,
  modulo text,
  cajero text,
  cedula text,
  categoria text,
  tipo_tramite text,
  nro_tramite text,
  valorada text,
  serie text,
  importacion_id bigint references importaciones (id) on delete cascade
);
create index if not exists eda_fecha on eda_tramites (fecha);

create table if not exists config (
  clave text primary key,
  valor jsonb not null
);

-- Acceso: en desarrollo local cualquier usuario autenticado puede leer y escribir.
-- Antes de produccion se reemplazan estas politicas por reglas segun el rol (ver README).
do $$
declare t text;
begin
  foreach t in array array['oficinas', 'personas', 'puestos', 'asignaciones', 'memorandos', 'importaciones', 'produccion', 'eda_tramites', 'config']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists acceso_dev on %I', t);
    execute format('create policy acceso_dev on %I for all to authenticated, anon using (true) with check (true)', t);
  end loop;
end $$;

-- Bucket para los memorandos (PDF, imagen o Word).
insert into storage.buckets (id, name, public) values ('memorandos', 'memorandos', false) on conflict do nothing;
