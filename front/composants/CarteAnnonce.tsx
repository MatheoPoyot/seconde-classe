import { Heart, MapPin } from 'lucide-react';
import { urlPhoto } from '../../commun.js';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useQuand } from '../horloge';
import type { Carte } from '../types';
import { IconeCategorie } from './IconeCategorie';
import { Prix } from './Prix';

export const distance = (km: string | null) => (km == null ? null : Number(km) < 1 ? 'à moins d’1 km' : `à ${km} km`);

// Une annonce dans une grille. Toute la carte mène à l'annonce ; le cœur est un formulaire à part.
// `photo` : une adresse locale (blob:) pour l'aperçu pendant le dépôt.
export function CarteAnnonce({ a, retour, connecte, photo }: { a: Carte; retour: string; connecte: boolean; photo?: string }) {
  const quand = useQuand();
  const lieu = [a.ville, distance(a.km)].filter(Boolean).join(', ');
  return (
    <article id={`a-${a.id}`} className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card transition-shadow duration-200 focus-within:ring-[3px] focus-within:ring-ring/50 hover:shadow-md">
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        {photo || a.photo_v ? (
          <img src={photo ?? urlPhoto(a, 'mini')} alt="" loading="lazy" width={480} height={360} className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.02]" />
        ) : (
          <div className="papier-regle flex size-full items-center justify-center text-muted-foreground/70">
            <IconeCategorie id={a.categorie} className="size-16" strokeWidth={1.25} />
          </div>
        )}
        {a.statut === 'reservee' && <Badge variant="outline" className="absolute top-2 left-2">Réservé</Badge>}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <Prix mode={a.mode} prix={a.prix} />
        <h3 className="line-clamp-2 leading-snug font-bold">
          <a href={`/annonces/${a.id}`} className="outline-none after:absolute after:inset-0 after:content-['']">{a.titre}</a>
        </h3>
        <p className="text-sm text-muted-foreground">{`${a.niveau} · ${a.etat}`}</p>
        <p className="mt-auto flex items-start gap-1 pt-1 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{`${lieu} · ${quand(a.cree_le)}`}</span>
        </p>
      </div>
      {!a.mien && (
        <form method="post" action={`/annonces/${a.id}/favori`} className="absolute top-2 right-2 z-10">
          <input type="hidden" name="retour" value={retour} />
          <button
            type="submit"
            aria-pressed={a.favori}
            aria-label={`${a.favori ? 'Retirer des favoris' : connecte ? 'Ajouter aux favoris' : 'Se connecter pour ajouter aux favoris'} : ${a.titre}`}
            className="grid size-11 place-items-center rounded-full bg-card/95 text-foreground shadow-sm transition-colors hover:text-destructive focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <Heart className={a.favori ? 'size-5 fill-destructive text-destructive' : 'size-5'} aria-hidden="true" />
          </button>
        </form>
      )}
    </article>
  );
}

export function GrilleAnnonces({ annonces, retour, connecte, className }: { annonces: Carte[]; retour: string; connecte: boolean; className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4', className)}>
      {annonces.map((a) => <CarteAnnonce key={a.id} a={a} retour={retour} connecte={connecte} />)}
    </div>
  );
}
