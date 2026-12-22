export type Phone = 'ios' | 'android' | 'other';

export const phoneType = (userAgent: string, touchPoints = 0): Phone => {
  if (/iPhone|iPad|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && touchPoints > 1)) return 'ios';
  return userAgent.includes('Android') ? 'android' : 'other';
};

/**
 * iOS reads the message after "&", Android after "?". A link that may be opened on either one,
 * such as the QR code, uses "?&", which both accept.
 */
const BODY_MARK: Record<Phone, string> = { ios: '&', android: '?', other: '?&' };

export const textLink = (number: string, message: string, phone: Phone): string =>
  `sms:${number.replace(/(?!^\+)\D/g, '')}${BODY_MARK[phone]}body=${encodeURIComponent(message)}`;
