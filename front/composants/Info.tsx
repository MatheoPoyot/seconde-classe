import { CircleAlert, CircleCheck } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { cn } from '@/lib/utils';
import type { Info as InfoT } from '../types';

// Message de confirmation ou d'erreur rendu par le serveur (?info=…).
export function Info({ info, className }: { info?: InfoT | null; className?: string }) {
  if (!info) return null;
  const [texte, ton] = info;
  const erreur = ton === 'erreur';
  return (
    <Alert
      role={erreur ? 'alert' : 'status'}
      variant={erreur ? 'destructive' : 'default'}
      className={cn(erreur ? 'border-destructive/50 bg-destructive/5' : 'border-primary/30 bg-primary/5 text-primary', className)}
    >
      {erreur ? <CircleAlert aria-hidden="true" /> : <CircleCheck aria-hidden="true" />}
      <AlertDescription className={cn('text-base', erreur ? 'text-destructive' : 'text-primary')}>{texte}</AlertDescription>
    </Alert>
  );
}
