import { describe, expect, it } from 'vitest';
import {
  DEMO_DEFAULT_HREF,
  isExternalHref,
  resolveDemoHref,
} from '../../../lib/marketing/demo-booking';

describe('resolveDemoHref — cible du bouton « Demander une démo »', () => {
  it('renvoie vers la réservation Bookself de Wedillybird par défaut', () => {
    expect(DEMO_DEFAULT_HREF).toBe('https://bookself.app/wedillybird/30min');
    expect(resolveDemoHref(undefined)).toBe(DEMO_DEFAULT_HREF);
    expect(resolveDemoHref('   ')).toBe(DEMO_DEFAULT_HREF);
  });

  it('suit un autre lien de réservation s’il est configuré', () => {
    expect(resolveDemoHref(' https://bookself.app/tuum/demo ')).toBe(
      'https://bookself.app/tuum/demo',
    );
  });

  it('ignore une valeur qui n’est pas une adresse https', () => {
    expect(resolveDemoHref('bookself.app/demo')).toBe(DEMO_DEFAULT_HREF);
    expect(resolveDemoHref('http://bookself.app/demo')).toBe(DEMO_DEFAULT_HREF);
    expect(resolveDemoHref('javascript:alert(1)')).toBe(DEMO_DEFAULT_HREF);
  });

  it('distingue lien externe et page interne', () => {
    expect(isExternalHref('https://bookself.app/demo')).toBe(true);
    expect(isExternalHref('/contact')).toBe(false);
  });
});
