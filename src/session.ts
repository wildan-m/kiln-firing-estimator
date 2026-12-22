import type { Campaign } from './links/booking.ts';

interface Session {
  /** Slugs of the pieces in the kiln, in the order they were added. */
  load: string[];
  extras: string[];
  campaign: Campaign;
}

const KEY = 'kiln-estimator';
const EMPTY: Session = { load: [], extras: [], campaign: {} };

const list = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item) => typeof item === 'string') : []);

/** Private browsing and locked-down browsers can refuse storage, so both directions fail quietly. */
export function readSession(): Session {
  try {
    const { load, extras, campaign } = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Partial<Session>;
    return { load: list(load), extras: list(extras), campaign: { ...campaign } };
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
