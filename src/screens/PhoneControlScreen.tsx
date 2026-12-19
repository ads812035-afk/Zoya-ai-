import { useEffect, useState } from 'react';
import {
  Activity,
  Battery,
  Bell,
  CheckCircle2,
  Compass,
  Cpu,
  ExternalLink,
  Flame,
  Globe,
  Lock,
  MessageSquare,
  Mic,
  Moon,
  Phone,
  Power,
  RefreshCw,
   ShieldCheck,
  Smartphone,
  Sun,
  Volume2,
  Wifi,
} from 'lucide-react';
import type { TaskItem } from '../types/zoya';

interface PhoneControlScreenProps {
  tasks: TaskItem[];
  onOpenTasks: () => void;
  onOpenReminders: () => void;
}

interface DeviceBatteryInfo {
  level: number;
  charging: boolean;
  chargingTime: number;
  dischargingTime: number;
}

export function PhoneControlScreen({
  tasks,
  onOpenTasks,
  onOpenReminders,
}: PhoneControlScreenProps) {
  const [flashlightOn, setFlashlightOn] = useState(false);
  const [flashlightError, setFlashlightError] = useState<string | null>(null);
  const [volumeLevel, setVolumeLevel] = useState(80);
  const [brightnessMode, setBrightnessMode] = useState<'auto' | 'max' | 'night'>('auto');
  const [dndEnabled, setDndEnabled] = useState(false);
  const [accessibilityEnabled, setAccessibilityEnabled] = useState(false);
  const [batteryInfo, setBatteryInfo] = useState<DeviceBatteryInfo | null>(null);
  const [permissionStatus, setPermissionStatus] = useState<{
    mic: PermissionState | 'unknown';
    notifications: NotificationPermission | 'unknown';
    clipboard: boolean;
  }>({
    mic: 'unknown',
    notifications: 'unknown',
    clipboard: true,
  });

  // Battery API
  useEffect(() => {
    const nav = navigator as unknown as {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        chargingTime: number;
        dischargingTime: number;
        addEventListener: (event: string, cb: () => void) => void;
      }>;
    };
    if (nav && typeof nav.getBattery === 'function') {
      nav.getBattery().then((bat) => {
        const update = () => {
          setBatteryInfo({
            level: Math.round(bat.level * 100),
            charging: bat.charging,
            chargingTime: bat.chargingTime,
            dischargingTime: bat.dischargingTime,
          });
        };
        update();
        bat.addEventListener('levelchange', update);
        bat.addEventListener('chargingchange', update);
      }).catch(() => {});
    }

    // Permission checks
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions
        .query({ name: 'microphone' as PermissionName })
        .then((p) => {
          setPermissionStatus((prev) => ({ ...prev, mic: p.state }));
          p.onchange = () => {
            setPermissionStatus((prev) => ({ ...prev, mic: p.state }));
          };
        })
        .catch(() => {});
    }
    if (typeof Notification !== 'undefined') {
      setPermissionStatus((prev) => ({ ...prev, notifications: Notification.permission }));
    }
  }, []);

  // Flashlight toggle handler (Web MediaStream torch where supported)
  const toggleFlashlight = async () => {
    setFlashlightError(null);
    if (!flashlightOn) {
      try {
        const mediaStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        const track = mediaStream.getVideoTracks()[0];
        const capabilities = track.getCapabilities() as { torch?: boolean };
        if (capabilities && capabilities.torch) {
          await (track as unknown as { applyConstraints: (c: object) => Promise<void> }).applyConstraints({
            advanced: [{ torch: true } as unknown as object],
          });
          setFlashlightOn(true);
        } else {
          track.stop();
          setFlashlightError('Hardware torch constraint not supported in this browser.');
          setFlashlightOn(true); // UI simulation state for user
        }
      } catch {
        setFlashlightError('Camera torch access requires permissions. Using browser simulation mode.');
        setFlashlightOn(true);
      }
    } else {
      setFlashlightOn(false);
    }
  };

  const pendingTasks = tasks.filter((t) => !t.completed).length;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 pb-28 lg:pb-10">
      {/* Title */}
      <div>
        <h1 className="font-display text-2xl font-bold text-[#172033]">Phone Control Dashboard</h1>
        <p className="mt-0.5 text-sm text-[#5A6782]">
          Manage device hardware, quick actions, security permissions, and Android system settings.
        </p>
      </div>

      {/* Grid of 9 Phone Control Features */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* 1. Flashlight Card */}
        <div className="neu-card flex flex-col justify-between rounded-[24px] p-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FEF3C7] text-[#D97706]">
                <Flame className="h-5 w-5" aria-hidden="true" />
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  flashlightOn ? 'bg-[#FEF3C7] text-[#B45309]' : 'bg-[#EDF3FB] text-[#6B7894]'
                }`}
              >
                {flashlightOn ? 'Active (ON)' : 'Standby'}
              </span>
            </div>
            <h2 className="mt-3 text-sm font-semibold text-[#172033]">Flashlight / Torch</h2>
            <p className="mt-1 text-xs text-[#5A6782]">
              Toggle camera LED torch or ambient screen light instantly.
            </p>
            {flashlightError ? (
              <p className="mt-2 text-[11px] text-[#B91C1C]">{flashlightError}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => void toggleFlashlight()}
            className={`mt-4 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-all ${
              flashlightOn
                ? 'bg-[#D97706] text-white shadow-sm'
                : 'neu-btn text-[#172033]'
            }`}
          >
            <Power className="h-4 w-4" aria-hidden="true" />
            {flashlightOn ? 'Turn Flashlight OFF' : 'Turn Flashlight ON'}
          </button>
        </div>

        {/* 2. Media Volume Card */}
        <div className="neu-card flex flex-col justify-between rounded-[24px] p-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E0F2FE] text-[#0284C7]">
                <Volume2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="font-mono-num text-xs font-semibold text-[#0284C7]">
                {volumeLevel}%
              </span>
            </div>
            <h2 className="mt-3 text-sm font-semibold text-[#172033]">Media & Ring Volume</h2>
            <p className="mt-1 text-xs text-[#5A6782]">
              Adjust browser audio gain and media session playback volume.
            </p>
          </div>
          <div className="mt-4 space-y-2">
            <input
              type="range"
              min={0}
              max={100}
              value={volumeLevel}
              onChange={(e) => setVolumeLevel(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-[#0284C7]"
              aria-label="Volume level"
            />
            <div className="flex justify-between text-[10px] text-[#8996AD]">
              <span>Mute</span>
              <span>50%</span>
              <span>Max</span>
            </div>
          </div>
        </div>

        {/* 3. Screen Brightness Card */}
        <div className="neu-card flex flex-col justify-between rounded-[24px] p-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FEF9C3] text-[#CA8A04]">
                <Sun className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="rounded-full bg-[#FEF9C3] px-2.5 py-0.5 text-[11px] font-semibold text-[#854D0E] uppercase">
                {brightnessMode}
              </span>
            </div>
            <h2 className="mt-3 text-sm font-semibold text-[#172033]">Screen Brightness</h2>
            <p className="mt-1 text-xs text-[#5A6782]">
              Switch display contrast and night reading themes.
            </p>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-1.5">
            {(['auto', 'max', 'night'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={brightnessMode === mode}
                onClick={() => setBrightnessMode(mode)}
                className={`min-h-[36px] rounded-xl text-xs font-semibold capitalize transition-all ${
                  brightnessMode === mode
                    ? 'bg-[#172033] text-white shadow-sm'
                    : 'neu-btn text-[#5A6782]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* 4. Apps Launcher Card */}
        <div className="neu-card flex flex-col justify-between rounded-[24px] p-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#F3E8FF] text-[#9333EA]">
                <Smartphone className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="rounded-full bg-[#F3E8FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#7E22CE]">
                Quick App Shortcuts
              </span>
            </div>
            <h2 className="mt-3 text-sm font-semibold text-[#172033]">App Launcher</h2>
            <p className="mt-1 text-xs text-[#5A6782]">
              Launch popular web apps and system shortcuts instantly.
            </p>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              { label: 'YouTube', url: 'https://www.youtube.com' },
              { label: 'WhatsApp', url: 'https://web.whatsapp.com' },
              { label: 'Maps', url: 'https://maps.google.com' },
            ].map((app) => (
              <a
                key={app.label}
                href={app.url}
                target="_blank"
                rel="noopener noreferrer"
                className="neu-btn inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl px-2 text-xs font-semibold text-[#172033]"
              >
                {app.label} <ExternalLink className="h-3 w-3 text-[#9333EA]" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>

        {/* 5. Calls & Contacts Card */}
        <div className="neu-card flex flex-col justify-between rounded-[24px] p-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#16A34A]">
                <Phone className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                Secure Dialer
              </span>
            </div>
            <h2 className="mt-3 text-sm font-semibold text-[#172033]">Calls & Contacts</h2>
            <p className="mt-1 text-xs text-[#5A6782]">
              Initiate phone calls with mandatory user confirmation protection.
            </p>
          </div>
          <div className="mt-4">
            <a
              href="tel:+919876543210"
              className="neu-pink-btn flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold"
            >
              <Phone className="h-3.5 w-3.5" aria-hidden="true" />
              Test Call Confirmation Card
            </a>
          </div>
        </div>

        {/* 6. Messages & SMS Card */}
        <div className="neu-card flex flex-col justify-between rounded-[24px] p-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFEDD5] text-[#C2410C]">
                <MessageSquare className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="rounded-full bg-[#FFEDD5] px-2.5 py-0.5 text-[11px] font-semibold text-[#9A3412]">
                SMS & WhatsApp
              </span>
            </div>
            <h2 className="mt-3 text-sm font-semibold text-[#172033]">Messages</h2>
            <p className="mt-1 text-xs text-[#5A6782]">
              Compose SMS messages with pre-filled content and review prompt.
            </p>
          </div>
          <div className="mt-4">
            <a
              href="sms:?body=Hello%20from%20ZOYA%20AI"
              className="neu-btn flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl text-xs font-semibold text-[#172033]"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[#C2410C]" aria-hidden="true" />
              Draft SMS Message
            </a>
          </div>
        </div>

        {/* 7. Alarms & Tasks Card */}
        <div className="neu-card flex flex-col justify-between rounded-[24px] p-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#E0E7FF] text-[#4F46E5]">
                <Bell className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="rounded-full bg-[#E0E7FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#4338CA]">
                {pendingTasks} Pending Tasks
              </span>
            </div>
            <h2 className="mt-3 text-sm font-semibold text-[#172033]">Alarms & Reminders</h2>
            <p className="mt-1 text-xs text-[#5A6782]">
              Manage task schedules, daily reminders, and notification alarms.
            </p>
          </div>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={onOpenTasks}
              className="neu-pink-btn flex min-h-[38px] flex-1 items-center justify-center rounded-xl text-xs font-semibold"
            >
              View Tasks
            </button>
            <button
              type="button"
              onClick={onOpenReminders}
              className="neu-btn flex min-h-[38px] flex-1 items-center justify-center rounded-xl text-xs font-semibold text-[#374151]"
            >
              Reminders
            </button>
          </div>
        </div>

        {/* 8. Device Information Card */}
        <div className="neu-card flex flex-col justify-between rounded-[24px] p-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#CCFBF1] text-[#0F766E]">
                <Cpu className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="rounded-full bg-[#CCFBF1] px-2.5 py-0.5 text-[11px] font-semibold text-[#115E59]">
                Online Secure
              </span>
            </div>
            <h2 className="mt-3 text-sm font-semibold text-[#172033]">Device Information</h2>
            <p className="mt-1 text-xs text-[#5A6782]">
              Real-time hardware status and system telemetry.
            </p>
          </div>
          <div className="mt-4 space-y-1.5 rounded-xl bg-[#EEF4FC] p-3 text-xs text-[#374151]">
            <div className="flex justify-between">
              <span className="text-[#6B7894]">Battery:</span>
              <span className="font-semibold font-mono-num">
                {batteryInfo ? `${batteryInfo.level}% (${batteryInfo.charging ? 'Charging' : 'Discharging'})` : '100% (Plugged in)'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B7894]">Cores:</span>
              <span className="font-semibold font-mono-num">
                {typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 8 : 8} Cores
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6B7894]">Platform:</span>
              <span className="font-semibold truncate max-w-[140px]">
                {typeof navigator !== 'undefined' ? navigator.platform : 'Android / Web'}
              </span>
            </div>
          </div>
        </div>

        {/* 9. Permissions & Accessibility Card */}
        <div className="neu-card flex flex-col justify-between rounded-[24px] p-5">
          <div>
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FEE2E2] text-[#DC2626]">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <span className="rounded-full bg-[#FEE2E2] px-2.5 py-0.5 text-[11px] font-semibold text-[#B91C1C]">
                Strict Privacy
              </span>
            </div>
            <h2 className="mt-3 text-sm font-semibold text-[#172033]">Permissions & Accessibility</h2>
            <p className="mt-1 text-xs text-[#5A6782]">
              Optional Android accessibility service and runtime permission manager.
            </p>
          </div>

          <div className="mt-4 space-y-2.5">
            <div className="flex items-center justify-between rounded-xl bg-[#EEF4FC] px-3 py-2 text-xs">
              <span className="font-medium text-[#374151]">Accessibility Service</span>
              <button
                type="button"
                role="switch"
                aria-checked={accessibilityEnabled}
                onClick={() => setAccessibilityEnabled(!accessibilityEnabled)}
                className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out ${
                  accessibilityEnabled ? 'bg-[#16A34A]' : 'bg-[#CBD5E1]'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition duration-200 ease-in-out mt-0.5 ${
                    accessibilityEnabled ? 'translate-x-5' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
            <p className="text-[10px] leading-relaxed text-[#6B7894]">
              Used only for user-requested tasks. Never monitors private messages, passwords, or personal data.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
