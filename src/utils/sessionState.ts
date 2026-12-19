import type { VoiceSessionState, ZoyaMood } from '../types/zoya';

export type SessionEvent =
  | { type: 'CONNECT' }
  | { type: 'CONNECTED' }
  | { type: 'MODEL_AUDIO_START' }
  | { type: 'MODEL_AUDIO_END' }
  | { type: 'INTERRUPTED' }
  | { type: 'DISCONNECT' }
  | { type: 'ERROR' };

/**
 * Deterministic finite state transitions for Zoya's live voice session.
 */
export function reduceSessionState(
  current: VoiceSessionState,
  event: SessionEvent
): VoiceSessionState {
  switch (event.type) {
    case 'CONNECT':
      return current === 'disconnected' ? 'connecting' : current;
    case 'CONNECTED':
      return current === 'connecting' ? 'listening' : current;
    case 'MODEL_AUDIO_START':
      return current === 'listening' || current === 'connecting' ? 'speaking' : current;
    case 'MODEL_AUDIO_END':
    case 'INTERRUPTED':
      return current === 'speaking' ? 'listening' : current;
    case 'DISCONNECT':
    case 'ERROR':
      return 'disconnected';
    default:
      return current;
  }
}

export interface MoodPalette {
  primary: string;
  secondary: string;
  glowRgb: string;
  secondaryRgb: string;
  label: string;
}

export const MOOD_PALETTES: Record<ZoyaMood, MoodPalette> = {
  playful: {
    primary: '#FF5C8A',
    secondary: '#FF9E7D',
    glowRgb: '255, 92, 138',
    secondaryRgb: '255, 158, 125',
    label: 'Playful',
  },
  flirty: {
    primary: '#FF4D79',
    secondary: '#F5B8C8',
    glowRgb: '255, 77, 121',
    secondaryRgb: '245, 184, 200',
    label: 'Charming',
  },
  sassy: {
    primary: '#F9416B',
    secondary: '#F5C77E',
    glowRgb: '249, 65, 107',
    secondaryRgb: '245, 199, 126',
    label: 'Sharp',
  },
  chill: {
    primary: '#8ECAE6',
    secondary: '#C7B8FF',
    glowRgb: '142, 202, 230',
    secondaryRgb: '199, 184, 255',
    label: 'Chill',
  },
  focused: {
    primary: '#A5D8FF',
    secondary: '#E2E8F0',
    glowRgb: '165, 216, 255',
    secondaryRgb: '226, 232, 240',
    label: 'Focused',
  },
};

export function getStateDisplayCopy(
  state: VoiceSessionState,
  isMuted: boolean
): { label: string; hint: string } {
  if (state === 'disconnected') {
    return { label: 'Ready', hint: 'Tap to start talking with Zoya' };
  }
  if (state === 'connecting') {
    return { label: 'Connecting', hint: 'Waking Zoya up' };
  }
  if (state === 'speaking') {
    return { label: 'Speaking', hint: 'Tap mic or just speak to interrupt' };
  }
  if (isMuted) {
    return { label: 'Muted', hint: 'Microphone is paused' };
  }
  return { label: 'Listening', hint: 'Speak naturally' };
}

export function formatSessionDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
