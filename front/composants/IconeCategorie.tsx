import { Backpack, BookOpen, Calculator, DraftingCompass, LayoutGrid, NotebookPen, Palette, Shirt, type LucideProps } from 'lucide-react';

const ICONES = {
  cahiers: NotebookPen,
  livres: BookOpen,
  calculatrices: Calculator,
  cartables: Backpack,
  geometrie: DraftingCompass,
  arts: Palette,
  tenues: Shirt,
} as const;

export function IconeCategorie({ id, ...props }: { id: string } & LucideProps) {
  const Icone = ICONES[id as keyof typeof ICONES] ?? LayoutGrid;
  return <Icone aria-hidden="true" {...props} />;
}
