import { useContext, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Camera, CircleAlert, Ellipsis, Gift, ImagePlus, Pencil, Plus, School, Tag, Trash2 } from 'lucide-react';
import { CATEGORIES, ETATS, NIVEAUX, urlPhoto } from '../../commun.js';
import {
  AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { FieldError } from '@/components/ui/field';
import { useMonte } from '@/lib/monte';
import { cn } from '@/lib/utils';
import { Page, TitrePage } from '../composants/Cadre';
import { CarteAnnonce } from '../composants/CarteAnnonce';
import { Champ, Selecteur } from '../composants/Champ';
import { IconeCategorie } from '../composants/IconeCategorie';
import { Info } from '../composants/Info';
import { Prix } from '../composants/Prix';
import { Repli } from '../composants/Repli';
import { Horloge, useQuand } from '../horloge';
import type { Carte, EtablissementCourt, Erreurs, Info as InfoT } from '../types';

function Onglets({ actuel, nbMes, edition }: { actuel: 'deposer' | 'mes'; nbMes: number; edition?: boolean }) {
  const onglet = 'inline-flex h-11 flex-auto items-center justify-center gap-2 rounded-lg px-3 font-bold text-muted-foreground transition-colors hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:text-foreground aria-[current=page]:shadow-sm sm:flex-none';
  return (
    <nav aria-label="Donner" className="flex w-full gap-1 rounded-xl bg-muted p-1 sm:w-fit">
      <a href="/donner" aria-current={actuel === 'deposer' ? 'page' : undefined} className={onglet}>
        {edition ? <Pencil className="size-4" aria-hidden="true" /> : <Plus className="size-4" aria-hidden="true" />}
        {edition ? 'Modifier' : 'Déposer'}<span className="hidden sm:inline">{edition ? ' l’annonce' : ' une annonce'}</span>
      </a>
      <a href="/donner/mes" aria-current={actuel === 'mes' ? 'page' : undefined} className={onglet}>
        Mes annonces<span className="rounded-full bg-foreground/10 px-2 text-sm tabular-nums">{nbMes}</span>
      </a>
    </nav>
  );
}

type Formulaire = {
  id: number | null; mode: string; prix: string; titre: string; categorie: string; niveau: string; etat: string;
  description: string; ville: string; remise: string; uai: string; photo_v: string | null;
};

const NOMS: Record<string, string> = {
  mode: 'Donner ou revendre', prix: 'Prix', titre: 'Titre', categorie: 'Catégorie', niveau: 'Niveau', etat: 'État',
  description: 'Description', photo: 'Photo', ville: 'Ville', remise: 'Lieu de remise', uai: 'Établissement',
};

// Avant l'envoi, la photo est réduite pour partir plus vite. Le serveur la réencode de toute façon (métadonnées, GPS).
async function reduire(champ: HTMLInputElement, fichier: File) {
  try {
    const image = await createImageBitmap(fichier);
    const r = Math.min(1, 1600 / Math.max(image.width, image.height));
    const toile = Object.assign(document.createElement('canvas'), { width: Math.round(image.width * r), height: Math.round(image.height * r) });
    const ctx = toile.getContext('2d')!;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, toile.width, toile.height);
    ctx.drawImage(image, 0, 0, toile.width, toile.height);
    const jpeg = await new Promise<Blob | null>((ok) => toile.toBlob(ok, 'image/jpeg', 0.85));
    if (!jpeg) return;
    const liste = new DataTransfer();
    liste.items.add(new File([jpeg], 'photo.jpg', { type: 'image/jpeg' }));
    champ.files = liste.files;
  } catch {
    // navigateur trop ancien : la photo d'origine part telle quelle, le serveur la vérifie
  }
}

const CLE_BROUILLON = 'seconde-classe:brouillon-donner';
// sessionStorage : propre à l'onglet, effacé à sa fermeture (rien ne reste sur un téléphone prêté) ; indisponible = pas de brouillon
function lireBrouillon(): Record<string, string> | null {
  try { return JSON.parse(sessionStorage.getItem(CLE_BROUILLON) ?? 'null'); } catch { return null; }
}
function ecrireBrouillon(form: HTMLFormElement) {
  const champs = [...new FormData(form)].filter((e): e is [string, string] => typeof e[1] === 'string' && e[0] !== 'id');
  try { sessionStorage.setItem(CLE_BROUILLON, JSON.stringify(Object.fromEntries(champs))); } catch { /* stockage plein ou refusé */ }
}
function effacerBrouillon() {
  try { sessionStorage.removeItem(CLE_BROUILLON); } catch { /* idem */ }
}

function Etape({ n, titre, children }: { n: number; titre: string; children: React.ReactNode }) {
  return (
    // sur téléphone, chaque étape prend toute la largeur : les champs gagnent la place des marges
    <section aria-labelledby={`etape-${n}`} className="flex flex-col gap-5 border-y bg-card px-4 py-5 max-sm:-mx-4 sm:rounded-2xl sm:border sm:p-6">
      <h2 id={`etape-${n}`} className="flex items-center gap-3 text-lg font-bold">
        <span aria-hidden="true" className="grid size-8 place-items-center rounded-full bg-surligneur text-base">{n}</span>
        {titre}
      </h2>
      {children}
    </section>
  );
}

export function Donner({ f, erreurs, nbMes, photoPerdue, etablissements = [] }: {
  f: Formulaire; erreurs: Erreurs; nbMes: number; photoPerdue: boolean; etablissements: EtablissementCourt[];
}) {
  const maintenant = useContext(Horloge);
  const [apercu, setApercu] = useState(f);
  const [photo, setPhoto] = useState<{ url: string; nom: string } | null>(null);
  const champsEnErreur = Object.keys(erreurs).filter((k) => k !== 'general');
  const formulaire = useRef<HTMLFormElement>(null);
  const [repris, setRepris] = useState(false);

  // Un dépôt commencé à la sortie de l'école survit à un appel, un changement d'appli ou un rechargement :
  // les champs (sauf la photo) sont gardés dans l'onglet, puis repris sur un formulaire vide.
  useEffect(() => {
    if (f.id || f.titre || f.description) return;
    const brouillon = lireBrouillon();
    if (!brouillon) return;
    for (const [nom, valeur] of Object.entries(brouillon)) {
      const champ = formulaire.current?.elements.namedItem(nom);
      if (champ && !(champ instanceof HTMLInputElement && champ.type === 'file') && 'value' in champ) champ.value = valeur;
    }
    setApercu((a) => ({ ...a, ...brouillon }));
    setRepris(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const changer = (e: FormEvent<HTMLFormElement>) => {
    const champ = e.target as HTMLInputElement;
    if (champ.name in apercu) setApercu((a) => ({ ...a, [champ.name]: champ.value }));
    if (!f.id) ecrireBrouillon(e.currentTarget);
  };
  const repartir = () => {
    formulaire.current?.reset();
    effacerBrouillon();
    setApercu(f);
    setRepris(false);
  };
  const choisirPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const fichier = e.currentTarget.files?.[0];
    if (photo) URL.revokeObjectURL(photo.url);
    setPhoto(fichier ? { url: URL.createObjectURL(fichier), nom: fichier.name } : null);
    if (fichier) await reduire(e.currentTarget, fichier);
  };

  const carte: Carte = {
    id: f.id ?? 0, titre: apercu.titre || 'Titre de votre annonce', mode: apercu.mode === 'vente' ? 'vente' : 'don', prix: apercu.prix,
    categorie: apercu.categorie, niveau: apercu.niveau || 'Niveau', etat: apercu.etat || 'État', ville: apercu.ville || 'Ville',
    statut: 'active', cree_le: new Date(maintenant).toISOString(), photo_v: null, km: null, favori: false, mien: true,
  };
  const choix = (mode: 'don' | 'vente', Icone: typeof Gift, titre: string, texte: string) => (
    <label className="flex flex-1 cursor-pointer items-center gap-3 rounded-xl border-2 border-input bg-card p-3 transition-colors sm:items-start sm:p-4 hover:bg-accent has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring">
      <input type="radio" name="mode" value={mode} id={`c-mode-${mode}`} defaultChecked={f.mode === mode} className="size-5 shrink-0 accent-primary sm:mt-1"
        aria-describedby={erreurs.mode ? 'c-mode-erreur' : undefined} />
      <span className="flex flex-col">
        <span className="flex items-center gap-2 text-lg font-bold"><Icone className="size-5 text-primary" aria-hidden="true" />{titre}</span>
        <span className="text-muted-foreground max-sm:sr-only">{texte}</span>
      </span>
    </label>
  );

  return (
    <Page className="gap-5">
      <TitrePage>Donner ou revendre</TitrePage>
      <Onglets actuel="deposer" nbMes={nbMes} edition={Boolean(f.id)} />
      {champsEnErreur.length > 0 || erreurs.general ? (
        <Alert variant="destructive" className="border-destructive/50 bg-destructive/5">
          <CircleAlert aria-hidden="true" />
          <AlertTitle className="line-clamp-none text-base font-bold">{erreurs.general ?? 'Votre annonce n’est pas encore en ligne. Corrigez les champs signalés.'}</AlertTitle>
          {champsEnErreur.length > 0 && (
            <AlertDescription>
              <ul className="flex list-disc flex-col gap-1 pl-5">
                {champsEnErreur.map((k) => (
                  <li key={k}><a href={k === 'mode' ? '#c-mode-don' : `#c-${k}`} className="font-bold underline underline-offset-4">{NOMS[k] ?? k}</a>{` : ${erreurs[k]}`}</li>
                ))}
              </ul>
            </AlertDescription>
          )}
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <form ref={formulaire} method="post" action="/donner" encType="multipart/form-data" onChange={changer} onSubmit={effacerBrouillon}
          className="group/donner flex flex-col gap-5">
          {f.id && <input type="hidden" name="id" value={f.id} />}
          {repris && (
            <p role="status" className="flex flex-wrap items-center gap-x-3 rounded-xl bg-primary/5 px-4 py-2 text-primary">
              <span className="font-bold">Votre brouillon a été repris.</span>
              <button type="button" onClick={repartir} className="min-h-11 font-bold text-bleu underline underline-offset-4">Repartir de zéro</button>
            </p>
          )}
          {/* la photo d'abord : c'est le geste naturel au téléphone, et elle aide à écrire le titre */}
          <Etape n={1} titre="La photo">
            <div className="flex flex-col gap-2">
              <label htmlFor="c-photo" className={cn(
                'flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-input bg-muted/40 p-6 text-center transition-colors hover:bg-muted focus-within:ring-[3px] focus-within:ring-ring',
                erreurs.photo && 'border-destructive',
              )}>
                {photo ? <img src={photo.url} alt="" className="max-h-48 rounded-lg object-contain" />
                  : f.photo_v ? <img src={urlPhoto({ id: f.id, photo_v: f.photo_v }, 'mini')} alt="" className="max-h-48 rounded-lg object-contain" />
                  : <ImagePlus className="size-10 text-muted-foreground max-sm:hidden" aria-hidden="true" />}
                <span className="flex items-center gap-2 font-bold">{!photo && !f.photo_v && <Camera className="size-5 sm:hidden" aria-hidden="true" />}{photo || f.photo_v ? 'Changer la photo' : 'Prendre ou choisir une photo'}</span>
                <span className="text-sm text-muted-foreground">{photo ? photo.nom : 'Une photo en .jpg, .png ou .webp, 8 Mo au plus.'}</span>
                <input id="c-photo" type="file" name="photo" accept="image/jpeg,image/png,image/webp" onChange={choisirPhoto} className="sr-only"
                  aria-invalid={erreurs.photo ? true : undefined} aria-describedby={erreurs.photo ? 'c-photo-erreur' : 'c-photo-aide'} />
              </label>
              {erreurs.photo
                ? <FieldError id="c-photo-erreur">{erreurs.photo}</FieldError>
                : <p id="c-photo-aide" className="text-sm text-muted-foreground">
                    {photoPerdue ? 'Choisissez à nouveau votre photo : elle n’a pas été gardée.' : 'Facultatif, mais une photo rassure. Sans photo, l’annonce affiche une page de cahier.'}
                  </p>}
            </div>
          </Etape>

          <Etape n={2} titre="Que voulez-vous faire de cet objet ?">
            <fieldset className="flex flex-col gap-3">
              <legend className="sr-only">Donner ou revendre</legend>
              <div className="flex gap-3">
                {choix('don', Gift, 'Donner', 'Gratuit, pour rendre service à une famille.')}
                {choix('vente', Tag, 'Revendre', 'À petit prix, remis en main propre.')}
              </div>
              {erreurs.mode && <FieldError id="c-mode-erreur">{erreurs.mode}</FieldError>}
            </fieldset>
            {/* le prix n'apparaît que pour une vente, sans JavaScript (:has) */}
            <div className="hidden group-has-[input[value=vente]:checked]/donner:block">
              <Champ label="Prix" name="prix" type="number" min={0} step="any" inputMode="decimal" aide="En euros." defaultValue={f.prix} erreur={erreurs.prix} className="sm:max-w-48" />
            </div>
          </Etape>

          <Etape n={3} titre="L’objet">
            <Champ label="Titre" name="titre" maxLength={70} placeholder="Ex. : lot de 12 cahiers grands carreaux" defaultValue={f.titre} erreur={erreurs.titre} />
            <div className="grid gap-5 sm:grid-cols-3">
              <Selecteur label="Catégorie" name="categorie" defaultValue={f.categorie} erreur={erreurs.categorie} options={[['', 'Choisir'], ...CATEGORIES.map((c) => [c.id, c.nom] as const)]} />
              <Selecteur label="Niveau" name="niveau" defaultValue={f.niveau} erreur={erreurs.niveau} options={[['', 'Choisir'], ...NIVEAUX.map((n) => [n, n] as const)]} />
              <Selecteur label="État" name="etat" defaultValue={f.etat} erreur={erreurs.etat} options={[['', 'Choisir'], ...ETATS.map((e) => [e, e] as const)]} />
            </div>
            <Champ label="Description" name="description" multiligne rows={5} maxLength={2000} defaultValue={f.description} erreur={erreurs.description}
              aide={<>État, quantité, ce qui est inclus. Pas de coordonnées, et rien de ce que les <a href="/conditions#objets-interdits" className="font-bold text-bleu underline-offset-4 hover:underline">conditions d’utilisation</a> interdisent.</>} />
          </Etape>

          <Etape n={4} titre="La remise">
            <Champ label="Ville" name="ville" autoComplete="address-level2" maxLength={80} defaultValue={f.ville} erreur={erreurs.ville} />
            <Champ label="Lieu de remise" name="remise" maxLength={200} defaultValue={f.remise} erreur={erreurs.remise}
              aide="Un lieu public, par exemple la sortie de l’école. Seuls les membres connectés le voient." />
            {etablissements.length > 0 ? (
              <Selecteur label="Pour les familles de" name="uai" defaultValue={f.uai} erreur={erreurs.uai}
                options={[...etablissements.map((e) => [e.uai, `${e.nom} (${e.commune})`] as const), ['', 'Aucun établissement en particulier']]} />
            ) : (
              <div className="flex flex-col gap-2">
                {erreurs.uai && <FieldError>{erreurs.uai}</FieldError>}
                <p className="flex items-start gap-2 text-muted-foreground">
                  <School className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                  <span><a href="/compte#etablissements" className="font-bold text-bleu underline-offset-4 hover:underline">Ajoutez l’établissement de vos enfants</a> pour que ses familles trouvent vos annonces.</span>
                </p>
              </div>
            )}
          </Etape>

          {/* sur téléphone, le bouton reste visible au-dessus des onglets pendant qu'on remplit */}
          <div className="flex flex-col gap-3 sm:flex-row max-md:sticky max-md:bottom-[calc(4rem+env(safe-area-inset-bottom))] max-md:z-20 max-md:-mx-4 max-md:flex-row max-md:border-t max-md:bg-background/95 max-md:px-4 max-md:py-2.5 max-md:backdrop-blur">
            <Button type="submit" size="lg" className="max-md:flex-1">{f.id ? 'Enregistrer' : 'Publier l’annonce'}</Button>
            {f.id && <a href="/donner/mes" className={buttonVariants({ variant: 'outline', size: 'lg' })}>Annuler</a>}
          </div>
        </form>

        <aside aria-label="Aperçu de l’annonce" className="hidden lg:block">
          <div className="sticky top-20 flex flex-col gap-3">
            <p className="font-bold text-muted-foreground">Aperçu</p>
            <div className="pointer-events-none" inert>
              <CarteAnnonce a={{ ...carte, photo_v: f.photo_v }} photo={photo?.url} retour="" connecte />
            </div>
          </div>
        </aside>
      </div>
    </Page>
  );
}

type MonAnnonce = {
  id: number; titre: string; mode: 'don' | 'vente'; prix: string | null; statut: string; categorie: string; photo_v: string | null;
  // masquée par la modération : le motif et l'explication de la décision
  masquee_le: string | null; masquee_motif: string | null; masquee_explication: string | null;
};

function Supprimer({ id, titre }: { id: number; titre: string }) {
  const monte = useMonte();
  if (!monte) {
    return <a href={`/donner/mes?supprimer=${id}`} className={buttonVariants({ variant: 'ghost', size: 'sm' })}><Trash2 aria-hidden="true" />Supprimer</a>;
  }
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm"><Trash2 aria-hidden="true" />Supprimer</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="text-xl">Supprimer cette annonce ?</AlertDialogTitle>
          <AlertDialogDescription className="text-base">{`« ${titre} » sera effacée. Vous ne pourrez pas la récupérer.`}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="h-11 text-base">Annuler</AlertDialogCancel>
          <form method="post" action={`/annonces/${id}/supprimer`}>
            <Button type="submit" variant="destructive" className="w-full">Supprimer l’annonce</Button>
          </form>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function MesAnnonces({ annonces, supprimer, info, contact }: { annonces: MonAnnonce[]; supprimer: number; info?: InfoT; contact: string | null }) {
  const quand = useQuand();
  const statut = (id: number, valeur: string, texte: string, taille: 'sm' | 'default' = 'sm') => (
    <form method="post" action={`/annonces/${id}/statut`} className={taille === 'default' ? 'flex flex-col' : undefined}>
      <input type="hidden" name="statut" value={valeur} />
      <Button type="submit" variant="outline" size={taille}>{texte}</Button>
    </form>
  );
  return (
    <Page className="gap-5">
      <TitrePage>Donner ou revendre</TitrePage>
      <Onglets actuel="mes" nbMes={annonces.length} />
      <Info info={info} />
      {annonces.length === 0 ? (
        <Empty className="rounded-2xl border border-solid bg-card py-14">
          <EmptyHeader>
            <EmptyMedia variant="icon"><Gift aria-hidden="true" /></EmptyMedia>
            <EmptyTitle className="text-xl font-bold">Vous n’avez pas encore d’annonce</EmptyTitle>
            <EmptyDescription className="text-base">Cahiers, manuels, calculatrice : ce qui ne sert plus chez vous peut servir à une autre famille.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent><Button asChild><a href="/donner">Déposer une annonce</a></Button></EmptyContent>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-3">
          {annonces.map((a) => {
            const don = a.mode === 'don';
            const terminee = a.statut === 'terminee';
            const reservee = a.statut === 'reservee';
            return (
              <li key={a.id} className="flex flex-col gap-2 rounded-2xl border bg-card p-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4 sm:p-4">
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  <div className="size-16 shrink-0 overflow-hidden rounded-xl border bg-muted">
                    {a.photo_v ? <img src={urlPhoto(a, 'mini')} alt="" loading="lazy" width={64} height={64} className="size-full object-cover" />
                      : <div className="papier-regle grid size-full place-items-center text-muted-foreground"><IconeCategorie id={a.categorie} className="size-7" strokeWidth={1.5} /></div>}
                  </div>
                  <div className="flex min-w-0 flex-col gap-1">
                    <a href={`/annonces/${a.id}`} className="truncate font-bold underline-offset-4 hover:underline">{a.titre}</a>
                    <div className="flex flex-wrap items-center gap-2">
                      <Prix mode={a.mode} prix={a.prix} className="text-base" />
                      {a.masquee_le ? <Badge variant="destructive">Retirée par la modération</Badge>
                        : <Badge variant={terminee ? 'outline' : reservee ? 'secondary' : 'default'}>{terminee ? (don ? 'Donné' : 'Vendu') : reservee ? 'Réservé' : 'En ligne'}</Badge>}
                    </div>
                  </div>
                </div>
                {supprimer === a.id ? (
                  <div className="flex flex-col gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-3 sm:max-w-sm">
                    <p>Supprimer cette annonce ? Vous ne pourrez pas la récupérer.</p>
                    <div className="flex flex-wrap gap-2">
                      <form method="post" action={`/annonces/${a.id}/supprimer`}><Button type="submit" variant="destructive" size="sm">Supprimer l’annonce</Button></form>
                      <a href="/donner/mes" className={buttonVariants({ variant: 'outline', size: 'sm' })}>Annuler</a>
                    </div>
                  </div>
                ) : a.masquee_le ? (
                  <Supprimer id={a.id} titre={a.titre} />
                ) : (
                  // une seule action, celle qui fait avancer l'annonce ; le reste dans « … », Supprimer loin du pouce
                  <div className="flex items-center gap-2 max-sm:pl-20">
                    {statut(a.id, terminee ? 'active' : reservee ? 'terminee' : 'reservee',
                      terminee ? 'Remettre en ligne' : reservee ? (don ? 'Marquer comme donné' : 'Marquer comme vendu') : 'Réserver')}
                    <Repli variante="ghost" taille="sm" className="w-11 shrink-0 has-[>svg]:px-0 open:basis-full" titre={a.titre}
                      declencheur={<><Ellipsis className="size-5" aria-hidden="true" /><span className="sr-only">{`Autres actions pour « ${a.titre} »`}</span></>}>
                      <div className="flex flex-col gap-2">
                        <a href={`/donner?modifier=${a.id}`} className={buttonVariants({ variant: 'outline' })}><Pencil aria-hidden="true" />Modifier l’annonce</a>
                        {reservee && statut(a.id, 'active', 'Annuler la réservation', 'default')}
                        {!terminee && !reservee && statut(a.id, 'terminee', don ? 'Marquer comme donné' : 'Marquer comme vendu', 'default')}
                        <a href={`/donner/mes?supprimer=${a.id}`} className={cn(buttonVariants({ variant: 'ghost' }), 'text-destructive hover:text-destructive')}><Trash2 aria-hidden="true" />Supprimer l’annonce…</a>
                      </div>
                    </Repli>
                  </div>
                )}
                {a.masquee_le && (
                  <div className="flex w-full flex-col gap-1 rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm">
                    <p className="font-bold text-destructive">{`Retirée ${quand(a.masquee_le)}. Motif : ${a.masquee_motif ?? 'non précisé'}.`}</p>
                    {a.masquee_explication && <p className="whitespace-pre-line">{a.masquee_explication}</p>}
                    <p className="text-muted-foreground">
                      {`Les autres membres ne la voient plus. ${contact ? `Pour contester cette décision, écrivez à ${contact}.` : 'Pour contester cette décision, contactez l’équipe du site.'}`}
                    </p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}
