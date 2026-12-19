import type {
  AppLanguage,
  DailyMood,
} from '../types/zoya';

export function getTodayDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getGreeting(hour: number = new Date().getHours()): string {
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 22) return 'Good evening';
  return 'Good evening';
}

export function formatUsageTimer(seconds: number): string {
  if (!Number.isFinite(seconds)) return 'Unlimited';
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function mapWmoWeatherCode(code: number): string {
  if (code === 0) return 'Clear sky';
  if (code === 1 || code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Misty';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Mild';
}

export const MOOD_META: Record<
  DailyMood,
  { label: string; quote: Record<Exclude<AppLanguage, 'auto'>, string> }
> = {
  calm: {
    label: 'Calm',
    quote: {
      en: 'Steady pace wins today. Keep your mind light and clear.',
      hi: 'शांति से लिया हर कदम आज आपको आगे बढ़ाएगा।',
      bn: 'শান্ত মনে শুরু করুন, আজকের দিনটা আপনারই হবে।',
    },
  },
  energized: {
    label: 'Energized',
    quote: {
      en: 'High spark today—channel it into one bold win.',
      hi: 'आज गज़ब की ऊर्जा है—इसे अपने सबसे बड़े लक्ष्य में लगाओ।',
      bn: 'আজ দারুণ এনার্জি—সবচেয়ে বড় কাজটা সেরে ফেলুন।',
    },
  },
  focused: {
    label: 'Focused',
    quote: {
      en: 'Zero distractions, sharp intent. One task at a time.',
      hi: 'पूरा ध्यान, एक लक्ष्य। आज काम कमाल का होगा।',
      bn: 'একবারে একটা কাজ—পূর্ণ মনোযোগেই সাফল্য।',
    },
  },
  reflective: {
    label: 'Reflective',
    quote: {
      en: 'Small honest progress matters more than rushed perfection.',
      hi: 'छोटी और सच्ची शुरुआत भी बड़ी मंज़िल बनाती है।',
      bn: 'ছোট ছোট সৎ প্রচেষ্টাই বড় স্বপ্ন গড়ে তোলে।',
    },
  },
  tired: {
    label: 'Low battery',
    quote: {
      en: 'Give yourself grace today. Breathe, hydrate, start tiny.',
      hi: 'आज खुद पर ज़्यादा दबाव न डालें—थोड़ा आराम, फिर शुरुआत।',
      bn: 'আজ নিজের প্রতি একটু যত্ন নিন—বিশ্রাম নিয়ে ছোট করে শুরু করুন।',
    },
  },
};
