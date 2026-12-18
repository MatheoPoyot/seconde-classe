import type { ReactNode } from 'react';
import { Bell, CircleUser, Gift, MessageCircle, Search, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useCompteurs } from '../compteurs';
import type { Moi } from '../types';

export type Courant = 'accueil' | 'chercher' | 'donner' | 'messages' | 'compte' | 'alertes' | undefined;

const libelleMessages = (n: number) => (n ? `Messages ${n} non lu${n > 1 ? 's' : ''}` : 'Messages');
const libelleAlertes = (n: number) => (n ? `Alertes, ${n} nouvelle${n > 1 ? 's' : ''} annonce${n > 1 ? 's' : ''}` : 'Mes alertes');

function Pastille({ n, className }: { n: number; className?: string }) {
  if (!n) return null;
  // l'espace, invisible dans un conteneur flex, sépare le libellé du nombre : « Messages 4 », pas « Messages4 » (WCAG 2.5.3)
  return (
    <>{' '}<span aria-hidden="true" className={cn('grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-xs font-bold text-white', className)}>
      {n > 99 ? '99+' : n}
    </span></>
  );
}

const colonnesPied: { titre: string; liens: [string, string][]; telephone?: boolean }[] = [
  { titre: 'Les annonces', liens: [['/annonces', 'Toutes les annonces'], ['/donner', 'Donner ou vendre'], ['/alertes', 'Mes alertes']] },
  { titre: 'Mon espace', liens: [['/compte', 'Mon compte'], ['/messages', 'Messages'], ['/donner/mes', 'Mes annonces']] },
  { titre: 'Informations', liens: [['/conditions', 'Conditions d’utilisation'], ['/confidentialite', 'Confidentialité'], ['/mentions-legales', 'Mentions légales']], telephone: true },
];

// En-tête (ordinateur), barre d'onglets en bas (téléphone), pied de page.
export function Cadre({ moi, courant, children }: { moi: Moi | null; courant: Courant; children: ReactNode }) {
  const nonLus = moi?.non_lus ?? 0;
  const { nouveautes } = useCompteurs();
  const actif = (c: Courant) => (courant === c ? 'page' : undefined);
  const lienEntete = 'inline-flex h-11 items-center gap-2 rounded-lg px-3 font-bold text-foreground transition-colors hover:bg-accent aria-[current=page]:text-primary aria-[current=page]:underline aria-[current=page]:decoration-surligneur aria-[current=page]:decoration-4 aria-[current=page]:underline-offset-8';
  const onglets = [
    { c: 'chercher' as const, href: '/annonces', texte: 'Chercher', Icone: Search },
    { c: 'donner' as const, href: '/donner', texte: 'Donner', Icone: Gift },
    { c: 'messages' as const, href: '/messages', texte: 'Messages', Icone: MessageCircle },
    { c: 'compte' as const, href: '/compte', texte: 'Compte', Icone: CircleUser },
  ];
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#contenu" className="sr-only z-50 rounded-lg bg-card px-4 py-3 font-bold focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:ring-[3px] focus:ring-ring">
        Aller au contenu
      </a>
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 print:hidden">
        {/* avec un très grand texte, sur téléphone, le nom passe sur deux lignes plutôt que de pousser la cloche hors de l'écran */}
        <div className="mx-auto flex min-h-14 w-full max-w-6xl items-center gap-3 px-4 sm:px-6 md:min-h-16">
          <a href="/" className="min-w-0 rounded-lg font-manuscrit text-xl leading-tight text-primary sm:text-2xl md:shrink-0">Seconde Classe</a>
          {moi && (
            <a href="/alertes" aria-current={actif('alertes')} aria-label={libelleAlertes(nouveautes)}
              className="relative ml-auto grid size-11 place-items-center rounded-lg text-foreground hover:bg-accent aria-[current=page]:text-primary md:hidden">
              <Bell className="size-6" aria-hidden="true" /><Pastille n={nouveautes} className="absolute top-1 right-0.5" />
            </a>
          )}
          {/* la recherche à la place du lien « Chercher » ; pas en double là où la page a déjà la sienne */}
          {courant !== 'chercher' && courant !== 'accueil' && (
            <form action="/annonces" method="get" role="search" className="relative ml-4 hidden max-w-sm flex-1 lg:block">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input type="search" name="q" maxLength={100} placeholder="Calculatrice, manuel de 5e…" aria-label="Rechercher une fourniture" className="pl-9" />
            </form>
          )}
          <nav aria-label="Navigation principale" className="ml-auto hidden items-center gap-1 md:flex">
            {/* entre 768 et 1024 px, la place manque pour le champ : une loupe mène à la recherche */}
            {courant !== 'chercher' && courant !== 'accueil' && (
              <a href="/annonces" aria-label="Chercher une fourniture" className={cn(lienEntete, 'lg:hidden')}><Search className="size-5" aria-hidden="true" /></a>
            )}
            <a href="/messages" aria-current={actif('messages')} aria-label={libelleMessages(nonLus)} className={lienEntete}>
              <MessageCircle className="size-5" aria-hidden="true" />Messages<Pastille n={nonLus} />
            </a>
            {moi && (
              <a href="/alertes" aria-current={actif('alertes')} aria-label={libelleAlertes(nouveautes)} title="Mes alertes" className={lienEntete}>
                <Bell className="size-5" aria-hidden="true" /><Pastille n={nouveautes} />
              </a>
            )}
            {moi?.moderateur && (
              <a href="/moderation" className={lienEntete} aria-label={`Modération${moi.a_moderer ? `, ${moi.a_moderer} signalement${moi.a_moderer > 1 ? 's' : ''} à traiter` : ''}`}>
                <ShieldCheck className="size-5" aria-hidden="true" /><span className="hidden lg:inline">Modération</span><Pastille n={moi.a_moderer ?? 0} />
              </a>
            )}
            {/* entre 768 et 1024 px, l'icône seule : le prénom ferait déborder l'en-tête */}
            <a href="/compte" aria-current={actif('compte')} className={lienEntete} aria-label={moi ? `${moi.prenom}, mon compte` : 'Se connecter'}>
              <CircleUser className="size-5" aria-hidden="true" /><span className="hidden lg:inline">{moi ? moi.prenom : 'Se connecter'}</span>
            </a>
            <Button asChild className="ml-2">
              <a href="/donner" aria-current={actif('donner')}><Gift aria-hidden="true" />Donner</a>
            </Button>
          </nav>
        </div>
      </header>

      <main id="contenu" tabIndex={-1} className="flex-1 pb-24 outline-none md:pb-12 print:pb-0">{children}</main>

      {/* Le bandeau vert ferme la page. Sur téléphone, les onglets font déjà la navigation : le pied ne garde que le nom
          et les pages légales, et son vert continue sous la barre d'onglets (marge intérieure plutôt qu'extérieure). */}
      <footer id="pied" className="bg-primary pb-20 text-primary-foreground md:pb-0 print:hidden [&_a]:rounded-sm [&_a:focus-visible]:outline-surligneur">
        <div className="mx-auto grid w-full max-w-6xl gap-8 px-4 pt-10 pb-8 sm:px-6 md:grid-cols-[minmax(0,1.4fr)_repeat(3,minmax(0,1fr))] md:pt-14">
          <div className="flex flex-col gap-2">
            <a href="/" className="w-fit font-manuscrit text-3xl leading-tight text-background">Seconde Classe</a>
            <p className="max-w-[34ch] text-balance text-background/80">Vos fournitures méritent une seconde rentrée.</p>
          </div>
          {colonnesPied.map(({ titre, liens, telephone }) => (
            <nav key={titre} aria-label={titre} className={cn('flex flex-col gap-1', !telephone && 'max-md:hidden')}>
              <h2 className="mb-1 text-sm font-bold text-surligneur">{titre}</h2>
              {liens.map(([href, texte]) => (
                <a key={href} href={href} className="inline-flex min-h-10 w-fit items-center text-background/85 underline-offset-4 transition-colors hover:text-background hover:underline hover:decoration-surligneur hover:decoration-2">{texte}</a>
              ))}
            </nav>
          ))}
        </div>
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
          <p className="flex flex-col gap-1 border-t border-background/20 py-5 text-sm text-background/75 sm:flex-row sm:justify-between">
            <span>Gratuit, sans commission, entre familles.</span>
            <span>© {new Date().getFullYear()} Seconde Classe</span>
          </p>
        </div>
      </footer>

      <nav id="onglets" aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
        <ul className="grid grid-cols-4">
          {onglets.map(({ c, href, texte, Icone }) => (
            <li key={c}>
              <a
                href={href}
                aria-current={actif(c)}
                aria-label={c === 'messages' ? libelleMessages(nonLus) : undefined}
                className="group relative flex h-16 flex-col items-center justify-center gap-0.5 text-xs font-bold text-muted-foreground aria-[current=page]:text-primary"
              >
                {/* l'onglet actif : une pastille derrière l'icône, pas seulement une couleur de texte */}
                <span className={cn('grid h-8 place-items-center rounded-full transition-colors',
                  c === 'donner' ? 'w-12 bg-primary text-primary-foreground' : 'w-14 group-aria-[current=page]:bg-primary/12')}>
                  <Icone className={c === 'donner' ? 'size-5' : 'size-6'} aria-hidden="true" />
                </span>
                {texte}
                {c === 'messages' && <Pastille n={nonLus} className="absolute top-1.5 left-1/2 ml-1.5" />}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

// Le titre manuscrit d'une page, avec une phrase d'introduction facultative.
export function TitrePage({ children, intro, className }: { children: ReactNode; intro?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <h1 className="font-manuscrit text-2xl leading-snug text-primary sm:text-3xl">{children}</h1>
      {intro && <p className="text-muted-foreground">{intro}</p>}
    </div>
  );
}

export function Page({ children, etroite = false, className }: { children: ReactNode; etroite?: boolean; className?: string }) {
  return <div className={cn('mx-auto flex w-full flex-col gap-6 px-4 py-6 sm:px-6 md:py-10', etroite ? 'max-w-3xl' : 'max-w-6xl', className)}>{children}</div>;
}
