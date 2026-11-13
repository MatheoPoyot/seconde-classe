import { Ban, CircleCheck, EyeOff, Flag, RotateCcw, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Page, TitrePage } from '../composants/Cadre';
import { Champ, Selecteur } from '../composants/Champ';
import { Info } from '../composants/Info';
import { useQuand } from '../horloge';
import type { Info as InfoT, Moi } from '../types';

type Signalement = { id: number; motif: string; texte: string; extrait: string; auteur: string; contact: string | null; cree_le: string };
type Groupe = {
  cle: string; type: 'annonce' | 'membre'; cible: string; cible_suspendue: boolean;
  annonce: { id: number; titre: string; masquee: boolean } | null; signalements: Signalement[];
};
type Decision = {
  id: number; action: string; motif: string; explication: string; titre: string | null; cree_le: string; annonce_id: number | null;
  moderateur: string | null; cible: string | null; annonce_masquee: boolean; cible_suspendue: boolean;
};

const ACTIONS: Record<string, string> = {
  masquer: 'Annonce masquée', suspendre: 'Compte suspendu', classer: 'Classé sans suite',
  retablir_annonce: 'Annonce rétablie', retablir_compte: 'Compte rétabli',
};
const lienTexte = 'font-bold text-bleu underline-offset-4 hover:underline';

function Onglets({ journal, n }: { journal: boolean; n: number }) {
  const onglet = 'inline-flex h-11 flex-1 items-center justify-center rounded-lg px-4 font-bold text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-sm sm:flex-none';
  return (
    <nav aria-label="Modération" className="flex w-full gap-1 rounded-xl bg-muted p-1 sm:w-fit">
      <a href="/moderation" aria-current={journal ? undefined : 'page'} className={onglet}>{`À traiter (${n})`}</a>
      <a href="/moderation?vue=journal" aria-current={journal ? 'page' : undefined} className={onglet}>Journal des décisions</a>
    </nav>
  );
}

function Dossier({ g, motifs }: { g: Groupe; motifs: [string, string][] }) {
  const quand = useQuand();
  const id = g.cle.replace(':', '-');
  const choix = (valeur: string, Icone: typeof Ban, texte: string, defaut = false) => (
    <label className="flex min-h-11 items-center gap-3 rounded-lg border border-input px-3 has-[:checked]:border-primary has-[:checked]:bg-primary/5">
      <input type="radio" name="action" value={valeur} defaultChecked={defaut} required className="size-5 accent-primary" />
      <Icone className="size-4 text-muted-foreground" aria-hidden="true" />{texte}
    </label>
  );
  return (
    <article aria-labelledby={`${id}-titre`} className="flex flex-col gap-4 rounded-2xl border bg-card p-5">
      <header className="flex flex-wrap items-center gap-2">
        <Badge variant="outline">{g.type === 'annonce' ? 'Annonce' : 'Membre'}</Badge>
        <h2 id={`${id}-titre`} className="text-lg font-bold">
          {g.annonce ? <a href={`/annonces/${g.annonce.id}`} className={lienTexte}>{g.annonce.titre}</a> : g.cible}
        </h2>
        {g.annonce && <span className="text-muted-foreground">{`par ${g.cible}`}</span>}
        {g.annonce?.masquee && <Badge variant="destructive">Masquée</Badge>}
        {g.cible_suspendue && <Badge variant="destructive">Compte suspendu</Badge>}
        <span className="ml-auto text-sm text-muted-foreground">{`${g.signalements.length} signalement${g.signalements.length > 1 ? 's' : ''}`}</span>
      </header>
      <ul className="flex flex-col gap-3">
        {g.signalements.map((s) => (
          <li key={s.id} className="flex flex-col gap-2 rounded-xl bg-muted/50 p-3">
            <p className="flex flex-wrap items-center gap-x-2 text-sm">
              <Flag className="size-4 text-destructive" aria-hidden="true" />
              <span className="font-bold">{s.motif}</span>
              <span className="text-muted-foreground">{`· ${s.contact ? `${s.auteur} : ${s.contact}` : s.auteur} · ${quand(s.cree_le, true)}`}</span>
            </p>
            {s.texte && <p className="whitespace-pre-line">{s.texte}</p>}
            {s.extrait && (
              <details>
                <summary className="inline-flex min-h-11 items-center font-bold text-bleu">Contenu signalé</summary>
                <pre className="mt-1 max-h-72 overflow-auto rounded-lg border bg-card p-3 font-sans text-sm whitespace-pre-wrap">{s.extrait}</pre>
              </details>
            )}
          </li>
        ))}
      </ul>
      <form method="post" action="/moderation/decisions" className="flex flex-col gap-4 border-t pt-4">
        <input type="hidden" name="cle" value={g.cle} />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-bold">Décision</legend>
          {g.annonce && choix('masquer', EyeOff, 'Masquer l’annonce')}
          {choix('suspendre', Ban, `Suspendre le compte de ${g.cible}`)}
          {choix('classer', CircleCheck, 'Classer sans suite', true)}
        </fieldset>
        <Selecteur label="Motif" name="motif" id={`${id}-motif`} options={motifs} />
        <Champ label="Explication montrée à la personne concernée" name="explication" id={`${id}-explication`} multiligne rows={3} maxLength={2000}
          aide="Les faits, et la règle enfreinte (conditions d’utilisation ou loi). Facultatif pour un classement sans suite." />
        <Button type="submit" className="self-start">Enregistrer la décision</Button>
      </form>
    </article>
  );
}

export function Moderation({ journal, groupes, decisions, motifs, info, moi }: {
  journal: boolean; groupes: Groupe[]; decisions: Decision[]; motifs: [string, string][]; info?: InfoT; moi: Moi;
}) {
  const quand = useQuand();
  return (
    <Page>
      <TitrePage intro="Les signalements des membres et des visiteurs. Chaque décision est motivée : la personne concernée voit le motif et l’explication.">
        Modération
      </TitrePage>
      <Onglets journal={journal} n={journal ? moi.a_moderer ?? 0 : groupes.reduce((n, g) => n + g.signalements.length, 0)} />
      <Info info={info} />
      {!journal && (groupes.length === 0 ? (
        <Empty className="rounded-2xl border border-solid bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon"><ShieldCheck aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-xl font-bold">Aucun signalement à traiter</EmptyTitle>
            <EmptyDescription className="text-base">Les nouveaux signalements apparaîtront ici.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="flex flex-col gap-5">{groupes.map((g) => <Dossier key={g.cle} g={g} motifs={motifs} />)}</div>
      ))}
      {journal && (decisions.length === 0 ? <p className="text-muted-foreground">Aucune décision pour l’instant.</p> : (
        <ol className="flex flex-col gap-3">
          {decisions.map((d) => (
            <li key={d.id} className="flex flex-col gap-2 rounded-2xl border bg-card p-4">
              <p className="flex flex-wrap items-center gap-2">
                <Badge variant={d.action === 'classer' ? 'outline' : d.action.startsWith('retablir') ? 'default' : 'destructive'}>{ACTIONS[d.action] ?? d.action}</Badge>
                <span className="font-bold">{d.titre ?? d.cible ?? '—'}</span>
                {d.titre && d.cible && <span className="text-muted-foreground">{`par ${d.cible}`}</span>}
              </p>
              <p className="text-sm text-muted-foreground">{`${quand(d.cree_le, true)} · ${d.moderateur ?? 'Modérateur'} · ${d.motif}`}</p>
              {d.explication && <p className="whitespace-pre-line">{d.explication}</p>}
              {(d.annonce_masquee || d.cible_suspendue) && (
                <form method="post" action={`/moderation/decisions/${d.id}/annuler`}>
                  <Button type="submit" variant="outline" size="sm"><RotateCcw aria-hidden="true" />{d.annonce_masquee ? 'Rétablir l’annonce' : 'Rétablir le compte'}</Button>
                </form>
              )}
            </li>
          ))}
        </ol>
      ))}
    </Page>
  );
}
