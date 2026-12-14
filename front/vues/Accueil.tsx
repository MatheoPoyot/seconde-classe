import { Ban, Gift, Handshake, HandCoins, MessageCircle, Search, ShieldCheck, Truck } from 'lucide-react';
import { CATEGORIES } from '../../commun.js';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Page } from '../composants/Cadre';
import { GrilleAnnonces } from '../composants/CarteAnnonce';
import { IconeCategorie } from '../composants/IconeCategorie';
import { Info } from '../composants/Info';
import type { Carte, Info as InfoT, Moi } from '../types';

// La page d'accueil. Sur téléphone, on vient voir ce qu'il y a près de chez soi : la recherche, les catégories
// et les annonces d'abord ; le fonctionnement et les règles ensuite, pour les visiteurs seulement.
export function Accueil({ annonces, info, moi }: { annonces: Carte[]; info?: InfoT; moi: Moi | null }) {
  return (
    <Page className="gap-6 sm:gap-8">
      <Info info={info} />
      <section className="papier-regle overflow-hidden rounded-2xl border py-4 pr-4 pl-14 sm:py-12 sm:pr-10 sm:pl-24">
        <h1 className="font-manuscrit text-2xl leading-tight text-primary sm:text-5xl">Une seconde rentrée</h1>
        <p className={cn('mt-1 mb-3 max-w-xl sm:mt-3 sm:mb-6 sm:text-lg', moi && 'max-sm:sr-only')}>
          Les familles <span className="surligne px-0.5">donnent</span> ou revendent leurs fournitures scolaires près de chez vous.
        </p>
        <form action="/annonces" method="get" role="search" className="flex max-w-2xl gap-2">
          <label htmlFor="a-q" className="sr-only">Que cherchez-vous ?</label>
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input id="a-q" type="search" name="q" maxLength={100} placeholder="Calculatrice, manuel de 5e…" enterKeyHint="search" className="h-12 pl-10 text-lg" />
          </div>
          <Button type="submit" size="lg" className="h-12 max-sm:hidden">Chercher</Button>
        </form>
      </section>

      {/* sur téléphone, toutes les catégories d'un coup d'œil, en tuiles ; en ligne sur grand écran */}
      <nav aria-label="Catégories">
        <ul className="grid grid-cols-4 gap-2 sm:flex sm:flex-wrap">
          {[{ id: '', nom: 'Tout voir' }, ...CATEGORIES].map((c) => (
            <li key={c.id}>
              <a href={c.id ? `/annonces?cat=${c.id}` : '/annonces'}
                className="flex h-full min-h-11 flex-col items-center justify-center gap-1 rounded-xl border border-input bg-card px-1 py-2 text-center text-xs leading-tight font-bold transition-colors hover:bg-accent sm:h-11 sm:flex-row sm:gap-2 sm:rounded-full sm:px-4 sm:py-0 sm:text-base sm:whitespace-nowrap">
                <IconeCategorie id={c.id} className="size-6 text-primary sm:size-5 sm:text-current" />{c.nom}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      {annonces.length > 0 && (
        <section aria-labelledby="dernieres" className="flex flex-col gap-3 sm:gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 id="dernieres" className="text-xl font-bold">Dernières annonces</h2>
            <a href="/annonces" className="inline-flex min-h-11 items-center font-bold text-bleu underline-offset-4 hover:underline">Tout voir</a>
          </div>
          <GrilleAnnonces annonces={annonces} retour="/" connecte={Boolean(moi)} balise="h3" className="md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3" />
          <a href="/annonces" className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'sm:hidden')}>Voir toutes les annonces</a>
        </section>
      )}

      {/* un membre connaît déjà le fonctionnement : il ne garde que ses annonces */}
      {!moi && <CommentCaMarche moi={moi} />}
      {!moi && <ASavoir />}
    </Page>
  );
}

function CommentCaMarche({ moi }: { moi: Moi | null }) {
  const etapes = [
    { Icone: Gift, titre: 'Déposez en deux minutes', texte: 'Une photo, le niveau, un lieu de remise : l’annonce est en ligne. À donner, ou à petit prix.' },
    { Icone: MessageCircle, titre: 'Discutez sur le site', texte: 'Pas besoin de donner votre numéro : la messagerie suffit pour vous organiser.' },
    { Icone: Handshake, titre: 'Remise en main propre', texte: 'À la sortie de l’école ou dans un lieu public. Ne payez jamais à l’avance.' },
  ];
  return (
    <section aria-labelledby="comment" className="flex flex-col gap-4 rounded-2xl border bg-card p-4 sm:gap-5 sm:p-8">
      <h2 id="comment" className="font-manuscrit text-2xl text-primary">Comment ça marche</h2>
      <ol className="grid gap-4 md:grid-cols-3 md:gap-5">
        {etapes.map(({ Icone, titre, texte }, i) => (
          <li key={titre} className="flex gap-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surligneur text-foreground sm:size-12"><Icone className="size-5 sm:size-6" aria-hidden="true" /></span>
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
        {moi
          ? <Button asChild size="lg"><a href="/donner"><Gift aria-hidden="true" />Donner une fourniture</a></Button>
          : <Button asChild size="lg"><a href="/compte?inscription=1">Créer un compte</a></Button>}
      </div>
    </section>
  );
}

// Les règles qui comptent avant de se lancer, reprises des conditions d'utilisation (n'y ajouter que ce qu'elles disent).
function ASavoir() {
  const points = [
    { Icone: HandCoins, titre: 'Gratuit, sans commission', texte: 'Le site ne vend rien et ne prend aucune commission, ni sur les dons ni sur les ventes.' },
    { Icone: Truck, titre: 'Ni livraison ni paiement en ligne', texte: 'Le site ne gère ni paiement ni livraison : l’objet se remet en main propre, dans un lieu public, et se paie à la remise.' },
    { Icone: ShieldCheck, titre: 'Entre adultes', texte: 'Le site est réservé aux adultes : un parent publie pour ses enfants. Une personne, un compte.' },
    { Icone: Ban, titre: 'Fournitures scolaires seulement', texte: 'Pas de contrefaçon : ni manuel photocopié, ni logiciel piraté. Une annonce douteuse ? Signalez-la depuis sa page.' },
  ];
  return (
    <section aria-labelledby="a-savoir" className="flex flex-col gap-5">
      <h2 id="a-savoir" className="font-manuscrit text-2xl text-primary">À savoir</h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {points.map(({ Icone, titre, texte }) => (
          <li key={titre} className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 sm:flex sm:flex-col sm:gap-2 sm:rounded-2xl sm:border sm:bg-card sm:p-5">
            <Icone className="mt-0.5 size-5 text-primary sm:mt-0 sm:size-6" aria-hidden="true" />
            <h3 className="font-bold">{titre}</h3>
            <p className="col-start-2 text-muted-foreground">{texte}</p>
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground">
        Le détail est dans les <a href="/conditions" className="font-bold text-bleu underline underline-offset-4">conditions d’utilisation</a> et
        la <a href="/confidentialite" className="font-bold text-bleu underline underline-offset-4">politique de confidentialité</a>.
      </p>
    </section>
  );
}
