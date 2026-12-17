import React, { useState, useEffect, useCallback, useRef } from 'react';
import { flushSync } from 'react-dom';
import {
  DEFAULT_SETTINGS,
  PRAYER_TASKS,
  STORAGE_KEY,
  isCustomTaskArchived,
  loadFromIndexedDb,
  loadInitialDataWithMeta,
  normalizeAppData,
  persistData,
  requestPersistentStorage,
  saveToIndexedDb,
} from './services/storage.js';
import { getLunarDayInfo } from './services/lunarCalendar.js';
import {
  exportBackupNativeOrWeb,
  hideSplashScreen,
  initAndroidBackButton,
  syncNativeTheme,
} from './services/nativeBridge.js';
import { WeekView } from './components/WeekView.jsx';
import { TasksView } from './components/TasksView.jsx';
import { ReportsView } from './components/ReportsView.jsx';
import { SettingsView } from './components/SettingsView.jsx';
import { ToastContainer } from './components/Toast.jsx';
import { TasbihIcon } from './components/TasbihIcon.jsx';
import {
  CalendarRange,
  ListTodo,
  BarChart3,
  Settings,
  Sun,
  Moon,
} from 'lucide-react';
import {
  dateToJalali,
  formatIsoDate,
  JALALI_MONTH_NAMES,
  toPersianDigits,
} from './utils/jalali.js';

export default function App() {
  const initialBootRef = useRef(null);
  const hasUserMutatedRef = useRef(false);
  const toastTimersRef = useRef(new Map());

  if (initialBootRef.current === null) {
    initialBootRef.current = loadInitialDataWithMeta();
  }

  const [data, setData] = useState(initialBootRef.current.data);
  const [activeTab, setActiveTab] = useState('week');
  const [weekOffset, setWeekOffset] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [todayLunarDay, setTodayLunarDay] = useState(null);
  const activeTabRef = useRef(activeTab);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  // Dark mode class sync on <html> and Android StatusBar
  useEffect(() => {
    const root = document.documentElement;
    if (data.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    void syncNativeTheme(data.settings.theme);
  }, [data.settings.theme]);

  // Recover from IndexedDB if localStorage was cleared, or mirror existing localStorage to IndexedDB
  useEffect(() => {
    let cancelled = false;
    void requestPersistentStorage();

    if (initialBootRef.current.fromEmptyStorage) {
      loadFromIndexedDb().then((idbData) => {
        if (cancelled || hasUserMutatedRef.current) return;
        if (idbData) {
          setData(idbData);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(idbData));
          } catch {
            // ignore
          }
        } else {
          persistData(initialBootRef.current.data);
        }
      });
    } else {
      void saveToIndexedDb(initialBootRef.current.data);
    }

    return () => {
      cancelled = true;
    };
  }, []);

  // Cleanup toast timers on unmount
  useEffect(() => {
    const timersMap = toastTimersRef.current;
    return () => {
      timersMap.forEach((timerId) => clearTimeout(timerId));
      timersMap.clear();
    };
  }, []);

  // Fetch today's lunar info for header badge when lunar calendar mode is active
  const calendarType = data.settings.calendarType || 'solar';
  const todayIso = formatIsoDate(new Date());

  useEffect(() => {
    if (calendarType !== 'lunar') {
      setTodayLunarDay(null);
      return;
    }

    let cancelled = false;
    getLunarDayInfo(todayIso, {
      onBackgroundUpdate: (updated) => {
        if (!cancelled && updated.status === 'ready') {
          setTodayLunarDay(updated.dayInfo || null);
        }
      },
    }).then((res) => {
      if (cancelled) return;
      if (res.status === 'ready') {
        setTodayLunarDay(res.dayInfo || null);
      } else {
        setTodayLunarDay(null);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [calendarType, todayIso]);

  // Multi-tab sync: prevent an older open tab from overwriting newer customTasks/logs
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          setData(normalizeAppData(parsed));
        } catch {
          // ignore invalid external write
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Synchronous state update + immediate localStorage & IndexedDB persistence
  const updateAndPersistData = useCallback((updater) => {
    hasUserMutatedRef.current = true;
    setData((prev) => {
      const nextRaw = typeof updater === 'function' ? updater(prev) : updater;
      const next = normalizeAppData(nextRaw);
      persistData(next);
      return next;
    });
  }, []);

  const dismissToast = useCallback((id) => {
    const existingAutoTimer = toastTimersRef.current.get(id);
    if (existingAutoTimer) {
      clearTimeout(existingAutoTimer);
      toastTimersRef.current.delete(id);
    }

    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, closing: true } : t))
    );

    const removeTimer = setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
      toastTimersRef.current.delete(`remove_${id}`);
    }, 230);
    toastTimersRef.current.set(`remove_${id}`, removeTimer);
  }, []);

  const showToast = useCallback(
    (text, type = 'success') => {
      const id = `toast_${Date.now()}_${Math.random()}`;
      setToasts((prev) => [...prev, { id, text, type, closing: false }]);
      const timer = setTimeout(() => {
        dismissToast(id);
      }, 2600);
      toastTimersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  // Hide Android splash screen once initial UI is ready & bind hardware Back button
  useEffect(() => {
    void hideSplashScreen();
    const detachBack = initAndroidBackButton({
      getActiveTab: () => activeTabRef.current,
      onNavigateBackToWeek: () => setActiveTab('week'),
      onPromptExit: () => showToast('برای خروج دوباره دکمه بازگشت را بزنید', 'info'),
    });
    return () => {
      detachBack();
    };
  }, [showToast]);

  // Custom Tasks CRUD (Five daily prayers remain permanently fixed)
  const handleAddCustomTask = ({ name, trackingType, endDate }) => {
    const newTask = {
      id: `ct_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      trackingType: trackingType === 'countable' ? 'countable' : 'boolean',
      createdAt: formatIsoDate(new Date()),
      endDate: endDate || null,
    };
    updateAndPersistData((prev) => ({
      ...prev,
      customTasks: [...(prev.customTasks || []), newTask],
    }));
    showToast(`«${name}» اضافه شد`);
  };

  const handleUpdateCustomTask = (id, updates) => {
    updateAndPersistData((prev) => ({
      ...prev,
      customTasks: (prev.customTasks || []).map((t) =>
        t.id === id ? { ...t, ...updates } : t
      ),
    }));
    showToast('تغییرات عمل ذخیره شد');
  };

  const handleDeleteCustomTask = (id) => {
    const taskToDelete = (data.customTasks || []).find((t) => t.id === id);
    updateAndPersistData((prev) => ({
      ...prev,
      customTasks: (prev.customTasks || []).filter((t) => t.id !== id),
      customLogs: (prev.customLogs || []).filter((l) => l.taskId !== id),
    }));
    showToast(
      taskToDelete ? `«${taskToDelete.name}» حذف شد` : 'حذف شد',
      'info'
    );
  };

  const handleReorderCustomTasks = (orderedActiveIds) => {
    if (!Array.isArray(orderedActiveIds) || orderedActiveIds.length === 0) return;
    const today = formatIsoDate(new Date());
    updateAndPersistData((prev) => {
      const list = prev.customTasks || [];
      const activeById = new Map();
      const archivedList = [];

      list.forEach((task) => {
        if (isCustomTaskArchived(task, today)) {
          archivedList.push(task);
        } else {
          activeById.set(task.id, task);
        }
      });

      const reorderedActive = orderedActiveIds
        .map((id) => activeById.get(id))
        .filter(Boolean);

      // Append any active task not present in orderedActiveIds as a safety net
      activeById.forEach((task, id) => {
        if (!orderedActiveIds.includes(id)) {
          reorderedActive.push(task);
        }
      });

      return {
        ...prev,
        customTasks: [...reorderedActive, ...archivedList],
      };
    });
    showToast('ترتیب اعمال ذخیره شد');
  };

  // Prayer Logs CRUD
  const handleSaveLog = (taskId, date, score, note) => {
    updateAndPersistData((prev) => {
      const existingIdx = prev.logs.findIndex(
        (l) => l.taskId === taskId && l.date === date
      );

      const updatedLogs = [...prev.logs];
      const entry = {
        id: existingIdx >= 0 ? prev.logs[existingIdx].id : `log_${taskId}_${date}`,
        taskId,
        date,
        score,
        note,
        updatedAt: new Date().toISOString(),
      };

      if (existingIdx >= 0) {
        updatedLogs[existingIdx] = entry;
      } else {
        updatedLogs.push(entry);
      }

      return {
        ...prev,
        logs: updatedLogs,
      };
    });

    showToast('امتیاز ثبت شد');
  };

  const handleDeleteLog = (taskId, date) => {
    updateAndPersistData((prev) => ({
      ...prev,
      logs: prev.logs.filter(
        (l) => !(l.taskId === taskId && l.date === date)
      ),
    }));
    showToast('امتیاز حذف شد', 'info');
  };

  // Custom Task Logs CRUD
  const handleSaveCustomLog = (taskId, date, value, note) => {
    updateAndPersistData((prev) => {
      const existingLogs = prev.customLogs || [];
      const existingIdx = existingLogs.findIndex(
        (l) => l.taskId === taskId && l.date === date
      );

      const updatedLogs = [...existingLogs];
      const entry = {
        id: existingIdx >= 0 ? existingLogs[existingIdx].id : `clog_${taskId}_${date}`,
        taskId,
        date,
        value,
        note,
        updatedAt: new Date().toISOString(),
      };

      if (existingIdx >= 0) {
        updatedLogs[existingIdx] = entry;
      } else {
        updatedLogs.push(entry);
      }

      return {
        ...prev,
        customLogs: updatedLogs,
      };
    });

    showToast('ثبت انجام شد');
  };

  const handleDeleteCustomLog = (taskId, date) => {
    updateAndPersistData((prev) => ({
      ...prev,
      customLogs: (prev.customLogs || []).filter(
        (l) => !(l.taskId === taskId && l.date === date)
      ),
    }));
    showToast('ثبت حذف شد', 'info');
  };

  // Settings
  const handleUpdateSettings = (newSettings) => {
    updateAndPersistData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...newSettings,
      },
    }));
    showToast('تنظیمات ذخیره شد');
  };

  // Telegram-style circular expanding View Transition between Light & Dark mode
  const handleToggleTheme = (event, forcedTheme) => {
    const currentTheme = data.settings.theme;
    const nextTheme = forcedTheme || (currentTheme === 'dark' ? 'light' : 'dark');
    if (nextTheme === currentTheme) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const applyThemeChange = () => {
      const root = document.documentElement;
      if (nextTheme === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
      updateAndPersistData((prev) => ({
        ...prev,
        settings: {
          ...prev.settings,
          theme: nextTheme,
        },
      }));
    };

    if (
      typeof document === 'undefined' ||
      typeof document.startViewTransition !== 'function' ||
      prefersReducedMotion
    ) {
      applyThemeChange();
      return;
    }

    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    if (event && typeof event.clientX === 'number' && event.clientX > 0) {
      x = event.clientX;
      y = event.clientY;
    } else if (event?.currentTarget?.getBoundingClientRect) {
      const rect = event.currentTarget.getBoundingClientRect();
      x = rect.left + rect.width / 2;
      y = rect.top + rect.height / 2;
    }

    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const root = document.documentElement;
    root.classList.add('theme-transitioning');

    const transition = document.startViewTransition(() => {
      flushSync(() => {
        applyThemeChange();
      });
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${endRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 450,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {
        root.classList.remove('theme-transitioning');
      });

    transition.finished.finally(() => {
      root.classList.remove('theme-transitioning');
    });
  };

  // Backup Export / Import / Reset
  const handleExportBackup = async () => {
    try {
      const exportJson = JSON.stringify(data, null, 2);
      const nowJ = dateToJalali(new Date());
      const fileName = `mohasebe-haftegi-backup-${nowJ.jy}-${nowJ.jm}-${nowJ.jd}.json`;
      const result = await exportBackupNativeOrWeb({
        jsonString: exportJson,
        fileName,
      });

      if (result.status === 'downloaded') {
        showToast('فایل پشتیبان ذخیره شد');
      } else if (result.status === 'shared') {
        showToast('فایل پشتیبان برای ذخیره یا اشتراک‌گذاری آماده شد');
      } else if (result.status === 'saved_documents') {
        showToast('فایل پشتیبان در پوشه Documents ذخیره شد');
      }
    } catch (err) {
      console.error(err);
      showToast('خطا در ذخیره فایل پشتیبان', 'error');
    }
  };

  const handleImportBackup = (file) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result;
        const parsed = JSON.parse(text);

        if (!parsed || !Array.isArray(parsed.logs)) {
          throw new Error('فایل نامعتبر');
        }

        updateAndPersistData(normalizeAppData(parsed));
        showToast('اطلاعات بازیابی شد');
      } catch (err) {
        console.error(err);
        showToast('فایل پشتیبان نامعتبر است', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleResetAllData = () => {
    const resetData = {
      tasks: PRAYER_TASKS,
      logs: [],
      customTasks: [],
      customLogs: [],
      settings: DEFAULT_SETTINGS,
    };
    updateAndPersistData(resetData);
    setWeekOffset(0);
    showToast('همه اطلاعات بازنشانی شد', 'info');
  };

  // Current Date Header Badge
  const todayJ = dateToJalali(new Date());
  const solarTodayLabel = `امروز: ${toPersianDigits(todayJ.jd)} ${JALALI_MONTH_NAMES[todayJ.jm - 1] || ''} ${toPersianDigits(todayJ.jy)}`;
  const hijriToday =
    calendarType === 'lunar' && todayLunarDay?.hijri
      ? {
          text: `امروز: ${toPersianDigits(todayLunarDay.hijri.day)} ${todayLunarDay.hijri.monthNameFa} ${toPersianDigits(todayLunarDay.hijri.year)}`,
          isEstimate: Boolean(todayLunarDay.hijri.estimate),
        }
      : null;

  return (
    <div className="min-h-screen flex flex-col bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100">
      {/* Top Header */}
      <header className="sticky top-0 z-40 pt-safe bg-white/95 dark:bg-stone-900/95 border-b border-amber-200/50 dark:border-stone-800 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-3.5 sm:px-4 h-14 flex items-center justify-between">
          {/* Logo with Prayer Beads (Tasbih) Icon */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-md shadow-amber-500/25 shrink-0">
              <TasbihIcon size={21} className="text-white" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-extrabold text-stone-900 dark:text-stone-100">
                محاسبه هفتگی
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-300/30">
              <span>{hijriToday ? hijriToday.text : solarTodayLabel}</span>
              {hijriToday?.isEstimate && (
                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-200">
                  تخمینی
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={(e) => handleToggleTheme(e)}
              title={data.settings.theme === 'dark' ? 'حالت روشن' : 'حالت تاریک'}
              className="w-10 h-10 rounded-xl flex items-center justify-center text-stone-600 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700 active:scale-90 transition-all"
            >
              {data.settings.theme === 'dark' ? (
                <Sun size={18} className="text-amber-400" />
              ) : (
                <Moon size={18} className="text-amber-600" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area with Smooth Tab Transition */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-3 sm:px-4 py-3.5 sm:py-4 pb-[calc(6rem+env(safe-area-inset-bottom,0px))]">
        <div key={activeTab} className="animate-tab-enter">
          {activeTab === 'week' && (
            <WeekView
              tasks={PRAYER_TASKS}
              logs={data.logs}
              customTasks={data.customTasks || []}
              customLogs={data.customLogs || []}
              settings={data.settings}
              weekOffset={weekOffset}
              onWeekOffsetChange={setWeekOffset}
              onSaveLog={handleSaveLog}
              onDeleteLog={handleDeleteLog}
              onSaveCustomLog={handleSaveCustomLog}
              onDeleteCustomLog={handleDeleteCustomLog}
              onNavigateToTasks={() => setActiveTab('tasks')}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksView
              customTasks={data.customTasks || []}
              calendarType={calendarType}
              onAddTask={handleAddCustomTask}
              onUpdateTask={handleUpdateCustomTask}
              onDeleteTask={handleDeleteCustomTask}
              onReorderTasks={handleReorderCustomTasks}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsView
              tasks={PRAYER_TASKS}
              logs={data.logs}
              settings={data.settings}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={data.settings}
              onUpdateSettings={handleUpdateSettings}
              onToggleTheme={handleToggleTheme}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onResetAllData={handleResetAllData}
            />
          )}
        </div>
      </main>

      {/* Floating Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-stone-900/95 border-t border-amber-200/60 dark:border-stone-800 backdrop-blur-md pb-safe">
        <div className="max-w-md mx-auto px-3 h-16 flex items-center justify-around">
          {/* هفته */}
          <button
            type="button"
            onClick={() => setActiveTab('week')}
            className={`flex flex-col items-center justify-center gap-1 py-1.5 px-3.5 rounded-2xl transition-all active:scale-90 ${
              activeTab === 'week'
                ? 'text-amber-600 dark:text-amber-400 font-extrabold'
                : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-300 font-medium'
            }`}
          >
            <CalendarRange
              size={22}
              fill={activeTab === 'week' ? 'currentColor' : 'none'}
              strokeWidth={activeTab === 'week' ? 2.5 : 1.8}
              className="transition-transform"
            />
            <span className="text-[11px]">هفته</span>
          </button>

          {/* اعمال */}
          <button
            type="button"
            onClick={() => setActiveTab('tasks')}
            className={`flex flex-col items-center justify-center gap-1 py-1.5 px-3.5 rounded-2xl transition-all active:scale-90 ${
              activeTab === 'tasks'
                ? 'text-amber-600 dark:text-amber-400 font-extrabold'
                : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-300 font-medium'
            }`}
          >
            {activeTab === 'tasks' ? (
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                <path d="M3 5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5zm0 10a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4zm11-9a1 1 0 0 1 1-1h6a1 1 0 1 1 0 2h-6a1 1 0 0 1-1-1zm0 5a1 1 0 0 1 1-1h6a1 1 0 1 1 0 2h-6a1 1 0 0 1-1-1zm0 5a1 1 0 0 1 1-1h6a1 1 0 1 1 0 2h-6a1 1 0 0 1-1-1z" />
              </svg>
            ) : (
              <ListTodo size={22} strokeWidth={1.8} />
            )}
            <span className="text-[11px]">اعمال</span>
          </button>

          {/* گزارش */}
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`flex flex-col items-center justify-center gap-1 py-1.5 px-3.5 rounded-2xl transition-all active:scale-90 ${
              activeTab === 'reports'
                ? 'text-amber-600 dark:text-amber-400 font-extrabold'
                : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-300 font-medium'
            }`}
          >
            <BarChart3
              size={22}
              fill={activeTab === 'reports' ? 'currentColor' : 'none'}
              strokeWidth={activeTab === 'reports' ? 2.5 : 1.8}
              className="transition-transform"
            />
            <span className="text-[11px]">گزارش</span>
          </button>

          {/* تنظیمات */}
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`flex flex-col items-center justify-center gap-1 py-1.5 px-3.5 rounded-2xl transition-all active:scale-90 ${
              activeTab === 'settings'
                ? 'text-amber-600 dark:text-amber-400 font-extrabold'
                : 'text-stone-400 hover:text-stone-700 dark:hover:text-stone-300 font-medium'
            }`}
          >
            <Settings
              size={22}
              fill={activeTab === 'settings' ? 'currentColor' : 'none'}
              strokeWidth={activeTab === 'settings' ? 2.5 : 1.8}
              className="transition-transform"
            />
            <span className="text-[11px]">تنظیمات</span>
          </button>
        </div>
      </nav>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
