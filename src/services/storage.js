import { formatIsoDate } from '../utils/jalali.js';

export const STORAGE_KEY = 'mohasebe_haftegi_data_v5';
const LEGACY_STORAGE_KEY = 'mohasebe_haftegi_data_v4';
const CORRUPTED_BACKUP_KEY = 'mohasebe_haftegi_corrupted_backup';

const IDB_NAME = 'mohasebe_haftegi_db';
const IDB_VERSION = 1;
const IDB_STORE = 'state';
const IDB_KEY = 'app_data_v5';

export const PRAYER_TASKS = [
  { id: 't_fajr', name: 'نماز صبح', createdAt: '2026-03-21', isPrayer: true },
  { id: 't_dhuhr', name: 'نماز ظهر', createdAt: '2026-03-21', isPrayer: true },
  { id: 't_asr', name: 'نماز عصر', createdAt: '2026-03-21', isPrayer: true },
  { id: 't_maghrib', name: 'نماز مغرب', createdAt: '2026-03-21', isPrayer: true },
  { id: 't_isha', name: 'نماز عشا', createdAt: '2026-03-21', isPrayer: true },
];

export const DEFAULT_TASKS = PRAYER_TASKS;

const PRAYER_TASK_IDS = new Set(PRAYER_TASKS.map((t) => t.id));
const PRAYER_TASK_NAMES = new Set(PRAYER_TASKS.map((t) => t.name));

export const DEFAULT_SCORES = [-2, 0, 1, 2, 3];

export const DEFAULT_QUALITATIVE_BANDS = [
  { id: 'band_1', min: 80, max: 100, label: 'عالی', emojiId: 'trophy_gold' },
  { id: 'band_2', min: 60, max: 79, label: 'خوب', emojiId: 'rocket_launch' },
  { id: 'band_3', min: 40, max: 59, label: 'قابل قبول', emojiId: 'target_bullseye' },
  { id: 'band_4', min: 0, max: 39, label: 'نیازمند تلاش بیشتر', emojiId: 'warning_triangle' },
];

export const DEFAULT_SETTINGS = {
  theme: 'light',
  calendarType: 'solar',
  scores: DEFAULT_SCORES,
  qualitativeBands: DEFAULT_QUALITATIVE_BANDS,
};

export function isCustomTaskArchived(task, todayIso = formatIsoDate(new Date())) {
  if (!task || !task.endDate) return false;
  return todayIso > task.endDate;
}

function generateInitialSeedLogs(tasks) {
  const today = new Date();
  const logs = [];

  for (let i = 0; i <= 2; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const dateStr = formatIsoDate(d);

    tasks.forEach((task, idx) => {
      let score = 3;
      let note = undefined;

      if (idx === 0 && i === 1) {
        score = 1;
        note = 'با تاخیر';
      } else if (idx === 3 && i === 2) {
        score = 2;
      }

      logs.push({
        id: `seed_${task.id}_${dateStr}`,
        taskId: task.id,
        date: dateStr,
        score,
        note,
        updatedAt: new Date().toISOString(),
      });
    });
  }

  return logs;
}

export function normalizeAppData(parsed) {
  const rawLogs = Array.isArray(parsed?.logs) ? parsed.logs : [];
  const rawTasks = Array.isArray(parsed?.tasks) ? parsed.tasks : [];

  const oldTaskIdToPrayerId = new Map();
  const migratedCustomTasks = [];
  const migratedTaskIds = new Set();

  rawTasks.forEach((t) => {
    if (!t || !t.id) return;
    if (PRAYER_TASK_IDS.has(t.id)) {
      oldTaskIdToPrayerId.set(t.id, t.id);
      return;
    }
    if (PRAYER_TASK_NAMES.has(t.name)) {
      const matchedPrayer = PRAYER_TASKS.find((p) => p.name === t.name);
      if (matchedPrayer) {
        oldTaskIdToPrayerId.set(t.id, matchedPrayer.id);
        return;
      }
    }
    // Preserve any legacy non-prayer custom tasks added before this update
    if (t.id !== 't1') {
      migratedTaskIds.add(t.id);
      migratedCustomTasks.push({
        id: t.id,
        name: t.name,
        trackingType: t.trackingType === 'countable' ? 'countable' : 'boolean',
        createdAt: t.createdAt || formatIsoDate(new Date()),
        endDate: t.endDate || null,
      });
    }
  });

  const existingCustomTasks = Array.isArray(parsed?.customTasks)
    ? parsed.customTasks
        .filter((t) => t && t.id && t.name)
        .map((t) => ({
          id: t.id,
          name: String(t.name),
          trackingType: t.trackingType === 'countable' ? 'countable' : 'boolean',
          createdAt: t.createdAt || formatIsoDate(new Date()),
          endDate: t.endDate || null,
        }))
    : migratedCustomTasks;

  const prayerLogs = [];
  const migratedCustomLogs = [];

  rawLogs.forEach((l) => {
    if (!l || !l.taskId || !l.date) return;
    const mappedPrayerId =
      oldTaskIdToPrayerId.get(l.taskId) ||
      (PRAYER_TASK_IDS.has(l.taskId) ? l.taskId : null);
    if (mappedPrayerId) {
      prayerLogs.push({
        ...l,
        taskId: mappedPrayerId,
      });
    } else if (!Array.isArray(parsed?.customLogs) && migratedTaskIds.has(l.taskId)) {
      migratedCustomLogs.push({
        id: l.id || `clog_${l.taskId}_${l.date}`,
        taskId: l.taskId,
        date: l.date,
        value: typeof l.score === 'number' ? l.score > 0 : Boolean(l.value),
        note: l.note,
        updatedAt: l.updatedAt || new Date().toISOString(),
      });
    }
  });

  const existingCustomLogs = Array.isArray(parsed?.customLogs)
    ? parsed.customLogs.filter((l) => l && l.taskId && l.date)
    : migratedCustomLogs;

  return {
    tasks: PRAYER_TASKS,
    logs: prayerLogs,
    customTasks: existingCustomTasks,
    customLogs: existingCustomLogs,
    settings: {
      theme: parsed?.settings?.theme === 'dark' ? 'dark' : 'light',
      calendarType: parsed?.settings?.calendarType === 'lunar' ? 'lunar' : 'solar',
      scores:
        Array.isArray(parsed?.settings?.scores) && parsed.settings.scores.length > 0
          ? parsed.settings.scores
          : DEFAULT_SCORES,
      qualitativeBands:
        Array.isArray(parsed?.settings?.qualitativeBands) &&
        parsed.settings.qualitativeBands.length > 0
          ? parsed.settings.qualitativeBands
          : DEFAULT_QUALITATIVE_BANDS,
    },
  };
}

function openDatabase() {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      resolve(null);
      return;
    }
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveToIndexedDb(data) {
  try {
    const db = await openDatabase();
    if (!db) return;
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(data, IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
      tx.onabort = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore IDB errors
  }
}

export async function loadFromIndexedDb() {
  try {
    const db = await openDatabase();
    if (!db) return null;
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => {
        db.close();
        if (req.result && typeof req.result === 'object') {
          resolve(normalizeAppData(req.result));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function requestPersistentStorage() {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.storage &&
      typeof navigator.storage.persist === 'function'
    ) {
      const alreadyPersisted = await navigator.storage.persisted?.();
      if (!alreadyPersisted) {
        await navigator.storage.persist();
      }
    }
  } catch {
    // Ignore unsupported environments
  }
}

export function loadInitialDataWithMeta() {
  if (typeof window === 'undefined') {
    return {
      data: {
        tasks: PRAYER_TASKS,
        logs: [],
        customTasks: [],
        customLogs: [],
        settings: DEFAULT_SETTINGS,
      },
      fromEmptyStorage: false,
    };
  }

  try {
    const rawV5 = localStorage.getItem(STORAGE_KEY);
    if (rawV5) {
      try {
        const parsed = JSON.parse(rawV5);
        return {
          data: normalizeAppData(parsed),
          fromEmptyStorage: false,
        };
      } catch (parseErr) {
        console.error('Corrupted v5 localStorage data, preserving backup', parseErr);
        try {
          localStorage.setItem(CORRUPTED_BACKUP_KEY, rawV5);
        } catch {
          // ignore
        }
      }
    }

    // One-time safe migration from legacy v4 key
    const rawV4 = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV4) {
      try {
        const parsedV4 = JSON.parse(rawV4);
        const migrated = normalizeAppData(parsedV4);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
        return {
          data: migrated,
          fromEmptyStorage: false,
        };
      } catch (parseErr) {
        console.error('Corrupted v4 localStorage data', parseErr);
      }
    }

    // No valid localStorage yet — signal App to check IndexedDB before finalizing seed data
    const initialData = {
      tasks: PRAYER_TASKS,
      logs: generateInitialSeedLogs(PRAYER_TASKS),
      customTasks: [],
      customLogs: [],
      settings: DEFAULT_SETTINGS,
    };
    return {
      data: initialData,
      fromEmptyStorage: true,
    };
  } catch (err) {
    console.error('Failed to load app data', err);
    return {
      data: {
        tasks: PRAYER_TASKS,
        logs: generateInitialSeedLogs(PRAYER_TASKS),
        customTasks: [],
        customLogs: [],
        settings: DEFAULT_SETTINGS,
      },
      fromEmptyStorage: true,
    };
  }
}

export function loadInitialData() {
  return loadInitialDataWithMeta().data;
}

export function persistData(data) {
  try {
    const normalized = normalizeAppData(data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
    void saveToIndexedDb(normalized);
  } catch (err) {
    console.error('Failed to persist app data', err);
  }
}
