import { useEffect } from 'react';
import { BellRing, Gift, Handshake, Heart, MessageCircle, School, Search, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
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
    return qs ? `/?${qs}` : '/';
  };
  const retour = lien({ page: p.page });
  const situe = Boolean(moi?.situe);
  const nbFiltres = Number(p.type !== 'tout') + Number(Boolean(p.niveau)) + p.etats.length + Number(Boolean(p.prixMax));
  const pages = Math.ceil(total / PAR_PAGE);
  const accueil = p.page === 1 && !p.q && !p.cat && !p.favoris && !p.etab && !p.alerte && nbFiltres === 0;
  // sans le bandeau (h1 « Une seconde rentrée »), le nombre d'annonces est le titre de la page
  const Titre = accueil ? 'h2' : 'h1';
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
    <form id="recherche" action="/" method="get" role="search" className="flex flex-col gap-3 sm:flex-row sm:items-end">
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
      {situe && (
        <div className="flex items-center gap-3 sm:w-44 sm:flex-col sm:items-stretch sm:gap-2">
          <label htmlFor="c-rayon" className="font-bold">{`Autour de ${moi!.ville}`}</label>
          <NativeSelect id="c-rayon" name="rayon" defaultValue={p.rayon} className="h-11 sm:h-12">
            {[['5', 'À 5 km'], ['10', 'À 10 km'], ['25', 'À 25 km'], ['tout', 'Partout']].map(([v, t]) => <NativeSelectOption key={v} value={v}>{t}</NativeSelectOption>)}
          </NativeSelect>
        </div>
      )}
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
      {accueil ? (
        <section className="papier-regle overflow-hidden rounded-2xl border py-5 pr-4 pl-14 sm:py-12 sm:pr-10 sm:pl-24">
          <h1 className="font-manuscrit text-2xl leading-tight text-primary sm:text-5xl">Une seconde rentrée</h1>
          {/* sur téléphone, un membre connaît déjà le site : les annonces d'abord */}
          <p className={cn('mt-2 mb-4 max-w-xl sm:mt-3 sm:mb-6 sm:text-lg', moi && 'max-sm:hidden')}>
            Les familles <span className="surligne px-0.5">donnent</span> ou revendent leurs fournitures scolaires près de chez vous.
          </p>
          {barre}
        </section>
      ) : (
        <section className="rounded-2xl border bg-card p-4 sm:p-5" aria-label="Recherche">{barre}</section>
      )}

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
        <Titre className="text-xl font-bold md:mr-auto">{`${prefixe}${pluriel(total, 'annonce')}`}</Titre>
        <div className="-mx-4 overflow-x-auto px-4 pb-1 md:mx-0 md:overflow-visible md:px-0 md:pb-0">
          <ul aria-label="Raccourcis" className="flex w-max items-center gap-2 md:w-auto md:flex-wrap">
            <li className="md:hidden">
              {/* autoComplete : après Retour, le navigateur ne rouvre pas le panneau sur les résultats */}
              <input type="checkbox" id="c-voir-filtres" className="peer sr-only" aria-controls="filtres" autoComplete="off" />
              <label htmlFor="c-voir-filtres" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'cursor-pointer peer-focus-visible:ring-[3px] peer-focus-visible:ring-ring', nbFiltres > 0 && 'border-primary bg-primary/10')}>
                <SlidersHorizontal aria-hidden="true" />{`Filtres${nbFiltres ? ` (${nbFiltres})` : ''}`}
              </label>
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
            <li><BoutonAlerte proposition={creerAlerte} connecte={Boolean(moi)} retour={retour} /></li>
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

      <div className="flex flex-col gap-6 md:flex-row md:items-start">
        {/* Sur téléphone, la case « Filtres » ouvre ce panneau par le bas (CSS seul, voir styles.css : marche sans JavaScript) ;
            toujours visible sur ordinateur. */}
        <label htmlFor="c-voir-filtres" aria-hidden="true" className="fond-filtres" />
        <div className="md:sticky md:top-20 md:w-64 md:shrink-0 md:rounded-2xl md:border md:bg-card">
          <div id="filtres" aria-label="Filtres" role="group" tabIndex={-1} className="hidden flex-col gap-5 p-4 outline-none md:flex">
            <div className="-mb-2 flex items-center justify-between md:hidden">
              <p className="text-lg font-bold">Filtres</p>
              <label htmlFor="c-voir-filtres" className="grid size-11 cursor-pointer place-items-center rounded-lg hover:bg-accent">
                <X className="size-5" aria-hidden="true" /><span className="sr-only">Fermer les filtres</span>
              </label>
            </div>
            <Selecteur label="Trier par" name="tri" form="recherche" defaultValue={p.tri}
              options={[['recent', 'Les plus récentes'], ['prix', 'Prix croissant'], ...(situe ? [['proche', 'Les plus proches'] as const] : [])]} />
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
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" form="recherche" className="max-md:w-full md:hidden">Voir les annonces</Button>
              <Button type="submit" form="recherche" variant="outline" className="max-md:hidden">Appliquer</Button>
              <a href="/" className="inline-flex min-h-11 items-center font-bold text-bleu underline-offset-4 hover:underline">Effacer les filtres</a>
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
            <GrilleAnnonces annonces={annonces} retour={retour} connecte={Boolean(moi)} nouveaux={nouveaux} balise={accueil ? 'h3' : 'h2'} className="md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3" />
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
                <a href="/" className={buttonVariants({ variant: 'outline' })}>Effacer les filtres</a>
              </EmptyContent>
            </Empty>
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

      {accueil && !moi && <CommentCaMarche />}
    </Page>
  );
}

function CommentCaMarche() {
  const etapes = [
    { Icone: Gift, titre: 'Déposez en deux minutes', texte: 'Une photo, le niveau, un lieu de remise : l’annonce est en ligne. À donner, ou à petit prix.' },
    { Icone: MessageCircle, titre: 'Discutez sur le site', texte: 'Pas besoin de donner votre numéro : la messagerie suffit pour vous organiser.' },
    { Icone: Handshake, titre: 'Remise en main propre', texte: 'À la sortie de l’école ou dans un lieu public. Ne payez jamais à l’avance.' },
  ];
  return (
    <section aria-labelledby="comment" className="mt-6 flex flex-col gap-5 rounded-2xl border bg-card p-5 sm:p-8">
      <h2 id="comment" className="font-manuscrit text-2xl text-primary">Comment ça marche</h2>
      <ol className="grid gap-5 md:grid-cols-3">
        {etapes.map(({ Icone, titre, texte }, i) => (
          <li key={titre} className="flex gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-surligneur text-foreground"><Icone className="size-6" aria-hidden="true" /></span>
            <div>
              <h3 className="font-bold">{`${i + 1}. ${titre}`}</h3>
              <p className="text-muted-foreground">{texte}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center">
        <p className="flex flex-1 items-start gap-2 text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
          Réservé aux adultes : un parent publie pour ses enfants. Seuls les membres connectés voient le lieu de remise.
        </p>
        <Button asChild size="lg"><a href="/compte?inscription=1">Créer un compte</a></Button>
      </div>
    </section>
  );
}
