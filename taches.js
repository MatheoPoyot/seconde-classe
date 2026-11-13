// Tâches lancées par un minuteur systemd (deploy/recapitulatif-seconde-classe.timer) ou à la main :
//   DATABASE_URL=… npm run recapitulatif
import { db, envoyerRecapitulatifs } from './server.js';

const tache = process.argv[2];
if (tache !== 'recapitulatif') {
  console.error('Usage : node taches.js recapitulatif');
  process.exit(1);
}
const envois = await envoyerRecapitulatifs();
console.log(`Récapitulatif des alertes : ${envois} e-mail${envois > 1 ? 's' : ''} envoyé${envois > 1 ? 's' : ''}.`);
await db.end();
