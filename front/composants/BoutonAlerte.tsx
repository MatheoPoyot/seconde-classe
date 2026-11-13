import { useState, type FormEvent } from 'react';
import { Bell, BellRing } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { FieldError } from '@/components/ui/field';
import { ConnexionRequise, envoyer } from '@/lib/envoyer';
import { useMonte } from '@/lib/monte';
import { cn } from '@/lib/utils';
import { Champ } from './Champ';

export type Proposition = { recherche: string; nom: string; criteres: string[]; existante: number | null };

export function Puces({ criteres }: { criteres: string[] }) {
  if (!criteres.length) return <p className="text-sm text-muted-foreground">Toutes les nouvelles annonces</p>;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Critères">
      {criteres.map((c) => <li key={c} className="rounded-full bg-muted px-2.5 py-1 text-sm font-bold">{c}</li>)}
    </ul>
  );
}

// « Créer une alerte » pour une recherche. Avec JavaScript : une fenêtre pour nommer l'alerte, créée sans recharger ;
// sans JavaScript : un formulaire. Une recherche déjà suivie affiche « Alerte active », qui mène à l'alerte.
export function BoutonAlerte({ proposition, connecte, retour, libelle = 'Créer une alerte', taille = 'sm', className }: {
  proposition: Proposition; connecte: boolean; retour: string; libelle?: string; taille?: 'sm' | 'default'; className?: string;
}) {
  const monte = useMonte();
  const [existante, setExistante] = useState(proposition.existante);
  const [ouverte, setOuverte] = useState(false);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);

  if (existante) {
    return (
      <a href={`/alertes#alerte-${existante}`} className={cn(buttonVariants({ variant: 'outline', size: taille }), 'border-primary bg-primary/10 text-primary', className)}>
        <BellRing aria-hidden="true" />Alerte active
      </a>
    );
  }
  if (!connecte) {
    return <a href={`/compte?suite=${encodeURIComponent(retour)}`} className={cn(buttonVariants({ variant: 'outline', size: taille }), className)}><Bell aria-hidden="true" />{libelle}</a>;
  }
  const champsCaches = (
    <>
      <input type="hidden" name="recherche" value={proposition.recherche} />
      <input type="hidden" name="retour" value={retour} />
    </>
  );
  if (!monte) {
    return (
      <form method="post" action="/alertes">
        {champsCaches}
        <Button type="submit" variant="outline" size={taille} className={className}><Bell aria-hidden="true" />{libelle}</Button>
      </form>
    );
  }

  const creer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setEnCours(true);
    setErreur('');
    try {
      const r = await envoyer<{ alerte: { id: number } }>('/alertes', Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>);
      setExistante(r.alerte.id);
      setOuverte(false);
    } catch (err) {
      if (!(err instanceof ConnexionRequise)) setErreur((err as Error).message);
    } finally {
      setEnCours(false);
    }
  };
  return (
    <Dialog open={ouverte} onOpenChange={setOuverte}>
      <DialogTrigger asChild>
        <Button variant="outline" size={taille} className={className}><Bell aria-hidden="true" />{libelle}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-xl">Créer une alerte</DialogTitle>
          <DialogDescription className="text-base">
            Dès qu’une nouvelle annonce correspond, elle apparaît sous la cloche en haut de la page, avec un badge « Nouveau ».
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={creer} className="flex flex-col gap-4">
          {champsCaches}
          <Puces criteres={proposition.criteres} />
          <Champ label="Nom de l’alerte" name="nom" id="c-nom-alerte" maxLength={80} defaultValue={proposition.nom} aide="Pour la retrouver dans Mes alertes." />
          {erreur && <FieldError>{erreur}</FieldError>}
          <DialogFooter>
            <Button type="submit" disabled={enCours}><Bell aria-hidden="true" />Créer l’alerte</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
