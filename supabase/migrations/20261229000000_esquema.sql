-- Esquema de SEGIP Operaciones. Solo estructura: no inserta datos.
-- Ejecutar una vez en el SQL Editor de un proyecto Supabase vacio.
-- "extra" guarda campos que la interfaz agregue mas adelante, para no perder informacion.

create table oficinas (
  id bigint primary key, nombre text, dep text, pais text default 'Bolivia', lat double precision, lng double precision,
  principal boolean default false, activa boolean default true, extranjeria boolean, direcciones jsonb, habilitados jsonb, alias jsonb, por_validar boolean, extra jsonb default '{}'
);
create table personas (
  id bigint primary key, nombre text not null, ci text, genero text, alias jsonb, por_validar boolean, extra jsonb default '{}'
);
create unique index personas_ci on personas (ci) where ci is not null and ci <> '';
create table brigadas (
  id bigint primary key, nombre text, dep text, lugar text, lat double precision, lng double precision, desde date, hasta date, estado text, extra jsonb default '{}'
);
create table asignaciones (
  id bigint primary key, persona_id bigint references personas, puesto text not null, dep text, oficina_id bigint references oficinas,
  brigada_id bigint references brigadas, desde date not null, hasta date, motivo text, oficinas jsonb, extra jsonb default '{}'
);
create index asignaciones_persona on asignaciones (persona_id);
create table produccion (
  id bigint primary key, fecha date not null, persona_id bigint references personas, oficina_id bigint references oficinas, brigada_id bigint references brigadas,
  origen text, lc jsonb, ci jsonb, cie jsonb, dig jsonb, cert jsonb, biom jsonb, en_proceso int, cancelados int, hora text, estado text, notas jsonb, cambios jsonb, extra jsonb default '{}'
);
create index produccion_fecha on produccion (fecha, oficina_id);
create table memorandos (
  id bigint primary key, persona_id bigint references personas, nro text, fecha date, detalle text, archivo text, clave text, vigente boolean, extra jsonb default '{}'
);
create table nacional (
  id bigint primary key, fecha date, tipo text, cantidad int, oficina_id bigint references oficinas, extra jsonb default '{}'
);
create table eda_emisiones (
  clave text primary key, doc text, depto text, oficina text, operador text, fecha date, hora text, dur int, tramite text, categoria text,
  cedula text, trans text, boleta text, valorada text, serie text, regional text, modulo text, extra jsonb default '{}'
);
create index eda_fecha on eda_emisiones (fecha);
create table eda_cargas (clave text primary key, archivo text, fecha text, nuevas int, repetidas int, extra jsonb default '{}');
create table configuracion (clave text primary key, valor jsonb);

-- Acceso: solo usuarios con sesion iniciada. La clave publica sola no puede leer ni escribir.
-- PENDIENTE antes de produccion real: permisos por puesto y departamento.
do $$
declare t text;
begin
  foreach t in array array['oficinas','personas','brigadas','asignaciones','produccion','memorandos','nacional','eda_emisiones','eda_cargas','configuracion'] loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy %I on %I for all to authenticated using (true) with check (true)', t || '_sesion', t);
    execute format('revoke all on %I from anon', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
