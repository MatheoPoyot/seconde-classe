import type { ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import { Page, TitrePage } from '../composants/Cadre';

// Brouillons à compléter et à faire relire avant l'ouverture du site. Chaque <Trou> est une information que seul
// l'éditeur du site peut donner : elle s'affiche surlignée tant qu'elle n'est pas remplie.
const MISE_A_JOUR = '13 novembre 2026';

function Trou({ children }: { children: ReactNode }) {
  return <mark className="surligne rounded-sm bg-transparent px-0.5 text-foreground">{`[${children}]`}</mark>;
}

function Section({ id, titre, children }: { id?: string; titre: string; children: ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-20 flex-col gap-3">
      <h2 className="text-xl font-bold">{titre}</h2>
      {children}
    </section>
  );
}

const Liste = ({ children }: { children: ReactNode }) => <ul className="flex list-disc flex-col gap-1.5 pl-6">{children}</ul>;
const lien = 'font-bold text-bleu underline-offset-4 hover:underline';

function Contact({ contact }: { contact: string | null }) {
  return contact ? <a href={`mailto:${contact}`} className={lien}>{contact}</a> : <Trou>adresse e-mail de contact</Trou>;
}

function MentionsLegales({ contact }: { contact: string | null }) {
  return (
    <>
      <Section titre="Éditeur du site">
        <p>Seconde Classe est édité par <Trou>nom et prénom, ou nom de l’association et son numéro RNA</Trou>, <Trou>adresse postale</Trou>.</p>
        <p>Contact : <Contact contact={contact} />.</p>
        <p>Directeur ou directrice de la publication : <Trou>nom et prénom</Trou>.</p>
      </Section>
      <Section titre="Hébergeur">
        <p><Trou>raison sociale de l’hébergeur</Trou>, <Trou>adresse</Trou>, <Trou>téléphone</Trou>.</p>
      </Section>
      <Section titre="Signaler un contenu">
        <p>
          Chaque annonce a un bouton « Signaler cette annonce », utilisable sans compte. Dans une conversation, un membre peut signaler ou bloquer
          l’autre personne. Vous pouvez aussi écrire à <Contact contact={contact} />.
        </p>
      </Section>
      <Section titre="Crédits">
        <Liste>
          <li>Polices Playwrite FR Moderne et Atkinson Hyperlegible Next, sous licence SIL Open Font License.</li>
          <li>Icônes Lucide, sous licence ISC.</li>
          <li>Établissements : annuaire de l’éducation, ministère de l’Éducation nationale, sous Licence Ouverte 2.0.</li>
          <li>Communes : API Géo, geo.api.gouv.fr.</li>
          <li>
            Photos de la page d’accueil, Wikimedia Commons, redimensionnées :{' '}
            <a href="https://commons.wikimedia.org/wiki/File:Colored_pencils_lined_up_on_pink_surface.jpg" className={lien}>crayons alignés</a>, Artsy Crafty, CC0 ;{' '}
            <a href="https://commons.wikimedia.org/wiki/File:School_pencil_cases.jpg" className={lien}>trousses d’écolier</a>, ABX,{' '}
            <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" className={lien}>CC BY-SA 4.0</a> ;{' '}
            <a href="https://commons.wikimedia.org/wiki/File:Colored_wood_pencils_25.jpg" className={lien}>pot de crayons de couleur</a>, Pinakpani,{' '}
            <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" className={lien}>CC BY-SA 4.0</a>.
          </li>
        </Liste>
      </Section>
    </>
  );
}

function Conditions({ contact }: { contact: string | null }) {
  return (
    <>
      <Section titre="1. Ce que fait Seconde Classe">
        <p>
          Seconde Classe met en relation des familles qui donnent ou revendent des fournitures scolaires d’occasion. Le site ne vend rien, ne prend
          aucune commission et ne gère ni paiement ni livraison : les objets se remettent en main propre.
        </p>
      </Section>
      <Section titre="2. Votre compte">
        <Liste>
          <li>Le site est réservé aux adultes. Un parent publie pour ses enfants.</li>
          <li>Les informations de votre compte doivent être exactes. Une personne, un compte.</li>
          <li>Votre mot de passe est personnel : ne le communiquez à personne.</li>
        </Liste>
      </Section>
      <Section titre="3. Les annonces">
        <Liste>
          <li>Une annonce porte sur des fournitures ou objets liés à la scolarité : cahiers, manuels, calculatrices, cartables, matériel de géométrie, d’arts ou de sport…</li>
          <li>La description est honnête, la photo montre l’objet lui-même, le lieu de remise est un lieu public.</li>
          <li>Vous êtes responsable de ce que vous publiez.</li>
        </Liste>
      </Section>
      <Section id="objets-interdits" titre="4. Objets et contenus interdits">
        <Liste>
          <li>Armes et objets dangereux (le petit matériel scolaire courant, comme un compas, reste autorisé).</li>
          <li>Médicaments, produits chimiques, aliments.</li>
          <li>Contrefaçons et copies illicites : manuels photocopiés, logiciels ou livres numériques piratés.</li>
          <li>Objets volés.</li>
          <li>Contenus haineux, violents, à caractère sexuel ou contraires à la loi.</li>
          <li>Photos où apparaît une personne reconnaissable, en particulier un enfant.</li>
          <li>Adresse, numéro de téléphone ou autre donnée personnelle dans une annonce.</li>
          <li>Publicité, services, demandes d’argent à l’avance.</li>
        </Liste>
      </Section>
      <Section titre="5. Les échanges et la remise">
        <Liste>
          <li>Échangez par la messagerie du site, sans donner votre adresse ni votre numéro.</li>
          <li>Retrouvez-vous dans un lieu public, comme la sortie de l’école. Ne payez jamais à l’avance.</li>
          <li>Seconde Classe n’intervient pas dans l’échange : les membres en sont seuls responsables.</li>
          <li>Restez courtois. Harcèlement, insultes, menaces et démarchage sont interdits.</li>
        </Liste>
      </Section>
      <Section titre="6. Signalements et modération">
        <Liste>
          <li>Tout le monde, même sans compte, peut signaler une annonce. Un membre peut signaler ou bloquer un autre membre depuis une conversation.</li>
          <li>Les signalements sont examinés par l’équipe de modération. Elle peut masquer une annonce ou suspendre un compte.</li>
          <li>Chaque décision est motivée : la personne concernée en voit le motif et l’explication.</li>
          <li>Pour contester une décision, écrivez à <Contact contact={contact} />. Un signalement abusif peut lui-même entraîner une suspension.</li>
        </Liste>
      </Section>
      <Section titre="7. Responsabilité">
        <p>
          Seconde Classe héberge les contenus publiés par ses membres, sans les vérifier à l’avance. Il retire promptement un contenu manifestement
          illicite dès qu’il lui est signalé.
        </p>
      </Section>
      <Section titre="8. Supprimer son compte">
        <p>
          Vous pouvez supprimer votre compte à tout moment depuis « Mon compte ». Vos annonces sont effacées ; vos messages restent visibles de la
          personne avec qui vous échangiez, signés « Membre supprimé ». La <a href="/confidentialite" className={lien}>politique de confidentialité</a> détaille ce
          qui est conservé, et combien de temps.
        </p>
      </Section>
      <Section titre="9. Évolution des conditions">
        <p>Ces conditions peuvent évoluer ; la date de mise à jour figure en haut de la page. Elles sont soumises au droit français.</p>
      </Section>
    </>
  );
}

function Confidentialite({ contact }: { contact: string | null }) {
  return (
    <>
      <Section titre="Qui est responsable de vos données">
        <p><Trou>nom de l’éditeur du site</Trou>, joignable à <Contact contact={contact} />.</p>
      </Section>
      <Section titre="Ce que le site enregistre">
        <Liste>
          <li>Votre compte : prénom, adresse e-mail, mot de passe (enregistré sous une forme chiffrée, que personne ne peut relire), ville, date à laquelle vous avez déclaré être majeur.</li>
          <li>Les établissements que vous suivez.</li>
          <li>Vos annonces et leurs photos. Les métadonnées des photos, dont la position GPS, sont effacées à l’envoi.</li>
          <li>Vos messages, avis, alertes, favoris, blocages et signalements.</li>
          <li>À chaque publication (inscription, annonce, message, avis, signalement) : l’adresse IP, le port et la date, comme la loi l’impose aux hébergeurs.</li>
          <li>Un cookie de session, pour rester connecté.</li>
        </Liste>
      </Section>
      <Section titre="Pourquoi">
        <Liste>
          <li>Faire fonctionner le service que vous demandez : compte, annonces, messagerie, alertes (exécution des conditions d’utilisation).</li>
          <li>Protéger les membres : limites de tentatives, blocage, modération (intérêt légitime).</li>
          <li>Respecter la loi : conservation des données d’identification, traitement des signalements (obligation légale).</li>
        </Liste>
      </Section>
      <Section titre="Qui les voit">
        <Liste>
          <li>Les autres membres voient votre prénom, vos annonces, la ville de vos annonces et les avis que vous recevez. Le lieu de remise et l’établissement d’une annonce ne sont montrés qu’aux membres connectés.</li>
          <li>L’hébergeur du site, <Trou>nom de l’hébergeur</Trou>, qui stocke les données en <Trou>pays</Trou>.</li>
          <li>Deux services publics reçoivent seulement ce que vous tapez : le nom d’une ville (geo.api.gouv.fr) et le nom d’un établissement (annuaire de l’éducation).</li>
          <li>Les autorités judiciaires, sur réquisition.</li>
        </Liste>
        <p>Aucune donnée n’est vendue ni utilisée pour de la publicité.</p>
      </Section>
      <Section titre="Combien de temps">
        <Liste>
          <li>Votre compte et son contenu : tant que vous le gardez. Un compte jamais activé (lien de l’e-mail jamais ouvert) est effacé au bout de 30 jours.</li>
          <li>Quand vous supprimez votre compte : annonces, favoris, alertes et établissements sont effacés aussitôt. Vos messages restent chez la personne avec qui vous échangiez, signés « Membre supprimé ». Votre prénom et votre adresse e-mail sont gardés un an à part, puis effacés.</li>
          <li>Adresses IP et ports des publications : un an.</li>
          <li>Signalements : un an après leur traitement. Décisions de modération : <Trou>durée à définir</Trou>.</li>
          <li>Sessions de connexion : 30 jours.</li>
        </Liste>
      </Section>
      <Section titre="Vos droits">
        <Liste>
          <li>Accès et portabilité : « Télécharger mes données » dans Mon compte.</li>
          <li>Rectification : modifiez votre profil et vos annonces dans Mon compte et Donner.</li>
          <li>Effacement : « Supprimer mon compte », dans Mon compte.</li>
          <li>Opposition, limitation, ou toute question : <Contact contact={contact} />.</li>
          <li>Réclamation : auprès de la CNIL, sur <a href="https://www.cnil.fr" className={lien} rel="noopener">cnil.fr</a>.</li>
        </Liste>
      </Section>
      <Section titre="Cookies">
        <p>Le site n’utilise qu’un cookie, celui de la session, indispensable pour rester connecté. Aucune mesure d’audience, aucune publicité : il n’y a donc pas de bandeau de cookies.</p>
      </Section>
    </>
  );
}

const PAGES = {
  'mentions-legales': ['Mentions légales', MentionsLegales],
  conditions: ['Conditions d’utilisation', Conditions],
  confidentialite: ['Politique de confidentialité', Confidentialite],
} as const;

export function Legal({ page, contact }: { page: keyof typeof PAGES; contact: string | null }) {
  const [titre, Contenu] = PAGES[page];
  return (
    <Page etroite>
      <TitrePage intro={`Mise à jour le ${MISE_A_JOUR}.`}>{titre}</TitrePage>
      <p className="flex items-start gap-2 rounded-xl border border-surligneur bg-surligneur/20 p-3 text-sm">
        <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Version de travail : les passages surlignés sont à compléter, et le texte à faire relire avant l’ouverture du site.
      </p>
      <article className="flex flex-col gap-8 rounded-2xl border bg-card p-5 leading-relaxed sm:p-8">
        <Contenu contact={contact} />
      </article>
      <nav aria-label="Pages légales" className="flex flex-wrap gap-x-5 text-muted-foreground">
        {Object.entries(PAGES).filter(([cle]) => cle !== page).map(([cle, [nom]]) => (
          <a key={cle} href={`/${cle}`} className="inline-flex min-h-11 items-center underline-offset-4 hover:text-foreground hover:underline">{nom}</a>
        ))}
      </nav>
    </Page>
  );
}
