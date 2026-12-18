import { useEffect, useState } from 'react';
import { Bell, ChevronDown, ChevronRight, Download, Eye, EyeOff, Gift, Heart, KeyRound, LogOut, Mail, MonitorSmartphone, School, ShieldCheck, Star, Trash2, UserRound, X } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useMonte } from '@/lib/monte';
import { cn } from '@/lib/utils';
import { Page, TitrePage } from '../composants/Cadre';
import { Champ, Coche } from '../composants/Champ';
import { ChercheEtablissement, type Suggestion } from '../composants/ChercheEtablissement';
import { Info } from '../composants/Info';
import { Repli } from '../composants/Repli';
import type { EtablissementCourt, Erreurs, Info as InfoT, Moi } from '../types';

// Mot de passe, avec un bouton pour l'afficher (seulement avec JavaScript).
export function MotDePasse({ id, nouveau, aide, erreur, label = 'Mot de passe', name = 'mdp' }: {
  id: string; nouveau?: boolean; aide?: string; erreur?: string; label?: string; name?: string;
}) {
  const monte = useMonte();
  const [visible, setVisible] = useState(false);
  const note = erreur ? `${id}-erreur` : aide ? `${id}-aide` : undefined;
  return (
    <Field data-invalid={erreur ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="relative">
        <Input id={id} name={name} type={visible ? 'text' : 'password'} autoComplete={nouveau ? 'new-password' : 'current-password'}
          aria-invalid={erreur ? true : undefined} aria-describedby={note} className={monte ? 'pr-12' : undefined} />
        {monte && (
          <button type="button" onClick={() => setVisible((v) => !v)} aria-pressed={visible} aria-label="Afficher le mot de passe"
            className="absolute top-0 right-0 grid size-11 place-items-center rounded-lg text-muted-foreground hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:outline-none">
            {visible ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
          </button>
        )}
      </div>
      {aide && !erreur && <FieldDescription id={`${id}-aide`}>{aide}</FieldDescription>}
      {erreur && <FieldError id={`${id}-erreur`}>{erreur}</FieldError>}
    </Field>
  );
}

export function Connexion({ inscription, v = {}, erreurs = {}, suite, nonVerifie = false, info }: {
  inscription: boolean; v?: { prenom?: string; email?: string; majeur?: boolean }; erreurs?: Erreurs; suite: string; nonVerifie?: boolean; info?: InfoT;
}) {
  const vers = (insc: boolean) => `/compte?${new URLSearchParams({ ...(insc ? { inscription: '1' } : {}), ...(suite !== '/' ? { suite } : {}) })}`;
  const onglet = 'inline-flex min-h-11 flex-1 items-center justify-center rounded-lg px-3 text-center text-balance font-bold text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-sm';
  return (
    <Page etroite className="max-w-md">
      <TitrePage intro={suite !== '/' ? 'Connectez-vous pour continuer.' : inscription ? 'Gratuit, réservé aux adultes : un parent publie pour ses enfants.' : 'Content de vous revoir.'}>
        {inscription ? 'Créer un compte' : 'Se connecter'}
      </TitrePage>
      <nav aria-label="Compte" className="flex flex-wrap gap-1 rounded-xl bg-muted p-1">
        <a href={vers(false)} aria-current={inscription ? undefined : 'page'} className={onglet}>Se connecter</a>
        <a href={vers(true)} aria-current={inscription ? 'page' : undefined} className={onglet}>Créer un compte</a>
      </nav>
      <form method="post" action={inscription ? '/compte/inscription' : '/compte/connexion'} className="flex flex-col gap-5 rounded-2xl border bg-card p-5 sm:p-6">
        <input type="hidden" name="suite" value={suite} />
        <Info info={info} />
        {erreurs.general && <Info info={[erreurs.general, 'erreur']} />}
        {inscription && (
          <Champ label="Prénom" name="prenom" autoComplete="given-name" maxLength={40} aide="Seul votre prénom est montré aux autres." defaultValue={v.prenom} erreur={erreurs.prenom} />
        )}
        <Champ label="Adresse e-mail" name="email" type="email" autoComplete="email" maxLength={200} defaultValue={v.email} erreur={erreurs.email} />
        <MotDePasse id="c-mdp" nouveau={inscription} aide={inscription ? 'Au moins 8 caractères.' : undefined} erreur={erreurs.mdp} />
        {!inscription && <a href="/compte/oubli" className="-mt-2 w-fit text-sm font-bold text-bleu underline-offset-4 hover:underline">Mot de passe oublié ?</a>}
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
      {nonVerifie && (
        <form method="post" action="/compte/verification/renvoyer" className="flex flex-col gap-3 rounded-2xl border bg-card p-5">
          <input type="hidden" name="email" value={v.email ?? ''} />
          <p>Le lien n’est plus valable, ou vous ne le trouvez pas ?</p>
          <Button type="submit" variant="outline">Renvoyer le lien d’activation</Button>
        </form>
      )}
    </Page>
  );
}

type Avis = { note: number; texte: string; auteur: string };

function Section({ id, titre, intro, Icone, children, className, repliee }: {
  id: string; titre: string; intro?: string; Icone: typeof Bell; children: React.ReactNode; className?: string;
  // réglage rare : replié sous son titre (ouvert d'office quand un de ses champs est en erreur)
  repliee?: { ouverte: boolean };
}) {
  if (repliee) {
    return (
      <details id={id} open={repliee.ouverte} className={cn('group/section scroll-mt-20 rounded-2xl border bg-card', className)}>
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2 px-5 text-lg font-bold sm:px-6 [&::-webkit-details-marker]:hidden">
          <Icone className="size-5 text-primary" aria-hidden="true" /><h2 id={`${id}-titre`}>{titre}</h2>
          <ChevronDown className="ml-auto size-5 text-muted-foreground transition-transform group-open/section:rotate-180" aria-hidden="true" />
        </summary>
        <div className="flex flex-col gap-4 px-5 pb-5 sm:px-6 sm:pb-6">
          {intro && <p className="text-muted-foreground">{intro}</p>}
          {children}
        </div>
      </details>
    );
  }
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

export function Compte({ v, erreurs, alertes, avis, info, etablissements, recherche = '', trouves, moi, email, courriels }: {
  v: { prenom: string; ville: string }; erreurs: Erreurs; alertes: { nb: number; nouveautes: number }; avis: Avis[]; info?: InfoT; etablissements: EtablissementCourt[];
  recherche?: string; trouves?: Suggestion[] | null; moi: Moi; email: string; courriels: { messages: boolean; alertes: boolean };
}) {
  // le sommaire (#securite, #courriels…) déplie la rubrique repliée qu'il vise : sinon on arrive sur une rubrique fermée
  useEffect(() => {
    const deplier = () => {
      const cible = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (cible instanceof HTMLDetailsElement && !cible.open) { cible.open = true; cible.scrollIntoView(); }
    };
    deplier();
    addEventListener('hashchange', deplier);
    return () => removeEventListener('hashchange', deplier);
  }, []);
  const raccourcis = [
    { href: '/donner/mes', texte: 'Mes annonces', Icone: Gift, detail: '' },
    { href: '/annonces?favoris=1', texte: 'Mes favoris', Icone: Heart, detail: moi.nb_favoris ? String(moi.nb_favoris) : '' },
    { href: '/alertes', texte: 'Mes alertes', Icone: Bell, detail: alertes.nouveautes ? `${alertes.nouveautes} nouvelle${alertes.nouveautes > 1 ? 's' : ''}` : alertes.nb ? String(alertes.nb) : '' },
  ];
  const rubriques = [['profil', 'Profil'], ['etablissements', 'Mes établissements'], ['avis', 'Avis reçus'], ['securite', 'Sécurité'], ['courriels', 'E-mails'], ['donnees', 'Mes données'], ['suppression', 'Supprimer mon compte']];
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
        {/* sommaire : une rangée qui défile sur téléphone, une colonne sur grand écran */}
        <div className="flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          {/* ce qu'on vient chercher dans son compte, en tête : ses annonces, ses favoris, ses alertes */}
          <nav aria-label="Raccourcis du compte">
            <ul className="divide-y rounded-2xl border bg-card lg:divide-y-0 lg:border-0 lg:bg-transparent">
              {raccourcis.map(({ href, texte, Icone, detail }) => (
                <li key={href}>
                  <a href={href} className="flex min-h-14 items-center gap-3 px-4 font-bold hover:bg-accent lg:min-h-11 lg:rounded-lg lg:px-3">
                    <Icone className="size-5 shrink-0 text-primary" aria-hidden="true" />{texte}
                    {detail && <span className="text-sm font-normal text-muted-foreground">{detail}</span>}
                    <ChevronRight className="ml-auto size-5 text-muted-foreground" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <nav aria-label="Rubriques du compte" className="max-lg:hidden">
            <ul className="flex flex-col gap-1 border-t pt-3">
              {rubriques.map(([id, nom]) => (
                <li key={id}>
                  <a href={`#${id}`} onClick={() => { const d = document.getElementById(id); if (d instanceof HTMLDetailsElement) d.open = true; }} className="flex h-11 items-center rounded-lg px-3 font-bold text-muted-foreground hover:bg-accent hover:text-foreground">{nom}</a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Section id="profil" titre="Profil" Icone={UserRound}>
            <form method="post" action="/compte/profil" className="flex flex-col gap-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <Champ label="Prénom" name="prenom" autoComplete="given-name" maxLength={40} defaultValue={v.prenom} erreur={erreurs.prenom} />
                <Champ label="Ville" name="ville" autoComplete="address-level2" maxLength={80} aide="Pour chercher les annonces autour de chez vous." defaultValue={v.ville} erreur={erreurs.ville} />
              </div>
              <Button type="submit" className="self-start">Enregistrer</Button>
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
            {etablissements.length < 3 && <ChercheEtablissement recherche={recherche} trouves={trouves} />}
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

          <Section id="securite" titre="Sécurité" Icone={KeyRound} repliee={{ ouverte: Boolean(erreurs.mdpActuel || erreurs.mdpNouveau || erreurs.emailNouveau || erreurs.mdpEmail) }}>
            <p>{`Adresse e-mail du compte : ${email}`}</p>
            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Repli titre="Changer de mot de passe" description="Vos autres appareils seront déconnectés." className="sm:w-auto"
                ouvert={Boolean(erreurs.mdpActuel || erreurs.mdpNouveau)} declencheur={<><KeyRound aria-hidden="true" />Changer de mot de passe</>}>
                <form method="post" action="/compte/mot-de-passe" className="flex flex-col gap-4">
                  <MotDePasse id="c-mdp-actuel" name="actuel" label="Mot de passe actuel" erreur={erreurs.mdpActuel} />
                  <MotDePasse id="c-mdp-nouveau" name="nouveau" nouveau label="Nouveau mot de passe" aide="Au moins 8 caractères." erreur={erreurs.mdpNouveau} />
                  <Button type="submit">Changer de mot de passe</Button>
                </form>
              </Repli>
              <Repli titre="Changer d’adresse e-mail" description="Un lien de confirmation partira vers la nouvelle adresse ; elle ne remplacera l’ancienne qu’une fois confirmée."
                className="sm:w-auto" ouvert={Boolean(erreurs.emailNouveau || erreurs.mdpEmail)} declencheur={<><Mail aria-hidden="true" />Changer d’adresse e-mail</>}>
                <form method="post" action="/compte/email" className="flex flex-col gap-4">
                  <Champ label="Nouvelle adresse e-mail" name="email" id="c-email-nouveau" type="email" autoComplete="email" maxLength={200} erreur={erreurs.emailNouveau} />
                  <MotDePasse id="c-mdp-email" label="Votre mot de passe" erreur={erreurs.mdpEmail} />
                  <Button type="submit">Recevoir le lien de confirmation</Button>
                </form>
              </Repli>
              <form method="post" action="/compte/deconnexion-partout">
                <Button type="submit" variant="outline" className="w-full sm:w-auto"><MonitorSmartphone aria-hidden="true" />Se déconnecter de tous les appareils</Button>
              </form>
            </div>
          </Section>

          <Section id="courriels" titre="E-mails" Icone={Mail} repliee={{ ouverte: false }}
            intro="Les e-mails liés à votre compte (activation, mot de passe, modération) partent toujours. Ceux-ci, vous les choisissez :">
            <form method="post" action="/compte/courriels" className="flex flex-col gap-3">
              <Coche name="messages" value="oui" defaultChecked={courriels.messages}>Quand on m’écrit (au plus un e-mail par heure et par conversation)</Coche>
              <Coche name="alertes" value="oui" defaultChecked={courriels.alertes}>Le récapitulatif quotidien de mes alertes, à 18 h</Coche>
              <Button type="submit" variant="outline" className="self-start">Enregistrer</Button>
            </form>
          </Section>

          <Section id="donnees" titre="Mes données" Icone={Download} repliee={{ ouverte: false }}
            intro="Tout ce que le site garde sur vous : compte, annonces, messages, avis, et le journal des adresses de connexion de vos publications.">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <Button asChild variant="outline"><a href="/compte/export" download><Download aria-hidden="true" />Télécharger mes données</a></Button>
              <a href="/confidentialite" className={lienTexte}>Politique de confidentialité</a>
            </div>
          </Section>

          <Section id="suppression" titre="Supprimer mon compte" Icone={Trash2} className="border-destructive/30" repliee={{ ouverte: Boolean(erreurs.mdpSuppression) }}
            intro="Vos annonces seront effacées. Vos messages resteront chez les personnes avec qui vous échangiez, signés « Membre supprimé ». Vous ne pourrez rien récupérer.">
            <Repli variante="destructive" titre="Supprimer mon compte ?" description="Pour confirmer, indiquez votre mot de passe." ouvert={Boolean(erreurs.mdpSuppression)}
              className="sm:w-fit" declencheur={<><Trash2 aria-hidden="true" />Supprimer mon compte</>}>
              <form method="post" action="/compte/supprimer" className="flex flex-col gap-4">
                <MotDePasse id="c-mdp-suppression" label="Votre mot de passe" erreur={erreurs.mdpSuppression} />
                <Button type="submit" variant="destructive">Supprimer définitivement</Button>
              </form>
            </Repli>
          </Section>

          <form method="post" action="/compte/deconnexion" className="flex justify-center">
            <Button type="submit" variant="ghost"><LogOut aria-hidden="true" />Se déconnecter</Button>
          </form>
        </div>
      </div>
    </Page>
  );
}
