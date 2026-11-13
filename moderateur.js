// Donne ou retire le rôle de modérateur à un compte :
//   DATABASE_URL=… npm run moderateur -- <e-mail> [--retirer]
import pg from 'pg';

const [email, option] = process.argv.slice(2);
if (!email || (option && option !== '--retirer')) {
  console.error('Usage : npm run moderateur -- <e-mail> [--retirer]');
  process.exit(1);
}
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const moderateur = option !== '--retirer';
const { rowCount } = await db.query('UPDATE utilisateurs SET moderateur = $2 WHERE email = $1 AND supprime_le IS NULL', [email.toLowerCase(), moderateur]);
console.log(rowCount ? `${email} ${moderateur ? 'est maintenant' : 'n’est plus'} modérateur.` : `Aucun compte pour ${email}.`);
await db.end();
process.exitCode = rowCount ? 0 : 1;
