// Envoie un formulaire en arrière-plan, sur la même route que sans JavaScript, et lit la réponse JSON du serveur.
export class ConnexionRequise extends Error {}

export async function envoyer<T>(action: string, champs: Record<string, string> = {}): Promise<T> {
  const reponse = await fetch(action, { method: 'POST', headers: { Accept: 'application/json' }, body: new URLSearchParams(champs) });
  const json = reponse.headers.get('content-type')?.includes('json') ? await reponse.json() : null;
  if (reponse.status === 401 && json?.connexion) {
    // session expirée : on va se reconnecter, puis revenir ici
    location.assign(json.connexion);
    throw new ConnexionRequise();
  }
  if (!reponse.ok || !json) throw Object.assign(new Error(json?.erreur ?? `Erreur ${reponse.status}`), { json });
  return json as T;
}
