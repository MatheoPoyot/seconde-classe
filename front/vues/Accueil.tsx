import { Ban, Gift, Handshake, HandCoins, MessageCircle, Search, ShieldCheck, Truck } from 'lucide-react';
import { CATEGORIES } from '../../commun.js';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { Page } from '../composants/Cadre';
import { GrilleAnnonces } from '../composants/CarteAnnonce';
import { IconeCategorie } from '../composants/IconeCategorie';
import { Info } from '../composants/Info';
import type { Carte, Info as InfoT, Moi } from '../types';

// La page d'accueil : chercher, comprendre comment ça marche et les règles importantes, voir les dernières annonces.
export function Accueil({ annonces, info, moi }: { annonces: Carte[]; info?: InfoT; moi: Moi | null }) {
  return (
    <Page className="gap-8">
      <Info info={info} />
      <section className="papier-regle grid items-center gap-6 overflow-hidden rounded-2xl border py-5 pr-4 pl-14 sm:py-12 sm:pr-10 sm:pl-24 md:grid-cols-[1fr_minmax(0,22rem)] lg:grid-cols-[1fr_minmax(0,28rem)]">
        <div>
          <h1 className="font-manuscrit text-2xl leading-tight text-primary sm:text-5xl">Une seconde rentrée</h1>
          <p className="mt-2 mb-4 max-w-xl sm:mt-3 sm:mb-6 sm:text-lg">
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
        </div>
        <Illustration nom="crayons" tailles={[640, 1200]} hauteur={795} sizes="(min-width: 1024px) 28rem, (min-width: 768px) 22rem, 90vw"
          className="max-md:aspect-[3/1] max-md:object-[center_35%]" prioritaire />
      </section>

      <nav aria-label="Catégories" className="-mx-4 -mt-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
          {CATEGORIES.map((c) => (
            <li key={c.id}>
              <a href={`/annonces?cat=${c.id}`} className="inline-flex h-11 items-center gap-2 rounded-full border border-input bg-card px-4 font-bold whitespace-nowrap transition-colors hover:bg-accent">
                <IconeCategorie id={c.id} className="size-5" />{c.nom}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <CommentCaMarche moi={moi} />
      <ASavoir />

      <section aria-labelledby="donner" className="grid items-center gap-5 overflow-hidden rounded-2xl border bg-card sm:grid-cols-[minmax(0,20rem)_1fr]">
        <Illustration nom="pot-a-crayons" tailles={[480, 800]} hauteur={533} sizes="(min-width: 640px) 20rem, 100vw" className="rounded-none max-sm:aspect-[5/2] sm:h-full" />
        <div className="flex flex-col items-start gap-3 px-5 pb-5 sm:py-6 sm:pr-8 sm:pl-0">
          <h2 id="donner" className="font-manuscrit text-2xl text-primary">Des fournitures qui dorment dans un placard&nbsp;?</h2>
          <p className="text-muted-foreground">Cahiers à peine entamés, calculatrice de l’an dernier, trousse en bon état : donnez-leur une seconde rentrée.</p>
          <Button asChild size="lg"><a href="/donner"><Gift aria-hidden="true" />Donner une fourniture</a></Button>
        </div>
      </section>

      {annonces.length > 0 && (
        <section aria-labelledby="dernieres" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 id="dernieres" className="text-xl font-bold">Dernières annonces</h2>
            <a href="/annonces" className="inline-flex min-h-11 items-center font-bold text-bleu underline-offset-4 hover:underline">Voir toutes les annonces</a>
          </div>
          <GrilleAnnonces annonces={annonces} retour="/" connecte={Boolean(moi)} balise="h3" className="md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3" />
        </section>
      )}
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
    <section aria-labelledby="comment" className="flex flex-col gap-5 rounded-2xl border bg-card p-5 sm:p-8">
      <div className="grid items-center gap-5 lg:grid-cols-[1fr_minmax(0,20rem)]">
        <div className="flex flex-col gap-5">
          <h2 id="comment" className="font-manuscrit text-2xl text-primary">Comment ça marche</h2>
          <ol className="grid gap-5">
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
        </div>
        <Illustration nom="trousses" tailles={[480, 800]} hauteur={678} sizes="(min-width: 1024px) 20rem, 90vw" className="max-lg:aspect-[5/2]" />
      </div>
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
          <li key={titre} className="flex flex-col gap-2 rounded-2xl border bg-card p-5">
            <Icone className="size-6 text-primary" aria-hidden="true" />
            <h3 className="font-bold">{titre}</h3>
            <p className="text-muted-foreground">{texte}</p>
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

// Photos d'ambiance (Wikimedia Commons, crédits dans les mentions légales) : décoratives, donc sans texte alternatif.
// Pas d'attribut style (la CSP le bloque) : width et height donnent les proportions, les classes les recadrent.
function Illustration({ nom, tailles, hauteur, sizes, className, prioritaire = false }: {
  nom: string; tailles: [number, number]; hauteur: number; sizes: string; className?: string; prioritaire?: boolean;
}) {
  const [petite, grande] = tailles;
  return (
    <img src={`/static/illustrations/${nom}-${grande}.webp`} srcSet={`/static/illustrations/${nom}-${petite}.webp ${petite}w, /static/illustrations/${nom}-${grande}.webp ${grande}w`}
      sizes={sizes} alt="" width={grande} height={hauteur} loading={prioritaire ? 'eager' : 'lazy'} decoding="async"
      className={cn('w-full rounded-xl object-cover', className)} />
  );
}
