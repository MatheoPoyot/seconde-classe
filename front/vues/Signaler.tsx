import { ArrowLeft, Flag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Page, TitrePage } from '../composants/Cadre';
import { Champ, Coche, Selecteur } from '../composants/Champ';
import { Info } from '../composants/Info';
import type { Erreurs } from '../types';

type Valeurs = { motif?: string; texte?: string; nom?: string; email?: string; bonne_foi?: boolean };

// Signaler une annonce sans compte : ce que demande le règlement européen sur les services numériques (DSA, art. 16).
export function Signaler({ a, motifs, v, erreurs }: { a: { id: number; titre: string }; motifs: [string, string][]; v: Valeurs; erreurs: Erreurs }) {
  return (
    <Page etroite className="max-w-xl">
      <a href={`/annonces/${a.id}`} className="inline-flex min-h-11 w-fit items-center gap-2 font-bold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-5" aria-hidden="true" />Retour à l’annonce
      </a>
      <TitrePage intro={<>Annonce concernée : <a href={`/annonces/${a.id}`} className="font-bold text-bleu underline-offset-4 hover:underline">{a.titre}</a>. Nous examinons chaque signalement et vous répondons par e-mail si besoin.</>}>
        Signaler une annonce
      </TitrePage>
      {erreurs.general && <Info info={[erreurs.general, 'erreur']} />}
      <form method="post" action={`/annonces/${a.id}/signaler`} className="flex flex-col gap-5 rounded-2xl border bg-card p-5 sm:p-6">
        <Selecteur label="Motif" name="motif" defaultValue={v.motif ?? ''} erreur={erreurs.motif} options={[['', 'Choisir'], ...motifs]} />
        <Champ label="Pourquoi cette annonce pose-t-elle problème ?" name="texte" multiligne rows={4} maxLength={1000} defaultValue={v.texte}
          aide="Soyez précis : ce qui est illicite ou contraire aux conditions d’utilisation, et pourquoi." erreur={erreurs.texte} />
        <div className="grid gap-5 sm:grid-cols-2">
          <Champ label="Votre nom" name="nom" autoComplete="name" maxLength={80} defaultValue={v.nom} erreur={erreurs.nom} />
          <Champ label="Votre adresse e-mail" name="email" type="email" autoComplete="email" maxLength={200} defaultValue={v.email} erreur={erreurs.email} />
        </div>
        <div className="flex flex-col gap-1">
          <Coche name="bonne_foi" value="oui" defaultChecked={v.bonne_foi} aria-invalid={erreurs.bonne_foi ? true : undefined}
            aria-describedby={erreurs.bonne_foi ? 'c-bonne-foi-erreur' : undefined}>
            Je déclare de bonne foi que les informations de ce signalement sont exactes et complètes.
          </Coche>
          {erreurs.bonne_foi && <FieldError id="c-bonne-foi-erreur">{erreurs.bonne_foi}</FieldError>}
        </div>
        <Button type="submit" variant="destructive" size="lg"><Flag aria-hidden="true" />Envoyer le signalement</Button>
      </form>
    </Page>
  );
}
