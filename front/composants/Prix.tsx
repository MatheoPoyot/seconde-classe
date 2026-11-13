import { prixTexte } from '../../commun.js';
import { cn } from '@/lib/utils';

// « À donner » au surligneur, sinon le montant ; « Prix à préciser » en discret.
export function Prix({ mode, prix, grand = false, className }: { mode: string; prix: string | number | null; grand?: boolean; className?: string }) {
  const texte = prixTexte(mode, prix);
  if (mode === 'don') {
    return <span className={cn('surligne w-fit px-1 font-bold', grand ? 'text-xl' : 'text-base', className)}>{texte}</span>;
  }
  if (texte === 'Prix à préciser') return <span className={cn('text-sm text-muted-foreground', className)}>{texte}</span>;
  return <span className={cn('font-bold tabular-nums', grand ? 'text-2xl' : 'text-lg', className)}>{texte}</span>;
}
