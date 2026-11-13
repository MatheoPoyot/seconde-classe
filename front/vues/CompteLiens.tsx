import type { ReactNode } from 'react';
import { BellOff, KeyRound, MailCheck, MailQuestion, ShieldCheck } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Page, TitrePage } from '../composants/Cadre';
import { Champ } from '../composants/Champ';
import { Info } from '../composants/Info';
import type { Erreurs } from '../types';
import { MotDePasse } from './Compte';

type Props =
  | { mode: 'boite'; email: string }
  | { mode: 'verifier'; jeton: string | null }
  | { mode: 'oubli'; envoye?: boolean; email?: string }
  | { mode: 'nouveauMdp'; jeton: string | null; erreurs?: Erreurs }
  | { mode: 'confirmerEmail'; jeton: string | null; email?: string }
  | { mode: 'desabonnement'; cle: string; type: 'messages' | 'alertes'; fait: boolean };

const lien = 'font-bold text-bleu underline-offset-4 hover:underline';

function Carte({ Icone, titre, children }: { Icone: typeof MailCheck; titre: string; children: ReactNode }) {
  return (
    <Page etroite className="max-w-md">
      <TitrePage>{titre}</TitrePage>
      <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <Icone className="size-10 text-primary" aria-hidden="true" />
        {children}
      </div>
    </Page>
  );
}

// Redemander un lien d'activation : la même réponse, que l'adresse soit inscrite ou non.
function Renvoyer({ email = '' }: { email?: string }) {
  return (
    <form method="post" action="/compte/verification/renvoyer" className="flex flex-col gap-3 border-t pt-4">
      <Champ label="Votre adresse e-mail" name="email" id="c-email-renvoi" type="email" autoComplete="email" maxLength={200} defaultValue={email} required />
      <Button type="submit" variant="outline">Renvoyer le lien d’activation</Button>
    </form>
  );
}

const lienInvalide = 'Ce lien a déjà servi, ou il a expiré.';

// Les pages où mène un lien reçu par e-mail. Chacune agit par un bouton (POST) : une messagerie qui ouvre les liens
// d'elle-même ne déclenche rien.
export function CompteLiens(props: Props) {
  switch (props.mode) {
    case 'boite':
      return (
        <Carte Icone={MailCheck} titre="Vérifiez votre boîte">
          <p className="text-lg">{`Nous venons d’envoyer un lien à ${props.email}.`}</p>
          <p>Ouvrez-le pour activer votre compte. Il est valable 48 heures.</p>
          <p className="text-muted-foreground">Rien reçu après quelques minutes ? Regardez dans les indésirables, ou demandez un nouveau lien.</p>
          <Renvoyer email={props.email} />
        </Carte>
      );
    case 'verifier':
      return props.jeton ? (
        <Carte Icone={ShieldCheck} titre="Activer mon compte">
          <p>Un dernier clic, et votre compte est prêt.</p>
          <form method="post" action="/compte/verifier">
            <input type="hidden" name="jeton" value={props.jeton} />
            <Button type="submit" size="lg" className="w-full">Activer mon compte</Button>
          </form>
        </Carte>
      ) : (
        <Carte Icone={MailQuestion} titre="Activer mon compte">
          <p>{`${lienInvalide} Si votre compte est déjà activé, `}<a href="/compte" className={lien}>connectez-vous</a>. Sinon, demandez un nouveau lien.</p>
          <Renvoyer />
        </Carte>
      );
    case 'oubli':
      return props.envoye ? (
        <Carte Icone={MailCheck} titre="Mot de passe oublié">
          <p className="text-lg">{`Si un compte existe pour ${props.email}, nous venons de lui envoyer un lien.`}</p>
          <p>Il est valable une heure. Pensez à regarder dans les indésirables.</p>
          <a href="/compte" className={buttonVariants({ variant: 'outline' })}>Retour à la connexion</a>
        </Carte>
      ) : (
        <Carte Icone={KeyRound} titre="Mot de passe oublié">
          <p>Indiquez l’adresse de votre compte : nous vous enverrons un lien pour choisir un nouveau mot de passe.</p>
          <form method="post" action="/compte/oubli" className="flex flex-col gap-4">
            <Champ label="Adresse e-mail" name="email" type="email" autoComplete="email" maxLength={200} defaultValue={props.email} required />
            <Button type="submit" size="lg">Recevoir le lien</Button>
          </form>
        </Carte>
      );
    case 'nouveauMdp':
      return props.jeton ? (
        <Carte Icone={KeyRound} titre="Nouveau mot de passe">
          <p>Choisissez votre nouveau mot de passe. Vos autres appareils seront déconnectés.</p>
          <form method="post" action="/compte/nouveau-mot-de-passe" className="flex flex-col gap-4">
            <input type="hidden" name="jeton" value={props.jeton} />
            <MotDePasse id="c-mdp" nouveau aide="Au moins 8 caractères." erreur={props.erreurs?.mdp} label="Nouveau mot de passe" />
            <Button type="submit" size="lg">Enregistrer</Button>
          </form>
        </Carte>
      ) : (
        <Carte Icone={MailQuestion} titre="Nouveau mot de passe">
          <p>{`${lienInvalide} `}<a href="/compte/oubli" className={lien}>Demandez un nouveau lien</a>.</p>
        </Carte>
      );
    case 'confirmerEmail':
      return props.jeton ? (
        <Carte Icone={MailCheck} titre="Nouvelle adresse e-mail">
          <p>{`Confirmez que ${props.email} sera désormais l’adresse de votre compte.`}</p>
          <form method="post" action="/compte/confirmer-email">
            <input type="hidden" name="jeton" value={props.jeton} />
            <Button type="submit" size="lg" className="w-full">Confirmer la nouvelle adresse</Button>
          </form>
        </Carte>
      ) : (
        <Carte Icone={MailQuestion} titre="Nouvelle adresse e-mail">
          <p>{`${lienInvalide} Refaites la demande depuis `}<a href="/compte#securite" className={lien}>Mon compte</a>.</p>
        </Carte>
      );
    case 'desabonnement': {
      const quoi = props.type === 'messages' ? 'les e-mails de nouveaux messages' : 'le récapitulatif quotidien des alertes';
      return (
        <Carte Icone={BellOff} titre="Ne plus recevoir ces e-mails">
          {props.fait ? (
            <>
              <Info info={[`C’est fait : vous ne recevrez plus ${quoi}.`]} />
              <p>Vous pouvez les réactiver à tout moment dans <a href="/compte#courriels" className={lien}>Mon compte</a>.</p>
            </>
          ) : (
            <form method="post" action={`/courriels/${props.cle}?type=${props.type}`} className="flex flex-col gap-4">
              <p>{`Vous ne recevrez plus ${quoi}. Les e-mails liés à votre compte (sécurité, modération) continueront d’arriver.`}</p>
              <Button type="submit" size="lg">Ne plus les recevoir</Button>
            </form>
          )}
        </Carte>
      );
    }
  }
}
