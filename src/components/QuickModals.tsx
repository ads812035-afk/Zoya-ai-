import { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Circle,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type {
  QuickActionModal,
  ReminderItem,
  TaskItem,
} from '../types/zoya';
import { formatUsageTimer } from '../utils/dashboard';

interface QuickModalsProps {
  modal: QuickActionModal;
  onClose: () => void;
  tasks: TaskItem[];
  onAddTask: (title: string, priority: TaskItem['priority'], dueDate: string) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  reminders: ReminderItem[];
  onAddReminder: (title: string, remindAt: string, note: string) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onCompleteFocus: () => void;
}

export function QuickModals({
  modal,
  onClose,
  tasks,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  reminders,
  onAddReminder,
  onToggleReminder,
  onDeleteReminder,
  onCompleteFocus,
}: QuickModalsProps) {
  // Task form state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskItem['priority']>('medium');
  const [taskDue, setTaskDue] = useState('');

  // Reminder form state
  const [remTitle, setRemTitle] = useState('');
  const [remAt, setRemAt] = useState('');
  const [remNote, setRemNote] = useState('');

  // Focus timer state
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [focusFinished, setFocusFinished] = useState(false);

  useEffect(() => {
    if (!focusRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setFocusRunning(false);
          setFocusFinished(true);
          onCompleteFocus();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [focusRunning, onCompleteFocus]);

  if (!modal) return null;

  const selectFocusPreset = (mins: number) => {
    setFocusRunning(false);
    setFocusFinished(false);
    setFocusMinutes(mins);
    setSecondsLeft(mins * 60);
  };

  const progress =
    focusMinutes > 0 ? 1 - secondsLeft / (focusMinutes * 60) : 0;
  const ringCircumference = 2 * Math.PI * 74;

  const titleMap: Record<Exclude<QuickActionModal, null>, string> = {
    tasks: 'Tasks',
    focus: 'Focus Timer',
    reminder: 'Reminders',
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titleMap[modal]}
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
    >
      <div
        className="fixed inset-0 bg-[#172033]/35 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="animate-fade-up relative z-10 max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-[32px] border border-white/90 bg-gradient-to-b from-[#F8FBFF] to-[#EBF2FA] p-6 pb-8 shadow-2xl sm:rounded-[32px] sm:pb-6">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#C5D2E6] sm:hidden" aria-hidden="true" />

        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#172033]">
            {titleMap[modal]}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${titleMap[modal]}`}
            className="neu-btn flex h-10 w-10 items-center justify-center rounded-full text-[#374151]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* TASKS */}
        {modal === 'tasks' ? (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!taskTitle.trim()) return;
                onAddTask(taskTitle.trim(), taskPriority, taskDue);
                setTaskTitle('');
                setTaskDue('');
              }}
              className="neu-card rounded-2xl p-3.5 space-y-2.5"
            >
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Add a new task..."
                aria-label="New task title"
                className="neu-inset min-h-[42px] w-full rounded-xl px-3.5 text-sm text-[#172033] outline-none focus:ring-2 focus:ring-[#FF4D8D]/40"
              />
              <div className="flex flex-wrap items-center gap-2">
                {(['low', 'medium', 'high'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setTaskPriority(p)}
                    className={`min-h-[34px] rounded-xl px-3 text-xs font-medium capitalize transition-all ${
                      taskPriority === p
                        ? 'bg-[#172033] text-white'
                        : 'bg-[#EDF3FB] text-[#5A6782]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
                <input
                  type="date"
                  value={taskDue}
                  onChange={(e) => setTaskDue(e.target.value)}
                  aria-label="Task due date"
                  className="neu-inset min-h-[34px] rounded-xl px-2.5 text-xs text-[#374151] outline-none"
                />
                <button
                  type="submit"
                  className="neu-pink-btn ml-auto inline-flex min-h-[36px] items-center gap-1 rounded-xl px-3.5 text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add
                </button>
              </div>
            </form>

            {tasks.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#6B7894]">
                No tasks yet. Add your first goal to earn energy points.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {tasks.map((t) => (
                  <li
                    key={t.id}
                    className="neu-card-soft flex items-center gap-3 rounded-2xl px-3.5 py-3"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(t.id)}
                      aria-label={t.completed ? `Mark "${t.title}" incomplete` : `Complete "${t.title}"`}
                      className="shrink-0 text-[#FF4D8D]"
                    >
                      {t.completed ? (
                        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <Circle className="h-5 w-5 text-[#9AA9C2]" aria-hidden="true" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-medium ${
                          t.completed ? 'line-through text-[#8996AD]' : 'text-[#172033]'
                        }`}
                      >
                        {t.title}
                      </p>
                      <p className="text-[11px] text-[#6B7894] capitalize">
                        {t.priority}
                        {t.dueDate ? ` · Due ${t.dueDate}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteTask(t.id)}
                      aria-label={`Delete "${t.title}"`}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[#8996AD] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {/* FOCUS TIMER */}
        {modal === 'focus' ? (
          <div className="flex flex-col items-center gap-5 py-2">
            <div className="flex gap-2">
              {[15, 25, 45].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => selectFocusPreset(m)}
                  className={`min-h-[38px] rounded-xl px-4 text-xs font-semibold ${
                    focusMinutes === m ? 'neu-pink-btn text-white' : 'neu-btn text-[#374151]'
                  }`}
                >
                  {m} min
                </button>
              ))}
            </div>

            <div className="relative flex h-44 w-44 items-center justify-center">
              <svg className="h-full w-full -rotate-90" viewBox="0 0 180 180">
                <circle
                  cx="90"
                  cy="90"
                  r="74"
                  fill="none"
                  stroke="#DDE7F5"
                  strokeWidth="12"
                />
                <circle
                  cx="90"
                  cy="90"
                  r="74"
                  fill="none"
                  stroke="#FF4D8D"
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringCircumference * (1 - progress)}
                  style={{ transition: 'stroke-dashoffset 0.5s linear' }}
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="font-mono-num text-3xl font-semibold text-[#172033]">
                  {formatUsageTimer(secondsLeft)}
                </span>
                <span className="mt-1 text-xs text-[#5A6782]">
                  {focusFinished ? 'Session done (+25 ⚡)' : focusRunning ? 'Focusing' : 'Ready'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setFocusFinished(false);
                  if (secondsLeft === 0) setSecondsLeft(focusMinutes * 60);
                  setFocusRunning((r) => !r);
                }}
                className="neu-pink-btn inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-7 text-sm font-semibold"
              >
                {focusRunning ? (
                  <>
                    <Pause className="h-4 w-4" aria-hidden="true" /> Pause
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" aria-hidden="true" /> Start Focus
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => selectFocusPreset(focusMinutes)}
                aria-label="Reset focus timer"
                className="neu-btn flex h-12 w-12 items-center justify-center rounded-2xl text-[#47536C]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : null}

        {/* REMINDERS */}
        {modal === 'reminder' ? (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!remTitle.trim()) return;
                onAddReminder(remTitle.trim(), remAt, remNote.trim());
                setRemTitle('');
                setRemAt('');
                setRemNote('');
              }}
              className="neu-card rounded-2xl p-3.5 space-y-2.5"
            >
              <input
                type="text"
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="Remind me to..."
                aria-label="Reminder title"
                className="neu-inset min-h-[42px] w-full rounded-xl px-3.5 text-sm text-[#172033] outline-none focus:ring-2 focus:ring-[#FF4D8D]/40"
              />
              <input
                type="datetime-local"
                value={remAt}
                onChange={(e) => setRemAt(e.target.value)}
                aria-label="Reminder time"
                className="neu-inset min-h-[40px] w-full rounded-xl px-3 text-xs text-[#374151] outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={remNote}
                  onChange={(e) => setRemNote(e.target.value)}
                  placeholder="Optional note"
                  aria-label="Reminder note"
                  className="neu-inset min-h-[40px] flex-1 rounded-xl px-3 text-xs text-[#172033] outline-none"
                />
                <button
                  type="submit"
                  className="neu-pink-btn inline-flex min-h-[40px] items-center gap-1 rounded-xl px-4 text-xs font-semibold"
                >
                  <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                  Save
                </button>
              </div>
            </form>

            {reminders.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#6B7894]">
                No reminders set yet.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {reminders.map((r) => (
                  <li
                    key={r.id}
                    className="neu-card-soft flex items-center gap-3 rounded-2xl px-3.5 py-3"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleReminder(r.id)}
                      aria-label={r.completed ? `Mark "${r.title}" active` : `Dismiss "${r.title}"`}
                      className="shrink-0 text-[#FF4D8D]"
                    >
                      {r.completed ? (
                        <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                      ) : (
                        <Bell className="h-5 w-5 text-[#F5B942]" aria-hidden="true" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-medium ${
                          r.completed ? 'line-through text-[#8996AD]' : 'text-[#172033]'
                        }`}
                      >
                        {r.title}
                      </p>
                      <p className="truncate text-[11px] text-[#6B7894]">
                        {r.remindAt ? r.remindAt.replace('T', ' · ') : 'No time set'}
                        {r.note ? ` · ${r.note}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteReminder(r.id)}
                      aria-label={`Delete "${r.title}"`}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-[#8996AD] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

      </div>
    </div>
  );
}
