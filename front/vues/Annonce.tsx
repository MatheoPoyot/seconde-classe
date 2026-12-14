import { ArrowLeft, Expand, Flag, MapPin, MessageCircle, Pencil, School, Send, ShieldCheck, Star } from 'lucide-react';
import { article, CATEGORIES, MOTIFS, urlPhoto } from '../../commun.js';
import { Badge } from '@/components/ui/badge';
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Page } from '../composants/Cadre';
import { distance, GrilleAnnonces } from '../composants/CarteAnnonce';
import { Champ, Selecteur } from '../composants/Champ';
import { IconeCategorie } from '../composants/IconeCategorie';
import { Info } from '../composants/Info';
import { BoutonAlerte, type Proposition } from '../composants/BoutonAlerte';
import { BoutonFavori } from '../composants/BoutonFavori';
import { Prix } from '../composants/Prix';
import { Repli } from '../composants/Repli';
import { useQuand } from '../horloge';
import type { Carte, Info as InfoT, Moi } from '../types';

type Detail = Carte & {
  description: string;
  vendeur_prenom: string;
  vendeur_depuis: number;
  vendeur_note: string | null;
  vendeur_avis: number;
  conv_id: number | null;
  cachee: boolean; // masquée par la modération (seuls le vendeur et les modérateurs la voient)
  // seulement pour les membres connectés
  remise?: string;
  uai?: string | null;
  etab_nom?: string | null;
  etab_commune?: string | null;
};

export function Annonce({ a, similaires, info, moi, semblables }: { a: Detail; similaires: Carte[]; info?: InfoT; moi: Moi | null; semblables: Proposition | null }) {
  const quand = useQuand();
  const terminee = a.statut === 'terminee';
  const categorie = CATEGORIES.find((c) => c.id === a.categorie);
  const note = a.vendeur_avis ? `${Number(a.vendeur_note).toLocaleString('fr-FR')} sur 5 · ${a.vendeur_avis} avis` : 'Pas encore d’avis';
  const connexion = `/compte?suite=${encodeURIComponent(`/annonces/${a.id}`)}`;

  const contact = a.conv_id ? (
    <Button asChild size="lg" className="w-full max-md:order-last max-md:min-w-0 max-md:flex-[1_1_10rem]"><a href={`/messages/${a.conv_id}`}><MessageCircle aria-hidden="true" />{`Voir la conversation avec ${a.vendeur_prenom}`}</a></Button>
  ) : !moi ? (
    <Button asChild size="lg" className="w-full max-md:order-last max-md:min-w-0 max-md:flex-[1_1_10rem]"><a href={connexion}><MessageCircle aria-hidden="true" />{`Contacter ${a.vendeur_prenom}`}</a></Button>
  ) : (
    <Repli variante="default" className="max-md:order-last max-md:min-w-0 max-md:flex-[1_1_10rem]" titre={`Écrire à ${a.vendeur_prenom}`} description="Convenez d’un lieu public et d’un moment pour la remise."
      declencheur={<><MessageCircle aria-hidden="true" />{`Contacter ${a.vendeur_prenom}`}</>}>
      <form method="post" action={`/annonces/${a.id}/contacter`} className="flex flex-col gap-4">
        <Champ label="Votre message" name="texte" multiligne rows={4} maxLength={2000} defaultValue="Bonjour, cet objet est-il toujours disponible ?" />
        <Button type="submit"><Send aria-hidden="true" />Envoyer</Button>
      </form>
    </Repli>
  );

  return (
    <Page className="gap-5 max-sm:gap-4">
      {/* sur téléphone : une flèche qui revient aux résultats tels qu'on les a laissés (recherche, filtres, défilement) */}
      <a href={categorie ? `/annonces?cat=${categorie.id}` : '/annonces'}
        onClick={(e) => { if (history.state?.interne) { e.preventDefault(); history.back(); } }}
        className="-my-2 inline-flex min-h-11 w-fit items-center gap-2 font-bold text-bleu sm:hidden">
        <ArrowLeft className="size-5" aria-hidden="true" />Retour aux annonces
      </a>
      <Breadcrumb className="max-sm:hidden">
        <BreadcrumbList className="text-base">
          <BreadcrumbItem><BreadcrumbLink href="/annonces" className="inline-flex min-h-11 items-center">Annonces</BreadcrumbLink></BreadcrumbItem>
          <BreadcrumbSeparator />
          {categorie && (
            <>
              <BreadcrumbItem><BreadcrumbLink href={`/annonces?cat=${categorie.id}`} className="inline-flex min-h-11 items-center">{categorie.nom}</BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator className="hidden sm:block" />
            </>
          )}
          <BreadcrumbItem className="hidden min-w-0 sm:inline-flex"><BreadcrumbPage className="truncate">{a.titre}</BreadcrumbPage></BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <Info info={info} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] lg:gap-8">
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border bg-muted max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0">
          {a.photo_v ? (
            // la photo en grand, avec le zoom du navigateur
            <a href={urlPhoto(a)} target="_blank" className="group block size-full">
              <img src={urlPhoto(a)} alt={a.titre} width={1600} height={1200} className="size-full object-contain" />
              <span className="absolute right-2 bottom-2 inline-flex items-center gap-1.5 rounded-full bg-background/90 px-3 py-1.5 text-sm font-bold shadow-sm group-hover:bg-background">
                <Expand className="size-4" aria-hidden="true" />Agrandir<span className="sr-only"> la photo (nouvel onglet)</span>
              </span>
            </a>
          ) : (
            <div className="papier-regle flex size-full items-center justify-center text-muted-foreground/60">
              <IconeCategorie id={a.categorie} className="size-32" strokeWidth={1} />
            </div>
          )}
        </div>

        <section aria-labelledby="titre-annonce" className="flex flex-col gap-3 self-start rounded-2xl border bg-card p-4 sm:gap-4 sm:p-5">
          {a.cachee && <Info info={['Cette annonce est masquée par la modération : les autres membres ne la voient plus.', 'erreur']} />}
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">{a.niveau}</Badge>
            <Badge variant="outline">{a.etat}</Badge>
            {a.statut === 'reservee' && <Badge>Réservé</Badge>}
            {terminee && <Badge>{a.mode === 'don' ? 'Donné' : 'Vendu'}</Badge>}
          </div>
          <h1 id="titre-annonce" className="text-2xl leading-tight font-bold">{a.titre}</h1>
          {/* sur téléphone, la barre d'actions montre déjà le prix */}
          <Prix mode={a.mode} prix={a.prix} grand className={a.mien || (!terminee && !a.cachee) ? 'max-md:hidden' : undefined} />
          <p className="flex items-start gap-1.5 text-muted-foreground">
            <MapPin className="mt-1 size-4 shrink-0" aria-hidden="true" />
            {[a.ville, distance(a.km), quand(a.cree_le)].filter(Boolean).join(' · ')}
          </p>
          {moi && a.etab_nom && (
            <p className="flex items-start gap-1.5">
              <School className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{`Pour les familles ${article(a.etab_nom)}`}<a href={`/etablissements/${a.uai}`} className="font-bold text-bleu underline-offset-4 hover:underline">{a.etab_nom}</a>{` (${a.etab_commune})`}</span>
            </p>
          )}
          {!a.mien && (
            // sur téléphone, la personne à qui l'on va écrire, juste au-dessus du bouton (le détail est plus bas)
            <a href="#vendeur" className="flex items-center gap-2 border-t pt-3 md:hidden">
              <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{a.vendeur_prenom.slice(0, 1).toUpperCase()}</span>
              <span className="font-bold">{a.vendeur_prenom}</span>
              <span className="truncate text-sm text-muted-foreground">{note}</span>
            </a>
          )}
          {(a.mien || (!terminee && !a.cachee)) && (
            // sur téléphone, les actions prennent la place des onglets, à portée du pouce ; avec un grand texte, « Contacter » passe sur sa ligne
            <div data-barre-actions className="flex flex-col gap-3 pt-1 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-40 max-md:pb-[calc(0.625rem+env(safe-area-inset-bottom))] max-md:flex-row max-md:flex-wrap max-md:items-center max-md:justify-between max-md:border-t max-md:bg-card/95 max-md:px-4 max-md:py-2.5 max-md:backdrop-blur">
              <Prix mode={a.mode} prix={a.prix} className="shrink-0 md:hidden" />
              {a.mien ? (
                <Button asChild size="lg" className="w-full max-md:flex-1"><a href={`/donner?modifier=${a.id}`}><Pencil aria-hidden="true" />Modifier l’annonce</a></Button>
              ) : (
                <>
                  {contact}
                  <BoutonFavori id={a.id} titre={a.titre} favori={a.favori} connecte={Boolean(moi)} retour={`/annonces/${a.id}`} large />
                </>
              )}
            </div>
          )}
        </section>

        <div className="flex flex-col gap-6">
          <section aria-labelledby="description" className="flex flex-col gap-2">
            <h2 id="description" className="text-xl font-bold">Description</h2>
            <p className="whitespace-pre-line">{a.description}</p>
          </section>
          <section aria-labelledby="remise" className="flex flex-col gap-2 max-md:order-first">
            <h2 id="remise" className="text-xl font-bold">Remise</h2>
            {moi ? (
              <p className="flex items-start gap-1.5 whitespace-pre-line"><MapPin className="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />{a.remise}</p>
            ) : (
              <p><a href={connexion} className="font-bold text-bleu underline-offset-4 hover:underline">Connectez-vous</a> pour voir le lieu de remise.</p>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-4" aria-label="Le vendeur et la sécurité">
          <div id="vendeur" className="flex scroll-mt-20 items-center gap-3 rounded-2xl border bg-card p-4">
            <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
              {a.vendeur_prenom.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <h2 className="font-bold">{a.vendeur_prenom}</h2>
              <p className="flex items-center gap-1 text-sm text-muted-foreground">
                {a.vendeur_avis > 0 && <Star className="size-4 fill-surligneur text-foreground" aria-hidden="true" />}
                {`${note} · membre depuis ${a.vendeur_depuis}`}
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-2 rounded-2xl border border-primary/25 bg-primary/5 p-4">
            <h2 className="flex items-center gap-2 font-bold text-primary"><ShieldCheck className="size-5" aria-hidden="true" />Pour une remise en toute sécurité</h2>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
              <li>Retrouvez-vous dans un lieu public, comme la sortie de l’école.</li>
              <li>Ne donnez ni votre adresse ni votre numéro de téléphone.</li>
              <li>Ne payez jamais à l’avance.</li>
            </ul>
          </div>
          {!a.mien && !a.cachee && (moi ? (
            <Repli variante="ghost" titre="Signaler cette annonce" description="Nous vérifions chaque signalement."
              declencheur={<><Flag aria-hidden="true" />Signaler cette annonce</>}>
              <form method="post" action={`/annonces/${a.id}/signaler`} className="flex flex-col gap-4">
                <Selecteur label="Motif" name="motif" options={MOTIFS as [string, string][]} />
                <Champ label="Précisions (facultatif)" name="texte" id="c-texte-signalement" multiligne rows={3} maxLength={1000} />
                <Button type="submit" variant="destructive">Envoyer le signalement</Button>
              </form>
            </Repli>
          ) : (
            <Button asChild variant="ghost" className="w-full"><a href={`/annonces/${a.id}/signaler`}><Flag aria-hidden="true" />Signaler cette annonce</a></Button>
          ))}
        </aside>
      </div>

      {(similaires.length > 0 || semblables) && (
        <section aria-labelledby="similaires" className="flex flex-col gap-4 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="similaires" className="text-xl font-bold">Dans la même catégorie</h2>
            {semblables && <BoutonAlerte proposition={semblables} connecte={Boolean(moi)} retour={`/annonces/${a.id}`} libelle="Me prévenir des annonces semblables" />}
          </div>
          {similaires.length > 0
            ? <GrilleAnnonces annonces={similaires} retour={`/annonces/${a.id}`} connecte={Boolean(moi)} />
            : <p className="text-muted-foreground">Pas d’autre annonce de ce type pour l’instant.</p>}
        </section>
      )}
    </Page>
  );
}
