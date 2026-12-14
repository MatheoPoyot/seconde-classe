import type { ReactNode } from 'react';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useMonte } from '@/lib/monte';
import { cn } from '@/lib/utils';

type Variante = 'default' | 'outline' | 'ghost' | 'link' | 'destructive';

// Sans JavaScript (et avant l'hydratation) : un <details> qui déplie le formulaire.
// Avec JavaScript : le même formulaire dans une fenêtre.
export function Repli({ declencheur, titre, description, ouvert = false, variante = 'outline', taille = 'default', className, children }: {
  declencheur: ReactNode; titre: string; description?: ReactNode; ouvert?: boolean; variante?: Variante; taille?: 'default' | 'sm';
  className?: string; children: ReactNode;
}) {
  const monte = useMonte();
  if (!monte) {
    return (
      <details open={ouvert} className={cn('group w-full', className)}>
        <summary className={cn(buttonVariants({ variant: variante, size: taille }), 'w-full')}>{declencheur}</summary>
        <div className="mt-4 flex flex-col gap-4 rounded-xl border bg-card p-4">
          <p className="font-bold">{titre}</p>
          {description && <p className="text-muted-foreground">{description}</p>}
          {children}
        </div>
      </details>
    );
  }
  return (
    <Dialog defaultOpen={ouvert}>
      <DialogTrigger asChild>
        <Button variant={variante} size={taille} className={cn('w-full', className)}>{declencheur}</Button>
      </DialogTrigger>
      {/* au doigt, le focus va sur le panneau et non sur le premier champ : le clavier ne s'ouvre pas tout seul
          et ne cache pas le bouton d'envoi (au clavier et sur ordinateur, le premier champ reste prêt à taper) */}
      <DialogContent onOpenAutoFocus={(e) => {
        if (!matchMedia('(pointer: coarse)').matches) return;
        e.preventDefault();
        (e.currentTarget as HTMLElement).focus();
      }}>
        <DialogHeader>
          <DialogTitle className="text-xl">{titre}</DialogTitle>
          {description ? <DialogDescription className="text-base">{description}</DialogDescription> : <DialogDescription className="sr-only">{titre}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
