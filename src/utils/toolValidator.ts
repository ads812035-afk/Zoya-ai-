import type { ZoyaMood } from '../types/zoya';

export interface ValidatedUrlResult {
  ok: true;
  url: string;
  hostname: string;
  label: string;
}

export interface InvalidUrlResult {
  ok: false;
  error: string;
}

const VALID_MOODS = new Set<ZoyaMood>([
  'playful',
  'flirty',
  'sassy',
  'chill',
  'focused',
]);

const KNOWN_SITE_SHORTCUTS: Record<string, string> = {
  youtube: 'https://www.youtube.com',
  spotify: 'https://open.spotify.com',
  github: 'https://github.com',
  google: 'https://www.google.com',
  gmail: 'https://mail.google.com',
  reddit: 'https://www.reddit.com',
  x: 'https://x.com',
  twitter: 'https://x.com',
  instagram: 'https://www.instagram.com',
  whatsapp: 'https://web.whatsapp.com',
  telegram: 'https://web.telegram.org',
  linkedin: 'https://www.linkedin.com',
  drive: 'https://drive.google.com',
  docs: 'https://docs.google.com',
  calendar: 'https://calendar.google.com',
  wikipedia: 'https://www.wikipedia.org',
  maps: 'https://maps.google.com',
  netflix: 'https://www.netflix.com',
  pinterest: 'https://www.pinterest.com',
};

export interface ValidatedPhoneResult {
  ok: true;
  url: string;
  normalizedNumber: string;
  displayNumber: string;
  label: string;
}

export interface ValidatedMessageResult {
  ok: true;
  channel: 'sms' | 'whatsapp';
  url: string;
  displayRecipient: string;
  hasDirectNumber: boolean;
  label: string;
  message: string;
}

/**
 * Validates and normalizes phone numbers for safe `tel:` confirmation links.
 * Never auto-dials; UI must require an explicit user tap.
 */
export function validatePhoneCall(
  rawNumber: unknown,
  rawContactName?: unknown
): ValidatedPhoneResult | InvalidUrlResult {
  if (typeof rawNumber !== 'string') {
    return { ok: false, error: 'Missing phone number.' };
  }

  const trimmed = rawNumber.trim();
  if (!trimmed) {
    return { ok: false, error: 'Phone number cannot be empty.' };
  }

  // Strictly allow only digits, optional leading +, spaces, hyphens, and parentheses.
  if (!/^\+?[\d\s\-()]+$/.test(trimmed)) {
    return { ok: false, error: 'Phone number contains invalid characters.' };
  }

  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) {
    return { ok: false, error: 'Phone number should be 7 to 15 digits long.' };
  }

  const normalizedNumber = hasPlus ? `+${digits}` : digits;
  const contactName =
    typeof rawContactName === 'string' && rawContactName.trim().length > 0
      ? rawContactName.trim().slice(0, 50)
      : '';
  const label = contactName ? `Call ${contactName}` : `Call ${trimmed}`;

  return {
    ok: true,
    url: `tel:${normalizedNumber}`,
    normalizedNumber,
    displayNumber: trimmed,
    label,
  };
}

/**
 * Builds a safe URL-encoded SMS (`sms:`) or WhatsApp (`https://wa.me/...`)
 * confirmation link. Never auto-sends; UI must require an explicit user tap.
 */
export function buildSafeMessageAction(
  rawRecipient: unknown,
  rawMessage: unknown,
  rawChannel?: unknown
): ValidatedMessageResult | InvalidUrlResult {
  const channel: 'sms' | 'whatsapp' =
    typeof rawChannel === 'string' && rawChannel.trim().toLowerCase() === 'whatsapp'
      ? 'whatsapp'
      : 'sms';

  const recipient =
    typeof rawRecipient === 'string' ? rawRecipient.trim().slice(0, 60) : '';
  const message =
    typeof rawMessage === 'string' ? rawMessage.trim().slice(0, 1000) : '';

  if (!message) {
    return { ok: false, error: 'Message text cannot be empty.' };
  }

  const phoneCheck = recipient ? validatePhoneCall(recipient) : null;
  const hasDirectNumber = Boolean(phoneCheck && phoneCheck.ok);
  const encodedText = encodeURIComponent(message);

  if (channel === 'whatsapp') {
    const waDigits =
      phoneCheck && phoneCheck.ok ? phoneCheck.normalizedNumber.replace(/^\+/, '') : '';
    const url = waDigits
      ? `https://wa.me/${waDigits}?text=${encodedText}`
      : `https://wa.me/?text=${encodedText}`;
    return {
      ok: true,
      channel: 'whatsapp',
      url,
      displayRecipient: recipient || 'Choose WhatsApp contact',
      hasDirectNumber,
      label: recipient ? `WhatsApp ${recipient}` : 'WhatsApp message',
      message,
    };
  }

  const url =
    phoneCheck && phoneCheck.ok
      ? `sms:${phoneCheck.normalizedNumber}?body=${encodedText}`
      : `sms:?body=${encodedText}`;

  return {
    ok: true,
    channel: 'sms',
    url,
    displayRecipient: recipient || 'Choose SMS contact',
    hasDirectNumber,
    label: recipient ? `Text ${recipient}` : 'Send SMS',
    message,
  };
}

/**
 * Validates and normalizes URLs requested by Gemini Live tool calls.
 * Blocks unsafe schemes (javascript:, data:, file:, vbscript:, blob:).
 */
export function validateWebsiteUrl(
  rawInput: unknown,
  rawLabel?: unknown
): ValidatedUrlResult | InvalidUrlResult {
  if (typeof rawInput !== 'string') {
    return { ok: false, error: 'Missing website URL.' };
  }

  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, error: 'Website URL cannot be empty.' };
  }

  // Explicitly reject dangerous schemes before normalization
  if (/^(javascript|data|vbscript|file|blob):/i.test(trimmed)) {
    return { ok: false, error: 'Only http and https links are allowed.' };
  }

  const shortcutKey = trimmed.toLowerCase().replace(/^www\./, '');
  let candidate = KNOWN_SITE_SHORTCUTS[shortcutKey] ?? trimmed;

  if (!/^https?:\/\//i.test(candidate)) {
    if (candidate.includes(':') && !/^[^/\s]+:\d+/.test(candidate)) {
      return { ok: false, error: 'Only http and https links are allowed.' };
    }
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: 'That does not look like a valid website address.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http and https links are allowed.' };
  }

  const hostname = parsed.hostname.replace(/^www\./i, '');
  if (!hostname || (!hostname.includes('.') && hostname !== 'localhost')) {
    return { ok: false, error: 'Website hostname is incomplete.' };
  }

  const label =
    typeof rawLabel === 'string' && rawLabel.trim().length > 0
      ? rawLabel.trim().slice(0, 60)
      : hostname;

  return {
    ok: true,
    url: parsed.toString(),
    hostname,
    label,
  };
}

/**
 * Builds a validated Google search URL for the `searchWeb` tool call.
 */
export function buildSafeSearchUrl(rawQuery: unknown): ValidatedUrlResult | InvalidUrlResult {
  if (typeof rawQuery !== 'string' || rawQuery.trim().length === 0) {
    return { ok: false, error: 'Search query cannot be empty.' };
  }
  const cleanQuery = rawQuery.trim().slice(0, 200);
  const url = `https://www.google.com/search?q=${encodeURIComponent(cleanQuery)}`;
  return {
    ok: true,
    url,
    hostname: 'google.com',
    label: `Search: ${cleanQuery}`,
  };
}

/**
 * Validates mood strings emitted by `setAssistantMood`.
 */
export function validateMood(rawMood: unknown): ZoyaMood | null {
  if (typeof rawMood !== 'string') return null;
  const normalized = rawMood.trim().toLowerCase() as ZoyaMood;
  return VALID_MOODS.has(normalized) ? normalized : null;
}
