/** Campaign and ad click values worth passing on to the booking page. Nothing else in the URL is kept. */
const CAMPAIGN_KEYS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id',
  'gclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid', 'ttclid',
];
const LONGEST_VALUE = 200;

export type Campaign = Record<string, string>;

export function readCampaign(search: string): Campaign {
  const query = new URLSearchParams(search);
  const campaign: Campaign = {};
  for (const key of CAMPAIGN_KEYS) {
    const value = query.get(key)?.trim().slice(0, LONGEST_VALUE);
    if (value) campaign[key] = value;
  }
  return campaign;
}

/**
 * Adds the booking service and the campaign values to the studio's booking address.
 * What is already in the address stays exactly as staff typed it and is never overwritten.
 */
export function bookingLink(address: string, service: string, campaign: Campaign, page: string): string {
  const url = new URL(address, page);
  const added = Object.entries({ service, ...campaign })
    .filter(([key, value]) => value && !url.searchParams.has(key))
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`);
  if (added.length) url.search = [url.search.slice(1), ...added].filter(Boolean).join('&');
  return url.href;
}
