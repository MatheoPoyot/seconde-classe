import { useEffect } from 'react';
import { BellRing, Heart, School, Search, SlidersHorizontal, X } from 'lucide-react';
import { CATEGORIES, ETATS, NIVEAUX, PAR_PAGE, pluriel, versRecherche } from '../../commun.js';
import { Button, buttonVariants } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { cn } from '@/lib/utils';
import { Page } from '../composants/Cadre';
import { GrilleAnnonces } from '../composants/CarteAnnonce';
import { Champ, Coche, Selecteur } from '../composants/Champ';
import { IconeCategorie } from '../composants/IconeCategorie';
import { BoutonAlerte, type Proposition } from '../composants/BoutonAlerte';
import { Info } from '../composants/Info';
import { useCompteurs } from '../compteurs';
import type { Carte, Info as InfoT, Moi, Recherche } from '../types';

type Props = {
  p: Recherche; annonces: Carte[]; total: number; info?: InfoT; nomEtab: string | null; moi: Moi | null;
  nouveaux: number[]; alerte: { id: number; texte: string; modifiee: boolean } | null; creerAlerte: Proposition;
};

export function Chercher({ p, annonces, total, info, nomEtab, moi, nouveaux, alerte, creerAlerte }: Props) {
  const compteurs = useCompteurs();
  const lien = (changements: Partial<Recherche>) => {
    const qs = versRecherche({ ...p, page: 1, ...changements });
    return qs ? `/annonces?${qs}` : '/annonces';
  };
  const retour = lien({ page: p.page });
  const situe = Boolean(moi?.situe);
  const nbFiltres = Number(p.type !== 'tout') + Number(Boolean(p.niveau)) + p.etats.length + Number(Boolean(p.prixMax));
  const pages = Math.ceil(total / PAR_PAGE);
  const prefixe = `${p.favoris ? 'Favoris : ' : ''}${p.etab === 'mes' ? 'Mes établissements : ' : nomEtab ? `${nomEtab} : ` : ''}`;

  // Les filtres s'appliquent dès qu'on les change (évènement « change » natif : pas à chaque touche).
  // Sur téléphone, dans le panneau des filtres, on choisit d'abord, puis « Voir les annonces ».
  useEffect(() => {
    const telephone = matchMedia('(max-width: 47.99rem)');
    const appliquer = (e: Event) => {
      const champ = e.target as HTMLInputElement;
      if (champ.closest('#filtres') && telephone.matches) return;
      if (champ.form?.id === 'recherche' && champ.type !== 'search') champ.form.requestSubmit();
    };
    const voir = () => document.getElementById('c-voir-filtres') as HTMLInputElement | null;
    // le panneau ouvert reçoit le focus : au clavier ou au lecteur d'écran, on n'a pas à traverser la page cachée derrière
    const ouvrir = (e: Event) => {
      if (e.target === voir() && voir()!.checked) document.getElementById('filtres')?.focus();
    };
    const fermer = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && voir()?.checked) { voir()!.checked = false; voir()!.focus(); }
    };
    // … et il se referme quand le focus en sort, plutôt que de le laisser sous le voile
    const sortir = (e: FocusEvent) => {
      const vers = e.relatedTarget as Element | null;
      if (voir()?.checked && vers && (e.target as Element).closest('#filtres') && !vers.closest('#filtres')) voir()!.checked = false;
    };
    document.addEventListener('change', appliquer);
    document.addEventListener('change', ouvrir);
    document.addEventListener('keydown', fermer);
    document.addEventListener('focusout', sortir);
    return () => {
      document.removeEventListener('change', appliquer);
      document.removeEventListener('change', ouvrir);
      document.removeEventListener('keydown', fermer);
      document.removeEventListener('focusout', sortir);
    };
  }, []);

  const barre = (
    <form id="recherche" action="/annonces" method="get" role="search" className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex flex-1 flex-col gap-2">
        <label htmlFor="c-q" className="font-bold max-sm:sr-only">Que cherchez-vous ?</label>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground max-sm:hidden" aria-hidden="true" />
          <Input id="c-q" type="search" name="q" maxLength={100} defaultValue={p.q} placeholder="Calculatrice, manuel de 5e…" enterKeyHint="search"
            className="h-12 pr-12 text-lg sm:pr-3 sm:pl-10" />
          {/* sur téléphone, la loupe dans le champ remplace le grand bouton */}
          <Button type="submit" variant="ghost" size="icon" aria-label="Chercher" className="absolute top-1/2 right-0.5 -translate-y-1/2 sm:hidden">
            <Search className="size-5" aria-hidden="true" />
          </Button>
        </div>
      </div>
      {p.cat && <input type="hidden" name="cat" value={p.cat} />}
      {p.favoris && <input type="hidden" name="favoris" value="1" />}
      {p.etab && <input type="hidden" name="etab" value={p.etab} />}
      {p.alerte && <input type="hidden" name="alerte" value={p.alerte} />}
      <Button type="submit" size="lg" className="max-sm:hidden"><Search aria-hidden="true" />Chercher</Button>
    </form>
  );

  // Les filtres actifs, chacun en puce qui le retire.
  const actifs: [string, Partial<Recherche>][] = [
    ...(p.q ? [[`« ${p.q} »`, { q: '' }] as [string, Partial<Recherche>]] : []),
    ...(p.type !== 'tout' ? [[p.type === 'don' ? 'À donner' : 'En vente', { type: 'tout' }] as [string, Partial<Recherche>]] : []),
    ...(p.niveau ? [[p.niveau, { niveau: '' }] as [string, Partial<Recherche>]] : []),
    ...p.etats.map((e) => [e, { etats: p.etats.filter((x) => x !== e) }] as [string, Partial<Recherche>]),
    ...(p.prixMax ? [[`${p.prixMax} € maximum`, { prixMax: '' }] as [string, Partial<Recherche>]] : []),
    ...(p.rayon !== 'tout' && situe ? [[`À ${p.rayon} km`, { rayon: 'tout' }] as [string, Partial<Recherche>]] : []),
  ];

  return (
    <Page className="gap-5">
      {/* sur téléphone, la recherche reste sous l'en-tête pendant qu'on fait défiler les annonces */}
      <section aria-label="Recherche"
        className="rounded-2xl border bg-card p-4 sm:p-5 max-md:sticky max-md:top-14 max-md:z-30 max-md:-mx-4 max-md:-mt-4 max-md:rounded-none max-md:border-0 max-md:border-b max-md:bg-background/95 max-md:px-4 max-md:py-2 max-md:backdrop-blur">
        {barre}
      </section>

      <nav aria-label="Catégories" className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
          {[{ id: '', nom: 'Tout' }, ...CATEGORIES].map((c) => (
            <li key={c.id}>
              <a
                href={lien({ cat: c.id })}
                aria-current={p.cat === c.id ? 'true' : undefined}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-input bg-card px-4 font-bold whitespace-nowrap transition-colors hover:bg-accent aria-[current=true]:border-primary aria-[current=true]:bg-primary aria-[current=true]:text-primary-foreground"
              >
                <IconeCategorie id={c.id} className="size-5" />
                {c.nom}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <h1 className="text-xl font-bold md:mr-auto">{`${prefixe}${pluriel(total, 'annonce')}`}</h1>
        {/* une seule rangée d'outils, qui défile sur téléphone : filtres, tri (appliqué aussitôt), raccourcis */}
        <div className="-mx-4 overflow-x-auto px-4 pb-1 md:mx-0 md:overflow-visible md:px-0 md:pb-0">
          <ul aria-label="Outils de recherche" className="flex w-max items-center gap-2 md:w-auto md:flex-wrap">
            <li className="md:hidden">
              {/* autoComplete : après Retour, le navigateur ne rouvre pas le panneau sur les résultats */}
              <input type="checkbox" id="c-voir-filtres" className="peer sr-only" aria-controls="filtres" autoComplete="off" />
              <label htmlFor="c-voir-filtres" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'cursor-pointer peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring', nbFiltres > 0 && 'border-primary bg-primary/10')}>
                <SlidersHorizontal aria-hidden="true" />{`Filtres${nbFiltres ? ` (${nbFiltres})` : ''}`}
              </label>
            </li>
            <li className="w-40">
              <NativeSelect name="tri" form="recherche" defaultValue={p.tri} aria-label="Trier les annonces" className="h-11 text-sm font-bold md:h-9">
                {[['recent', 'Plus récentes'], ['prix', 'Prix croissant'], ...(situe ? [['proche', 'Plus proches']] : [])].map(([v, t]) => <NativeSelectOption key={v} value={v}>{t}</NativeSelectOption>)}
              </NativeSelect>
            </li>
            {moi && moi.nb_etablissements > 0 && (
              <li>
                <a href={lien({ etab: p.etab === 'mes' ? '' : 'mes' })} aria-current={p.etab === 'mes' ? 'true' : undefined}
                  className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'aria-[current=true]:border-primary aria-[current=true]:bg-primary/10')}>
                  <School aria-hidden="true" />Mes établissements
                </a>
              </li>
            )}
            <li>
              <a href={lien({ favoris: !p.favoris })} aria-current={p.favoris ? 'true' : undefined}
                className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'aria-[current=true]:border-primary aria-[current=true]:bg-primary/10')}>
                <Heart aria-hidden="true" />{moi ? `Mes favoris (${compteurs.favoris})` : 'Mes favoris'}
              </a>
            </li>
            {/* sur téléphone, l'alerte est proposée après les annonces, quand on a parcouru la liste */}
            <li className="max-md:hidden"><BoutonAlerte proposition={creerAlerte} connecte={Boolean(moi)} retour={retour} /></li>
          </ul>
        </div>
      </div>

      <Info info={info} />
      {alerte && (
        <section aria-label="Alerte ouverte" className="flex flex-col gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 sm:flex-row sm:items-center">
          <BellRing className="size-5 shrink-0 text-primary" aria-hidden="true" />
          <div className="flex-1">
            <p className="font-bold">{`Alerte : ${alerte.texte}`}</p>
            <p className="text-sm text-muted-foreground">
              {nouveaux.length
                ? `${nouveaux.length} nouvelle${nouveaux.length > 1 ? 's' : ''} annonce${nouveaux.length > 1 ? 's' : ''} depuis votre dernière visite, marquée${nouveaux.length > 1 ? 's' : ''} « Nouveau ».`
                : 'Rien de nouveau depuis votre dernière visite.'}
              {alerte.modifiee && ' Vous avez changé la recherche : vous pouvez enregistrer ces critères dans l’alerte.'}
            </p>
          </div>
          {alerte.modifiee && (
            <form method="post" action={`/alertes/${alerte.id}/criteres`}>
              <input type="hidden" name="recherche" value={creerAlerte.recherche} />
              <Button type="submit" size="sm">Enregistrer ces critères</Button>
            </form>
          )}
          <a href={`/alertes#alerte-${alerte.id}`} className={buttonVariants({ variant: 'ghost', size: 'sm' })}>Mes alertes</a>
        </section>
      )}

      <div className="flex flex-col md:flex-row md:items-start md:gap-6">
        {/* Sur téléphone, la case « Filtres » ouvre ce panneau par le bas (CSS seul, voir styles.css : marche sans JavaScript) ;
            toujours visible sur ordinateur. */}
        <label htmlFor="c-voir-filtres" aria-hidden="true" className="fond-filtres" />
        <div className="md:sticky md:top-20 md:w-64 md:shrink-0 md:rounded-2xl md:border md:bg-card">
          <div id="filtres" aria-label="Filtres" role="group" tabIndex={-1} className="hidden flex-col gap-5 p-4 outline-none max-md:pb-0 md:flex">
            {/* sur téléphone, le titre et la croix restent en haut du panneau, le bouton de validation en bas */}
            <div className="flex items-center justify-between md:hidden max-md:sticky max-md:top-0 max-md:z-10 max-md:-mx-4 max-md:-mt-4 max-md:-mb-1 max-md:border-b max-md:bg-card max-md:py-1 max-md:pr-2 max-md:pl-4">
              <p className="text-lg font-bold">Filtres</p>
              <label htmlFor="c-voir-filtres" className="grid size-11 cursor-pointer place-items-center rounded-lg hover:bg-accent">
                <X className="size-5" aria-hidden="true" /><span className="sr-only">Fermer les filtres</span>
              </label>
            </div>
            {situe && (
              <Selecteur label={`Autour de ${moi!.ville}`} name="rayon" id="c-rayon" form="recherche" defaultValue={p.rayon}
                options={[['5', 'À 5 km'], ['10', 'À 10 km'], ['25', 'À 25 km'], ['tout', 'Partout']]} />
            )}
            <fieldset className="flex flex-col">
              <legend className="mb-1 font-bold">Type d’annonce</legend>
              {[['tout', 'Toutes'], ['don', 'À donner'], ['vente', 'En vente']].map(([id, nom]) => (
                <label key={id} className="flex min-h-11 items-center gap-3">
                  <input type="radio" name="type" value={id} form="recherche" defaultChecked={p.type === id} className="size-5 accent-primary" />
                  {nom}
                </label>
              ))}
            </fieldset>
            <Selecteur label="Niveau" name="niveau" form="recherche" defaultValue={p.niveau} options={[['', 'Tous les niveaux'], ...NIVEAUX.map((n) => [n, n] as const)]} />
            <fieldset className="flex flex-col">
              <legend className="mb-1 font-bold">État</legend>
              {ETATS.map((e) => <Coche key={e} name="etat" value={e} form="recherche" defaultChecked={p.etats.includes(e)}>{e}</Coche>)}
            </fieldset>
            <Champ label="Prix maximum" name="prix_max" type="number" min={0} step="any" inputMode="decimal" form="recherche"
              aide="En euros. Les dons restent affichés." defaultValue={p.prixMax} />
            <div className="flex flex-wrap items-center gap-3 max-md:sticky max-md:bottom-0 max-md:-mx-4 max-md:flex-row-reverse max-md:flex-nowrap max-md:border-t max-md:bg-card max-md:px-4 max-md:pt-3 max-md:pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              <Button type="submit" form="recherche" className="max-md:flex-1 md:hidden">Voir les annonces</Button>
              <Button type="submit" form="recherche" variant="outline" className="max-md:hidden">Appliquer</Button>
              <a href="/annonces" className="inline-flex min-h-11 items-center font-bold text-bleu underline-offset-4 hover:underline max-md:shrink-0">Tout effacer</a>
            </div>
          </div>
        </div>

        <section aria-label="Annonces" className="flex min-w-0 flex-1 flex-col gap-4">
          {actifs.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Filtres actifs">
              {actifs.map(([texte, sans]) => (
                <li key={texte}>
                  <a href={lien(sans)} aria-label={`Retirer le filtre ${texte}`}
                    className="inline-flex h-11 items-center gap-1.5 rounded-full bg-primary/10 pr-3 pl-4 text-sm font-bold text-primary hover:bg-primary/15 md:h-9 md:pr-2 md:pl-3">
                    {texte}<X className="size-4" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          )}
          {annonces.length > 0 ? (
            <GrilleAnnonces annonces={annonces} retour={retour} connecte={Boolean(moi)} nouveaux={nouveaux} balise="h2" className="md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3" />
          ) : (
            <Empty className="rounded-2xl border border-solid bg-card py-14">
              <EmptyHeader>
                <EmptyMedia variant="icon"><Search aria-hidden="true" /></EmptyMedia>
                <EmptyTitle className="text-xl font-bold">Aucune annonce pour cette recherche</EmptyTitle>
                <EmptyDescription className="text-base">
                  Élargissez vos filtres, ou créez une alerte : vous serez prévenu dès qu’un objet correspondant sera déposé.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent className="flex-row flex-wrap justify-center">
                <BoutonAlerte proposition={creerAlerte} connecte={Boolean(moi)} retour={retour} taille="default" />
                <a href="/annonces" className={buttonVariants({ variant: 'outline' })}>Effacer les filtres</a>
              </EmptyContent>
            </Empty>
          )}
          {annonces.length > 0 && (
            <div className="flex flex-col items-start gap-3 rounded-2xl border bg-card p-4 md:hidden">
              <p>Pas encore ce qu’il vous faut ? Soyez prévenu dès qu’une annonce correspond à cette recherche.</p>
              <BoutonAlerte proposition={creerAlerte} connecte={Boolean(moi)} retour={retour} taille="default" />
            </div>
          )}
          {pages > 1 && (
            <nav aria-label="Pages" className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {p.page > 1 && <a href={lien({ page: p.page - 1 })} className={buttonVariants({ variant: 'outline' })}>Page précédente</a>}
              <span className="text-muted-foreground">{`Page ${p.page} sur ${pages}`}</span>
              {p.page < pages && <a href={lien({ page: p.page + 1 })} className={buttonVariants({ variant: 'outline' })}>Page suivante</a>}
            </nav>
          )}
        </section>
      </div>

    </Page>
  );
}

