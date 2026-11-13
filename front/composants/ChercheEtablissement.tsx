import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Check, LoaderCircle, Plus, School, Search, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useMonte } from '@/lib/monte';
import { cn } from '@/lib/utils';
import { Info } from './Info';

export type Suggestion = { uai: string; nom: string; type: string; commune: string; cp: string | null; familles: number; suivi: boolean };
type Etat = 'court' | 'charge' | 'ok' | 'erreur';

function Lieu({ e }: { e: Suggestion }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
      {`${e.type} · ${e.commune}${e.cp ? ` (${e.cp})` : ''}`}
      {e.familles > 0 && (
        <Badge variant="secondary" className="gap-1"><Users aria-hidden="true" />{`${e.familles} famille${e.familles > 1 ? 's' : ''} déjà inscrite${e.familles > 1 ? 's' : ''}`}</Badge>
      )}
    </span>
  );
}

// Ajouter un établissement. Avec JavaScript : des suggestions sous le champ pendant la frappe (modèle « combobox »),
// flèches pour se déplacer, Entrée pour ajouter, Échap pour fermer. Sans JavaScript : un formulaire de recherche.
export function ChercheEtablissement({ recherche, trouves }: { recherche: string; trouves?: Suggestion[] | null }) {
  const monte = useMonte();
  const [saisie, setSaisie] = useState(recherche);
  const [touche, setTouche] = useState(false); // a tapé depuis le chargement : les résultats du serveur ne valent plus
  const [etat, setEtat] = useState<Etat>('court');
  const [liste, setListe] = useState<Suggestion[]>([]);
  const [erreur, setErreur] = useState('');
  const [actif, setActif] = useState(-1);
  const [ouverte, setOuverte] = useState(false);
  const ajout = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!touche) return;
    if (saisie.trim().length < 3) { setEtat('court'); setListe([]); return; }
    const arret = new AbortController();
    setEtat('charge');
    // 250 ms après la dernière frappe ; une recherche dépassée est annulée
    const minuterie = setTimeout(async () => {
      try {
        const r = await fetch(`/etablissements/suggestions?q=${encodeURIComponent(saisie)}`, { headers: { Accept: 'application/json' }, signal: arret.signal });
        const json = await r.json();
        if (r.status === 401 && json.connexion) return location.assign(json.connexion);
        if (!r.ok) { setErreur(json.erreur); setEtat('erreur'); return; }
        setListe(json.etablissements);
        setActif(json.etablissements.length ? 0 : -1);
        setEtat('ok');
      } catch (e) {
        if ((e as Error).name !== 'AbortError') { setErreur('Impossible de joindre le site. Vérifiez votre connexion.'); setEtat('erreur'); }
      }
    }, 250);
    return () => { clearTimeout(minuterie); arret.abort(); };
  }, [saisie, touche]);

  const choisir = (e: Suggestion) => {
    if (e.suivi || !ajout.current) return;
    ajout.current.action = `/etablissements/${e.uai}/rejoindre`;
    ajout.current.requestSubmit();
  };
  const clavier = (ev: KeyboardEvent<HTMLInputElement>) => {
    if (!ouverte || etat !== 'ok' || !liste.length) return;
    if (ev.key === 'ArrowDown') { ev.preventDefault(); setActif((i) => (i + 1) % liste.length); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); setActif((i) => (i - 1 + liste.length) % liste.length); }
    else if (ev.key === 'Enter' && actif >= 0) { ev.preventDefault(); choisir(liste[actif]); }
    else if (ev.key === 'Escape') { setOuverte(false); }
  };

  const listeVisible = monte && touche && ouverte;
  const annonce = etat === 'charge' ? 'Recherche…' : etat === 'ok' ? `${liste.length} établissement${liste.length > 1 ? 's' : ''} trouvé${liste.length > 1 ? 's' : ''}` : '';

  return (
    <div className="flex flex-col gap-4">
      <form method="get" action="/compte#etablissements" role="search" aria-label="Chercher un établissement" className="flex flex-col gap-3 rounded-xl bg-muted/50 p-4">
        <label htmlFor="c-etab" className="font-bold">Nom de l’établissement ou ville</label>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input id="c-etab" name="etab" maxLength={80} autoComplete="off" placeholder="Jules Verne Nantes" className="pl-10"
            value={saisie} aria-describedby="c-etab-aide"
            onChange={(e) => { setSaisie(e.target.value); setTouche(true); setOuverte(true); }}
            onFocus={() => setOuverte(true)} onKeyDown={clavier}
            {...(monte && {
              role: 'combobox', 'aria-expanded': listeVisible && etat === 'ok' && liste.length > 0, 'aria-controls': 'c-etab-suggestions',
              'aria-autocomplete': 'list' as const, 'aria-activedescendant': listeVisible && actif >= 0 ? `c-etab-${liste[actif]?.uai}` : undefined,
            })} />
          {monte && etat === 'charge' && touche && <LoaderCircle className="absolute top-1/2 right-3 size-5 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden="true" />}
        </div>
        <p id="c-etab-aide" className="text-sm text-muted-foreground">Quelques lettres du nom et de la ville suffisent, par exemple « jules ver nant ».</p>
        {!monte && <Button type="submit" variant="outline" className="self-start"><Search aria-hidden="true" />Chercher l’établissement</Button>}
        <p className="sr-only" aria-live="polite">{listeVisible ? annonce : ''}</p>

        {listeVisible && (
          etat === 'court' ? <p className="text-sm text-muted-foreground">Tapez au moins 3 lettres.</p>
          : etat === 'erreur' ? <Info info={[erreur, 'erreur']} />
          : etat === 'ok' && liste.length === 0 ? <p>Aucun établissement ouvert ne correspond. Vérifiez l’orthographe, ou essayez seulement le nom.</p>
          : liste.length > 0 && (
            <ul id="c-etab-suggestions" role="listbox" aria-label="Établissements suggérés" className="flex flex-col overflow-hidden rounded-xl border bg-card">
              {liste.map((e, i) => (
                <li key={e.uai} id={`c-etab-${e.uai}`} role="option" aria-selected={i === actif} aria-disabled={e.suivi || undefined}
                  onMouseDown={(ev) => ev.preventDefault()} onClick={() => choisir(e)} onMouseEnter={() => setActif(i)}
                  className={cn('flex min-h-14 cursor-pointer items-center gap-3 border-b px-3 py-2 last:border-b-0', i === actif && 'bg-accent', e.suivi && 'cursor-default opacity-70')}>
                  <School className="size-5 shrink-0 text-primary" aria-hidden="true" />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-bold">{e.nom}</span>
                    <Lieu e={e} />
                  </span>
                  {e.suivi
                    ? <span className="flex items-center gap-1 text-sm text-muted-foreground"><Check className="size-4" aria-hidden="true" />Déjà suivi</span>
                    : <span className="flex items-center gap-1 text-sm font-bold text-primary"><Plus className="size-4" aria-hidden="true" />Ajouter</span>}
                </li>
              ))}
            </ul>
          )
        )}
      </form>
      {/* l'ajout passe par la même route que sans JavaScript : l'établissement est relu dans l'annuaire par le serveur */}
      <form ref={ajout} method="post" hidden><input type="hidden" name="retour" value="/compte" /></form>

      {!touche && trouves === null && <Info info={['L’annuaire de l’Éducation nationale ne répond pas, ou vous avez fait beaucoup de recherches. Réessayez dans un instant.', 'erreur']} />}
      {!touche && trouves?.length === 0 && <p>Aucun établissement ouvert ne correspond. Vérifiez l’orthographe, ou essayez seulement le nom.</p>}
      {!touche && trouves && trouves.length > 0 && (
        <ul aria-label="Établissements trouvés" className="flex flex-col">
          {trouves.map((e) => (
            <li key={e.uai} className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 border-b py-2 last:border-b-0">
              <span className="flex min-w-0 flex-1 flex-col"><span className="font-bold">{e.nom}</span><Lieu e={e} /></span>
              {e.suivi ? <span className="text-sm text-muted-foreground">Déjà suivi</span> : (
                <form method="post" action={`/etablissements/${e.uai}/rejoindre`}>
                  <input type="hidden" name="retour" value="/compte" />
                  <Button type="submit" variant="outline" size="sm" aria-label={`Ajouter ${e.nom}, ${e.commune}`}><Plus aria-hidden="true" />Ajouter</Button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
