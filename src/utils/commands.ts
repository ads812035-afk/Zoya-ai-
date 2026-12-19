import {
  buildSafeMessageAction,
  validatePhoneCall,
  validateWebsiteUrl,
} from './toolValidator';

export type WakePhraseKind =
  | 'hey_zoya'
  | 'hello_zoya'
  | 'good_morning_zoya'
  | 'good_night_zoya';

export type SmartCommand =
  | {
      kind: 'createTask';
      title: string;
      priority: 'low' | 'medium' | 'high';
      dueDate: string;
    }
  | {
      kind: 'createReminder';
      title: string;
      remindAt: string;
      note: string;
      isAlarm: boolean;
    }
  | {
      kind: 'checkWeather';
    }
  | {
      kind: 'openWebsite';
      url: string;
      hostname: string;
      label: string;
    }
  | {
      kind: 'makePhoneCall';
      url?: string;
      displayNumber?: string;
      contactName?: string;
      label: string;
      needsNumber: boolean;
    }
  | {
      kind: 'sendMessage';
      channel: 'sms' | 'whatsapp';
      url: string;
      displayRecipient: string;
      hasDirectNumber: boolean;
      label: string;
      message: string;
    }
  | {
      kind: 'unsupportedHardware';
      capability: 'flashlight' | 'settings' | 'screenshot';
      label: string;
      detail: string;
    };

export function detectWakePhrase(text: string): WakePhraseKind | null {
  const lower = text.trim().toLowerCase();
  if (!lower) return null;
  if (/\bgood\s+morning[\s,]+zoya\b/.test(lower)) return 'good_morning_zoya';
  if (/\bgood\s+night[\s,]+zoya\b/.test(lower)) return 'good_night_zoya';
  if (/\bhey[\s,]+zoya\b/.test(lower)) return 'hey_zoya';
  if (/\bhello[\s,]+zoya\b/.test(lower) || /\bhi[\s,]+zoya\b/.test(lower)) {
    return 'hello_zoya';
  }
  return null;
}

const KNOWN_OPEN_APP_LABELS: Record<string, string> = {
  youtube: 'YouTube',
  spotify: 'Spotify',
  github: 'GitHub',
  google: 'Google',
  gmail: 'Gmail',
  reddit: 'Reddit',
  x: 'X',
  twitter: 'X',
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
  linkedin: 'LinkedIn',
  drive: 'Google Drive',
  docs: 'Google Docs',
  calendar: 'Google Calendar',
  wikipedia: 'Wikipedia',
  maps: 'Google Maps',
  netflix: 'Netflix',
  pinterest: 'Pinterest',
};

function cleanTrailingPunctuation(value: string): string {
  return value.trim().replace(/[.!?]+$/, '').trim();
}

function splitReminderTime(raw: string): { title: string; remindAt: string } {
  const trimmed = cleanTrailingPunctuation(raw);
  const timeMatch = trimmed.match(
    /\s+(?:at|for|by|around)\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm)?|tomorrow|tonight|morning|evening|afternoon|noon|midnight)\s*$/i
  );
  if (timeMatch && typeof timeMatch.index === 'number') {
    const title = trimmed.slice(0, timeMatch.index).trim();
    const remindAt = timeMatch[1].trim();
    if (title) return { title, remindAt };
  }
  return { title: trimmed, remindAt: '' };
}

/**
 * Conservatively parses clear, direct assistant commands from user text so
 * supported actions run locally (or show an explicit confirmation card)
 * alongside Zoya's natural conversational reply.
 */
export function parseSmartCommand(rawText: string): SmartCommand | null {
  const trimmed = rawText.trim();
  if (!trimmed || trimmed.length > 260) return null;

  // Strip an optional leading wake phrase such as "Hey Zoya, "
  const text = trimmed
    .replace(/^(?:hey|hello|hi|good\s+morning|good\s+night)[\s,]+zoya[\s,:.-]*/i, '')
    .trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  // 1. Unsupported browser/PWA hardware actions — be transparent, never fake
  if (/\b(?:turn\s+(?:on|off)|toggle|enable|disable|switch\s+(?:on|off))\s+(?:the\s+)?(?:flashlight|torch)\b/i.test(lower)) {
    return {
      kind: 'unsupportedHardware',
      capability: 'flashlight',
      label: 'Flashlight unavailable in browser',
      detail: 'Web browsers cannot control the hardware flashlight. Use your phone quick settings.',
    };
  }
  if (/\bopen\s+(?:android|phone|device|system)\s+settings\b/i.test(lower)) {
    return {
      kind: 'unsupportedHardware',
      capability: 'settings',
      label: 'Android Settings unavailable in browser',
      detail: 'Browsers cannot open system Settings directly. Open Settings from your device home screen.',
    };
  }
  if (/\b(?:take|capture)\s+(?:a\s+)?screenshot\b/i.test(lower)) {
    return {
      kind: 'unsupportedHardware',
      capability: 'screenshot',
      label: 'Screenshot unavailable in browser',
      detail: 'Web apps cannot capture system screenshots silently. Use your device screenshot shortcut.',
    };
  }

  // 2. Add Task
  const taskMatch = text.match(/^(?:add\s+(?:a\s+)?task|create\s+(?:a\s+)?task|new\s+task|todo\s*:|task\s*:)\s+(.+)$/i);
  if (taskMatch) {
    const title = cleanTrailingPunctuation(taskMatch[1]);
    if (title.length >= 2) {
      const priority: 'low' | 'medium' | 'high' = /\burgent|asap|high\s+priority\b/i.test(title)
        ? 'high'
        : 'medium';
      return {
        kind: 'createTask',
        title: title.slice(0, 120),
        priority,
        dueDate: '',
      };
    }
  }

  // 3. Set Alarm / Create Reminder
  const alarmMatch = text.match(/^(?:set\s+(?:an?\s+)?alarm\s+(?:for\s+)?|alarm\s+for\s+)(.+)$/i);
  if (alarmMatch) {
    const raw = cleanTrailingPunctuation(alarmMatch[1]);
    if (raw) {
      const labelMatch = raw.match(/^(.+?)\s+(?:to|for|called|named)\s+(.+)$/i);
      const remindAt = labelMatch ? labelMatch[1].trim() : raw;
      const title = labelMatch ? labelMatch[2].trim() : `Alarm · ${raw}`;
      return {
        kind: 'createReminder',
        title: title.slice(0, 120),
        remindAt: remindAt.slice(0, 40),
        note: 'Saved as an in-app alarm reminder',
        isAlarm: true,
      };
    }
  }

  const reminderMatch = text.match(
    /^(?:remind\s+me\s+(?:to\s+)?|set\s+(?:a\s+)?reminder\s+(?:to\s+|for\s+)?|create\s+(?:a\s+)?reminder\s+(?:to\s+|for\s+)?|reminder\s*:)\s*(.+)$/i
  );
  if (reminderMatch) {
    const { title, remindAt } = splitReminderTime(reminderMatch[1]);
    if (title.length >= 2) {
      return {
        kind: 'createReminder',
        title: title.slice(0, 120),
        remindAt: remindAt.slice(0, 40),
        note: '',
        isAlarm: false,
      };
    }
  }

  // 4. Send Message / SMS / WhatsApp (always confirmation card, never auto-send)
  const msgMatch = text.match(
    /^(?:send\s+(?:an?\s+)?(sms|text|message|whatsapp(?:\s+message)?)\s+to|text|message|whatsapp)\s+([^:,]+?)\s*(?:saying|that|:|,)\s+(.+)$/i
  );
  if (msgMatch) {
    const channelHint = (msgMatch[1] || text.split(/\s+/)[0] || '').toLowerCase();
    const channel: 'sms' | 'whatsapp' = channelHint.includes('whatsapp') ? 'whatsapp' : 'sms';
    const recipient = msgMatch[2].trim();
    const messageBody = msgMatch[3].trim();
    const built = buildSafeMessageAction(recipient, messageBody, channel);
    if (built.ok) {
      return {
        kind: 'sendMessage',
        channel: built.channel,
        url: built.url,
        displayRecipient: built.displayRecipient,
        hasDirectNumber: built.hasDirectNumber,
        label: built.label,
        message: built.message,
      };
    }
  }

  // 5. Make Phone Call (always confirmation card, never auto-dial)
  const callMatch = text.match(/^(?:call|dial|phone|ring)\s+(.+)$/i);
  if (callMatch) {
    const target = cleanTrailingPunctuation(callMatch[1]);
    if (target && target.length <= 40) {
      const checked = validatePhoneCall(target);
      if (checked.ok) {
        return {
          kind: 'makePhoneCall',
          url: checked.url,
          displayNumber: checked.displayNumber,
          label: checked.label,
          needsNumber: false,
        };
      }
      if (/^[a-zA-Z\s.'-]{2,30}$/.test(target) && !/^(me|you|back|later|now|it)$/i.test(target)) {
        return {
          kind: 'makePhoneCall',
          contactName: target,
          label: `Call ${target}`,
          needsNumber: true,
        };
      }
    }
  }

  // 6. Open Website / Web App
  const openMatch = text.match(/^(?:open|launch|go\s+to)\s+([a-zA-Z0-9.-]+(?:\.[a-zA-Z]{2,})(?:\/\S*)?|[a-zA-Z]+)$/i);
  if (openMatch) {
    const rawTarget = openMatch[1].trim();
    const normalizedKey = rawTarget.toLowerCase().replace(/^www\./, '');
    const knownLabel = KNOWN_OPEN_APP_LABELS[normalizedKey];
    if (knownLabel || rawTarget.includes('.')) {
      const validated = validateWebsiteUrl(rawTarget);
      if (validated.ok) {
        return {
          kind: 'openWebsite',
          url: validated.url,
          hostname: validated.hostname,
          label: knownLabel ?? validated.label,
        };
      }
    }
  }

  // 7. Weather check (concise queries)
  if (
    text.length <= 60 &&
    /(?:\b(?:weather|forecast|temperature|mausam)\b|আবহাওয়া|मौसम)/i.test(text)
  ) {
    return { kind: 'checkWeather' };
  }

  return null;
}
