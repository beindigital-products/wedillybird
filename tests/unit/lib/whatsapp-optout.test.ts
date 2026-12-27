import { describe, expect, it } from 'vitest';
import { extractOptOuts, isOptOutMessage } from '../../../lib/whatsapp/optout';

describe('isOptOutMessage', () => {
  it.each(['STOP', ' stop ', 'Arrêt', 'arret', 'Désinscription', 'unsubscribe'])('%s', (t) => {
    expect(isOptOutMessage(t)).toBe(true);
  });
  it.each(['stop by the venue at 5', 'merci !', '', undefined])('ignore %s', (t) => {
    expect(isOptOutMessage(t)).toBe(false);
  });
});

describe('extractOptOuts', () => {
  it('lit un STOP entrant et un échec 131050', () => {
    const res = extractOptOuts({
      messages: [{ from: '33612345678', type: 'text', text: { body: 'STOP' } }],
      statuses: [{ recipient_id: '14155550123', errors: [{ code: 131050 }] }],
    });
    expect(res.map((r) => r.phone).sort()).toEqual(['+14155550123', '+33612345678']);
  });
  it('ignore le reste', () => {
    expect(
      extractOptOuts({
        messages: [{ from: '33612345678', type: 'text', text: { body: 'Bonjour' } }],
      }),
    ).toEqual([]);
  });
});
