import { ArrowLeft, Ban, Flag, MessageCircle, Search, Send, ShieldCheck, Star, TriangleAlert } from 'lucide-react';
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
};
type Message = { de_moi: boolean; texte: string; cree_le: string };

function Vignette({ c, className }: { c: Conversation; className?: string }) {
  return (
    <span aria-hidden="true" className={cn('grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-primary text-lg font-bold text-primary-foreground', className)}>
      {c.photo_v && c.annonce_id ? <img src={urlPhoto({ id: c.annonce_id, photo_v: c.photo_v }, 'mini')} alt="" className="size-full object-cover" /> : c.avec.slice(0, 1).toUpperCase()}
    </span>
  );
}

export function Messages({ conversations, conv, msgs, info, erreurMessage, peutNoter, monAvis, ouverte, motifs }: {
  conversations: Conversation[]; conv: Conversation | null; msgs: Message[]; info?: InfoT; erreurMessage?: string;
  peutNoter: boolean; monAvis: { note: number; texte: string } | null; ouverte: boolean; motifs: [string, string][];
}) {
  const quand = useQuand();
  if (!conv) {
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
          <EmptyContent><Button asChild><a href="/"><Search aria-hidden="true" />Chercher une fourniture</a></Button></EmptyContent>
        </Empty>
      </Page>
    );
  }
  return (
    <Page>
      <TitrePage className={ouverte ? 'hidden md:flex' : undefined}>Messages</TitrePage>
      <Info info={info} />
      <div className="grid gap-4 md:grid-cols-[18rem_minmax(0,1fr)] md:gap-6">
        <nav aria-label="Conversations" className={cn('flex-col gap-1', ouverte ? 'hidden md:flex' : 'flex')}>
          {conversations.map((c) => (
            <a key={c.id} href={`/messages/${c.id}`} aria-current={conv.id === c.id ? 'true' : undefined}
              className="flex items-center gap-3 rounded-xl border border-transparent p-3 transition-colors hover:bg-accent aria-[current=true]:border-border aria-[current=true]:bg-card">
              <Vignette c={c} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="flex items-center gap-2 font-bold">{c.avec}{c.non_lu && <Badge className="bg-destructive">Non lu</Badge>}</span>
                <span className="truncate text-sm text-muted-foreground">{c.titre ?? 'Annonce supprimée'}</span>
              </span>
            </a>
          ))}
        </nav>

        <section aria-label="Conversation" className={cn('min-w-0 flex-col overflow-hidden rounded-2xl border bg-card', ouverte ? 'flex' : 'hidden md:flex')}>
          <header className="flex items-center gap-3 border-b p-3 sm:p-4">
            <a href="/messages" aria-label="Toutes les conversations" className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-accent md:hidden">
              <ArrowLeft className="size-5" aria-hidden="true" />
            </a>
            <Vignette c={conv} className="hidden sm:grid" />
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-bold">{conv.avec}</h2>
              {conv.annonce_id != null
                ? <a href={`/annonces/${conv.annonce_id}`} className="block truncate text-bleu underline-offset-4 hover:underline">{conv.titre}</a>
                : <p className="truncate text-sm text-muted-foreground">{conv.titre ? `${conv.titre} (annonce retirée)` : 'Annonce supprimée'}</p>}
            </div>
            {conv.annonce_id != null && <Prix mode={conv.mode} prix={conv.prix} className="shrink-0" />}
          </header>

          <div className="flex flex-col gap-4 p-3 sm:p-5">
            <p className="flex items-start gap-2 rounded-xl bg-primary/5 p-3 text-sm text-primary">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Retrouvez-vous dans un lieu public, ne donnez ni votre adresse ni votre numéro, et ne payez jamais à l’avance.
            </p>
            {!conv.avec_supprime && (
              <div className="flex flex-col gap-2 sm:flex-row">
                {conv.signale ? (
                  <p className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground"><Flag className="size-4" aria-hidden="true" />Vous avez signalé cette conversation.</p>
                ) : (
                  <Repli variante="ghost" className="sm:w-auto" titre={`Signaler ${conv.avec}`} description="Les derniers messages de la conversation sont transmis à la modération."
                    declencheur={<><Flag aria-hidden="true" />{`Signaler ${conv.avec}`}</>}>
                    <form method="post" action={`/messages/${conv.id}/signaler`} className="flex flex-col gap-4">
                      <Selecteur label="Motif" name="motif" id="c-motif-membre" options={motifs} />
                      <Champ label="Précisions (facultatif)" name="texte" id="c-texte-signalement" multiligne rows={3} maxLength={1000} />
                      <Button type="submit" variant="destructive">Envoyer le signalement</Button>
                    </form>
                  </Repli>
                )}
                {conv.je_bloque ? (
                  <form method="post" action={`/messages/${conv.id}/debloquer`}>
                    <Button type="submit" variant="ghost" className="w-full sm:w-auto"><Ban aria-hidden="true" />{`Débloquer ${conv.avec}`}</Button>
                  </form>
                ) : (
                  <Repli variante="ghost" className="sm:w-auto" titre={`Bloquer ${conv.avec} ?`}
                    description={`${conv.avec} ne pourra plus vous écrire ni vous contacter pour vos annonces. Vous pourrez débloquer ce membre ici.`}
                    declencheur={<><Ban aria-hidden="true" />{`Bloquer ${conv.avec}`}</>}>
                    <form method="post" action={`/messages/${conv.id}/bloquer`}>
                      <Button type="submit" variant="destructive" className="w-full">{`Bloquer ${conv.avec}`}</Button>
                    </form>
                  </Repli>
                )}
              </div>
            )}
            {peutNoter && (
              <Repli variante="outline" titre={`Votre avis sur ${conv.avec}`} description="Il apparaîtra sur ses annonces."
                declencheur={<><Star aria-hidden="true" />{monAvis ? 'Modifier mon avis' : 'Laisser un avis'}</>}>
                <form method="post" action={`/messages/${conv.id}/avis`} className="flex flex-col gap-4">
                  <Selecteur label="Note" name="note" defaultValue={monAvis?.note ?? 5} options={[5, 4, 3, 2, 1].map((n) => [n, `${n} sur 5`] as const)} />
                  <Champ label="Votre avis" name="texte" id="c-avis" multiligne rows={3} maxLength={500} defaultValue={monAvis?.texte ?? ''} />
                  <Button type="submit">Publier l’avis</Button>
                </form>
              </Repli>
            )}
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
          </div>

          {conv.je_bloque || conv.fermee ? (
            <p id="fin" className="mt-auto border-t bg-muted/60 p-4 text-center text-muted-foreground">
              {conv.je_bloque ? `Vous avez bloqué ${conv.avec} : vous ne pouvez plus vous écrire.`
                : conv.avec_supprime ? 'Ce membre a supprimé son compte.'
                : 'Vous ne pouvez plus écrire dans cette conversation.'}
            </p>
          ) : (
            <form id="fin" method="post" action={`/messages/${conv.id}`} className="mt-auto flex flex-col gap-3 border-t bg-background/60 p-3 sm:p-4">
              <Champ label="Votre message" name="texte" id="c-message" multiligne rows={2} maxLength={2000} erreur={erreurMessage} className="[&_textarea]:min-h-20" />
              <Button type="submit" className="self-end"><Send aria-hidden="true" />Envoyer</Button>
            </form>
          )}
        </section>
      </div>
    </Page>
  );
}
