import { describe, expect, it } from 'vitest';
import {
  DEMO_FALLBACK_HREF,
  isExternalHref,
  resolveDemoHref,
} from '../../../lib/marketing/demo-booking';

describe('resolveDemoHref — cible du bouton « Demander une démo »', () => {
  it('renvoie vers la page contact tant qu’aucun lien de réservation n’est configuré', () => {
    expect(resolveDemoHref(undefined)).toBe(DEMO_FALLBACK_HREF);
    expect(resolveDemoHref('   ')).toBe(DEMO_FALLBACK_HREF);
  });

  it('suit le lien de réservation configuré', () => {
    expect(resolveDemoHref(' https://bookself.app/tuum/demo ')).toBe(
      'https://bookself.app/tuum/demo',
    );
  });

  it('ignore une valeur qui n’est pas une adresse https', () => {
    expect(resolveDemoHref('bookself.app/demo')).toBe(DEMO_FALLBACK_HREF);
    expect(resolveDemoHref('http://bookself.app/demo')).toBe(DEMO_FALLBACK_HREF);
    expect(resolveDemoHref('javascript:alert(1)')).toBe(DEMO_FALLBACK_HREF);
  });

  it('distingue lien externe et page interne', () => {
    expect(isExternalHref('https://bookself.app/demo')).toBe(true);
    expect(isExternalHref('/contact')).toBe(false);
  });
});
