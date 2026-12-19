export type VoiceSessionState =
  | 'disconnected'
  | 'connecting'
  | 'listening'
  | 'speaking';

export type ZoyaMood = 'playful' | 'flirty' | 'sassy' | 'chill' | 'focused';

export type DailyMood = 'calm' | 'energized' | 'focused' | 'reflective' | 'tired';

export type AppLanguage = 'auto' | 'en' | 'hi' | 'bn';

export type AttitudePreset = 'balanced' | 'bold' | 'sweet';

export type NavTab = 'home' | 'scan' | 'voice' | 'memory' | 'chat' | 'phone';

export type QuickActionModal = 'tasks' | 'focus' | 'reminder' | null;

export interface ZoyaVoiceOption {
  id: string;
  label: string;
  descriptor: string;
}

export const ZOYA_VOICE_OPTIONS: ZoyaVoiceOption[] = [
  { id: 'Aoede', label: 'Maya', descriptor: 'Default · Sweet Indian female' },
  { id: 'Leda', label: 'Riya', descriptor: 'Soft & gentle female' },
  { id: 'Kore', label: 'Ananya', descriptor: 'Warm & clear female' },
  { id: 'Zephyr', label: 'Kavya', descriptor: 'Bright & friendly female' },
];

export interface UserProfileData {
  ownerId: string;
  displayName: string;
  language: AppLanguage;
  mood: DailyMood;
  plan: 'free';
  energyPoints: number;
  dailyUsageDate: string;
  dailyMessagesUsed: number;
  dailyVoiceSecondsUsed: number;
  voiceName: string;
  attitude: AttitudePreset;
  memoryEnabled: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  completed: boolean;
  priority: 'low' | 'medium' | 'high';
  dueDate: string;
  createdAtMs: number;
}

export interface ReminderItem {
  id: string;
  title: string;
  remindAt: string;
  note: string;
  completed: boolean;
  createdAtMs: number;
}

export type MemoryCategory = 'preference' | 'goal' | 'person' | 'fact' | 'note';

export interface MemoryItem {
  id: string;
  title: string;
  content: string;
  category: MemoryCategory;
  createdAtMs: number;
}

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  hasImage: boolean;
  imagePreview?: string;
  language: AppLanguage;
  createdAtMs: number;
  actionCard?: ToolActionRecord;
}

export interface WeatherInfo {
  temperatureC: number;
  humidity: number;
  condition: string;
  locationLabel: string;
  updatedAtMs: number;
}

export type ToolActionKind =
  | 'link'
  | 'call'
  | 'message'
  | 'task'
  | 'reminder'
  | 'weather'
  | 'info';

export interface ToolActionRecord {
  id: string;
  name: string;
  kind?: ToolActionKind;
  label: string;
  url?: string;
  hostname?: string;
  mood?: ZoyaMood;
  detail: string;
  requiresConfirmation?: boolean;
  timestamp: number;
}

export interface ServerToClientMessage {
  type:
    | 'ready'
    | 'state'
    | 'audio'
    | 'interrupted'
    | 'turnComplete'
    | 'toolCall'
    | 'error'
    | 'closed';
  data?: string;
  callId?: string;
  name?: string;
  args?: Record<string, unknown>;
  message?: string;
  code?: string;
  model?: string;
}

export interface ClientToServerMessage {
  type: 'start' | 'audio' | 'toolResponse' | 'stop';
  data?: string;
  voiceName?: string;
  attitude?: AttitudePreset;
  language?: AppLanguage;
  callId?: string;
  name?: string;
  response?: Record<string, unknown>;
}
