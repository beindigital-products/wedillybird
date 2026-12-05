import { describe, expect, it } from 'vitest';
import { isInvitationPath } from '@/lib/layout/invitation-path';

describe('isInvitationPath (VIS-005 / INT-029)', () => {
  it('reconnaît la page invité et ses sous-pages', () => {
    expect(isInvitationPath('/i/abc123')).toBe(true);
    expect(isInvitationPath('/i/abc123/gallery')).toBe(true);
    expect(isInvitationPath('/orgs/studio/i/abc123')).toBe(true);
  });
  it('reconnaît l’aperçu couple', () => {
    expect(isInvitationPath('/events/k17x/preview')).toBe(true);
  });
  it('laisse le pied de page marketing partout ailleurs', () => {
    expect(isInvitationPath('/')).toBe(false);
    expect(isInvitationPath('/demo')).toBe(false);
    expect(isInvitationPath('/pros')).toBe(false);
    expect(isInvitationPath('/guide')).toBe(false);
    expect(isInvitationPath('/events/k17x')).toBe(false);
  });
});

import { isBackOfficePath } from '@/lib/layout/invitation-path';

describe('isBackOfficePath (VIS-004)', () => {
  it('détecte le back-office pro et admin', () => {
    expect(isBackOfficePath('/pro')).toBe(true);
    expect(isBackOfficePath('/pro/billing')).toBe(true);
    expect(isBackOfficePath('/admin/users')).toBe(true);
  });
  it('ne confond pas avec les pages publiques', () => {
    expect(isBackOfficePath('/pros')).toBe(false);
    expect(isBackOfficePath('/')).toBe(false);
    expect(isBackOfficePath('/events/x')).toBe(false);
  });
});
