import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Bell, Menu, WifiOff } from 'lucide-react';
import {
  auth,
  googleProvider,
  testFirestoreConnection,
} from './firebase/config';
import {
  createMemory,
  createReminder,
  createTask,
  deleteAllMessages,
  ensureUserProfile,
  fetchMemories,
  fetchMessages,
  fetchReminders,
  fetchTasks,
  makeSafeId,
  removeMemory,
  removeReminder,
  removeTask,
  saveMessage,
  toggleReminder,
  toggleTask,
  updateMemory,
  updateUserPreferences,
  updateUserUsage,
} from './firebase/repository';
import { LiveSession } from './services/LiveSession';
import { mayaVoice } from './services/mayaVoice';
import type { AudioStreamer } from './services/AudioStreamer';
import { BottomNav } from './components/BottomNav';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HamburgerDrawer } from './components/HamburgerDrawer';
import { QuickModals } from './components/QuickModals';
import type { CoreVisualState } from './components/ZoyaCoreCanvas';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { HomeScreen } from './screens/HomeScreen';
import { ScanScreen } from './screens/ScanScreen';
import { VoiceScreen } from './screens/VoiceScreen';
import { MemoryScreen } from './screens/MemoryScreen';
import { ChatScreen } from './screens/ChatScreen';
import { PhoneControlScreen } from './screens/PhoneControlScreen';
import {
  MOOD_META,
  getTodayDateKey,
} from './utils/dashboard';
import {
  loadLocalMemories,
  loadLocalMessages,
  loadLocalProfile,
  loadLocalReminders,
  loadLocalTasks,
  loadLocalVoiceSettings,
  saveLocalMemories,
  saveLocalMessages,
  saveLocalProfile,
  saveLocalReminders,
  saveLocalTasks,
  saveLocalVoiceSettings,
} from './utils/localStore';
import { parseSmartCommand } from './utils/commands';
import {
  clampMayaVoiceSettings,
  getMayaPreviewText,
  type MayaVoiceSettings,
} from './utils/voice';
import {
  ZOYA_VOICE_OPTIONS,
  type ChatMessageItem,
  type DailyMood,
  type MemoryCategory,
  type MemoryItem,
  type NavTab,
  type QuickActionModal,
  type ReminderItem,
  type TaskItem,
  type ToolActionRecord,
  type UserProfileData,
  type VoiceSessionState,
  type WeatherInfo,
} from './types/zoya';

function fileToInlineBase64(
  file: File
): Promise<{ base64: string; mimeType: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      if (comma === -1) {
        reject(new Error('Could not read image.'));
        return;
      }
      resolve({
        base64: result.slice(comma + 1),
        mimeType: file.type || 'image/jpeg',
        dataUrl: result,
      });
    };
    reader.onerror = () => reject(new Error('Failed to load image file.'));
    reader.readAsDataURL(file);
  });
}

function ZoyaApp() {
  const isOnline = useOnlineStatus();

  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickModal, setQuickModal] = useState<QuickActionModal>(null);

  // Auth & Profile state
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [profile, setProfile] = useState<UserProfileData>(() => loadLocalProfile());

  // Core Personal Data (Firestore when signed in + localStorage offline cache)
  const [tasks, setTasks] = useState<TaskItem[]>(() => loadLocalTasks());
  const [reminders, setReminders] = useState<ReminderItem[]>(() => loadLocalReminders());
  const [memories, setMemories] = useState<MemoryItem[]>(() => loadLocalMemories());
  const [messages, setMessages] = useState<ChatMessageItem[]>(() => loadLocalMessages());

  // Real-time Weather & Mood Quote
  const [weather, setWeather] = useState<WeatherInfo | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [moodQuote, setMoodQuote] = useState<string>(() => {
    const langKey =
      profile.language === 'hi' ? 'hi' : profile.language === 'bn' ? 'bn' : 'en';
    return MOOD_META[profile.mood].quote[langKey];
  });
  const [moodLoading, setMoodLoading] = useState(false);

  // Chat state
  const [chatThinking, setChatThinking] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Voice Live API & Maya TTS state
  const [voiceSettings, setVoiceSettings] = useState<MayaVoiceSettings>(() =>
    loadLocalVoiceSettings()
  );
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [voiceState, setVoiceState] = useState<VoiceSessionState>('disconnected');
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceAction, setVoiceAction] = useState<ToolActionRecord | null>(null);
  const [voiceElapsed, setVoiceElapsed] = useState(0);

  const sessionRef = useRef<LiveSession | null>(null);
  const audioRef = useRef<AudioStreamer | null>(null);
  const profileRef = useRef(profile);
  const voiceSettingsRef = useRef(voiceSettings);
  const authUserRef = useRef(authUser);
  const weatherRef = useRef<WeatherInfo | null>(weather);
  const addTaskRef = useRef<
    (title: string, priority: TaskItem['priority'], dueDate: string) => Promise<void>
  >(async () => {});
  const addReminderRef = useRef<
    (title: string, remindAt: string, note: string) => Promise<void>
  >(async () => {});
  profileRef.current = profile;
  voiceSettingsRef.current = voiceSettings;
  authUserRef.current = authUser;
  weatherRef.current = weather;

  // Startup Firestore connectivity probe
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Firebase Auth listener & cloud hydration
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (!user) {
        setProfile(loadLocalProfile());
        setTasks(loadLocalTasks());
        setReminders(loadLocalReminders());
        setMemories(loadLocalMemories());
        setMessages(loadLocalMessages());
        return;
      }

      try {
        const [cloudProfile, cloudTasks, cloudRems, cloudMems, cloudMsgs] =
          await Promise.all([
            ensureUserProfile(user.uid, user.displayName || 'Explorer'),
            fetchTasks(user.uid),
            fetchReminders(user.uid),
            fetchMemories(user.uid),
            fetchMessages(user.uid),
          ]);
        setProfile(cloudProfile);
        setTasks(cloudTasks);
        setReminders(cloudRems);
        setMemories(cloudMems);
        setMessages(cloudMsgs);
        saveLocalProfile(cloudProfile);
        saveLocalTasks(cloudTasks);
        saveLocalReminders(cloudRems);
        saveLocalMemories(cloudMems);
        saveLocalMessages(cloudMsgs);
      } catch (err) {
        console.error('Failed to sync cloud data:', err);
      }
    });
    return unsubscribe;
  }, []);

  // Live API Voice Session setup
  useEffect(() => {
    const session = new LiveSession({
      onStateChange: (next) => {
        setVoiceState(next);
        if (next === 'disconnected') setVoiceMuted(false);
      },
      onError: (msg) => setVoiceError(msg),
      onToolAction: (action) => setVoiceAction(action),
      onMoodChange: () => {
        // Aura reacts natively through core animations
      },
      onCreateTask: (title, priority, dueDate) => {
        void addTaskRef.current(title, priority, dueDate);
      },
      onCreateReminder: (title, remindAt, note) => {
        void addReminderRef.current(title, remindAt, note);
      },
      onGetWeather: () => weatherRef.current,
    });
    sessionRef.current = session;
    session.setOutputVolume(voiceSettingsRef.current.volume);
    audioRef.current = session.getAudioStreamer();

    const unsubMaya = mayaVoice.subscribe((id) => {
      setSpeakingId(id);
    });

    return () => {
      unsubMaya();
      mayaVoice.stop();
      session.dispose();
      sessionRef.current = null;
      audioRef.current = null;
    };
  }, []);

  // Real voice usage tracking (increments dailyVoiceSecondsUsed every active second)
  useEffect(() => {
    if (voiceState !== 'listening' && voiceState !== 'speaking') {
      setVoiceElapsed(0);
      return;
    }
    const id = window.setInterval(() => {
      setVoiceElapsed((prev) => prev + 1);
      setProfile((prev) => {
        const updated: UserProfileData = {
          ...prev,
          dailyUsageDate: getTodayDateKey(),
          dailyVoiceSecondsUsed: prev.dailyVoiceSecondsUsed + 1,
        };
        saveLocalProfile(updated);
        return updated;
      });
    }, 1000);
    return () => {
      window.clearInterval(id);
      const u = authUserRef.current;
      const p = profileRef.current;
      if (u) {
        void updateUserUsage(u.uid, {
          energyPoints: p.energyPoints,
          dailyMessagesUsed: p.dailyMessagesUsed,
          dailyVoiceSecondsUsed: p.dailyVoiceSecondsUsed,
        }).catch(() => {});
      }
    };
  }, [voiceState]);

  // Fetch real-time weather from Open-Meteo proxy
  const refreshWeather = useCallback(async () => {
    setWeatherLoading(true);
    setWeatherError(null);

    const fetchWithCoords = async (lat?: number, lon?: number) => {
      const qs =
        lat !== undefined && lon !== undefined ? `?lat=${lat}&lon=${lon}` : '';
      const res = await fetch(`/api/weather${qs}`);
      if (!res.ok) throw new Error('Weather unavailable');
      return (await res.json()) as WeatherInfo;
    };

    try {
      let data: WeatherInfo;
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        const coords = await new Promise<{ lat: number; lon: number } | null>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
            () => resolve(null),
            { timeout: 3500 }
          );
        });
        data = coords
          ? await fetchWithCoords(coords.lat, coords.lon)
          : await fetchWithCoords();
      } else {
        data = await fetchWithCoords();
      }
      setWeather(data);
    } catch {
      setWeatherError('Tap refresh when online');
    } finally {
      setWeatherLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshWeather();
  }, [refreshWeather]);

  // Refresh AI mood motivational quote on mood/language change
  const refreshMoodQuote = useCallback(
    async (mood: DailyMood, lang: UserProfileData['language']) => {
      const fallbackLang = lang === 'hi' ? 'hi' : lang === 'bn' ? 'bn' : 'en';
      setMoodQuote(MOOD_META[mood].quote[fallbackLang]);
      if (!isOnline) return;
      setMoodLoading(true);
      try {
        const res = await fetch('/api/mood-quote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mood,
            language: lang === 'auto' ? 'en' : lang,
            displayName: profileRef.current.displayName,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { quote?: string };
          if (data.quote) setMoodQuote(data.quote);
        }
      } catch {
        // Keep clean local quote if offline
      } finally {
        setMoodLoading(false);
      }
    },
    [isOnline]
  );

  // Sync body state attribute for diagnostics
  useEffect(() => {
    document.body.dataset.tab = activeTab;
    document.body.dataset.voiceState = voiceState;
  }, [activeTab, voiceState]);

  // Dismiss notifications popover on Escape
  useEffect(() => {
    if (!notifOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [notifOpen]);

  const persistProfilePatch = useCallback(
    (patch: Partial<UserProfileData>) => {
      setProfile((prev) => {
        const next = { ...prev, ...patch };
        saveLocalProfile(next);
        return next;
      });
      if (authUser) {
        void updateUserPreferences(authUser.uid, patch).catch(() => {});
      }
    },
    [authUser]
  );

  const handleUpdateVoiceSettings = useCallback((patch: Partial<MayaVoiceSettings>) => {
    setVoiceSettings((prev) => {
      const next = clampMayaVoiceSettings({ ...prev, ...patch });
      saveLocalVoiceSettings(next);
      mayaVoice.setLiveVolume(next.volume);
      sessionRef.current?.setOutputVolume(next.volume);
      return next;
    });
  }, []);

  const handleSpeakWithMaya = useCallback((id: string, text: string) => {
    const p = profileRef.current;
    void mayaVoice.speak(text, id, {
      language: p.language,
      voiceName: p.voiceName,
      attitude: p.attitude,
      mood: p.mood,
      settings: voiceSettingsRef.current,
    });
  }, []);

  const handlePreviewVoice = useCallback(() => {
    if (speakingId === 'maya-preview') {
      mayaVoice.stop();
      return;
    }
    const p = profileRef.current;
    void mayaVoice.speak(getMayaPreviewText(p.language), 'maya-preview', {
      language: p.language,
      voiceName: p.voiceName,
      attitude: p.attitude,
      mood: p.mood,
      settings: voiceSettingsRef.current,
    });
  }, [speakingId]);

  const awardEnergy = useCallback(
    (delta: number, incrementMessage = false) => {
      setProfile((prev) => {
        const next: UserProfileData = {
          ...prev,
          dailyUsageDate: getTodayDateKey(),
          energyPoints: prev.energyPoints + delta,
          dailyMessagesUsed: incrementMessage
            ? prev.dailyMessagesUsed + 1
            : prev.dailyMessagesUsed,
        };
        saveLocalProfile(next);
        if (authUserRef.current) {
          void updateUserUsage(authUserRef.current.uid, {
            energyPoints: next.energyPoints,
            dailyMessagesUsed: next.dailyMessagesUsed,
            dailyVoiceSecondsUsed: next.dailyVoiceSecondsUsed,
          }).catch(() => {});
        }
        return next;
      });
    },
    []
  );

  // Auth handlers
  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setDrawerOpen(false);
    } catch (err) {
      console.error('Sign-in cancelled or failed:', err);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOut(auth);
      setDrawerOpen(false);
    } finally {
      setAuthBusy(false);
    }
  };

  // Tasks CRUD
  const handleAddTask = async (
    title: string,
    priority: TaskItem['priority'],
    dueDate: string
  ) => {
    if (authUser) {
      const created = await createTask(authUser.uid, {
        title,
        completed: false,
        priority,
        dueDate,
      });
      setTasks((prev) => {
        const next = [created, ...prev];
        saveLocalTasks(next);
        return next;
      });
      return;
    }
    const localItem: TaskItem = {
      id: makeSafeId('task'),
      title,
      completed: false,
      priority,
      dueDate,
      createdAtMs: Date.now(),
    };
    setTasks((prev) => {
      const next = [localItem, ...prev];
      saveLocalTasks(next);
      return next;
    });
  };

  const handleToggleTask = async (id: string) => {
    const target = tasks.find((t) => t.id === id);
    if (!target) return;
    const completed = !target.completed;
    setTasks((prev) => {
      const next = prev.map((t) => (t.id === id ? { ...t, completed } : t));
      saveLocalTasks(next);
      return next;
    });
    if (completed) awardEnergy(10);
    if (authUser) {
      await toggleTask(authUser.uid, id, completed).catch(() => {});
    }
  };

  const handleDeleteTask = async (id: string) => {
    setTasks((prev) => {
      const next = prev.filter((t) => t.id !== id);
      saveLocalTasks(next);
      return next;
    });
    if (authUser) {
      await removeTask(authUser.uid, id).catch(() => {});
    }
  };

  // Reminders CRUD
  const handleAddReminder = async (title: string, remindAt: string, note: string) => {
    if (authUser) {
      const created = await createReminder(authUser.uid, {
        title,
        remindAt,
        note,
        completed: false,
      });
      setReminders((prev) => {
        const next = [created, ...prev];
        saveLocalReminders(next);
        return next;
      });
      return;
    }
    const localItem: ReminderItem = {
      id: makeSafeId('rem'),
      title,
      remindAt,
      note,
      completed: false,
      createdAtMs: Date.now(),
    };
    setReminders((prev) => {
      const next = [localItem, ...prev];
      saveLocalReminders(next);
      return next;
    });
  };
  addTaskRef.current = handleAddTask;
  addReminderRef.current = handleAddReminder;

  const handleToggleReminder = async (id: string) => {
    const target = reminders.find((r) => r.id === id);
    if (!target) return;
    const completed = !target.completed;
    setReminders((prev) => {
      const next = prev.map((r) => (r.id === id ? { ...r, completed } : r));
      saveLocalReminders(next);
      return next;
    });
    if (authUser) {
      await toggleReminder(authUser.uid, id, completed).catch(() => {});
    }
  };

  const handleDeleteReminder = async (id: string) => {
    setReminders((prev) => {
      const next = prev.filter((r) => r.id !== id);
      saveLocalReminders(next);
      return next;
    });
    if (authUser) {
      await removeReminder(authUser.uid, id).catch(() => {});
    }
  };

  // Yaadein Memories CRUD
  const handleAddMemory = async (
    title: string,
    content: string,
    category: MemoryCategory
  ) => {
    if (authUser) {
      const created = await createMemory(authUser.uid, { title, content, category });
      setMemories((prev) => {
        const next = [created, ...prev];
        saveLocalMemories(next);
        return next;
      });
      awardEnergy(5);
      return;
    }
    const localItem: MemoryItem = {
      id: makeSafeId('mem'),
      title,
      content,
      category,
      createdAtMs: Date.now(),
    };
    setMemories((prev) => {
      const next = [localItem, ...prev];
      saveLocalMemories(next);
      return next;
    });
    awardEnergy(5);
  };

  const handleUpdateMemory = async (
    id: string,
    title: string,
    content: string,
    category: MemoryCategory
  ) => {
    setMemories((prev) => {
      const next = prev.map((m) => (m.id === id ? { ...m, title, content, category } : m));
      saveLocalMemories(next);
      return next;
    });
    if (authUser) {
      await updateMemory(authUser.uid, id, { title, content, category }).catch(() => {});
    }
  };

  const handleDeleteMemory = async (id: string) => {
    setMemories((prev) => {
      const next = prev.filter((m) => m.id !== id);
      saveLocalMemories(next);
      return next;
    });
    if (authUser) {
      await removeMemory(authUser.uid, id).catch(() => {});
    }
  };
  const handleClearAllMemories = async () => {
    const ids = memories.map((m) => m.id);
    setMemories([]);
    saveLocalMemories([]);
    if (authUser) {
      for (const id of ids) {
        await removeMemory(authUser.uid, id).catch(() => {});
      }
    }
  };

  // Real Gemini Chat / Scan call
  const callZoyaChatApi = useCallback(
    async (
      message: string,
      imageBase64?: string,
      imageMimeType?: string
    ): Promise<string> => {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          imageBase64,
          imageMimeType,
          language: profileRef.current.language,
          attitude: profileRef.current.attitude,
          displayName: profileRef.current.displayName,
          mood: profileRef.current.mood,
          pendingTasksCount: tasks.filter((t) => !t.completed).length,
          weatherSummary: weatherRef.current
            ? `${weatherRef.current.temperatureC}°C, ${weatherRef.current.condition}, ${weatherRef.current.humidity}% humidity (${weatherRef.current.locationLabel})`
            : undefined,
          memories: profileRef.current.memoryEnabled
            ? memories.slice(0, 12).map((m) => ({
                title: m.title,
                content: m.content,
                category: m.category,
              }))
            : [],
          history: messages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Zoya could not reply right now.');
      }

      awardEnergy(2, true);
      return data.reply;
    },
    [awardEnergy, memories, messages, tasks]
  );

  const handleSendChat = useCallback(
    async (text: string, imageFile?: File) => {
      setChatError(null);
      setActiveTab('chat');

      let imageBase64: string | undefined;
      let imageMimeType: string | undefined;
      let dataUrl: string | undefined;

      if (imageFile) {
        try {
          const parsed = await fileToInlineBase64(imageFile);
          imageBase64 = parsed.base64;
          imageMimeType = parsed.mimeType;
          dataUrl = parsed.dataUrl;
        } catch {
          setChatError('Could not load the selected image.');
          return;
        }
      }

      const userMsg: ChatMessageItem = {
        id: makeSafeId('msg'),
        role: 'user',
        text: text || 'Analyze this image.',
        hasImage: Boolean(imageBase64),
        imagePreview: dataUrl,
        language: profileRef.current.language,
        createdAtMs: Date.now(),
      };

      setMessages((prev) => {
        const next = [...prev, userMsg];
        saveLocalMessages(next);
        return next;
      });
      if (authUser) {
        void saveMessage(authUser.uid, {
          role: 'user',
          text: userMsg.text,
          hasImage: userMsg.hasImage,
          language: userMsg.language,
          createdAtMs: userMsg.createdAtMs,
        }).catch(() => {});
      }

      // Execute clear local smart commands or build safe confirmation cards (never auto-dial/auto-send)
      let pendingActionCard: ToolActionRecord | undefined;
      if (!imageBase64 && text) {
        const cmd = parseSmartCommand(text);
        if (cmd) {
          const now = Date.now();
          if (cmd.kind === 'createTask') {
            void addTaskRef.current(cmd.title, cmd.priority, cmd.dueDate);
            pendingActionCard = {
              id: makeSafeId('act'),
              name: 'createTask',
              kind: 'task',
              label: 'Task added',
              detail: cmd.title,
              timestamp: now,
            };
          } else if (cmd.kind === 'createReminder') {
            void addReminderRef.current(cmd.title, cmd.remindAt, cmd.note);
            pendingActionCard = {
              id: makeSafeId('act'),
              name: 'createReminder',
              kind: 'reminder',
              label: cmd.isAlarm ? 'Alarm reminder saved' : 'Reminder saved',
              detail: cmd.remindAt ? `${cmd.title} · ${cmd.remindAt}` : cmd.title,
              timestamp: now,
            };
          } else if (cmd.kind === 'checkWeather' && weatherRef.current) {
            const w = weatherRef.current;
            pendingActionCard = {
              id: makeSafeId('act'),
              name: 'checkWeather',
              kind: 'weather',
              label: `${w.temperatureC}°C · ${w.condition}`,
              detail: `${w.locationLabel} · ${w.humidity}% humidity`,
              timestamp: now,
            };
          } else if (cmd.kind === 'openWebsite') {
            pendingActionCard = {
              id: makeSafeId('act'),
              name: 'openWebsite',
              kind: 'link',
              label: cmd.label,
              url: cmd.url,
              hostname: cmd.hostname,
              detail: `Ready to open ${cmd.hostname}`,
              timestamp: now,
            };
          } else if (cmd.kind === 'makePhoneCall') {
            pendingActionCard = cmd.needsNumber
              ? {
                  id: makeSafeId('act'),
                  name: 'makePhoneCall',
                  kind: 'call',
                  label: cmd.label,
                  detail: `Share ${cmd.contactName}'s phone number so I can prepare a confirmation call link.`,
                  requiresConfirmation: true,
                  timestamp: now,
                }
              : {
                  id: makeSafeId('act'),
                  name: 'makePhoneCall',
                  kind: 'call',
                  label: cmd.label,
                  url: cmd.url,
                  detail: `Tap Confirm Call to dial ${cmd.displayNumber}`,
                  requiresConfirmation: true,
                  timestamp: now,
                };
          } else if (cmd.kind === 'sendMessage') {
            pendingActionCard = {
              id: makeSafeId('act'),
              name: 'sendMessage',
              kind: 'message',
              label: cmd.label,
              url: cmd.url,
              detail: `${cmd.displayRecipient} · "${cmd.message.slice(0, 80)}"`,
              requiresConfirmation: true,
              timestamp: now,
            };
          } else if (cmd.kind === 'unsupportedHardware') {
            pendingActionCard = {
              id: makeSafeId('act'),
              name: cmd.capability,
              kind: 'info',
              label: cmd.label,
              detail: cmd.detail,
              timestamp: now,
            };
          }
        }
      }

      setChatThinking(true);
      try {
        const replyText = await callZoyaChatApi(text, imageBase64, imageMimeType);
        const botMsg: ChatMessageItem = {
          id: makeSafeId('msg'),
          role: 'assistant',
          text: replyText,
          hasImage: false,
          language: profileRef.current.language,
          createdAtMs: Date.now(),
          actionCard: pendingActionCard,
        };
        setMessages((prev) => {
          const next = [...prev, botMsg];
          saveLocalMessages(next);
          return next;
        });
        if (authUser) {
          void saveMessage(authUser.uid, {
            role: 'assistant',
            text: botMsg.text,
            hasImage: false,
            language: botMsg.language,
            createdAtMs: botMsg.createdAtMs,
          }).catch(() => {});
        }
        // Automatically speak replies in Maya's default Indian female voice when enabled.
        if (voiceSettingsRef.current.autoSpeak) {
          handleSpeakWithMaya(botMsg.id, botMsg.text);
        }
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Something went wrong.');
      } finally {
        setChatThinking(false);
      }
    },
    [authUser, callZoyaChatApi, handleSpeakWithMaya]
  );

  const handleClearChat = async () => {
    const ids = messages.map((m) => m.id);
    setMessages([]);
    saveLocalMessages([]);
    if (authUser && ids.length > 0) {
      void deleteAllMessages(authUser.uid, ids).catch(() => {});
    }
  };

  // Voice assistant controls
  const handleVoicePrimary = useCallback(() => {
    const session = sessionRef.current;
    if (!session) return;
    if (voiceState === 'disconnected') {
      void session.connect({
        voiceName: profileRef.current.voiceName,
        attitude: profileRef.current.attitude,
        language: profileRef.current.language,
      });
      return;
    }
    if (voiceState === 'connecting') {
      session.disconnect();
      return;
    }
    if (voiceState === 'speaking') {
      session.interrupt();
      return;
    }
    session.disconnect();
  }, [voiceState]);

  const homeCoreState: CoreVisualState =
    chatThinking || voiceState === 'connecting'
      ? 'thinking'
      : voiceState === 'speaking' || Boolean(speakingId)
        ? 'speaking'
        : voiceState === 'listening'
          ? 'listening'
          : 'idle';

  const activeVoiceLabel =
    ZOYA_VOICE_OPTIONS.find((v) => v.id === profile.voiceName)?.label ?? 'Maya';

  const pendingTasksCount = tasks.filter((t) => !t.completed).length;
  const activeReminders = reminders.filter((r) => !r.completed);

  return (
    <div className="min-h-dvh w-full lg:pl-64">
      {/* Offline Connectivity Banner */}
      {!isOnline ? (
        <div
          role="status"
          className="fixed left-1/2 top-3 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-[#172033] px-4 py-1.5 text-xs font-medium text-white shadow-lg"
        >
          <WifiOff className="h-3.5 w-3.5 text-[#FFD166]" aria-hidden="true" />
          Offline Mode — local history active
        </div>
      ) : null}

      {/* Top Android-style Header Bar */}
      <header className="pt-safe sticky top-0 z-20 flex items-center justify-between bg-[#EBF2FA]/80 px-4 py-3 backdrop-blur-xl sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open menu"
          className="neu-btn flex h-11 w-11 items-center justify-center rounded-2xl text-[#172033]"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="text-center lg:hidden">
          <span className="font-display text-lg font-bold tracking-[0.08em] text-[#172033]">
            ZOYA
          </span>
        </div>

        <div className="hidden lg:block">
          <span className="text-xs font-medium text-[#5A6782]">
            Your Personal AI Assistant · THE HUNTER AI
          </span>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((o) => !o)}
            aria-label="Notifications"
            className="neu-btn relative flex h-11 w-11 items-center justify-center rounded-2xl text-[#172033]"
          >
            <Bell className="h-5 w-5" aria-hidden="true" />
            {activeReminders.length > 0 ? (
              <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#FF4D8D]" />
            ) : null}
          </button>

          {notifOpen ? (
            <>
              <div
                className="fixed inset-0 z-30"
                onClick={() => setNotifOpen(false)}
                aria-hidden="true"
              />
              <div className="neu-card animate-fade-up absolute right-0 top-13 z-40 w-72 rounded-3xl p-4">
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#172033]">Reminders</h2>
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    setQuickModal('reminder');
                  }}
                  className="text-xs font-semibold text-[#FF4D8D]"
                >
                  Manage
                </button>
              </div>
              {activeReminders.length === 0 ? (
                <p className="py-3 text-xs text-[#6B7894]">
                  You&apos;re all caught up. No pending reminders.
                </p>
              ) : (
                <ul className="space-y-2">
                  {activeReminders.slice(0, 4).map((r) => (
                    <li key={r.id} className="rounded-xl bg-[#EEF4FC] px-3 py-2">
                      <p className="truncate text-xs font-semibold text-[#172033]">
                        {r.title}
                      </p>
                      <p className="text-[11px] text-[#5A6782]">
                        {r.remindAt ? r.remindAt.replace('T', ' · ') : 'Anytime'}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              </div>
            </>
          ) : null}
        </div>
      </header>

      {/* Active Screen Viewport */}
      <main className="px-4 pt-2 sm:px-6 lg:px-8">
        {activeTab === 'home' ? (
          <HomeScreen
            profile={profile}
            pendingTasksCount={pendingTasksCount}
            activeRemindersCount={activeReminders.length}
            weather={weather}
            weatherError={weatherError}
            weatherLoading={weatherLoading}
            onRefreshWeather={() => void refreshWeather()}
            moodQuote={moodQuote}
            moodLoading={moodLoading}
            onSelectMood={(m) => {
              persistProfilePatch({ mood: m });
              void refreshMoodQuote(m, profile.language);
            }}
            onOpenModal={(m) => setQuickModal(m)}
            onOpenVoice={() => setActiveTab('voice')}
            onQuickChatSend={(t, f) => void handleSendChat(t, f)}
            coreState={homeCoreState}
          />
        ) : activeTab === 'scan' ? (
          <ScanScreen
            speakingId={speakingId}
            onSpeakResult={(text) => handleSpeakWithMaya('scan-result', text)}
            onStopSpeaking={() => mayaVoice.stop()}
            onAnalyzeImage={async (prompt, base64, mimeType) => {
              const reply = await callZoyaChatApi(prompt, base64, mimeType);
              if (voiceSettingsRef.current.autoSpeak) {
                handleSpeakWithMaya('scan-result', reply);
              }
              return reply;
            }}
          />
        ) : activeTab === 'voice' ? (
          <VoiceScreen
            sessionState={voiceState}
            isMuted={voiceMuted}
            errorMessage={voiceError}
            activeAction={voiceAction}
            elapsedSeconds={voiceElapsed}
            activeVoiceLabel={activeVoiceLabel}
            audioRef={audioRef}
            onOpenVoiceSettings={() => setDrawerOpen(true)}
            onOpenTasks={() => setQuickModal('tasks')}
            onOpenReminders={() => setQuickModal('reminder')}
            onPrimaryAction={handleVoicePrimary}
            onToggleMute={() => {
              const next = !voiceMuted;
              setVoiceMuted(next);
              sessionRef.current?.setMuted(next);
            }}
            onEndSession={() => sessionRef.current?.disconnect()}
            onDismissError={() => setVoiceError(null)}
            onDismissAction={() => setVoiceAction(null)}
          />
        ) : activeTab === 'memory' ? (
          <MemoryScreen
            memories={memories}
            memoryEnabled={profile.memoryEnabled}
            onToggleMemoryEnabled={(enabled) => persistProfilePatch({ memoryEnabled: enabled })}
            onAddMemory={(t, c, cat) => void handleAddMemory(t, c, cat)}
            onUpdateMemory={(id, t, c, cat) => void handleUpdateMemory(id, t, c, cat)}
            onDeleteMemory={(id) => void handleDeleteMemory(id)}
            onClearAllMemories={() => void handleClearAllMemories()}
          />
        ) : activeTab === 'phone' ? (
          <PhoneControlScreen
            tasks={tasks}
            onOpenTasks={() => setQuickModal('tasks')}
            onOpenReminders={() => setQuickModal('reminder')}
          />
        ) : (
          <ChatScreen
            messages={messages}
            isThinking={chatThinking}
            errorMessage={chatError}
            language={profile.language}
            speakingId={speakingId}
            onSpeakMessage={(id, text) => handleSpeakWithMaya(id, text)}
            onStopSpeaking={() => mayaVoice.stop()}
            onSendMessage={(t, f) => void handleSendChat(t, f)}
            onOpenTasks={() => setQuickModal('tasks')}
            onOpenReminders={() => setQuickModal('reminder')}
            onClearHistory={() => {
              mayaVoice.stop();
              void handleClearChat();
            }}
            onDismissError={() => setChatError(null)}
          />
        )}
      </main>

      {/* 5-Tab Bottom Navigation (Mobile) & Sidebar Rail (Desktop) */}
      <BottomNav
        activeTab={activeTab === 'phone' ? 'home' : activeTab}
        onSelect={(tab) => {
          setNotifOpen(false);
          setActiveTab(tab);
        }}
        voiceActive={voiceState === 'listening' || voiceState === 'speaking'}
      />

      {/* Hamburger Menu Drawer */}
      <HamburgerDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        profile={profile}
        isSignedIn={Boolean(authUser)}
        userEmail={authUser?.email ?? null}
        authBusy={authBusy}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onOpenPhoneControl={() => setActiveTab('phone')}
        onUpdatePrefs={(patch) => {
          persistProfilePatch(patch);
          if (patch.language) {
            void refreshMoodQuote(profile.mood, patch.language);
          }
        }}
        voiceSettings={voiceSettings}
        onUpdateVoiceSettings={handleUpdateVoiceSettings}
        isPreviewingVoice={speakingId === 'maya-preview'}
        onPreviewVoice={handlePreviewVoice}
      />

      {/* Quick Action Modals: Tasks, Focus, Reminder */}
      <QuickModals
        modal={quickModal}
        onClose={() => setQuickModal(null)}
        tasks={tasks}
        onAddTask={(t, p, d) => void handleAddTask(t, p, d)}
        onToggleTask={(id) => void handleToggleTask(id)}
        onDeleteTask={(id) => void handleDeleteTask(id)}
        reminders={reminders}
        onAddReminder={(t, r, n) => void handleAddReminder(t, r, n)}
        onToggleReminder={(id) => void handleToggleReminder(id)}
        onDeleteReminder={(id) => void handleDeleteReminder(id)}
        onCompleteFocus={() => awardEnergy(25)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ZoyaApp />
    </ErrorBoundary>
  );
}
