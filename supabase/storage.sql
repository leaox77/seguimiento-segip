-- Archivos de memorandum. Ejecutar despues de la migracion.
insert into storage.buckets (id, name, public) values ('memorandos', 'memorandos', false) on conflict (id) do nothing;
create policy memorandos_sesion on storage.objects for all to authenticated using (bucket_id = 'memorandos') with check (bucket_id = 'memorandos');
