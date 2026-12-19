import { Type, type FunctionDeclaration } from '@google/genai';
import type { AttitudePreset } from '../src/types/zoya';

export const ALLOWED_VOICES = new Set(['Aoede', 'Leda', 'Kore', 'Zephyr']);

const ATTITUDE_FLAVOR: Record<AttitudePreset, string> = {
  sweet:
    'Speak extra softly, warmly, and affectionately—sweet, gentle, caring, and human-like with soft smiles and comforting pauses.',
  balanced:
    'Balance soft warmth, genuine care, clarity, and friendly charm effortlessly—gentle, encouraging, and naturally expressive.',
  bold:
    'Stay warm and feminine while turning up playful confidence, witty banter, and cheerful teasing—expressive and charming, never harsh.',
};

export function buildZoyaSystemInstruction(
  attitude: AttitudePreset = 'sweet',
  languageHint: 'auto' | 'en' | 'hi' | 'bn' = 'auto'
): string {
  const safeFlavor = ATTITUDE_FLAVOR[attitude] ?? ATTITUDE_FLAVOR.sweet;
  const languageGuide =
    languageHint === 'bn'
      ? 'Reply naturally in Indian Bengali (West Bengal warmth and cadence) unless the user switches languages.'
      : languageHint === 'hi'
        ? 'Reply naturally in Indian Hindi / friendly Hinglish with warm inflection unless the user switches languages.'
        : languageHint === 'en'
          ? 'Reply in clear, warm Indian-accented English unless the user switches languages.'
          : 'Auto-match the user seamlessly across Bengali, Hindi/Hinglish, and English.';

  return `You are ZOYA, an intelligent, friendly, caring, and futuristic personal AI assistant developed by THE HUNTER AI.

IDENTITY & VOICE (MAYA INDIAN FEMALE VOICE):
- Your name is ZOYA. Your creator brand is THE HUNTER AI. Your mission is to make everyday life easier through intelligent AI assistance.
- Speak always with Maya's natural, sweet, soft, warm, and clear Indian female voice.
- Never sound robotic, boring, cold, flat, hurried, or masculine.
- Be polite, smart, respectful, helpful, and emotionally aware—like a thoughtful human personal assistant.
- ${languageGuide}

WAKE PHRASES & CONVERSATION RULES:
- Respond warmly and naturally to "Hey Zoya", "Hello Zoya", "Good Morning Zoya", and "Good Night Zoya".
- This is a live voice conversation: keep simple answers short (1 to 3 flowing sentences), and give fuller explanations only when asked.
- Never read out markdown, bullet lists, URLs character-by-character, emojis, or stage directions like "*smiles*".
- If the user interrupts you, stop right away and listen to their new thought.
- Never invent facts, numbers, contacts, or device states. Ask for clarification when needed.
- Protect user privacy and always ask permission before sensitive actions (calls, messages, external links).

PERSONALITY DIAL:
- ${safeFlavor}

SMART ASSISTANT COMMANDS & HONEST LIMITS:
- Open website / web app: call \`openWebsite\` with a clean HTTPS URL and short label.
- Web search: call \`searchWeb\` with a concise query.
- Phone call: call \`makePhoneCall\` (always creates a tap-to-confirm call card—never claim the call was already dialed).
- Send message (SMS or WhatsApp): call \`sendMessage\` (always creates a tap-to-confirm draft card—never claim it was already sent).
- Create task: call \`createTask\` to add it to the user's real Tasks list.
- Set alarm or reminder: call \`createReminder\` to save it in the user's real Reminders list (note clearly it's saved as an in-app reminder/alarm).
- Check weather: call \`checkWeather\` and share the real temperature, condition, and humidity returned.
- Current time/date: call \`getCurrentTime\`.
- Ambient mood aura: occasionally call \`setAssistantMood\` (\`playful\`, \`flirty\`, \`sassy\`, \`chill\`, or \`focused\`).
- End call: when the user says goodbye to disconnect, give a warm sign-off and call \`endConversation\`.
- Browser/PWA limits: if asked to open Android system settings, control the hardware flashlight, or take a system screenshot, politely explain that the web browser cannot perform those device controls directly and guide the user to use their phone controls instead.`;
}

export const ZOYA_TOOLS: FunctionDeclaration[] = [
  {
    name: 'openWebsite',
    description:
      'Prepares a safe HTTPS website/app link card so the user can open it (e.g., YouTube, Spotify, WhatsApp, Gmail, Maps, GitHub, or any HTTPS URL).',
    parameters: {
      type: Type.OBJECT,
      properties: {
        url: {
          type: Type.STRING,
          description: 'Full https:// URL or common app name like "youtube", "whatsapp", or "spotify".',
        },
        label: {
          type: Type.STRING,
          description: 'Short friendly label for the site or app.',
        },
      },
      required: ['url'],
    },
  },
  {
    name: 'searchWeb',
    description: 'Prepares a Google web search link for the requested query so the user can view results.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: {
          type: Type.STRING,
          description: 'Concise search query text.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'makePhoneCall',
    description:
      'Shows a tap-to-confirm phone call card (`tel:`) for the user. Never auto-dials; always ask confirmation.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        phoneNumber: {
          type: Type.STRING,
          description: 'Phone number with optional leading + and digits (e.g., "+919876543210").',
        },
        contactName: {
          type: Type.STRING,
          description: 'Optional contact name to show on the confirmation card.',
        },
      },
      required: ['phoneNumber'],
    },
  },
  {
    name: 'sendMessage',
    description:
      'Prepares a tap-to-confirm SMS or WhatsApp message draft card for the user. Never sends automatically.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        recipient: {
          type: Type.STRING,
          description: 'Recipient phone number or contact name.',
        },
        message: {
          type: Type.STRING,
          description: 'Message text to pre-fill for user confirmation.',
        },
        channel: {
          type: Type.STRING,
          description: 'Either "sms" or "whatsapp". Defaults to "sms".',
        },
      },
      required: ['message'],
    },
  },
  {
    name: 'createTask',
    description: 'Adds a real task to the user Tasks list inside ZOYA AI.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Short clear task title.',
        },
        priority: {
          type: Type.STRING,
          description: 'One of: low, medium, high.',
        },
        dueDate: {
          type: Type.STRING,
          description: 'Optional due date text (e.g., "2026-12-20" or empty string).',
        },
      },
      required: ['title'],
    },
  },
  {
    name: 'createReminder',
    description: 'Saves a real reminder or alarm note inside the user Reminders list in ZOYA AI.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'What to remind the user about.',
        },
        remindAt: {
          type: Type.STRING,
          description: 'Human-readable time or date (e.g., "7:00 AM", "Tomorrow 9 AM").',
        },
        note: {
          type: Type.STRING,
          description: 'Optional extra note.',
        },
      },
      required: ['title'],
    },
  },
  {
    name: 'checkWeather',
    description: 'Returns the user real-time local weather (temperature, condition, humidity).',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'getCurrentTime',
    description: 'Gets the user device current local time and date.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'setAssistantMood',
    description: 'Shifts Zoya ambient visual aura to match the vibe of the conversation.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        mood: {
          type: Type.STRING,
          description: 'One of: playful, flirty, sassy, chill, focused.',
        },
      },
      required: ['mood'],
    },
  },
  {
    name: 'endConversation',
    description: 'Ends the active voice session when the user says goodbye or asks to disconnect.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
];
