import { Brain, Home, MessageCircle, Mic, ScanLine } from 'lucide-react';
import type { NavTab } from '../types/zoya';

interface BottomNavProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  voiceActive?: boolean;
}

const ITEMS: Array<{ id: NavTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'scan', label: 'Scan', icon: ScanLine },
  { id: 'voice', label: 'Voice', icon: Mic },
  { id: 'memory', label: 'Yaadein', icon: Brain },
  { id: 'chat', label: 'Chat', icon: MessageCircle },
];

export function BottomNav({ activeTab, onSelect, voiceActive = false }: BottomNavProps) {
  return (
    <>
      {/* Mobile fixed bottom Android-style 5-tab bar */}
      <nav
        aria-label="Primary navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-white/80 bg-white/86 px-2 pt-2 backdrop-blur-2xl lg:hidden"
        style={{
          boxShadow: '0 -10px 28px rgba(154, 174, 206, 0.28)',
        }}
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-end gap-1">
          {ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const isVoice = item.id === 'voice';

            if (isVoice) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelect(item.id)}
                  aria-label="Voice Assistant"
                  aria-current={active ? 'page' : undefined}
                  className="flex flex-col items-center justify-end pb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D8D] rounded-2xl"
                >
                  <span
                    className={`-mt-6 flex h-14 w-14 items-center justify-center rounded-full border-4 border-[#F4F8FF] transition-transform duration-150 active:scale-95 ${
                      active || voiceActive
                        ? 'neu-pink-btn text-white'
                        : 'bg-gradient-to-br from-[#171A26] to-[#282D42] text-[#FFD166] shadow-[0_10px_24px_-6px_rgba(255,77,141,0.45)]'
                    }`}
                  >
                    <Icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <span
                    className={`mt-1 text-[11px] font-semibold tracking-tight ${
                      active ? 'text-[#FF4D8D]' : 'text-[#5A6782]'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                aria-current={active ? 'page' : undefined}
                className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl py-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D8D]"
              >
                <Icon
                  className={`h-5 w-5 transition-colors ${
                    active ? 'text-[#FF4D8D]' : 'text-[#6B7894]'
                  }`}
                  strokeWidth={active ? 2.4 : 1.9}
                  aria-hidden="true"
                />
                <span
                  className={`whitespace-nowrap text-[11px] font-medium ${
                    active ? 'text-[#FF4D8D] font-semibold' : 'text-[#5A6782]'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Desktop refined left rail navigation */}
      <aside
        aria-label="Desktop navigation"
        className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:justify-between lg:p-5"
      >
        <div className="neu-card flex h-full flex-col justify-between rounded-[28px] p-5">
          <div>
            <div className="mb-8 px-2">
              <div className="font-display text-2xl font-bold tracking-[0.06em] text-[#172033]">
                ZOYA
              </div>
              <p className="mt-0.5 text-xs text-[#5A6782]">by THE HUNTER AI</p>
            </div>

            <div className="space-y-2">
              {ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelect(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-[48px] w-full items-center gap-3.5 rounded-2xl px-4 text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D8D] ${
                      active
                        ? 'neu-pink-btn text-white'
                        : 'text-[#47536C] hover:bg-[#EDF3FB] hover:text-[#172033]'
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">
                      {item.id === 'voice' ? 'Voice Assistant' : item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl bg-[#EEF4FC] p-3.5 text-xs text-[#5A6782]">
            <p className="font-semibold text-[#172033]">ZOYA AI</p>
            <p className="mt-0.5">Your Personal AI Assistant</p>
          </div>
        </div>
      </aside>
    </>
  );
}
