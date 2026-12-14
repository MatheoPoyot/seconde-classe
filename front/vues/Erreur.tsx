import { CircleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Page } from '../composants/Cadre';

export function Erreur({ titre, texte }: { titre: string; texte: string }) {
  return (
    <Page etroite>
      <Empty className="papier-regle rounded-2xl border border-solid py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon"><CircleAlert aria-hidden="true" /></EmptyMedia>
          <EmptyTitle><h1 className="font-manuscrit text-2xl text-primary">{titre}</h1></EmptyTitle>
          <EmptyDescription className="text-base">{texte}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild><a href="/annonces">Retour aux annonces</a></Button>
        </EmptyContent>
      </Empty>
    </Page>
  );
}
