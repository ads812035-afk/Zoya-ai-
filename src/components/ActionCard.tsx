import {
  Bell,
  CheckSquare,
  CloudSun,
  ExternalLink,
  Info,
  MessageSquare,
  Phone,
  X,
} from 'lucide-react';
import type { ToolActionRecord } from '../types/zoya';

interface ActionCardProps {
  action: ToolActionRecord;
  onDismiss?: () => void;
  onOpenTasks?: () => void;
  onOpenReminders?: () => void;
  compact?: boolean;
}

export function ActionCard({
  action,
  onDismiss,
  onOpenTasks,
  onOpenReminders,
  compact = false,
}: ActionCardProps) {
  const kind = action.kind ?? (action.url ? 'link' : 'info');
  const isExternalHttp = Boolean(action.url && /^https?:\/\//i.test(action.url));

  const icon = (() => {
    switch (kind) {
      case 'call':
        return <Phone className="h-4 w-4 text-[#FF4D8D]" aria-hidden="true" />;
      case 'message':
        return <MessageSquare className="h-4 w-4 text-[#FF4D8D]" aria-hidden="true" />;
      case 'task':
        return <CheckSquare className="h-4 w-4 text-[#059669]" aria-hidden="true" />;
      case 'reminder':
        return <Bell className="h-4 w-4 text-[#D97706]" aria-hidden="true" />;
      case 'weather':
        return <CloudSun className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />;
      case 'link':
        return <ExternalLink className="h-4 w-4 text-[#FF4D8D]" aria-hidden="true" />;
      default:
        return <Info className="h-4 w-4 text-[#5A6782]" aria-hidden="true" />;
    }
  })();

  const actionButtonLabel = (() => {
    if (kind === 'call') return 'Confirm Call';
    if (kind === 'message') return 'Review & Send';
    return 'Open';
  })();

  const actionEl = action.url ? (
    <a
      href={action.url}
      {...(isExternalHttp ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={`neu-pink-btn inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
        compact ? 'w-full' : ''
      }`}
    >
      {actionButtonLabel}
      {isExternalHttp ? <ExternalLink className="h-3 w-3" aria-hidden="true" /> : null}
    </a>
  ) : kind === 'task' && onOpenTasks ? (
    <button
      type="button"
      onClick={onOpenTasks}
      className={`neu-btn inline-flex min-h-[34px] shrink-0 items-center justify-center rounded-xl px-3 text-xs font-semibold text-[#172033] ${
        compact ? 'w-full' : ''
      }`}
    >
      View
    </button>
  ) : kind === 'reminder' && onOpenReminders ? (
    <button
      type="button"
      onClick={onOpenReminders}
      className={`neu-btn inline-flex min-h-[34px] shrink-0 items-center justify-center rounded-xl px-3 text-xs font-semibold text-[#172033] ${
        compact ? 'w-full' : ''
      }`}
    >
      View
    </button>
  ) : null;

  return (
    <div
      className={`flex w-full rounded-2xl border border-[#DCE6F5] bg-[#F5F9FF] px-3.5 py-2.5 text-left ${
        compact
          ? 'mt-2.5 flex-col gap-2.5'
          : 'neu-card max-w-sm items-center gap-3'
      }`}
    >
      <div className={`flex min-w-0 items-center gap-3 ${compact ? 'w-full' : 'flex-1'}`}>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm">
          {icon}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-[#172033] break-words sm:text-sm">
            {action.label}
          </p>
          <p className="text-[11px] leading-snug text-[#5A6782] break-words">
            {action.detail}
          </p>
        </div>
      </div>

      {compact ? (
        actionEl
      ) : (
        <>
          {actionEl}
          {onDismiss ? (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Dismiss action"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#6B7894] hover:bg-[#EDF3FB]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}
