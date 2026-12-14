import { useState } from 'react';
import { ArrowLeft, Check, Copy, Plus, Printer, School, Share2, Tag, Users } from 'lucide-react';
import { article, pluriel } from '../../commun.js';
import { Button, buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useMonte } from '@/lib/monte';
import { Page } from '../composants/Cadre';
import { GrilleAnnonces } from '../composants/CarteAnnonce';
import { BoutonAlerte, type Proposition } from '../composants/BoutonAlerte';
import { Info } from '../composants/Info';
import { QR } from '../composants/QR';
import type { Carte, Info as InfoT, Moi } from '../types';

type Etab = { uai: string; nom: string; type: string; commune: string; familles: number; en_cours: number; membre: boolean };

const lienTexte = 'font-bold text-bleu underline-offset-4 hover:underline';

function Partage({ lien, invitation, uai }: { lien: string; invitation: string; uai: string }) {
  const monte = useMonte();
  const [copie, setCopie] = useState(false);
  const peutPartager = monte && 'share' in navigator;
  const peutCopier = monte && 'clipboard' in navigator;
  return (
    <section aria-labelledby="inviter" className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
      <h2 id="inviter" className="font-manuscrit text-2xl text-primary">Inviter d’autres familles</h2>
      <p>Plus il y a de familles, plus il y a d’annonces. Partagez ce lien dans le groupe de la classe, ou affichez-le à l’école.</p>
      <div className="flex flex-col gap-2">
        <label htmlFor="c-lien" className="font-bold">Lien à partager</label>
        <div className="flex gap-2">
          <Input id="c-lien" type="url" readOnly value={lien} className="flex-1" />
          {peutCopier && (
            <Button type="button" variant="outline" onClick={async () => { await navigator.clipboard.writeText(lien); setCopie(true); }}>
              {copie ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}{copie ? 'Lien copié' : 'Copier'}
            </Button>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-3">
        {peutPartager && (
          <Button type="button" onClick={() => navigator.share({ text: invitation }).catch(() => {})}><Share2 aria-hidden="true" />Partager</Button>
        )}
        <a href={`https://wa.me/?text=${encodeURIComponent(invitation)}`} rel="noopener" target="_blank" className={buttonVariants({ variant: 'outline' })}>WhatsApp</a>
        <a href={`/etablissements/${uai}/affiche`} className={buttonVariants({ variant: 'outline' })}><Printer aria-hidden="true" />Imprimer une affiche</a>
      </div>
    </section>
  );
}

export function Etablissement({ e, annonces, adresse, info, moi, alerte }: {
  e: Etab; annonces: Carte[]; adresse: string; info?: InfoT; moi: Moi | null; alerte: Proposition | null;
}) {
  const de = article(e.nom);
  const lien = `${adresse}/etablissements/${e.uai}`;
  const invitation = `Je donne et revends les fournitures de nos enfants sur Seconde Classe. Rejoignez les familles ${de}${e.nom} : ${lien}`;
  const suite = `/etablissements/${e.uai}`;
  return (
    <Page className="gap-5">
      <a href="/annonces" className="inline-flex min-h-11 w-fit items-center gap-2 font-bold text-muted-foreground hover:text-foreground"><ArrowLeft className="size-5" aria-hidden="true" />Retour aux annonces</a>
      <Info info={info} />
      <section className="papier-regle flex flex-col gap-3 rounded-2xl border py-8 pr-5 pl-16 sm:pr-8 sm:pl-24">
        <p className="flex items-center gap-2 text-muted-foreground"><School className="size-5" aria-hidden="true" />{`${e.type} · ${e.commune}`}</p>
        <h1 className="font-manuscrit text-3xl leading-tight text-primary sm:text-4xl">{e.nom}</h1>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 pt-1">
          <li className="flex items-center gap-2 font-bold"><Users className="size-5 text-primary" aria-hidden="true" />{`${pluriel(e.familles, 'famille')} inscrite${e.familles > 1 ? 's' : ''}`}</li>
          <li className="flex items-center gap-2 font-bold"><Tag className="size-5 text-primary" aria-hidden="true" />{`${pluriel(e.en_cours, 'annonce')} en cours`}</li>
        </ul>
      </section>

      {!moi ? (
        <section className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:p-6">
          <p className="text-lg">{`Les familles ${de}${e.nom} donnent et revendent leurs fournitures scolaires sur Seconde Classe. Créez un compte pour voir leurs annonces et proposer les vôtres.`}</p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg"><a href={`/compte?${new URLSearchParams({ inscription: '1', suite })}`}>Créer un compte</a></Button>
            <Button asChild size="lg" variant="outline"><a href={`/compte?${new URLSearchParams({ suite })}`}>Se connecter</a></Button>
          </div>
        </section>
      ) : (
        <>
          {!e.membre && (
            <form method="post" action={`/etablissements/${e.uai}/rejoindre`}>
              <Button type="submit" size="lg"><Plus aria-hidden="true" />Ajouter à mes établissements</Button>
            </form>
          )}
          <section aria-labelledby="leurs-annonces" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="leurs-annonces" className="mr-auto text-xl font-bold">Leurs annonces</h2>
              {e.en_cours > annonces.length && <a href={`/annonces?etab=${e.uai}`} className={lienTexte}>{`Voir les ${e.en_cours} annonces`}</a>}
              {alerte && <BoutonAlerte proposition={alerte} connecte retour={`/etablissements/${e.uai}`} libelle="Être prévenu des nouvelles annonces" />}
            </div>
            {annonces.length > 0
              ? <GrilleAnnonces annonces={annonces} retour={`/etablissements/${e.uai}`} connecte />
              : <p className="rounded-2xl border bg-card p-5">Pas encore d’annonce pour cet établissement. <a href="/donner" className={lienTexte}>Déposez la première</a>{` : les familles ${de}${e.nom} la verront ici.`}</p>}
          </section>
          <Partage lien={lien} invitation={invitation} uai={e.uai} />
        </>
      )}
    </Page>
  );
}

export function Affiche({ e, adresse, qr }: { e: { uai: string; nom: string; commune: string }; adresse: string; qr: { n: number; d: string } }) {
  const monte = useMonte();
  const lien = `${adresse}/etablissements/${e.uai}`;
  return (
    <Page etroite className="print:max-w-none print:p-0">
      <div className="flex flex-col gap-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <a href={`/etablissements/${e.uai}`} className="inline-flex min-h-11 items-center gap-2 font-bold text-muted-foreground hover:text-foreground"><ArrowLeft className="size-5" aria-hidden="true" />Retour à l’établissement</a>
          {/* sur petit écran, l'icône seule : le bouton, ajouté après l'hydratation, ne fait pas sauter la page à la ligne suivante */}
          {monte && <Button type="button" onClick={() => print()} className="max-sm:size-11 max-sm:px-0"><Printer aria-hidden="true" /><span className="max-sm:sr-only">Imprimer</span></Button>}
        </div>
        <p className="text-muted-foreground">Imprimez cette page (format A4) pour l’afficher à l’école, au panneau de l’APE ou la glisser dans le cahier de liaison.</p>
      </div>
      <article className="papier-regle flex flex-col items-center gap-6 rounded-2xl border px-8 py-10 text-center print:min-h-[265mm] print:justify-center print:gap-8 print:rounded-none print:border-0 print:py-4">
        <p className="font-manuscrit text-2xl text-primary">Seconde Classe</p>
        <h1 className="font-manuscrit text-4xl leading-tight text-primary sm:text-5xl">Une seconde rentrée</h1>
        <p className="max-w-lg text-xl font-bold">{`Les familles ${article(e.nom)}${e.nom} (${e.commune}) donnent et revendent leurs fournitures scolaires.`}</p>
        <QR {...qr} texte={lien} />
        <p>Scannez ce code, ou ouvrez <strong className="break-all">{lien}</strong></p>
        <ol className="flex max-w-lg list-decimal flex-col gap-2 pl-6 text-left text-lg">
          <li>{`Créez votre compte et choisissez ${e.nom}.`}</li>
          <li>Déposez ce dont vos enfants n’ont plus besoin : à donner ou à petit prix.</li>
          <li>Trouvez près de chez vous ce qu’il leur faut pour la rentrée.</li>
        </ol>
      </article>
    </Page>
  );
}
