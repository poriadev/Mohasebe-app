import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const modalBackHandlers = [];

export function isNativePlatform() {
  return Capacitor.isNativePlatform();
}

export function isNativeAndroid() {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

/**
 * Register a modal's close callback so hardware Back button closes the top-most open modal first.
 */
export function registerModalBackHandler(onClose) {
  if (typeof onClose !== 'function') {
    return () => {};
  }
  const entry = { id: Symbol('modal'), onClose };
  modalBackHandlers.push(entry);

  return () => {
    const idx = modalBackHandlers.findIndex((item) => item.id === entry.id);
    if (idx !== -1) {
      modalBackHandlers.splice(idx, 1);
    }
  };
}

export function closeTopModalIfAny() {
  if (modalBackHandlers.length === 0) return false;
  const topEntry = modalBackHandlers[modalBackHandlers.length - 1];
  if (topEntry && typeof topEntry.onClose === 'function') {
    topEntry.onClose();
    return true;
  }
  return false;
}

/**
 * Synchronize Android status bar color and icon contrast with the active theme.
 * In Capacitor StatusBar: Style.Dark renders light icons (for dark backgrounds),
 * and Style.Light renders dark icons (for light backgrounds).
 */
export async function syncNativeTheme(theme) {
  if (!isNativePlatform()) return;

  const isDark = theme === 'dark';
  try {
    await StatusBar.setOverlaysWebView({ overlay: false });
  } catch {
    // Ignore on platforms/OS versions where overlay mode is managed by the system
  }

  try {
    await StatusBar.setStyle({
      style: isDark ? Style.Dark : Style.Light,
    });
  } catch {
    // Ignore if unavailable
  }

  try {
    await StatusBar.setBackgroundColor({
      color: isDark ? '#1c1917' : '#ffffff',
    });
  } catch {
    // Ignore if unavailable
  }
}

export async function hideSplashScreen() {
  if (!isNativePlatform()) return;
  try {
    await SplashScreen.hide({ fadeOutDuration: 220 });
  } catch {
    // Ignore if already hidden
  }
}

/**
 * Attach Android hardware back button handling:
 * 1. Close top-most open modal if any.
 * 2. Navigate secondary tabs back to 'week'.
 * 3. Double-tap within 2s on 'week' to exit the app.
 */
export function initAndroidBackButton({
  getActiveTab,
  onNavigateBackToWeek,
  onPromptExit,
}) {
  if (!isNativeAndroid()) {
    return () => {};
  }

  let disposed = false;
  let listenerHandle = null;
  let lastBackPressAt = 0;

  CapacitorApp.addListener('backButton', () => {
    if (closeTopModalIfAny()) {
      return;
    }

    const currentTab = typeof getActiveTab === 'function' ? getActiveTab() : 'week';
    if (currentTab !== 'week') {
      onNavigateBackToWeek?.();
      return;
    }

    const now = Date.now();
    if (now - lastBackPressAt < 2000) {
      CapacitorApp.exitApp();
    } else {
      lastBackPressAt = now;
      onPromptExit?.();
    }
  })
    .then((handle) => {
      if (disposed) {
        handle.remove();
      } else {
        listenerHandle = handle;
      }
    })
    .catch(() => {
      // Ignore if listener registration fails
    });

  return () => {
    disposed = true;
    if (listenerHandle) {
      listenerHandle.remove();
      listenerHandle = null;
    }
  };
}

/**
 * Export JSON backup using native Filesystem + Share sheet on Android,
 * or standard Blob download in web browsers.
 */
export async function exportBackupNativeOrWeb({ jsonString, fileName }) {
  if (!isNativePlatform()) {
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { status: 'downloaded', fileName };
  }

  const writeResult = await Filesystem.writeFile({
    path: fileName,
    data: jsonString,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });

  try {
    await Share.share({
      title: 'پشتیبان محاسبه هفتگی',
      text: 'فایل پشتیبان داده‌های محاسبه هفتگی',
      url: writeResult.uri,
      dialogTitle: 'ذخیره یا اشتراک‌گذاری فایل پشتیبان',
    });
    return { status: 'shared', fileName };
  } catch (err) {
    const msg = String(err?.message || err || '').toLowerCase();
    if (msg.includes('cancel') || msg.includes('dismiss')) {
      return { status: 'canceled', fileName };
    }

    // Fallback: save directly to Android Documents directory
    await Filesystem.writeFile({
      path: fileName,
      data: jsonString,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
    });
    return { status: 'saved_documents', fileName };
  }
}
