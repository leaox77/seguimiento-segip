import { describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import fs from 'fs';

// Corre el esquema y el seed en un Postgres de verdad (WebAssembly) para asegurar que las migraciones sirven.
describe('migraciones de Supabase', () => {
  it('el esquema y el seed se aplican y los datos cuadran', async () => {
    const pg = new PGlite();
    await pg.exec("create role anon; create role authenticated; create schema storage; create table storage.buckets (id text primary key, name text, public boolean);");
    await pg.exec(fs.readFileSync('supabase/migrations/20261229000000_esquema.sql', 'utf8'));
    if (fs.existsSync('supabase/seed.sql')) await pg.exec(fs.readFileSync('supabase/seed.sql', 'utf8'));
    const n = async (t) => (await pg.query('select count(*)::int c from ' + t)).rows[0].c;
    expect(await n('oficinas')).toBe(127); expect(await n('puestos')).toBe(10);
    expect(await n('produccion')).toBeGreaterThan(10000);
    const r = await pg.query("select count(*)::int c from asignaciones a join memorandos m on m.id = a.memorando_id where a.vigente");
    expect(r.rows[0].c).toBeGreaterThan(100);
    // el indice unico de CI funciona y las secuencias quedaron bien
    await pg.query("insert into personas (ci, nombre) values ('99999999', 'PRUEBA')");
    await expect(pg.query("insert into personas (ci, nombre) values ('99999999', 'OTRA')")).rejects.toThrow();
    await pg.query("insert into personas (nombre) values ('SIN CI 1'), ('SIN CI 2')");
    await pg.close();
  }, 60000);
});
