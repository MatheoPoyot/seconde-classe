import { Bell, BellOff, CheckCheck, Ellipsis, Pause, Pencil, Play, Search, SlidersHorizontal, Trash2 } from 'lucide-react';
import { article } from '../../commun.js';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { cn } from '@/lib/utils';
import { BoutonAlerte, Puces, type Proposition } from '../composants/BoutonAlerte';
import { Page, TitrePage } from '../composants/Cadre';
import { GrilleAnnonces } from '../composants/CarteAnnonce';
import { Champ } from '../composants/Champ';
import { Info } from '../composants/Info';
import { Repli } from '../composants/Repli';
import type { Carte, Info as InfoT } from '../types';

type Alerte = { id: number; texte: string; active: boolean; criteres: string[]; lien: string; nb: number; annonces: Carte[] };

const nouvelles = (n: number) => `${n} nouvelle${n > 1 ? 's' : ''} annonce${n > 1 ? 's' : ''}`;

function CarteAlerte({ al }: { al: Alerte }) {
  return (
    <article id={`alerte-${al.id}`} aria-labelledby={`alerte-${al.id}-titre`} className="flex scroll-mt-20 flex-col gap-4 rounded-2xl border bg-card p-5">
      <header className="flex flex-wrap items-center gap-2">
        <h2 id={`alerte-${al.id}-titre`} className="mr-auto flex items-center gap-2 text-lg font-bold">
          {al.active ? <Bell className="size-5 text-primary" aria-hidden="true" /> : <BellOff className="size-5 text-muted-foreground" aria-hidden="true" />}
          {al.texte}
        </h2>
        {!al.active ? <Badge variant="outline">En pause</Badge> : al.nb > 0 ? <Badge variant="secondary">{nouvelles(al.nb)}</Badge> : <Badge variant="outline">Rien de nouveau</Badge>}
      </header>
      <Puces criteres={al.criteres} />
      {al.annonces.length > 0 && <GrilleAnnonces annonces={al.annonces} retour={`/alertes#alerte-${al.id}`} connecte nouveaux={al.annonces.map((a) => a.id)} />}
      <div className="flex flex-wrap items-center gap-2 border-t pt-4">
        <a href={al.lien} className={buttonVariants({ size: 'sm' })}>
          <Search aria-hidden="true" />{al.nb === 1 ? 'Voir la nouvelle annonce' : al.nb > 1 ? `Voir les ${nouvelles(al.nb)}` : 'Voir les annonces'}
        </a>
        <form method="post" action={`/alertes/${al.id}/pause`}>
          <Button type="submit" variant="ghost" size="sm">{al.active ? <><Pause aria-hidden="true" /><span className="max-sm:hidden">Mettre en pause</span><span className="sm:hidden">Pause</span></> : <><Play aria-hidden="true" />Reprendre</>}</Button>
        </form>
        {/* les gestes rares dans « … » : une carte, deux actions visibles */}
        <Repli variante="ghost" taille="sm" className="ml-auto w-11 shrink-0 has-[>svg]:px-0 open:ml-0 open:basis-full" titre={al.texte}
          declencheur={<><Ellipsis className="size-5" aria-hidden="true" /><span className="sr-only">{`Autres actions pour l’alerte ${al.texte}`}</span></>}>
          <div className="flex flex-col gap-5">
            <form method="post" action={`/alertes/${al.id}/renommer`} className="flex flex-col gap-3">
              <Champ label="Nom de l’alerte" name="nom" id={`c-nom-${al.id}`} maxLength={80} defaultValue={al.texte} required />
              <Button type="submit" variant="outline"><Pencil aria-hidden="true" />Renommer</Button>
            </form>
            <a href={al.lien} className={buttonVariants({ variant: 'outline' })} aria-label={`Modifier les critères de l’alerte ${al.texte}`}>
              <SlidersHorizontal aria-hidden="true" />Modifier les critères
            </a>
            <form method="post" action={`/alertes/${al.id}/supprimer`} className="flex flex-col gap-2 border-t pt-4">
              <p className="text-sm text-muted-foreground">{`« ${al.texte} » ne vous préviendra plus des nouvelles annonces.`}</p>
              <Button type="submit" variant="destructive"><Trash2 aria-hidden="true" />Supprimer l’alerte</Button>
            </form>
          </div>
        </Repli>
      </div>
    </article>
  );
}

export function Alertes({ alertes, max, suggestions, info }: { alertes: Alerte[]; max: number; suggestions: Proposition[]; info?: InfoT }) {
  const total = alertes.reduce((n, al) => n + (al.active ? al.nb : 0), 0);
  return (
    <Page>
      <TitrePage intro="Les nouvelles annonces qui correspondent à vos recherches. La cloche, en haut de la page, en donne le nombre.">Mes alertes</TitrePage>
      <Info info={info} />
      {alertes.length === 0 ? (
        <Empty className="rounded-2xl border border-solid bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Bell aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-xl font-bold">Pas encore d’alerte</EmptyTitle>
            <EmptyDescription className="text-base">
              Faites une recherche, par exemple « calculatrice » au niveau Collège, puis « Créer une alerte » : vous verrez ici chaque nouvel objet qui correspond.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent className="items-stretch sm:items-center">
            {suggestions.map((s) => (
              <BoutonAlerte key={s.recherche} proposition={s} connecte retour="/alertes" taille="default"
                libelle={`Être prévenu des annonces ${article(s.nom)}${s.nom}`} className="h-auto min-h-11 max-w-full text-left whitespace-normal" />
            ))}
            <a href="/annonces" className={buttonVariants({ variant: suggestions.length ? 'ghost' : 'default' })}><Search aria-hidden="true" />Faire une recherche</a>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            {/* la limite ne se montre qu'en s'en approchant */}
            <p className="mr-auto text-muted-foreground">{alertes.length >= max - 3 ? `${alertes.length} alertes sur ${max} possibles` : ''}</p>
            {total > 0 && (
              <form method="post" action="/alertes/vues">
                <Button type="submit" variant="outline" size="sm"><CheckCheck aria-hidden="true" />Tout marquer comme vu</Button>
              </form>
            )}
            <a href="/annonces" className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}><Search aria-hidden="true" />Nouvelle recherche</a>
          </div>
          <div className="flex flex-col gap-5">{alertes.map((al) => <CarteAlerte key={al.id} al={al} />)}</div>
          {suggestions.length > 0 && (
            <section aria-labelledby="suggestions" className="flex flex-col gap-3 rounded-2xl border border-dashed p-5">
              <h2 id="suggestions" className="font-bold">Vos établissements</h2>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <BoutonAlerte key={s.recherche} proposition={s} connecte retour="/alertes" libelle={`Être prévenu des annonces ${article(s.nom)}${s.nom}`}
                    className="h-auto min-h-11 max-w-full text-left whitespace-normal md:min-h-9" />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </Page>
  );
}
