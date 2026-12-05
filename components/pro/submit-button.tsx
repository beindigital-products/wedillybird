'use client';

import { useFormStatus } from 'react-dom';
import { Button, type ButtonProps } from '@/components/ui/button';

/**
 * Bouton d'envoi de formulaire qui se désactive pendant l'envoi : empêche le
 * double clic de lancer deux sessions Stripe (INT2-006). À placer dans un
 * `<form action={serverAction}>`.
 */
export function SubmitButton({ children, disabled, ...rest }: ButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" {...rest} disabled={disabled || pending} aria-busy={pending || undefined}>
      {children}
    </Button>
  );
}
