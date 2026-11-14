import { useState, type FormEvent } from 'react';
import { Heart } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { ConnexionRequise, envoyer } from '@/lib/envoyer';
import { cn } from '@/lib/utils';
import { useCompteurs } from '../compteurs';

// Le cœur d'une annonce. Avec JavaScript, il change tout de suite et la page ne se recharge pas ;
// sans JavaScript, c'est un formulaire ; pour un visiteur, un lien vers la connexion.
export function BoutonFavori({ id, titre, favori: auDepart, connecte, retour, large = false }: {
  id: number; titre: string; favori: boolean; connecte: boolean; retour: string; large?: boolean;
}) {
  const [favori, setFavori] = useState(auDepart);
  const [enCours, setEnCours] = useState(false);
  const compteurs = useCompteurs();
  const coeur = <Heart className={cn(large ? undefined : 'size-5', favori && 'fill-destructive text-destructive motion-safe:animate-[battement_300ms_ease-out]')} aria-hidden="true" />;
  const classe = large
    // sur téléphone, dans la barre d'actions de l'annonce : le cœur seul
    ? cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'w-full max-md:size-12 max-md:px-0')
    : 'grid size-11 place-items-center rounded-full bg-card/95 text-foreground shadow-sm transition-colors hover:text-destructive focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none';
  const texte = favori ? 'Retirer des favoris' : 'Ajouter aux favoris';
  // sur une carte, le cœur flotte en haut à droite de la photo
  const position = large ? 'max-md:shrink-0' : 'absolute top-2 right-2 z-10';

  if (!connecte) {
    return (
      <a href={`/compte?suite=${encodeURIComponent(retour)}`} className={cn(position, classe)} aria-label={large ? undefined : `Se connecter pour ajouter aux favoris : ${titre}`}>
        {coeur}{large && <span className="max-md:sr-only">Ajouter aux favoris</span>}
      </a>
    );
  }

  const basculer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (enCours) return;
    const form = e.currentTarget;
    const avant = favori;
    setFavori(!avant);
    compteurs.changer({ favoris: compteurs.favoris + (avant ? -1 : 1) });
    setEnCours(true);
    try {
      const r = await envoyer<{ favori: boolean; nb_favoris: number }>(`/annonces/${id}/favori`, { retour });
      setFavori(r.favori);
      compteurs.changer({ favoris: r.nb_favoris });
    } catch (erreur) {
      if (erreur instanceof ConnexionRequise) return;
      // réseau coupé ou erreur du serveur : on revient en arrière et on passe par le formulaire classique
      setFavori(avant);
      form.submit();
    } finally {
      setEnCours(false);
    }
  };

  return (
    <form method="post" action={`/annonces/${id}/favori`} onSubmit={basculer} className={position}>
      <input type="hidden" name="retour" value={retour} />
      <button type="submit" aria-pressed={favori} aria-label={large ? undefined : `${texte} : ${titre}`} className={classe}>
        {coeur}{large && <span className="max-md:sr-only">{texte}</span>}
      </button>
    </form>
  );
}
