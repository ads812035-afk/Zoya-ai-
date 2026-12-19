import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  OperationType,
  db,
  handleFirestoreError,
} from './config';
import type {
  AppLanguage,
  AttitudePreset,
  ChatMessageItem,
  DailyMood,
  MemoryCategory,
  MemoryItem,
  ReminderItem,
  TaskItem,
  UserProfileData,
} from '../types/zoya';
import { getTodayDateKey } from '../utils/dashboard';

const SAFE_ID_REGEX = /[^a-zA-Z0-9_-]/g;

export function makeSafeId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(SAFE_ID_REGEX, '')
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${random}`.slice(0, 64);
}

export async function ensureUserProfile(
  uid: string,
  fallbackName: string
): Promise<UserProfileData> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const today = getTodayDateKey();

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const initial: UserProfileData = {
        ownerId: uid,
        displayName: (fallbackName || 'Explorer').trim().slice(0, 80) || 'Explorer',
        language: 'auto',
        mood: 'calm',
        plan: 'free',
        energyPoints: 0,
        dailyUsageDate: today,
        dailyMessagesUsed: 0,
        dailyVoiceSecondsUsed: 0,
        voiceName: 'Aoede',
        attitude: 'sweet',
        memoryEnabled: true,
      };
      await setDoc(ref, {
        ...initial,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return initial;
    }

    const d = snap.data();
    const isNewDay = d.dailyUsageDate !== today;
    const profile: UserProfileData = {
      ownerId: uid,
      displayName: String(d.displayName || fallbackName || 'Explorer'),
      language: (d.language as AppLanguage) || 'auto',
      mood: (d.mood as DailyMood) || 'calm',
      plan: 'free',
      energyPoints: Number(d.energyPoints || 0),
      dailyUsageDate: today,
      dailyMessagesUsed: isNewDay ? 0 : Number(d.dailyMessagesUsed || 0),
      dailyVoiceSecondsUsed: isNewDay ? 0 : Number(d.dailyVoiceSecondsUsed || 0),
      voiceName: String(d.voiceName || 'Aoede'),
      attitude: (d.attitude as AttitudePreset) || 'sweet',
      memoryEnabled: d.memoryEnabled !== false,
    };

    if (isNewDay) {
      await updateDoc(ref, {
        dailyUsageDate: today,
        dailyMessagesUsed: 0,
        dailyVoiceSecondsUsed: 0,
        updatedAt: serverTimestamp(),
      });
    }
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  patch: Partial<
    Pick<
      UserProfileData,
      'displayName' | 'language' | 'mood' | 'voiceName' | 'attitude' | 'memoryEnabled'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.displayName !== undefined) {
    clean.displayName = patch.displayName.trim().slice(0, 80) || 'Explorer';
  }
  if (patch.language !== undefined) clean.language = patch.language;
  if (patch.mood !== undefined) clean.mood = patch.mood;
  if (patch.voiceName !== undefined) clean.voiceName = patch.voiceName;
  if (patch.attitude !== undefined) clean.attitude = patch.attitude;
  if (patch.memoryEnabled !== undefined) clean.memoryEnabled = Boolean(patch.memoryEnabled);

  try {
    await updateDoc(doc(db, 'users', uid), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserUsage(
  uid: string,
  next: {
    energyPoints: number;
    dailyMessagesUsed: number;
    dailyVoiceSecondsUsed: number;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      energyPoints: Math.max(0, Math.min(1000000, Math.floor(next.energyPoints))),
      dailyUsageDate: getTodayDateKey(),
      dailyMessagesUsed: Math.max(0, Math.min(10000, Math.floor(next.dailyMessagesUsed))),
      dailyVoiceSecondsUsed: Math.max(
        0,
        Math.min(86400, Math.floor(next.dailyVoiceSecondsUsed))
      ),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchTasks(uid: string): Promise<TaskItem[]> {
  const path = `users/${uid}/tasks`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        title: String(d.title || ''),
        completed: Boolean(d.completed),
        priority: (d.priority as TaskItem['priority']) || 'medium',
        dueDate: String(d.dueDate || ''),
        createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createTask(
  uid: string,
  item: Omit<TaskItem, 'id' | 'createdAtMs'>
): Promise<TaskItem> {
  const id = makeSafeId('task');
  const path = `users/${uid}/tasks/${id}`;
  const cleanTitle = item.title.trim().slice(0, 160);
  const cleanDue = item.dueDate.trim().slice(0, 40);
  try {
    await setDoc(doc(db, 'users', uid, 'tasks', id), {
      ownerId: uid,
      title: cleanTitle,
      completed: Boolean(item.completed),
      priority: item.priority,
      dueDate: cleanDue,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id, ...item, title: cleanTitle, dueDate: cleanDue, createdAtMs: Date.now() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleTask(uid: string, taskId: string, completed: boolean): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeTask(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchReminders(uid: string): Promise<ReminderItem[]> {
  const path = `users/${uid}/reminders`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        title: String(d.title || ''),
        remindAt: String(d.remindAt || ''),
        note: String(d.note || ''),
        completed: Boolean(d.completed),
        createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createReminder(
  uid: string,
  item: Omit<ReminderItem, 'id' | 'createdAtMs'>
): Promise<ReminderItem> {
  const id = makeSafeId('rem');
  const path = `users/${uid}/reminders/${id}`;
  const cleanTitle = item.title.trim().slice(0, 160);
  const cleanRemindAt = item.remindAt.trim().slice(0, 40);
  const cleanNote = item.note.trim().slice(0, 300);
  try {
    await setDoc(doc(db, 'users', uid, 'reminders', id), {
      ownerId: uid,
      title: cleanTitle,
      remindAt: cleanRemindAt,
      note: cleanNote,
      completed: Boolean(item.completed),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      title: cleanTitle,
      remindAt: cleanRemindAt,
      note: cleanNote,
      completed: item.completed,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleReminder(
  uid: string,
  reminderId: string,
  completed: boolean
): Promise<void> {
  const path = `users/${uid}/reminders/${reminderId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'reminders', reminderId), {
      completed,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeReminder(uid: string, reminderId: string): Promise<void> {
  const path = `users/${uid}/reminders/${reminderId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'reminders', reminderId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchMemories(uid: string): Promise<MemoryItem[]> {
  const path = `users/${uid}/memories`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: docSnap.id,
        title: String(d.title || ''),
        content: String(d.content || ''),
        category: (d.category as MemoryCategory) || 'note',
        createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMemory(
  uid: string,
  item: Omit<MemoryItem, 'id' | 'createdAtMs'>
): Promise<MemoryItem> {
  const id = makeSafeId('mem');
  const path = `users/${uid}/memories/${id}`;
  const cleanTitle = item.title.trim().slice(0, 120);
  const cleanContent = item.content.trim().slice(0, 800);
  try {
    await setDoc(doc(db, 'users', uid, 'memories', id), {
      ownerId: uid,
      title: cleanTitle,
      content: cleanContent,
      category: item.category,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      title: cleanTitle,
      content: cleanContent,
      category: item.category,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMemory(
  uid: string,
  memoryId: string,
  patch: { title: string; content: string; category: MemoryCategory }
): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'memories', memoryId), {
      title: patch.title.trim().slice(0, 120),
      content: patch.content.trim().slice(0, 800),
      category: patch.category,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeMemory(uid: string, memoryId: string): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'memories', memoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchMessages(uid: string): Promise<ChatMessageItem[]> {
  const path = `users/${uid}/messages`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          role: (d.role as 'user' | 'assistant') || 'user',
          text: String(d.text || ''),
          hasImage: Boolean(d.hasImage),
          language: (d.language as AppLanguage) || 'auto',
          createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
        };
      })
      .reverse();
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveMessage(
  uid: string,
  item: Omit<ChatMessageItem, 'id' | 'imagePreview'>
): Promise<ChatMessageItem> {
  const id = makeSafeId('msg');
  const path = `users/${uid}/messages/${id}`;
  const cleanText = item.text.trim().slice(0, 6000);
  try {
    await setDoc(doc(db, 'users', uid, 'messages', id), {
      ownerId: uid,
      role: item.role,
      text: cleanText,
      hasImage: Boolean(item.hasImage),
      language: item.language,
      createdAt: serverTimestamp(),
    });
    return { id, ...item, text: cleanText };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteAllMessages(uid: string, messageIds: string[]): Promise<void> {
  for (const id of messageIds.slice(0, 50)) {
    const path = `users/${uid}/messages/${id}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'messages', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}
