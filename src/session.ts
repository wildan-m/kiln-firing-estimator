import type { Campaign } from './links/booking.ts';

interface Session {
  /** Slugs of the pieces in the kiln, in the order they were added. */
  load: string[];
  extras: string[];
  campaign: Campaign;
}

const KEY = 'kiln-estimator';
const EMPTY: Session = { load: [], extras: [], campaign: {} };

/** Private browsing and locked-down browsers can refuse storage, so both directions fail quietly. */
export function readSession(): Session {
  try {
    return { ...EMPTY, ...(JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Partial<Session>) };
  } catch {
    return EMPTY;
  }
}

export function saveSession(changes: Partial<Session>): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...readSession(), ...changes }));
  } catch {
    // The estimate still works, it is just not kept.
  }
}
