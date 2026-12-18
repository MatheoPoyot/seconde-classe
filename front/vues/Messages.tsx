import { ArrowLeft, Ban, BookmarkCheck, ChevronDown, CircleCheck, Ellipsis, Flag, MessageCircle, Search, Send, ShieldCheck, Star, TriangleAlert } from 'lucide-react';
import { risques, urlPhoto } from '../../commun.js';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { cn } from '@/lib/utils';
import { Page, TitrePage } from '../composants/Cadre';
import { Champ, Selecteur } from '../composants/Champ';
import { Info } from '../composants/Info';
import { Prix } from '../composants/Prix';
import { Repli } from '../composants/Repli';
import { useQuand } from '../horloge';
import type { Info as InfoT } from '../types';

type Conversation = {
  id: number; annonce_id: number | null; titre: string | null; mode: string; prix: string | null; avec: string; non_lu: boolean; photo_v: string | null;
  avec_supprime: boolean; je_bloque: boolean; fermee: boolean; signale: boolean;
  statut: 'active' | 'reservee' | 'terminee' | null; je_vends: boolean | null; maj_le: string; dernier: string | null; dernier_de_moi: boolean | null;
};

const STATUT = (c: Conversation) => c.statut === 'reservee' ? 'Réservé' : c.statut === 'terminee' ? (c.mode === 'don' ? 'Donné' : 'Vendu') : null;
type Message = { de_moi: boolean; texte: string; cree_le: string };

function Vignette({ c, className }: { c: Conversation; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-primary text-lg font-bold text-primary-foreground', className)}>
      {c.photo_v && c.annonce_id ? <img src={urlPhoto({ id: c.annonce_id, photo_v: c.photo_v }, 'mini')} alt="" loading="lazy" width={48} height={48} className="size-full object-cover" /> : c.avec.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function Messages({ conversations, conv, msgs, info, erreurMessage, peutNoter, monAvis, ouverte, motifs }: {
  conversations: Conversation[]; conv: Conversation | null; msgs: Message[]; info?: InfoT; erreurMessage?: string;
  peutNoter: boolean; monAvis: { note: number; texte: string } | null; ouverte: boolean; motifs: [string, string][];
}) {
  const quand = useQuand();
  if (!conversations.length) {
    return (
      <Page>
        <TitrePage>Messages</TitrePage>
        <Info info={info} />
        <Empty className="rounded-2xl border border-solid bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon"><MessageCircle aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-xl font-bold">Pas encore de conversation</EmptyTitle>
            <EmptyDescription className="text-base">Vos échanges apparaîtront ici dès que vous contacterez quelqu’un.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent><Button asChild><a href="/annonces"><Search aria-hidden="true" />Chercher une fourniture</a></Button></EmptyContent>
        </Empty>
      </Page>
    );
  }
  return (
    <Page>
      {/* sur téléphone, la conversation prend l'écran : le titre reste pour les lecteurs d'écran */}
      <TitrePage className={ouverte ? 'max-md:sr-only' : undefined}>Messages</TitrePage>
      <Info info={info} />
      <div className="grid gap-4 md:grid-cols-[18rem_minmax(0,1fr)] md:gap-6">
        <nav aria-label="Conversations" className={cn('flex-col gap-1', ouverte ? 'hidden md:flex' : 'flex')}>
          {conversations.map((c) => (
            <a key={c.id} href={`/messages/${c.id}#fin`} aria-current={conv?.id === c.id ? 'true' : undefined}
              className="flex items-center gap-3 rounded-xl border border-transparent p-3 transition-colors hover:bg-accent md:aria-[current=true]:border-border md:aria-[current=true]:bg-card">
              <Vignette c={c} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-baseline gap-2">
                  <span className="truncate font-bold">{c.avec}</span>
                  {c.non_lu && <Badge className="bg-destructive">Non lu</Badge>}
                  <span className="ml-auto shrink-0 text-xs text-muted-foreground">{quand(c.maj_le)}</span>
                </span>
                <span className="truncate text-sm text-muted-foreground">
                  {c.titre ?? 'Annonce supprimée'}{STATUT(c) && <span className="font-bold text-foreground">{` · ${STATUT(c)}`}</span>}
                </span>
                {c.dernier && (
                  <span className={cn('truncate text-sm', c.non_lu ? 'font-bold text-foreground' : 'text-muted-foreground')}>
                    {`${c.dernier_de_moi ? 'Vous : ' : ''}${c.dernier}`}
                  </span>
                )}
              </span>
            </a>
          ))}
        </nav>

        {conv ? (
        <section aria-label="Conversation" {...(ouverte && { 'data-conversation': '' })}
          className={cn('min-w-0 flex-col rounded-2xl border bg-card md:sticky md:top-20 md:max-h-[calc(100dvh-6rem)] md:min-h-96 md:self-start md:overflow-hidden', ouverte ? 'flex max-md:-mx-4 max-md:-mt-6 max-md:min-h-[calc(100dvh-3.5rem)] max-md:rounded-none max-md:border-0' : 'hidden md:flex')}>
          {/* sans JavaScript, le menu déplié dépasse l'écran : l'en-tête défile alors avec la page, pour atteindre le bas du menu */}
          <header className="flex flex-wrap items-center gap-2 border-b bg-card p-2 sm:gap-3 sm:p-4 max-md:sticky max-md:top-14 max-md:z-20 max-md:has-[details[open]]:static">
            <a href="/messages" aria-label="Toutes les conversations" className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-accent md:hidden">
              <ArrowLeft className="size-5" aria-hidden="true" />
            </a>
            <Vignette c={conv} className="max-sm:size-10 max-sm:text-base" />
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-lg font-bold">{conv.avec}</h2>
              {conv.annonce_id != null
                ? <a href={`/annonces/${conv.annonce_id}`} className="block truncate text-bleu underline-offset-4 hover:underline">{conv.titre}</a>
                : <p className="truncate text-sm text-muted-foreground">{conv.titre ? `${conv.titre} (annonce retirée)` : 'Annonce supprimée'}</p>}
            </div>
            {conv.annonce_id != null && (
              <span className="flex shrink-0 flex-col items-end">
                <Prix mode={conv.mode} prix={conv.prix} className="max-sm:text-base" />
                {STATUT(conv) && <span className="text-xs font-bold text-muted-foreground">{STATUT(conv)}</span>}
              </span>
            )}
            {(peutNoter || !conv.avec_supprime) && (
              <Repli variante="ghost" className="w-11 shrink-0 px-0 has-[>svg]:px-0 open:basis-full" titre={`Conversation avec ${conv.avec}`}
                declencheur={<><Ellipsis className="size-5" aria-hidden="true" /><span className="sr-only">{`Signaler, bloquer${peutNoter ? ', laisser un avis' : ''}`}</span></>}>
                <div className="flex flex-col gap-6">
                  {peutNoter && (
                    <section aria-labelledby="titre-avis" className="flex flex-col gap-3">
                      <h3 id="titre-avis" className="flex items-center gap-2 font-bold"><Star className="size-4" aria-hidden="true" />{monAvis ? 'Modifier mon avis' : `Votre avis sur ${conv.avec}`}</h3>
                      <p className="text-muted-foreground">Il apparaîtra sur ses annonces.</p>
                      <form method="post" action={`/messages/${conv.id}/avis`} className="flex flex-col gap-4">
                        <Selecteur label="Note" name="note" defaultValue={monAvis?.note ?? 5} options={[5, 4, 3, 2, 1].map((n) => [n, `${n} sur 5`] as const)} />
                        <Champ label="Votre avis" name="texte" id="c-avis" multiligne rows={3} maxLength={500} defaultValue={monAvis?.texte ?? ''} />
                        <Button type="submit">Publier l’avis</Button>
                      </form>
                    </section>
                  )}
                  {!conv.avec_supprime && !conv.je_bloque && (
                    <section aria-labelledby="titre-bloquer" className="flex flex-col gap-3">
                      <h3 id="titre-bloquer" className="flex items-center gap-2 font-bold"><Ban className="size-4" aria-hidden="true" />{`Bloquer ${conv.avec}`}</h3>
                      <p className="text-muted-foreground">{`${conv.avec} ne pourra plus vous écrire ni vous contacter pour vos annonces. Vous pourrez débloquer ce membre depuis cette conversation.`}</p>
                      <form method="post" action={`/messages/${conv.id}/bloquer`}>
                        <Button type="submit" variant="destructive" className="w-full">{`Bloquer ${conv.avec}`}</Button>
                      </form>
                    </section>
                  )}
                  {!conv.avec_supprime && (conv.signale ? (
                    <p className="flex items-center gap-2 text-muted-foreground"><Flag className="size-4" aria-hidden="true" />Vous avez signalé cette conversation.</p>
                  ) : (
                    <section aria-labelledby="titre-signaler" className="flex flex-col gap-3">
                      <h3 id="titre-signaler" className="flex items-center gap-2 font-bold"><Flag className="size-4" aria-hidden="true" />{`Signaler ${conv.avec}`}</h3>
                      <p className="text-muted-foreground">Les derniers messages de la conversation sont transmis à la modération.</p>
                      <form method="post" action={`/messages/${conv.id}/signaler`} className="flex flex-col gap-4">
                        <Selecteur label="Motif" name="motif" id="c-motif-membre" options={motifs} />
                        <Champ label="Précisions (facultatif)" name="texte" id="c-texte-signalement" multiligne rows={3} maxLength={1000} />
                        <Button type="submit" variant="destructive">Envoyer le signalement</Button>
                      </form>
                    </section>
                  ))}
                </div>
              </Repli>
            )}
          </header>

          {conv.je_vends && conv.annonce_id != null && conv.statut !== 'terminee' && !conv.fermee && !conv.je_bloque && (
            // le vendeur décide dans l'échange : réserver l'annonce (pour tous, pas pour cette seule personne), puis la clore
            <form method="post" action={`/annonces/${conv.annonce_id}/statut`} className="flex flex-wrap gap-2 border-b bg-muted/40 px-3 py-2 sm:px-5">
              <input type="hidden" name="retour" value={`/messages/${conv.id}`} />
              {conv.statut === 'active' ? (
                <Button type="submit" name="statut" value="reservee" variant="outline" size="sm"><BookmarkCheck aria-hidden="true" />Marquer comme réservé</Button>
              ) : (
                <Button type="submit" name="statut" value="active" variant="ghost" size="sm">Annuler la réservation</Button>
              )}
              <Button type="submit" name="statut" value="terminee" variant="outline" size="sm"><CircleCheck aria-hidden="true" />{conv.mode === 'don' ? 'Marquer comme donné' : 'Marquer comme vendu'}</Button>
            </form>
          )}
          {/* sur grand écran, le panneau tient dans l'écran : les messages défilent, la zone d'écriture reste visible */}
          <div className="flex flex-1 flex-col gap-4 p-3 sm:p-5 md:min-h-0 md:overflow-y-auto">
            <details className="group rounded-xl bg-primary/5 text-sm text-primary">
              <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 font-bold [&::-webkit-details-marker]:hidden">
                <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />Conseils de sécurité
                <ChevronDown className="ml-auto size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="px-3 pb-3">Retrouvez-vous dans un lieu public, ne donnez ni votre adresse ni votre numéro, et ne payez jamais à l’avance.</p>
            </details>
            <ol className="flex flex-col gap-3" aria-label="Messages">
              {msgs.map((m, i) => (
                <li key={i} className={cn('flex max-w-[85%] flex-col gap-1', m.de_moi ? 'items-end self-end' : 'items-start self-start')}>
                  <p className={cn('rounded-2xl px-4 py-2.5 whitespace-pre-line', m.de_moi ? 'rounded-br-md bg-primary text-primary-foreground' : 'rounded-bl-md border bg-background')}>
                    {m.texte}
                  </p>
                  <p className="px-1 text-xs text-muted-foreground">{quand(m.cree_le, true)}</p>
                  {risques(m.texte).length > 0 && (
                    <p className="flex items-start gap-1.5 rounded-lg bg-surligneur/30 px-2 py-1 text-xs">
                      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                      {`Ce message contient ${risques(m.texte).join(' et ')}. Restez sur la messagerie, retrouvez-vous dans un lieu public et ne payez jamais à l’avance.`}
                    </p>
                  )}
                </li>
              ))}
            </ol>
            {/* l'ancre de fin n'est pas la zone d'écriture : collée en bas de l'écran, elle n'amènerait pas au dernier message ;
                elle est dans la zone qui défile, pour que sur grand écran celle-ci descende aussi jusqu'au dernier message */}
            <div id="fin" />
          </div>
          {conv.je_bloque || conv.fermee ? (
            <div className="mt-auto flex flex-col items-center gap-3 border-t bg-muted/60 p-4 text-center text-muted-foreground max-md:pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <p>
                {conv.je_bloque ? `Vous avez bloqué ${conv.avec} : vous ne pouvez plus vous écrire.`
                  : conv.avec_supprime ? 'Ce membre a supprimé son compte.'
                  : 'Vous ne pouvez plus écrire dans cette conversation.'}
              </p>
              {conv.je_bloque && (
                <form method="post" action={`/messages/${conv.id}/debloquer`}>
                  <Button type="submit" variant="outline"><Ban aria-hidden="true" />{`Débloquer ${conv.avec}`}</Button>
                </form>
              )}
            </div>
          ) : (
            // sur téléphone, la zone d'écriture reste en bas de l'écran, comme dans une messagerie
            <form method="post" action={`/messages/${conv.id}`}
              className="mt-auto flex flex-col gap-3 border-t bg-card p-3 sm:p-4 max-md:sticky max-md:bottom-0 max-md:z-10 max-md:flex-row max-md:items-end max-md:pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              <Champ label="Votre message" name="texte" id="c-message" multiligne rows={2} maxLength={2000} erreur={erreurMessage} placeholder="Votre message…"
                className="max-md:flex-1 [&_textarea]:min-h-20 max-md:[&_textarea]:max-h-40 max-md:[&_textarea]:min-h-11 max-md:[&_textarea]:[field-sizing:content] max-md:[&>[data-slot=field-label]]:sr-only" />
              <Button type="submit" className="self-end max-md:size-11 max-md:px-0"><Send aria-hidden="true" /><span className="max-md:sr-only">Envoyer</span></Button>
            </form>
          )}
        </section>
        ) : (
          // grand écran, aucune conversation ouverte (sur téléphone, la liste prend toute la largeur)
          <div className="hidden min-h-80 flex-col items-center justify-center gap-2 self-start rounded-2xl border border-dashed p-8 text-center text-muted-foreground md:sticky md:top-24 md:flex">
            <MessageCircle className="size-8" aria-hidden="true" />
            <p className="font-bold text-foreground">Choisissez une conversation</p>
            <p>Elle s’ouvrira ici.</p>
          </div>
        )}
      </div>
    </Page>
  );
}
