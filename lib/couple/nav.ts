import { getTranslations } from 'next-intl/server';
import type { CoupleNavProps } from '@/components/couple/couple-nav';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Jours entiers entre maintenant et la date du mariage (négatif = passé). */
export function daysUntil(eventDate: number, now: number): number {
  return Math.ceil((eventDate - now) / DAY_MS);
}

interface NavEvent {
  _id: string;
  eventDate: number;
  organizationId?: string;
  coupleNames: { partnerA: string; partnerB: string };
}

/**
 * Props de la navigation couple pour un mariage donné. Appelée par chaque page
 * de `/events/<id>/…` pour que la barre soit identique partout.
 */
export async function coupleNavFor(event: NavEvent): Promise<CoupleNavProps> {
  const t = await getTranslations('MonMariage.common');
  const n = daysUntil(event.eventDate, Date.now());
  return {
    eventId: event._id,
    coupleLabel: `${event.coupleNames.partnerA} & ${event.coupleNames.partnerB}`,
    countdown: n === 0 ? t('jDay') : n > 0 ? t('jBefore', { n }) : t('jAfter', { n: -n }),
    managedByAgency: Boolean(event.organizationId),
  };
}
