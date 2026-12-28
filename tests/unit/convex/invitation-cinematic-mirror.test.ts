import { describe, expect, it } from 'vitest';
import {
  AVAILABLE_CINEMATIC_IDS,
  CINEMATIC_IDS,
  CINEMATIC_META,
} from '@/components/invitation/cinematics/registry';
import {
  CINEMATIC_IDS as SERVER_CINEMATIC_IDS,
  assertInvitationDesignAllowed,
} from '../../../convex/lib/invitationDesign';

/**
 * Le registre des cinématiques (côté app) et sa copie côté serveur doivent
 * rester en phase : un univers proposé aux couples mais inconnu du serveur
 * s'affiche dans le sélecteur puis échoue à l'enregistrement
 * (`INVALID_CINEMATIC`).
 */

// Univers rendus par le lecteur mais volontairement non enregistrables.
const NOT_STORABLE = ['jardin-japonais'];

describe('miroir serveur des cinématiques', () => {
  it('le serveur ne connaît que des univers du registre', () => {
    for (const id of SERVER_CINEMATIC_IDS) {
      expect(CINEMATIC_IDS as readonly string[], id).toContain(id);
    }
  });

  it('le serveur connaît tout le registre, sauf les univers non enregistrables', () => {
    const expected = CINEMATIC_IDS.filter((id) => !NOT_STORABLE.includes(id));
    expect([...SERVER_CINEMATIC_IDS].sort()).toEqual([...expected].sort());
  });

  it('chaque univers proposé a ses métadonnées', () => {
    for (const id of AVAILABLE_CINEMATIC_IDS) {
      expect(CINEMATIC_META[id]?.id).toBe(id);
    }
    expect(new Set(AVAILABLE_CINEMATIC_IDS).size).toBe(AVAILABLE_CINEMATIC_IDS.length);
  });

  describe.each(AVAILABLE_CINEMATIC_IDS)('« %s »', (id) => {
    it('est accepté par le serveur pour un mariage Signature', () => {
      expect(() =>
        assertInvitationDesignAllowed({ _id: 'e1', planTier: 'signature' }, { cinematic: id }),
      ).not.toThrow();
    });

    it(
      id === 'seal'
        ? 'reste ouvert à la formule Essentiel'
        : 'reste verrouillé pour la formule Essentiel',
      () => {
        const attempt = () =>
          assertInvitationDesignAllowed({ _id: 'e1', planTier: 'essential' }, { cinematic: id });
        if (id === 'seal') expect(attempt).not.toThrow();
        else expect(attempt).toThrow('FEATURE_LOCKED');
      },
    );
  });

  it('refuse un univers inconnu', () => {
    expect(() =>
      assertInvitationDesignAllowed({ _id: 'e1', planTier: 'premium' }, { cinematic: 'inconnu' }),
    ).toThrow('INVALID_CINEMATIC');
  });
});
