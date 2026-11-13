// Joue, dans l'ordre, les fichiers de migrations/ qui ne l'ont pas encore été.
// En production : sudo -u postgres env DATABASE_URL=… ROLE_PROPRIETAIRE=seconde_proprio node migrer.js
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const DOSSIER = new URL('migrations/', import.meta.url);
const VERROU = 4_207_2026; // une seule migration à la fois, même si deux déploiements se croisent

export async function migrer(db) {
  const client = await db.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1)', [VERROU]);
    // les tables appartiennent au propriétaire, pas au rôle qui lance la commande
    if (process.env.ROLE_PROPRIETAIRE) await client.query(`SET ROLE ${client.escapeIdentifier(process.env.ROLE_PROPRIETAIRE)}`);
    // l'historique vit dans son propre schéma, où le site n'a aucun droit (il ne peut pas l'effacer)
    await client.query(`CREATE SCHEMA IF NOT EXISTS migrations;
      CREATE TABLE IF NOT EXISTS migrations.jouees (nom text PRIMARY KEY, jouee_le timestamptz NOT NULL DEFAULT now())`);
    const jouees = new Set((await client.query('SELECT nom FROM migrations.jouees')).rows.map((m) => m.nom));
    for (const nom of (await readdir(DOSSIER)).filter((f) => f.endsWith('.sql')).sort()) {
      if (jouees.has(nom)) continue;
      await client.query('BEGIN');
      try {
        await client.query(await readFile(new URL(nom, DOSSIER), 'utf8'));
        await client.query('INSERT INTO migrations.jouees (nom) VALUES ($1)', [nom]);
        await client.query('COMMIT');
      } catch (erreur) {
        await client.query('ROLLBACK');
        throw new Error(`Migration ${nom} refusée : ${erreur.message}`);
      }
      console.log(`Migration jouée : ${nom}`);
    }
  } finally {
    await client.query('RESET ROLE; SELECT pg_advisory_unlock_all()').catch(() => {});
    client.release();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.env.DATABASE_URL) throw new Error('Définissez DATABASE_URL.');
  const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  await migrer(db);
  await db.end();
  console.log('Base à jour.');
}
