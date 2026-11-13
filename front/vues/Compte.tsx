import { useState } from 'react';
import { Bell, Download, Eye, EyeOff, LogOut, Plus, School, Search, ShieldCheck, Star, Trash2, UserRound, X } from 'lucide-react';
import { pluriel } from '../../commun.js';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useMonte } from '@/lib/monte';
import { cn } from '@/lib/utils';
import { Page, TitrePage } from '../composants/Cadre';
import { Champ, Coche } from '../composants/Champ';
import { Info } from '../composants/Info';
import { Repli } from '../composants/Repli';
import type { EtablissementCourt, Erreurs, Info as InfoT, Moi } from '../types';

// Mot de passe, avec un bouton pour l'afficher (seulement avec JavaScript).
function MotDePasse({ id, nouveau, aide, erreur, label = 'Mot de passe' }: { id: string; nouveau?: boolean; aide?: string; erreur?: string; label?: string }) {
  const monte = useMonte();
  const [visible, setVisible] = useState(false);
  const note = erreur ? `${id}-erreur` : aide ? `${id}-aide` : undefined;
  return (
    <Field data-invalid={erreur ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        <Input id={id} name="mdp" type={visible ? 'text' : 'password'} autoComplete={nouveau ? 'new-password' : 'current-password'}
          aria-invalid={erreur ? true : undefined} aria-describedby={note} className={monte ? 'pr-12' : undefined} />
        {monte && (
          <button type="button" onClick={() => setVisible((v) => !v)} aria-pressed={visible} aria-label="Afficher le mot de passe"
            className="absolute top-0 right-0 grid size-11 place-items-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none">
            {visible ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
          </button>
        )}
      </div>
      {aide && !erreur && <FieldDescription id={`${id}-aide`}>{aide}</FieldDescription>}
      {erreur && <FieldError id={`${id}-erreur`}>{erreur}</FieldError>}
    </Field>
  );
}

export function Connexion({ inscription, v = {}, erreurs = {}, suite }: {
  inscription: boolean; v?: { prenom?: string; email?: string; majeur?: boolean }; erreurs?: Erreurs; suite: string;
}) {
  const vers = (insc: boolean) => `/compte?${new URLSearchParams({ ...(insc ? { inscription: '1' } : {}), ...(suite !== '/' ? { suite } : {}) })}`;
  const onglet = 'inline-flex h-11 flex-1 items-center justify-center rounded-lg px-3 font-bold text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-sm';
  return (
    <Page etroite className="max-w-md">
      <TitrePage intro={suite !== '/' ? 'Connectez-vous pour continuer.' : inscription ? 'Gratuit, réservé aux adultes : un parent publie pour ses enfants.' : 'Content de vous revoir.'}>
        {inscription ? 'Créer un compte' : 'Se connecter'}
      </TitrePage>
      <nav aria-label="Compte" className="flex gap-1 rounded-xl bg-muted p-1">
        <a href={vers(false)} aria-current={inscription ? undefined : 'page'} className={onglet}>Se connecter</a>
        <a href={vers(true)} aria-current={inscription ? 'page' : undefined} className={onglet}>Créer un compte</a>
      </nav>
      <form method="post" action={inscription ? '/compte/inscription' : '/compte/connexion'} className="flex flex-col gap-5 rounded-2xl border bg-card p-5 sm:p-6">
        <input type="hidden" name="suite" value={suite} />
        {erreurs.general && <Info info={[erreurs.general, 'erreur']} />}
        {inscription && (
          <Champ label="Prénom" name="prenom" autoComplete="given-name" maxLength={40} aide="Seul votre prénom est montré aux autres." defaultValue={v.prenom} erreur={erreurs.prenom} />
        )}
        <Champ label="Adresse e-mail" name="email" type="email" autoComplete="email" maxLength={200} defaultValue={v.email} erreur={erreurs.email} />
        <MotDePasse id="c-mdp" nouveau={inscription} aide={inscription ? 'Au moins 8 caractères.' : undefined} erreur={erreurs.mdp} />
        {inscription && (
          <div className="flex flex-col gap-1">
            <Coche name="majeur" value="oui" defaultChecked={v.majeur} aria-invalid={erreurs.majeur ? true : undefined} aria-describedby={erreurs.majeur ? 'c-majeur-erreur' : undefined}>J’ai 18 ans ou plus</Coche>
            {erreurs.majeur && <FieldError id="c-majeur-erreur">{erreurs.majeur}</FieldError>}
          </div>
        )}
        <Button type="submit" size="lg">{inscription ? 'Créer mon compte' : 'Se connecter'}</Button>
        {inscription && (
          <p className="text-sm text-muted-foreground">
            En créant un compte, vous acceptez les <a href="/conditions" className="font-bold text-bleu underline-offset-4 hover:underline">conditions d’utilisation</a> et
            la <a href="/confidentialite" className="font-bold text-bleu underline-offset-4 hover:underline">politique de confidentialité</a>.
          </p>
        )}
      </form>
    </Page>
  );
}

type Alerte = { id: number; texte: string; nouvelles: number };
type Avis = { note: number; texte: string; auteur: string };

function Section({ id, titre, intro, Icone, children, className }: {
  id: string; titre: string; intro?: string; Icone: typeof Bell; children: React.ReactNode; className?: string;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-titre`} className={cn('flex scroll-mt-20 flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6', className)}>
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-titre`} className="flex items-center gap-2 text-xl font-bold"><Icone className="size-5 text-primary" aria-hidden="true" />{titre}</h2>
        {intro && <p className="text-muted-foreground">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

const ligne = 'flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 border-b py-2 last:border-b-0';
const lienTexte = 'font-bold text-bleu underline-offset-4 hover:underline';

export function Compte({ v, erreurs, alertes, avis, info, etablissements, recherche = { nom: '', ville: '' }, trouves, moi }: {
  v: { prenom: string; ville: string }; erreurs: Erreurs; alertes: Alerte[]; avis: Avis[]; info?: InfoT; etablissements: EtablissementCourt[];
  recherche?: { nom: string; ville: string }; trouves?: EtablissementCourt[] | null; moi: Moi;
}) {
  const rubriques = [['profil', 'Profil'], ['etablissements', 'Mes établissements'], ['alertes', 'Mes alertes'], ['avis', 'Avis reçus'], ['donnees', 'Mes données'], ['suppression', 'Supprimer mon compte']];
  return (
    <Page>
      <TitrePage intro={`Bonjour ${moi.prenom} !`}>Mon compte</TitrePage>
      <Info info={info} />
      {moi.moderateur && (
        <a href="/moderation" className="flex min-h-14 items-center gap-3 rounded-2xl border border-primary/30 bg-primary/5 px-4 font-bold text-primary">
          <ShieldCheck className="size-5" aria-hidden="true" />{`Espace de modération${moi.a_moderer ? ` : ${moi.a_moderer} signalement${moi.a_moderer > 1 ? 's' : ''} à traiter` : ''}`}
        </a>
      )}
      <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav aria-label="Rubriques du compte" className="hidden lg:block">
          <ul className="sticky top-20 flex flex-col gap-1">
            {rubriques.map(([id, nom]) => (
              <li key={id}><a href={`#${id}`} className="flex h-11 items-center rounded-lg px-3 font-bold text-muted-foreground hover:bg-accent hover:text-foreground">{nom}</a></li>
            ))}
          </ul>
        </nav>

        <div className="flex min-w-0 flex-col gap-6">
          <Section id="profil" titre="Profil" Icone={UserRound}>
            <form method="post" action="/compte/profil" className="flex flex-col gap-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <Champ label="Prénom" name="prenom" autoComplete="given-name" maxLength={40} defaultValue={v.prenom} erreur={erreurs.prenom} />
                <Champ label="Ville" name="ville" autoComplete="address-level2" maxLength={80} aide="Pour chercher les annonces autour de chez vous." defaultValue={v.ville} erreur={erreurs.ville} />
              </div>
              <div className="flex flex-wrap gap-3">
                <Button type="submit">Enregistrer</Button>
                <Button type="submit" variant="outline" formAction="/compte/deconnexion"><LogOut aria-hidden="true" />Se déconnecter</Button>
              </div>
            </form>
          </Section>

          <Section id="etablissements" titre="Mes établissements" Icone={School}
            intro="L’école, le collège ou le lycée de vos enfants, trois au plus. Vous verrez les annonces que leurs familles leur destinent.">
            {etablissements.length > 0 && (
              <ul>
                {etablissements.map((e) => (
                  <li key={e.uai} className={ligne}>
                    <a href={`/etablissements/${e.uai}`} className={cn(lienTexte, 'flex-1')}>{`${e.nom} (${e.commune})`}</a>
                    <form method="post" action={`/etablissements/${e.uai}/quitter`}>
                      <Button type="submit" variant="ghost" size="sm" aria-label={`Retirer ${e.nom}`}><X aria-hidden="true" />Retirer</Button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
            {etablissements.length < 3 && (
              <form method="get" action="/compte#etablissements" role="search" aria-label="Chercher un établissement" className="flex flex-col gap-4 rounded-xl bg-muted/50 p-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Champ label="Nom de l’établissement" name="etab_nom" id="c-etab-nom" placeholder="Jules Verne" maxLength={80} defaultValue={recherche.nom} />
                  <Champ label="Ville" name="etab_ville" id="c-etab-ville" aide="Facultatif, pour affiner." maxLength={80} defaultValue={recherche.ville} />
                </div>
                <Button type="submit" variant="outline" className="self-start"><Search aria-hidden="true" />Chercher l’établissement</Button>
              </form>
            )}
            {trouves === null && <Info info={['L’annuaire de l’Éducation nationale ne répond pas, ou vous avez fait beaucoup de recherches. Réessayez dans un instant.', 'erreur']} />}
            {trouves?.length === 0 && <p>Aucun établissement ouvert ne correspond. Vérifiez l’orthographe, ou retirez la ville.</p>}
            {trouves && trouves.length > 0 && (
              <ul aria-label="Établissements trouvés">
                {trouves.map((e) => (
                  <li key={e.uai} className={ligne}>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="font-bold">{e.nom}</span>
                      <span className="text-sm text-muted-foreground">{`${e.type} · ${e.commune}`}</span>
                    </span>
                    <form method="post" action={`/etablissements/${e.uai}/rejoindre`}>
                      <input type="hidden" name="retour" value="/compte" />
                      <Button type="submit" variant="outline" size="sm" aria-label={`Ajouter ${e.nom}, ${e.commune}`}><Plus aria-hidden="true" />Ajouter</Button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section id="alertes" titre="Mes alertes" Icone={Bell}>
            {alertes.length === 0 ? (
              <p>Aucune alerte pour l’instant. Créez-en une depuis <a href="/" className={lienTexte}>Chercher</a>.</p>
            ) : (
              <ul>
                {alertes.map((al) => (
                  <li key={al.id} className={ligne}>
                    <a href={`/alertes/${al.id}`} className={cn(lienTexte, 'flex-1')}>{al.texte}</a>
                    {al.nouvelles > 0 && <Badge variant="secondary">{pluriel(al.nouvelles, 'nouvelle')}</Badge>}
                    <form method="post" action={`/alertes/${al.id}/supprimer`}>
                      <Button type="submit" variant="ghost" size="sm" aria-label={`Retirer l’alerte : ${al.texte}`}><X aria-hidden="true" />Retirer</Button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section id="avis" titre="Avis reçus" Icone={Star}>
            {avis.length === 0 ? <p>Pas encore d’avis.</p> : (
              <ul className="flex flex-col gap-3">
                {avis.map((r, i) => (
                  <li key={i} className="flex flex-col gap-1 rounded-xl bg-muted/50 p-4">
                    <p className="flex items-center gap-1 text-sm font-bold">
                      <Star className="size-4 fill-surligneur" aria-hidden="true" />{`${r.note} sur 5 · ${r.auteur}`}
                    </p>
                    {r.texte && <p className="whitespace-pre-line">{r.texte}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section id="donnees" titre="Mes données" Icone={Download}
            intro="Tout ce que le site garde sur vous : compte, annonces, messages, avis, et le journal des adresses de connexion de vos publications.">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Button asChild variant="outline"><a href="/compte/export" download><Download aria-hidden="true" />Télécharger mes données</a></Button>
              <a href="/confidentialite" className={lienTexte}>Politique de confidentialité</a>
            </div>
          </Section>

          <Section id="suppression" titre="Supprimer mon compte" Icone={Trash2} className="border-destructive/30"
            intro="Vos annonces seront effacées. Vos messages resteront chez les personnes avec qui vous échangiez, signés « Membre supprimé ». Vous ne pourrez rien récupérer.">
            <Repli variante="destructive" titre="Supprimer mon compte ?" description="Pour confirmer, indiquez votre mot de passe." ouvert={Boolean(erreurs.mdpSuppression)}
              className="sm:w-fit" declencheur={<><Trash2 aria-hidden="true" />Supprimer mon compte</>}>
              <form method="post" action="/compte/supprimer" className="flex flex-col gap-4">
                <MotDePasse id="c-mdp-suppression" label="Votre mot de passe" erreur={erreurs.mdpSuppression} />
                <Button type="submit" variant="destructive">Supprimer définitivement</Button>
              </form>
            </Repli>
          </Section>
        </div>
      </div>
    </Page>
  );
}
