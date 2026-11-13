import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';

type Commun = { label: ReactNode; name: string; id?: string; aide?: ReactNode; erreur?: string; className?: string };

// Le label, l'aide et l'erreur reliés au champ (aria-describedby) ; l'identifiant par défaut est « c-<name> ».
function notes(id: string, aide?: ReactNode, erreur?: string) {
  return {
    describedby: erreur ? `${id}-erreur` : aide ? `${id}-aide` : undefined,
    rendu: (
      <>
        {aide && !erreur && <FieldDescription id={`${id}-aide`}>{aide}</FieldDescription>}
        {erreur && <FieldError id={`${id}-erreur`}>{erreur}</FieldError>}
      </>
    ),
  };
}

export function Champ({ label, aide, erreur, id, className, multiligne, ...reste }: Commun & { multiligne?: boolean }
  & InputHTMLAttributes<HTMLInputElement> & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const cle = id ?? `c-${reste.name}`;
  const n = notes(cle, aide, erreur);
  const aria = { id: cle, 'aria-invalid': erreur ? true : undefined, 'aria-describedby': n.describedby };
  return (
    <Field data-invalid={erreur ? true : undefined} className={className}>
      <FieldLabel htmlFor={cle}>{label}</FieldLabel>
      {multiligne ? <Textarea {...aria} {...(reste as TextareaHTMLAttributes<HTMLTextAreaElement>)} /> : <Input {...aria} {...reste} />}
      {n.rendu}
    </Field>
  );
}

export function Selecteur({ label, aide, erreur, id, className, options, ...reste }: Commun
  & { options: ReadonlyArray<readonly [string | number, string]> } & Omit<SelectHTMLAttributes<HTMLSelectElement>, "size">) {
  const cle = id ?? `c-${reste.name}`;
  const n = notes(cle, aide, erreur);
  return (
    <Field data-invalid={erreur ? true : undefined} className={className}>
      <FieldLabel htmlFor={cle}>{label}</FieldLabel>
      <NativeSelect id={cle} aria-invalid={erreur ? true : undefined} aria-describedby={n.describedby} {...reste}>
        {options.map(([valeur, texte]) => <NativeSelectOption key={valeur} value={valeur}>{texte}</NativeSelectOption>)}
      </NativeSelect>
      {n.rendu}
    </Field>
  );
}

// Case à cocher native (marche sans JavaScript), au style du design system.
export function Coche({ children, className, ...reste }: { children: ReactNode; className?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`flex min-h-11 items-center gap-3 ${className ?? ''}`}>
      <input
        type="checkbox"
        className="size-5 shrink-0 rounded border-input accent-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        {...reste}
      />
      <span>{children}</span>
    </label>
  );
}
