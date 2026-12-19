import { useEffect, useState } from 'react';
import {
  Download,
  Globe,
  LogIn,
  LogOut,
  Play,
  ShieldCheck,
  Smartphone,
  Square,
  User,
  Volume2,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  ZOYA_VOICE_OPTIONS,
  type AppLanguage,
  type AttitudePreset,
  type UserProfileData,
} from '../types/zoya';
import type { MayaVoiceSettings } from '../utils/voice';

interface HamburgerDrawerProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfileData;
  isSignedIn: boolean;
  userEmail: string | null;
  authBusy: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenPhoneControl: () => void;
  onUpdatePrefs: (
    patch: Partial<Pick<UserProfileData, 'displayName' | 'language' | 'voiceName' | 'attitude'>>
  ) => void;
  voiceSettings: MayaVoiceSettings;
  onUpdateVoiceSettings: (patch: Partial<MayaVoiceSettings>) => void;
  isPreviewingVoice: boolean;
  onPreviewVoice: () => void;
}

const LANG_OPTIONS: Array<{ id: AppLanguage; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'bn', label: 'বাংলা' },
];

const ATTITUDES: Array<{ id: AttitudePreset; label: string }> = [
  { id: 'sweet', label: 'Sweet' },
  { id: 'balanced', label: 'Warm' },
  { id: 'bold', label: 'Playful' },
];

export function HamburgerDrawer({
  open,
  onClose,
  profile,
  isSignedIn,
  userEmail,
  authBusy,
  onSignIn,
  onSignOut,
  onOpenPhoneControl,
  onUpdatePrefs,
  voiceSettings,
  onUpdateVoiceSettings,
  isPreviewingVoice,
  onPreviewVoice,
}: HamburgerDrawerProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [nameDraft, setNameDraft] = useState(profile.displayName);

  useEffect(() => {
    if (open) {
      setNameDraft(profile.displayName);
    }
  }, [open, profile.displayName]);

  if (!open) return null;

  const saveName = () => {
    const clean = nameDraft.trim();
    if (clean && clean !== profile.displayName) {
      onUpdatePrefs({ displayName: clean });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Zoya menu and settings"
      className="fixed inset-0 z-50 flex"
    >
      <div
        className="fixed inset-0 bg-[#172033]/35 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="animate-fade-up relative z-10 flex h-full w-full max-w-[330px] flex-col justify-between overflow-y-auto bg-gradient-to-b from-[#F5F9FF] to-[#E9F1FB] p-6 shadow-2xl">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-xl font-bold text-[#172033]">ZOYA AI</h2>
              <p className="text-xs text-[#5A6782]">Developed by THE HUNTER AI</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="neu-btn flex h-11 w-11 items-center justify-center rounded-full text-[#374151]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Account Card */}
          <div className="neu-card rounded-3xl p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#171A26] to-[#2C3147] text-[#FFD166]">
                <User className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[#172033]">
                  {profile.displayName}
                </p>
                <p className="truncate text-xs text-[#5A6782]">
                  {isSignedIn ? userEmail || 'Cloud sync active' : 'Local guest mode'}
                </p>
              </div>
            </div>

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                onBlur={saveName}
                placeholder="Your name"
                aria-label="Display name"
                className="neu-inset min-h-[40px] flex-1 rounded-xl px-3 text-xs text-[#172033] outline-none focus:ring-2 focus:ring-[#FF4D8D]/40"
              />
              <button
                type="button"
                onClick={saveName}
                className="neu-btn min-h-[40px] rounded-xl px-3 text-xs font-semibold text-[#172033]"
              >
                Save
              </button>
            </div>

            <div className="mt-3">
              {isSignedIn ? (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onSignOut}
                  className="neu-btn flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold text-[#47536C]"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign out
                </button>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onSignIn}
                  className="neu-pink-btn flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  Sign in with Google
                </button>
              )}
            </div>
          </div>

          {/* Phone Control Dashboard Button */}
          <button
            type="button"
            onClick={() => {
              onOpenPhoneControl();
              onClose();
            }}
            className="neu-card flex min-h-[46px] w-full items-center justify-between rounded-2xl px-4 text-xs font-semibold text-[#172033] hover:bg-white"
          >
            <div className="flex items-center gap-2.5">
              <Smartphone className="h-4 w-4 text-[#FF4D8D]" aria-hidden="true" />
              <span>Phone Control Dashboard</span>
            </div>
            <span className="text-[10px] rounded-lg bg-[#FF4D8D]/10 px-2 py-0.5 text-[#FF4D8D]">
              New
            </span>
          </button>

          {/* Language Selector */}
          <div>
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-[#5A6782]">
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              Language (EN · HI · BN)
            </div>
            <div className="grid grid-cols-2 gap-2">
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={profile.language === opt.id}
                  onClick={() => onUpdatePrefs({ language: opt.id })}
                  className={`min-h-[42px] rounded-2xl text-xs font-semibold transition-all ${
                    profile.language === opt.id
                      ? 'neu-pink-btn text-white'
                      : 'neu-btn text-[#374151]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Maya Female Voice & Personality */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#5A6782]">
                <Volume2 className="h-3.5 w-3.5 text-[#FF4D8D]" aria-hidden="true" />
                Maya Voice (Female Default)
              </div>
              <button
                type="button"
                onClick={onPreviewVoice}
                aria-label={isPreviewingVoice ? 'Stop Maya voice preview' : 'Preview Maya voice'}
                className="neu-btn inline-flex min-h-[32px] items-center gap-1 rounded-xl px-2.5 text-[11px] font-semibold text-[#FF4D8D]"
              >
                {isPreviewingVoice ? (
                  <>
                    <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                    Stop
                  </>
                ) : (
                  <>
                    <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                    Preview
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {ZOYA_VOICE_OPTIONS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={profile.voiceName === v.id}
                  onClick={() => onUpdatePrefs({ voiceName: v.id })}
                  className={`min-h-[46px] rounded-2xl px-3 py-2 text-left transition-all ${
                    profile.voiceName === v.id
                      ? 'border border-[#FF4D8D]/45 bg-white text-[#172033] shadow-sm'
                      : 'neu-btn text-[#5A6782]'
                  }`}
                >
                  <div className="text-xs font-semibold">{v.label}</div>
                  <div className="text-[10px] leading-tight text-[#6B7894]">
                    {v.descriptor}
                  </div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-[#E3ECF7] p-1">
              {ATTITUDES.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={profile.attitude === a.id}
                  onClick={() => onUpdatePrefs({ attitude: a.id })}
                  className={`min-h-[36px] rounded-xl text-xs font-semibold transition-all ${
                    profile.attitude === a.id
                      ? 'bg-white text-[#172033] shadow-sm'
                      : 'text-[#5A6782]'
                  }`}
                >
                  {a.label}
                </button>
              ))}
            </div>

            {/* Speed, Pitch & Volume Sliders */}
            <div className="neu-card-soft space-y-3 rounded-2xl p-3.5">
              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-[#47536C]">
                  <label htmlFor="maya-speed">Voice speed</label>
                  <span className="font-mono-num text-[#172033]">
                    {voiceSettings.speed.toFixed(2)}x
                  </span>
                </div>
                <input
                  id="maya-speed"
                  type="range"
                  min={0.6}
                  max={1.5}
                  step={0.05}
                  value={voiceSettings.speed}
                  onChange={(e) =>
                    onUpdateVoiceSettings({ speed: Number(e.target.value) })
                  }
                  className="h-1.5 w-full cursor-pointer accent-[#FF4D8D]"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-[#47536C]">
                  <label htmlFor="maya-pitch">Voice pitch</label>
                  <span className="font-mono-num text-[#172033]">
                    {voiceSettings.pitch.toFixed(2)}
                  </span>
                </div>
                <input
                  id="maya-pitch"
                  type="range"
                  min={0.7}
                  max={1.4}
                  step={0.02}
                  value={voiceSettings.pitch}
                  onChange={(e) =>
                    onUpdateVoiceSettings({ pitch: Number(e.target.value) })
                  }
                  className="h-1.5 w-full cursor-pointer accent-[#FF4D8D]"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] font-medium text-[#47536C]">
                  <label htmlFor="maya-volume">Voice volume</label>
                  <span className="font-mono-num text-[#172033]">
                    {Math.round(voiceSettings.volume * 100)}%
                  </span>
                </div>
                <input
                  id="maya-volume"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={voiceSettings.volume}
                  onChange={(e) =>
                    onUpdateVoiceSettings({ volume: Number(e.target.value) })
                  }
                  className="h-1.5 w-full cursor-pointer accent-[#FF4D8D]"
                />
              </div>

              <label className="flex cursor-pointer items-center justify-between border-t border-white/70 pt-2.5 text-[11px] font-medium text-[#374151]">
                <span>Auto-speak AI replies</span>
                <input
                  type="checkbox"
                  checked={voiceSettings.autoSpeak}
                  onChange={(e) =>
                    onUpdateVoiceSettings({ autoSpeak: e.target.checked })
                  }
                  className="h-4 w-4 cursor-pointer rounded accent-[#FF4D8D]"
                />
              </label>
            </div>
          </div>

          {/* Install Android/PWA prompt */}
          {!isInstalled && isInstallable ? (
            <button
              type="button"
              onClick={() => void install()}
              className="neu-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-xs font-semibold text-[#172033]"
            >
              <Download className="h-4 w-4 text-[#FF4D8D]" aria-hidden="true" />
              Install ZOYA AI App
            </button>
          ) : !isInstalled && isIOS ? (
            <p className="rounded-2xl bg-white/70 p-3 text-xs text-[#5A6782]">
              Tip: tap Share, then Add to Home Screen to install ZOYA AI.
            </p>
          ) : null}
        </div>

        <div className="mt-8 flex items-center gap-2 border-t border-white/80 pt-4 text-[11px] text-[#6B7894]">
          <ShieldCheck className="h-4 w-4 text-[#3A86FF]" aria-hidden="true" />
          <span>Backend-secured AI · THE HUNTER AI</span>
        </div>
      </div>
    </div>
  );
}
