import type {
  ChatMessageItem,
  DailyMood,
  MemoryItem,
  ReminderItem,
  TaskItem,
  UserProfileData,
} from '../types/zoya';
import { getTodayDateKey } from '../utils/dashboard';

import {
  DEFAULT_MAYA_VOICE_SETTINGS,
  clampMayaVoiceSettings,
  resolveFemaleVoiceId,
  type MayaVoiceSettings,
} from '../utils/voice';

const KEYS = {
  profile: 'zoya_hunter_profile_v1',
  voiceSettings: 'zoya_maya_voice_prefs_v1',
  tasks: 'zoya_hunter_tasks_v1',
  reminders: 'zoya_hunter_reminders_v1',
  memories: 'zoya_hunter_memories_v1',
  messages: 'zoya_hunter_messages_v1',
};

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function createDefaultGuestProfile(): UserProfileData {
  return {
    ownerId: 'local-guest',
    displayName: 'Explorer',
    language: 'auto',
    mood: 'calm',
    plan: 'free',
    energyPoints: 0,
    dailyUsageDate: getTodayDateKey(),
    dailyMessagesUsed: 0,
    dailyVoiceSecondsUsed: 0,
    voiceName: 'Aoede',
    attitude: 'sweet',
    memoryEnabled: true,
  };
}

export function loadLocalProfile(): UserProfileData {
  const saved = safeRead<UserProfileData | null>(KEYS.profile, null);
  const today = getTodayDateKey();
  if (!saved) return createDefaultGuestProfile();
  const normalizedVoice = resolveFemaleVoiceId(saved.voiceName);
  if (saved.dailyUsageDate !== today) {
    const reset: UserProfileData = {
      ...saved,
      voiceName: normalizedVoice,
      dailyUsageDate: today,
      dailyMessagesUsed: 0,
      dailyVoiceSecondsUsed: 0,
    };
    safeWrite(KEYS.profile, reset);
    return reset;
  }
  return {
    ...saved,
    voiceName: normalizedVoice,
    memoryEnabled: saved.memoryEnabled !== false,
  };
}

export function saveLocalProfile(profile: UserProfileData): void {
  safeWrite(KEYS.profile, profile);
}

export function loadLocalVoiceSettings(): MayaVoiceSettings {
  const saved = safeRead<Partial<MayaVoiceSettings> | null>(KEYS.voiceSettings, null);
  if (!saved) return { ...DEFAULT_MAYA_VOICE_SETTINGS };
  return clampMayaVoiceSettings(saved);
}

export function saveLocalVoiceSettings(settings: MayaVoiceSettings): void {
  safeWrite(KEYS.voiceSettings, clampMayaVoiceSettings(settings));
}

export function loadLocalTasks(): TaskItem[] {
  return safeRead<TaskItem[]>(KEYS.tasks, []);
}

export function saveLocalTasks(tasks: TaskItem[]): void {
  safeWrite(KEYS.tasks, tasks);
}

export function loadLocalReminders(): ReminderItem[] {
  return safeRead<ReminderItem[]>(KEYS.reminders, []);
}

export function saveLocalReminders(reminders: ReminderItem[]): void {
  safeWrite(KEYS.reminders, reminders);
}

export function loadLocalMemories(): MemoryItem[] {
  return safeRead<MemoryItem[]>(KEYS.memories, []);
}

export function saveLocalMemories(memories: MemoryItem[]): void {
  safeWrite(KEYS.memories, memories);
}

export function loadLocalMessages(): ChatMessageItem[] {
  return safeRead<ChatMessageItem[]>(KEYS.messages, []);
}

export function saveLocalMessages(messages: ChatMessageItem[]): void {
  // Never store giant raw base64 images inside localStorage
  const trimmed = messages.slice(-80).map((m) => ({
    ...m,
    imagePreview: undefined,
  }));
  safeWrite(KEYS.messages, trimmed);
}

export function updateLocalMood(mood: DailyMood): UserProfileData {
  const current = loadLocalProfile();
  const next = { ...current, mood };
  saveLocalProfile(next);
  return next;
}
