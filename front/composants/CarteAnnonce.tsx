import { MapPin } from 'lucide-react';
import { urlPhoto } from '../../commun.js';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useQuand } from '../horloge';
import type { Carte } from '../types';
import { BoutonFavori } from './BoutonFavori';
import { IconeCategorie } from './IconeCategorie';
import { Prix } from './Prix';

export const distance = (km: string | null) => (km == null ? null : Number(km) < 1 ? 'à moins d’1 km' : `à ${km} km`);

// Une annonce dans une grille. Toute la carte mène à l'annonce ; le cœur est un bouton à part.
// `photo` : une adresse locale (blob:) pour l'aperçu pendant le dépôt.
// `nouveau` : arrivée depuis la dernière visite d'une alerte.
// `balise` : le niveau du titre de la carte, un cran sous le titre de la section (h2 sous le h1 d'une page de résultats).
export function CarteAnnonce({ a, retour, connecte, photo, nouveau = false, balise: Titre = 'h3' }: {
  a: Carte; retour: string; connecte: boolean; photo?: string; nouveau?: boolean; balise?: 'h2' | 'h3';
}) {
  const quand = useQuand();
  // court, pour tenir sur une ligne dans une carte de téléphone
  const lieu = [a.ville, a.km == null ? null : Number(a.km) < 1 ? '< 1 km' : `${a.km} km`].filter(Boolean).join(' · ');
  return (
    <article id={`a-${a.id}`} className="group relative flex flex-col overflow-hidden rounded-2xl border bg-card transition-shadow duration-200 focus-within:ring-[3px] focus-within:ring-ring hover:shadow-md">
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        {photo || a.photo_v ? (
          <img src={photo ?? urlPhoto(a, 'mini')} alt="" loading="lazy" width={480} height={360} className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.02]" />
        ) : (
          <div className="papier-regle flex size-full items-center justify-center text-muted-foreground/70">
            <IconeCategorie id={a.categorie} className="size-16" strokeWidth={1.25} />
          </div>
        )}
        <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
          {nouveau && <Badge variant="secondary">Nouveau</Badge>}
          {a.statut === 'reservee' && <Badge variant="outline">Réservé</Badge>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-0.5 p-2.5 sm:gap-1 sm:p-3">
        <Prix mode={a.mode} prix={a.prix} />
        <Titre className="line-clamp-2 leading-snug font-bold">
          <a href={`/annonces/${a.id}`} className="outline-none after:absolute after:inset-0 after:content-['']">{a.titre}</a>
        </Titre>
        <p className="truncate text-sm text-muted-foreground">{`${a.niveau} · ${a.etat}`}</p>
        <p className="mt-auto flex min-w-0 items-center gap-1 pt-0.5 text-sm text-muted-foreground sm:pt-1">
          <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{lieu}</span>
        </p>
        {/* sur téléphone, la date apporte peu et coûte une ligne par carte */}
        <p className="text-xs text-muted-foreground max-sm:hidden">{quand(a.cree_le)}</p>
      </div>
      {!a.mien && <BoutonFavori id={a.id} titre={a.titre} favori={a.favori} connecte={connecte} retour={retour} />}
    </article>
  );
}

export function GrilleAnnonces({ annonces, retour, connecte, className, nouveaux = [], balise }: {
  annonces: Carte[]; retour: string; connecte: boolean; className?: string; nouveaux?: number[]; balise?: 'h2' | 'h3';
}) {
  return (
    <div className={cn('grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4', className)}>
      {annonces.map((a) => <CarteAnnonce key={a.id} a={a} retour={retour} connecte={connecte} nouveau={nouveaux.includes(a.id)} balise={balise} />)}
    </div>
  );
}
