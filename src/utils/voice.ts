import type { AppLanguage, AttitudePreset, DailyMood } from '../types/zoya';

export type SpeechLocale = 'bn-IN' | 'hi-IN' | 'en-IN';

export interface MayaVoiceSettings {
  speed: number; // 0.6 to 1.5
  pitch: number; // 0.7 to 1.4
  volume: number; // 0.0 to 1.0
  autoSpeak: boolean;
}

export const DEFAULT_MAYA_VOICE_SETTINGS: MayaVoiceSettings = {
  speed: 1.0,
  pitch: 1.04,
  volume: 0.95,
  autoSpeak: true,
};

export const ALLOWED_FEMALE_VOICE_IDS = new Set(['Aoede', 'Leda', 'Kore', 'Zephyr']);
export const DEFAULT_FEMALE_VOICE_ID = 'Aoede';

const BENGALI_REGEX = /[\u0980-\u09FF]/;
const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

const HINGLISH_HINT_REGEX =
  /\b(hai|hain|hoon|nahi|nahin|kya|kaise|kaisi|mera|meri|mere|tum|aap|aapka|tumhara|bahut|accha|achha|batao|karo|raha|rahi|theek|thik|yaar|shukriya|namaste|subah|raat|aaj|kal|dil|pyaar|chalo|samajh)\b/i;

const KNOWN_MALE_VOICE_PATTERN =
  /\b(male|man|boy|david|mark|daniel|george|james|john|paul|peter|richard|robert|michael|thomas|william|charles|edward|frank|gary|henry|kevin|luke|matthew|nathan|oliver|ryan|sam|simon|steve|rishi|ravi|hemant|prabhat|madhur|bashkar|arjun|vikram|amit|rahul|kabir|kunal|rohit|sanjay|vijay|guy|eric|steffan|andrew|brian|christopher|connor|liam|mitchell|wayne|sean|gordon|fred|ralph|bruce|junior|albert)\b/i;

const KNOWN_FEMALE_INDIAN_PATTERN =
  /\b(heera|neerja|swara|aditi|kalpana|priya|tanishaa|lekha|veena|sangeeta|kavya|ananya|maya|meera|divya|nisha|pooja|shruti|isha|tara|aarti|female|woman|girl|samantha|karen|moira|tessa|victoria|zira|aria|jenny|sonia|libby|natasha|ava|emma|allison|google हिन्दी|google বাংলা|google uk english female)\b/i;

export interface MinimalSpeechVoice {
  name: string;
  lang: string;
}

/**
 * Ensures the voice ID is strictly one of the approved female voices.
 */
export function resolveFemaleVoiceId(voiceName?: string | null): string {
  if (voiceName && ALLOWED_FEMALE_VOICE_IDS.has(voiceName)) {
    return voiceName;
  }
  return DEFAULT_FEMALE_VOICE_ID;
}

/**
 * Detects the best Indian speech locale (bn-IN, hi-IN, en-IN) from text and language setting.
 */
export function detectSpeechLocale(
  text: string,
  appLanguage: AppLanguage = 'auto'
): SpeechLocale {
  const sample = (text || '').trim();

  // Always honor script inside the text so mixed-language replies sound natural.
  if (BENGALI_REGEX.test(sample)) return 'bn-IN';
  if (DEVANAGARI_REGEX.test(sample)) return 'hi-IN';

  if (appLanguage === 'bn') return 'bn-IN';
  if (appLanguage === 'hi') return 'hi-IN';
  if (appLanguage === 'en') return 'en-IN';

  if (HINGLISH_HINT_REGEX.test(sample)) return 'hi-IN';
  return 'en-IN';
}

/**
 * Cleans markdown, URLs, and raw emoji noise so speech flows warmly and naturally.
 */
export function prepareTextForNaturalSpeech(rawText: string): string {
  if (!rawText) return '';
  return rawText
    .replace(/https?:\/\/\S+/gi, 'this link')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/[_~]/g, '')
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '')
    .replace(/\s*\n+\s*/g, '. ')
    .replace(/\.{2,}/g, '...')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 1200);
}

/**
 * Clamps speed, pitch, and volume to safe, natural-sounding ranges.
 */
export function clampMayaVoiceSettings(
  input: Partial<MayaVoiceSettings> | null | undefined
): MayaVoiceSettings {
  const speedNum = Number(input?.speed);
  const pitchNum = Number(input?.pitch);
  const volumeNum = Number(input?.volume);

  return {
    speed: Number.isFinite(speedNum)
      ? Math.max(0.6, Math.min(1.5, Number(speedNum.toFixed(2))))
      : DEFAULT_MAYA_VOICE_SETTINGS.speed,
    pitch: Number.isFinite(pitchNum)
      ? Math.max(0.7, Math.min(1.4, Number(pitchNum.toFixed(2))))
      : DEFAULT_MAYA_VOICE_SETTINGS.pitch,
    volume: Number.isFinite(volumeNum)
      ? Math.max(0, Math.min(1, Number(volumeNum.toFixed(2))))
      : DEFAULT_MAYA_VOICE_SETTINGS.volume,
    autoSpeak:
      typeof input?.autoSpeak === 'boolean'
        ? input.autoSpeak
        : DEFAULT_MAYA_VOICE_SETTINGS.autoSpeak,
  };
}

/**
 * Converts a normalized pitch multiplier (0.7..1.4) into Web Audio detune cents.
 */
export function pitchMultiplierToDetuneCents(pitch: number): number {
  const safePitch = Math.max(0.7, Math.min(1.4, pitch));
  return Math.round(1200 * Math.log2(safePitch));
}

/**
 * Builds warm, human-like Indian female speaking direction for Gemini TTS.
 */
export function buildMayaSpeechStyle(
  locale: SpeechLocale,
  attitude: AttitudePreset = 'sweet',
  mood: DailyMood = 'calm'
): string {
  const accentDesc =
    locale === 'bn-IN'
      ? 'natural Indian Bengali female voice (West Bengal warmth and gentle cadence)'
      : locale === 'hi-IN'
        ? 'natural Indian Hindi female voice (warm, melodic, caring conversational tone)'
        : 'clear, sweet Indian female English accent (warm, soft, natural phrasing)';

  const toneNuance =
    attitude === 'bold'
      ? 'confident, playfully warm, expressive and lively'
      : attitude === 'balanced'
        ? 'sweet, calm, articulate, caring and friendly'
        : 'extra soft, sweet, gentle, affectionate and caring';

  const moodNuance =
    mood === 'tired'
      ? 'with soothing comfort and gentle, slower pauses'
      : mood === 'energized'
        ? 'with bright, cheerful energy and light warmth'
        : mood === 'reflective'
          ? 'with thoughtful, soft pauses and tenderness'
          : 'with natural breathing pauses and genuine human expression';

  return `Speak as Maya with a ${accentDesc}. Sound ${toneNuance}, ${moodNuance}. Never robotic or flat; never male.`;
}

/**
 * Returns sample preview text in the user's selected language.
 */
export function getMayaPreviewText(appLanguage: AppLanguage): string {
  if (appLanguage === 'bn') {
    return 'নমস্কার! আমি মায়া... তোমার সাথে কথা বলে খুব ভালো লাগছে। আজ আমি কীভাবে সাহায্য করতে পারি?';
  }
  if (appLanguage === 'hi') {
    return 'नमस्ते! मैं माया हूँ... आपसे बात करके बहुत अच्छा लग रहा है। बताइए, आज मैं आपकी क्या मदद करूँ?';
  }
  return "Hi there! I'm Maya... it's so lovely to talk with you today. Tell me, how can I help you feel bright and focused?";
}

/**
 * Scores and selects the best available female browser voice for fallback speechSynthesis.
 * Strictly avoids known male voices as the default choice.
 */
export function selectBestFemaleBrowserVoice<T extends MinimalSpeechVoice>(
  voices: readonly T[],
  locale: SpeechLocale
): T | null {
  if (!voices.length) return null;

  const langPrefix = locale.split('-')[0].toLowerCase();
  const targetLang = locale.toLowerCase();

  let bestVoice: T | null = null;
  let bestScore = -1000;

  for (const voice of voices) {
    const nameLower = voice.name.toLowerCase();
    const langLower = voice.lang.toLowerCase().replace('_', '-');

    const isMale = KNOWN_MALE_VOICE_PATTERN.test(nameLower);
    const isFemale = KNOWN_FEMALE_INDIAN_PATTERN.test(nameLower);
    const isExactLocale = langLower === targetLang;
    const isIndian = langLower.endsWith('-in');
    const isSameLang = langLower.startsWith(`${langPrefix}-`) || langLower === langPrefix;

    let score = 0;
    if (isExactLocale) score += 120;
    else if (isSameLang) score += 70;
    if (isIndian) score += 50;
    if (isFemale) score += 60;
    if (isMale) score -= 200;

    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }

  // If the highest-scoring voice was explicitly male, still avoid returning it.
  if (bestVoice && KNOWN_MALE_VOICE_PATTERN.test(bestVoice.name.toLowerCase())) {
    return null;
  }

  return bestVoice;
}
