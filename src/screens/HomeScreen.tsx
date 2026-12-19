import { useRef, useState } from 'react';
import {
  BellRing,
  CalendarDays,
  CheckSquare,
  CloudSun,
  Droplets,
  Paperclip,
  RefreshCw,
  Send,
  Smile,
  Timer,
  Zap,
} from 'lucide-react';
import { ZoyaCoreCanvas, type CoreVisualState } from '../components/ZoyaCoreCanvas';
import type {
  DailyMood,
  QuickActionModal,
  UserProfileData,
  WeatherInfo,
} from '../types/zoya';
import {
  MOOD_META,
  getGreeting,
} from '../utils/dashboard';

interface HomeScreenProps {
  profile: UserProfileData;
  pendingTasksCount: number;
  activeRemindersCount: number;
  weather: WeatherInfo | null;
  weatherError: string | null;
  weatherLoading: boolean;
  onRefreshWeather: () => void;
  moodQuote: string;
  moodLoading: boolean;
  onSelectMood: (mood: DailyMood) => void;
  onOpenModal: (modal: QuickActionModal) => void;
  onOpenVoice: () => void;
  onQuickChatSend: (text: string, imageFile?: File) => void;
  coreState: CoreVisualState;
}

const MOOD_LIST: DailyMood[] = ['calm', 'energized', 'focused', 'reflective', 'tired'];

export function HomeScreen({
  profile,
  pendingTasksCount,
  activeRemindersCount,
  weather,
  weatherError,
  weatherLoading,
  onRefreshWeather,
  moodQuote,
  moodLoading,
  onSelectMood,
  onOpenModal,
  onOpenVoice,
  onQuickChatSend,
  coreState,
}: HomeScreenProps) {
  const [prompt, setPrompt] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const now = new Date();
  const dayNum = now.getDate();
  const weekday = now.toLocaleDateString(undefined, { weekday: 'long' });
  const monthName = now.toLocaleDateString(undefined, { month: 'long' });
  const greeting = getGreeting(now.getHours());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = prompt.trim();
    if (!text) return;
    setPrompt('');
    onQuickChatSend(text);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 pb-28 lg:space-y-5 lg:pb-10">
      {/* Main Responsive Grid: Core + Greeting on left/top, Actions & Cards on right/bottom */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
        {/* Greeting + Animated ZOYA AI Core */}
        <section className="flex flex-col items-center text-center lg:col-span-6">
          <div className="flex w-full items-center justify-between px-1">
            <div className="text-left">
              <p className="text-xs font-medium text-[#5A6782]">{greeting}</p>
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#172033] sm:text-3xl">
                {profile.displayName}
              </h1>
            </div>
            <div
              className="neu-card-soft inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl px-3.5 text-sm font-semibold text-[#172033]"
              aria-label={`${profile.energyPoints} energy points`}
            >
              <Zap className="h-4 w-4 text-[#F5B942]" aria-hidden="true" />
              <span className="font-mono-num">{profile.energyPoints}</span>
            </div>
          </div>

          <div className="my-2 flex flex-col items-center">
            <ZoyaCoreCanvas
              coreState={coreState}
              size="lg"
              onClick={onOpenVoice}
              ariaLabel="Open Zoya Voice Assistant"
            />
            <p className="mt-1 text-xs font-medium text-[#5A6782]">
              {coreState === 'listening'
                ? 'Listening…'
                : coreState === 'thinking'
                  ? 'Thinking…'
                  : coreState === 'speaking'
                    ? 'Speaking…'
                    : 'Tap ZOYA Core to talk'}
            </p>
          </div>
        </section>

        {/* Right / Below: 3 Quick Actions + 3 Real-Time Info Cards */}
        <section className="space-y-4 lg:col-span-6">
          {/* 3 Quick Action Buttons */}
          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => onOpenModal('tasks')}
              className="neu-btn flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-[22px] p-3 text-center"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E6F1FF] text-[#2563EB]">
                <CheckSquare className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-[#172033]">Tasks</span>
              <span className="font-mono-num text-[10px] text-[#6B7894]">
                {pendingTasksCount} open
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('focus')}
              className="neu-btn flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-[22px] p-3 text-center"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFEAF2] text-[#FF4D8D]">
                <Timer className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-[#172033]">Focus</span>
              <span className="text-[10px] text-[#6B7894]">Timer</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenModal('reminder')}
              className="neu-btn flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-[22px] p-3 text-center"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF6E0] text-[#D98200]">
                <BellRing className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-semibold text-[#172033]">Reminder</span>
              <span className="font-mono-num text-[10px] text-[#6B7894]">
                {activeRemindersCount} due
              </span>
            </button>
          </div>

          {/* Weather & Date Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="neu-card rounded-[24px] p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5A6782]">
                  <CloudSun className="h-4 w-4 text-[#3A86FF]" aria-hidden="true" />
                  Weather
                </div>
                <button
                  type="button"
                  onClick={onRefreshWeather}
                  aria-label="Refresh weather"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#6B7894] hover:bg-[#EDF3FB]"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${weatherLoading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
              {weather ? (
                <div className="mt-2.5">
                  <div className="font-mono-num text-2xl font-bold text-[#172033]">
                    {weather.temperatureC}°C
                  </div>
                  <p className="mt-0.5 text-xs font-medium text-[#47536C]">
                    {weather.condition}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1 text-[11px] text-[#6B7894]">
                    <Droplets className="h-3 w-3 text-[#3A86FF]" aria-hidden="true" />
                    <span className="font-mono-num">{weather.humidity}% humidity</span>
                  </div>
                </div>
              ) : (
                <p className="mt-3 text-xs text-[#6B7894]">
                  {weatherError || 'Loading live weather…'}
                </p>
              )}
            </div>

            <div className="neu-card rounded-[24px] p-4">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5A6782]">
                <CalendarDays className="h-4 w-4 text-[#FF4D8D]" aria-hidden="true" />
                Date
              </div>
              <div className="mt-2.5">
                <div className="font-mono-num text-2xl font-bold text-[#172033]">
                  {dayNum}
                </div>
                <p className="mt-0.5 text-xs font-medium text-[#47536C]">{weekday}</p>
                <p className="mt-1 text-[11px] text-[#6B7894]">{monthName}</p>
              </div>
            </div>
          </div>

          {/* Mood Card with live AI motivational message */}
          <div className="neu-card rounded-[24px] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5A6782]">
                <Smile className="h-4 w-4 text-[#F5B942]" aria-hidden="true" />
                Mood · {MOOD_META[profile.mood].label}
              </div>
            </div>
            <div className="no-scrollbar mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
              {MOOD_LIST.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={profile.mood === m}
                  onClick={() => onSelectMood(m)}
                  className={`min-h-[32px] shrink-0 rounded-xl px-2.5 text-[11px] font-semibold transition-all ${
                    profile.mood === m
                      ? 'bg-[#172033] text-white'
                      : 'bg-[#EDF3FB] text-[#5A6782] hover:text-[#172033]'
                  }`}
                >
                  {MOOD_META[m].label}
                </button>
              ))}
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-[#374151]">
              {moodLoading ? 'Refreshing your daily spark…' : moodQuote}
            </p>
          </div>
        </section>
      </div>

      {/* Floating Chat Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="neu-card mx-auto mt-2 flex w-full max-w-2xl items-center gap-2 rounded-full px-3 py-2"
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) {
              onQuickChatSend(prompt.trim() || 'Analyze this image for me.', file);
              setPrompt('');
            }
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          aria-label="Attach image"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#5A6782] transition-colors hover:bg-[#EDF3FB] hover:text-[#172033]"
        >
          <Paperclip className="h-5 w-5" aria-hidden="true" />
        </button>
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Zoya se kuch bhi poochho..."
          aria-label="Ask Zoya anything"
          className="min-w-0 flex-1 bg-transparent px-1 text-sm text-[#172033] placeholder:text-[#7E8AA3] focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Send message"
          className="neu-pink-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </div>
  );
}
