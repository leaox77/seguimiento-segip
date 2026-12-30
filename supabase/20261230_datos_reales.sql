-- Datos reales de oficinas y responsables. Solo crea tablas NUEVAS con prefijo real_.
-- No modifica ni lee ninguna tabla de asistencia ni de tareas. No inserta datos.
begin;

create table real_persona (
  id int primary key,
  nombre text not null,
  cruce text not null check (cruce in ('COINCIDE','REVISAR','SIN COINCIDENCIA')),
  nombre_en_reportes text,
  oficina_en_reportes text,
  reportes int not null default 0
);

create table real_oficina (
  id int primary key,
  pais text not null,
  departamento text not null,
  municipio text,
  tipo text not null check (tipo in ('EMISION DOCUMENTAL','EDA')),
  nombre text not null,
  direccion text,
  servicios text[] not null default '{}',
  telefono text,
  cisco text,
  operadores int,
  operadores_texto text,
  mesas int,
  mesas_texto text,
  responsable_id int references real_persona,
  observaciones text,
  catalogo_nombre text,
  catalogo_estado text not null check (catalogo_estado in ('IGUAL','PARECIDA','NUEVA')),
  lat double precision,
  lng double precision
);

create table real_inventario (
  oficina_id int not null references real_oficina on delete cascade,
  equipo text not null,
  cantidad int,
  marca text,
  texto_original text,
  primary key (oficina_id, equipo)
);

-- Quien puede ver estos datos. Sin estar en esta lista, ninguna cuenta ve nada
-- (las cuentas de asistencia y tareas tampoco).
create table real_acceso (user_id uuid primary key references auth.users on delete cascade, nota text);

create function real_puede() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from real_acceso where user_id = auth.uid()) $$;
revoke all on function real_puede() from public, anon;
grant execute on function real_puede() to authenticated;

do $$
declare t text;
begin
  foreach t in array array['real_persona','real_oficina','real_inventario','real_acceso'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
  end loop;
  foreach t in array array['real_persona','real_oficina','real_inventario'] loop
    execute format('grant select on %I to authenticated', t);
    execute format('create policy %I on %I for select to authenticated using (real_puede())', t || '_ver', t);
  end loop;
end $$;

commit;
