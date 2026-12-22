export type EventName =
  | 'kiln_first_piece'
  | 'kiln_estimate_shown'
  | 'kiln_booking_click'
  | 'kiln_text_click'
  | 'kiln_unknown_piece';

interface TrackingWindow {
  dataLayer?: unknown[];
  gtag?: (command: 'event', name: string, details: Record<string, string | number>) => void;
}

/**
 * Reports one action to Google Tag Manager and to gtag when the page has it.
 * Details hold names and prices from the collections only. Typed text never goes in, because it can hold anything.
 */
export function track(name: EventName, details: Record<string, string | number> = {}): void {
  const page = window as TrackingWindow;
  (page.dataLayer ??= []).push({ event: name, ...details });
  page.gtag?.('event', name, details);
}
