import type { RefObject } from 'react';
import { Mic, MicOff, PhoneOff, SlidersHorizontal, Volume2, X } from 'lucide-react';
import { ActionCard } from '../components/ActionCard';
import { ZoyaCoreCanvas, type CoreVisualState } from '../components/ZoyaCoreCanvas';
import type { AudioStreamer } from '../services/AudioStreamer';
import type { ToolActionRecord, VoiceSessionState } from '../types/zoya';
import { formatUsageTimer } from '../utils/dashboard';

interface VoiceScreenProps {
  sessionState: VoiceSessionState;
  isMuted: boolean;
  errorMessage: string | null;
  activeAction: ToolActionRecord | null;
  elapsedSeconds: number;
  activeVoiceLabel: string;
  audioRef: RefObject<AudioStreamer | null>;
  onOpenVoiceSettings: () => void;
  onOpenTasks?: () => void;
  onOpenReminders?: () => void;
  onPrimaryAction: () => void;
  onToggleMute: () => void;
  onEndSession: () => void;
  onDismissError: () => void;
  onDismissAction: () => void;
}

export function VoiceScreen({
  sessionState,
  isMuted,
  errorMessage,
  activeAction,
  elapsedSeconds,
  activeVoiceLabel,
  audioRef,
  onOpenVoiceSettings,
  onOpenTasks,
  onOpenReminders,
  onPrimaryAction,
  onToggleMute,
  onEndSession,
  onDismissError,
  onDismissAction,
}: VoiceScreenProps) {
  const isConnected = sessionState === 'listening' || sessionState === 'speaking';

  const coreState: CoreVisualState =
    sessionState === 'connecting'
      ? 'thinking'
      : sessionState === 'speaking'
        ? 'speaking'
        : sessionState === 'listening'
          ? 'listening'
          : 'idle';

  const label =
    sessionState === 'connecting'
      ? 'Connecting…'
      : sessionState === 'speaking'
        ? 'Zoya is speaking'
        : sessionState === 'listening'
          ? isMuted
            ? 'Microphone muted'
            : 'Listening…'
          : 'Voice Assistant';

  const hint =
    sessionState === 'speaking'
      ? 'Tap mic to interrupt or just speak'
      : sessionState === 'listening'
        ? 'Speak naturally in English, Hindi, or Bengali'
        : 'Real-time Gemini Live voice session';

  return (
    <div className="mx-auto flex min-h-[72vh] w-full max-w-xl flex-col items-center justify-between pb-28 text-center lg:pb-10">
      <div className="space-y-1">
        <h1 className="font-display text-2xl font-bold text-[#172033]">{label}</h1>
        <p className="text-sm text-[#5A6782]">{hint}</p>
        {isConnected ? (
          <p className="font-mono-num text-xs font-semibold text-[#FF4D8D]">
            {formatUsageTimer(elapsedSeconds)}
          </p>
        ) : null}
        <button
          type="button"
          onClick={onOpenVoiceSettings}
          aria-label="Open Maya voice settings"
          className="neu-btn mt-2 inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium text-[#374151]"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#FF4D8D]" aria-hidden="true" />
          {activeVoiceLabel} · Indian Female
        </button>
      </div>

      <div className="my-6 flex items-center justify-center">
        <ZoyaCoreCanvas coreState={coreState} size="lg" audioRef={audioRef} />
      </div>

      <div className="flex w-full flex-col items-center gap-4">
        {errorMessage ? (
          <div
            role="alert"
            className="flex w-full max-w-sm items-center gap-3 rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-left"
          >
            <p className="flex-1 text-xs text-[#B91C1C]">{errorMessage}</p>
            <button
              type="button"
              onClick={onDismissError}
              aria-label="Dismiss voice error"
              className="flex h-8 w-8 items-center justify-center rounded-full text-[#B91C1C] hover:bg-[#FEE2E2]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {activeAction ? (
          <ActionCard
            action={activeAction}
            onDismiss={onDismissAction}
            onOpenTasks={onOpenTasks}
            onOpenReminders={onOpenReminders}
          />
        ) : null}

        {/* Central Large Microphone Control */}
        <div className="flex items-center justify-center gap-5">
          <div className="w-14">
            {isConnected ? (
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                aria-pressed={isMuted}
                className={`flex h-14 w-14 items-center justify-center rounded-full ${
                  isMuted ? 'bg-[#FEE2E2] text-[#DC2626]' : 'neu-btn text-[#172033]'
                }`}
              >
                {isMuted ? (
                  <MicOff className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Mic className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onPrimaryAction}
            aria-label={
              sessionState === 'disconnected'
                ? 'Start Voice Assistant'
                : sessionState === 'connecting'
                  ? 'Cancel connecting'
                  : sessionState === 'speaking'
                    ? 'Interrupt Zoya'
                    : 'Stop listening'
            }
            className="neu-pink-btn flex h-20 w-20 items-center justify-center rounded-full sm:h-24 sm:w-24"
          >
            {sessionState === 'connecting' ? (
              <span className="h-7 w-7 animate-spin rounded-full border-2 border-white/30 border-t-white" />
            ) : sessionState === 'speaking' ? (
              <Volume2 className="h-8 w-8" aria-hidden="true" />
            ) : (
              <Mic className="h-8 w-8" aria-hidden="true" />
            )}
          </button>

          <div className="w-14">
            {isConnected ? (
              <button
                type="button"
                onClick={onEndSession}
                aria-label="End voice session"
                className="neu-btn flex h-14 w-14 items-center justify-center rounded-full text-[#DC2626]"
              >
                <PhoneOff className="h-5 w-5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
