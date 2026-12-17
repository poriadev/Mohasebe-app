/**
 * ماژول مستقل مدیریت تقویم قمری هوشمند (مبتنی بر تقویم رسمی ایران - persian-calendar.com)
 * دارای کش دائمی در IndexedDB مجزا، سیاست stale-while-revalidate، حذف درخواست‌های هم‌زمان تکراری و پشتیبانی آفلاین.
 */

import { isoToJalali, PERSIAN_WEEK_DAYS, toPersianDigits } from '../utils/jalali.js';

const LUNAR_API_BASE = 'https://www.persian-calendar.com/api/calendar';
const LUNAR_IDB_NAME = 'mohasebe_lunar_cache_db';
const LUNAR_IDB_VERSION = 1;
const LUNAR_IDB_STORE = 'months';
const LUNAR_FALLBACK_LS_KEY = 'mohasebe_lunar_cache_fallback_v1';
const DEFAULT_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours fallback when Cache-Control is missing
const MIN_TTL_MS = 5 * 60 * 1000; // minimum 5 minutes to avoid rapid refetch loops

const memoryCache = new Map();
const inFlightRequests = new Map();
let rateLimitUntil = 0;
let blockedUntil = 0;

function makeMonthKey(jy, jm) {
  return `${jy}-${jm}`;
}

export function parseCacheControlMaxAgeMs(headerValue) {
  if (!headerValue || typeof headerValue !== 'string') {
    return DEFAULT_TTL_MS;
  }
  const match = headerValue.match(/max-age\s*=\s*(\d+)/i);
  if (!match) {
    return DEFAULT_TTL_MS;
  }
  const seconds = parseInt(match[1], 10);
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return DEFAULT_TTL_MS;
  }
  return Math.max(seconds * 1000, MIN_TTL_MS);
}

function buildIsoFromGregorian(greg) {
  if (
    !greg ||
    !Number.isFinite(Number(greg.year)) ||
    !Number.isFinite(Number(greg.month)) ||
    !Number.isFinite(Number(greg.day))
  ) {
    return null;
  }
  const y = String(Number(greg.year)).padStart(4, '0');
  const m = String(Number(greg.month)).padStart(2, '0');
  const d = String(Number(greg.day)).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeMonthPayload(payload, requestedJy, requestedJm, maxAgeMs) {
  if (
    !payload ||
    typeof payload !== 'object' ||
    !Array.isArray(payload.calendar)
  ) {
    throw new Error('INVALID_PAYLOAD');
  }

  const daysByIso = {};
  let validCellCount = 0;

  for (const row of payload.calendar) {
    if (!Array.isArray(row)) continue;
    for (const cell of row) {
      if (!cell || typeof cell !== 'object') continue;
      const isoDate = buildIsoFromGregorian(cell.gregorian);
      if (!isoDate) continue;

      const hijriRaw = cell.hijri;
      const hijri =
        hijriRaw &&
        Number.isFinite(Number(hijriRaw.year)) &&
        Number.isFinite(Number(hijriRaw.month)) &&
        Number.isFinite(Number(hijriRaw.day))
          ? {
              year: Number(hijriRaw.year),
              month: Number(hijriRaw.month),
              day: Number(hijriRaw.day),
              monthNameFa: String(hijriRaw.month_name_fa || ''),
              weekdayFa: String(hijriRaw.weekday_fa || ''),
              estimate: Boolean(hijriRaw.estimate),
            }
          : null;

      if (!hijri) continue;

      const shRaw = cell.sh;
      const sh =
        shRaw &&
        Number.isFinite(Number(shRaw.year)) &&
        Number.isFinite(Number(shRaw.month)) &&
        Number.isFinite(Number(shRaw.day))
          ? {
              year: Number(shRaw.year),
              month: Number(shRaw.month),
              day: Number(shRaw.day),
              monthNameFa: String(shRaw.month_name_fa || ''),
              weekdayFa: String(shRaw.weekday_fa || ''),
            }
          : null;

      const events = Array.isArray(cell.events)
        ? cell.events
            .filter((ev) => ev && (ev.title_fa || ev.titleFa))
            .map((ev) => ({
              slug: String(ev.slug || ''),
              titleFa: String(ev.title_fa || ev.titleFa || ''),
              category: String(ev.category || ''),
              isHoliday: Boolean(ev.is_holiday ?? ev.isHoliday),
            }))
        : [];

      daysByIso[isoDate] = {
        isoDate,
        sh,
        hijri,
        isHoliday: Boolean(cell.is_holiday ?? cell.isHoliday),
        events,
      };
      validCellCount += 1;
    }
  }

  if (validCellCount === 0) {
    throw new Error('EMPTY_CALENDAR');
  }

  const now = Date.now();
  return {
    key: makeMonthKey(requestedJy, requestedJm),
    year: Number(payload.year) || requestedJy,
    month: Number(payload.month) || requestedJm,
    monthNameFa: String(payload.month_name_fa || ''),
    hijriSpan: String(payload.hijri_span || ''),
    daysByIso,
    fetchedAt: now,
    expiresAt: now + (maxAgeMs || DEFAULT_TTL_MS),
  };
}

function openLunarDb() {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      resolve(null);
      return;
    }
    try {
      const req = window.indexedDB.open(LUNAR_IDB_NAME, LUNAR_IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(LUNAR_IDB_STORE)) {
          db.createObjectStore(LUNAR_IDB_STORE);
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

async function readMonthFromStorage(key) {
  if (memoryCache.has(key)) {
    return memoryCache.get(key);
  }

  const db = await openLunarDb();
  if (db) {
    try {
      const record = await new Promise((resolve) => {
        const tx = db.transaction(LUNAR_IDB_STORE, 'readonly');
        const req = tx.objectStore(LUNAR_IDB_STORE).get(key);
        req.onsuccess = () => {
          db.close();
          resolve(req.result || null);
        };
        req.onerror = () => {
          db.close();
          resolve(null);
        };
      });
      if (record && record.daysByIso) {
        memoryCache.set(key, record);
        return record;
      }
    } catch {
      // Fallback below
    }
  }

  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LUNAR_FALLBACK_LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed[key] && parsed[key].daysByIso) {
          memoryCache.set(key, parsed[key]);
          return parsed[key];
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }

  return null;
}

async function writeMonthToStorage(key, record) {
  memoryCache.set(key, record);

  const db = await openLunarDb();
  if (db) {
    try {
      await new Promise((resolve) => {
        const tx = db.transaction(LUNAR_IDB_STORE, 'readwrite');
        tx.objectStore(LUNAR_IDB_STORE).put(record, key);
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
      return;
    } catch {
      // Fallback to localStorage only if IDB failed
    }
  }

  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LUNAR_FALLBACK_LS_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      parsed[key] = record;

      // Keep fallback cache bounded (max 15 months)
      const keys = Object.keys(parsed);
      if (keys.length > 15) {
        keys
          .sort((a, b) => (parsed[a]?.fetchedAt || 0) - (parsed[b]?.fetchedAt || 0))
          .slice(0, keys.length - 15)
          .forEach((oldKey) => delete parsed[oldKey]);
      }

      localStorage.setItem(LUNAR_FALLBACK_LS_KEY, JSON.stringify(parsed));
    }
  } catch {
    // Ignore fallback quota errors
  }
}

function isOnline() {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

async function fetchAndCacheLunarMonth(jy, jm) {
  const key = makeMonthKey(jy, jm);

  if (inFlightRequests.has(key)) {
    return inFlightRequests.get(key);
  }

  const now = Date.now();
  if (!isOnline()) {
    const err = new Error('OFFLINE');
    err.code = 'OFFLINE';
    throw err;
  }
  if (now < blockedUntil) {
    const err = new Error('BLOCKED');
    err.code = 'FORBIDDEN';
    throw err;
  }
  if (now < rateLimitUntil) {
    const err = new Error('RATE_LIMITED');
    err.code = 'RATE_LIMITED';
    throw err;
  }

  const promise = (async () => {
    const url = `${LUNAR_API_BASE}?year=${encodeURIComponent(jy)}&month=${encodeURIComponent(jm)}`;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 10000) : null;

    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: controller?.signal,
      });

      if (res.status === 429) {
        const retryAfterRaw = res.headers.get('retry-after');
        const retrySeconds = retryAfterRaw ? parseInt(retryAfterRaw, 10) : 60;
        const cooldownMs =
          Number.isFinite(retrySeconds) && retrySeconds > 0
            ? retrySeconds * 1000
            : 60 * 1000;
        rateLimitUntil = Date.now() + cooldownMs;
        const err = new Error('RATE_LIMITED');
        err.code = 'RATE_LIMITED';
        throw err;
      }

      if (res.status === 403) {
        blockedUntil = Date.now() + 15 * 60 * 1000;
        const err = new Error('FORBIDDEN');
        err.code = 'FORBIDDEN';
        throw err;
      }

      if (!res.ok) {
        const err = new Error(`HTTP_${res.status}`);
        err.code = `HTTP_${res.status}`;
        throw err;
      }

      const json = await res.json();
      const maxAgeMs = parseCacheControlMaxAgeMs(res.headers.get('cache-control'));
      const normalized = normalizeMonthPayload(json, jy, jm, maxAgeMs);
      await writeMonthToStorage(key, normalized);
      return normalized;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, promise);
  return promise;
}

/**
 * دریافت اطلاعات تقویم یک ماه شمسی با سیاست:
 * - موجود و معتبر -> بازگشت فوری بدون درخواست شبکه
 * - موجود و منقضی -> بازگشت فوری داده قبلی + به‌روزرسانی پس‌زمینه
 * - ناموجود -> دریافت از API و ذخیره در کش
 * - آفلاین / خطا -> استفاده از آخرین کش یا اعلام عدم دسترسی
 */
export async function getLunarMonth(jy, jm, { onBackgroundUpdate } = {}) {
  const key = makeMonthKey(jy, jm);
  const cached = await readMonthFromStorage(key);
  const now = Date.now();

  if (cached) {
    const isExpired = now >= (cached.expiresAt || 0);
    if (!isExpired) {
      return { status: 'ready', monthData: cached, isStale: false };
    }

    // Stale-while-revalidate: serve stale immediately, refresh silently in background
    if (isOnline() && now >= rateLimitUntil && now >= blockedUntil) {
      fetchAndCacheLunarMonth(jy, jm)
        .then((fresh) => {
          if (typeof onBackgroundUpdate === 'function') {
            onBackgroundUpdate(fresh);
          }
        })
        .catch(() => {
          // Keep using cached data quietly
        });
    }

    return { status: 'ready', monthData: cached, isStale: true };
  }

  // Not in cache: fetch from API
  try {
    const fresh = await fetchAndCacheLunarMonth(jy, jm);
    return { status: 'ready', monthData: fresh, isStale: false };
  } catch (err) {
    return {
      status: 'unavailable',
      monthData: null,
      reason: err?.code || (!isOnline() ? 'OFFLINE' : 'NETWORK_ERROR'),
    };
  }
}

/**
 * استخراج ماه و سال شمسی بر اساس روز چهارشنبه هفته (برای حداقل درخواست به وب‌سرویس: حداکثر ۱ درخواست برای هر هفته)
 */
export function getWednesdayJalaliOfWeek(weekDays) {
  if (!Array.isArray(weekDays) || weekDays.length === 0) {
    const nowJ = isoToJalali(new Date().toISOString().slice(0, 10));
    return { jy: nowJ.jy, jm: nowJ.jm };
  }
  const wednesday = weekDays[4] || weekDays[Math.floor(weekDays.length / 2)] || weekDays[0];
  if (wednesday.jy && wednesday.jm) {
    return { jy: wednesday.jy, jm: wednesday.jm };
  }
  const j = isoToJalali(wednesday.isoDate);
  return { jy: j.jy, jm: j.jm };
}

/**
 * دریافت اطلاعات قمری یک هفته کامل فقط با واکشی ماه شمسی متناظر با روز چهارشنبه
 */
export async function getLunarWeekInfo(weekDays, { onBackgroundUpdate } = {}) {
  const { jy, jm } = getWednesdayJalaliOfWeek(weekDays);
  const result = await getLunarMonth(jy, jm, {
    onBackgroundUpdate: (freshMonth) => {
      if (typeof onBackgroundUpdate === 'function') {
        onBackgroundUpdate({
          status: 'ready',
          daysMap: new Map(Object.entries(freshMonth.daysByIso || {})),
          monthData: freshMonth,
          isStale: false,
        });
      }
    },
  });

  if (result.status !== 'ready' || !result.monthData) {
    return {
      status: 'unavailable',
      daysMap: new Map(),
      monthData: null,
      reason: result.reason || 'UNAVAILABLE',
    };
  }

  return {
    status: 'ready',
    daysMap: new Map(Object.entries(result.monthData.daysByIso || {})),
    monthData: result.monthData,
    isStale: result.isStale,
  };
}

/**
 * دریافت اطلاعات قمری یک روز خاص بر اساس تاریخ میلادی ISO
 */
export async function getLunarDayInfo(isoDate, { onBackgroundUpdate } = {}) {
  if (!isoDate) return { status: 'unavailable', dayInfo: null };
  const { jy, jm } = isoToJalali(isoDate);
  const result = await getLunarMonth(jy, jm, {
    onBackgroundUpdate: (freshMonth) => {
      const updatedDay = freshMonth.daysByIso?.[isoDate] || null;
      if (updatedDay && typeof onBackgroundUpdate === 'function') {
        onBackgroundUpdate({
          status: 'ready',
          dayInfo: updatedDay,
          isStale: false,
        });
      }
    },
  });

  if (result.status !== 'ready' || !result.monthData) {
    return {
      status: 'unavailable',
      dayInfo: null,
      reason: result.reason,
    };
  }

  return {
    status: 'ready',
    dayInfo: result.monthData.daysByIso?.[isoDate] || null,
    isStale: result.isStale,
  };
}

export function formatHijriWeekHeader(weekDays, daysMap) {
  if (!Array.isArray(weekDays) || weekDays.length === 0 || !daysMap || daysMap.size === 0) {
    return null;
  }

  const resolvedDays = weekDays
    .map((d) => daysMap.get(d.isoDate))
    .filter((info) => info && info.hijri);

  if (resolvedDays.length === 0) return null;

  const first = resolvedDays[0].hijri;
  const last = resolvedDays[resolvedDays.length - 1].hijri;
  const hasEstimate = resolvedDays.some((d) => d.hijri.estimate);

  const d1 = toPersianDigits(first.day);
  const d2 = toPersianDigits(last.day);
  const m1 = first.monthNameFa || '';
  const m2 = last.monthNameFa || '';
  const y1 = toPersianDigits(first.year);
  const y2 = toPersianDigits(last.year);

  let text;
  if (first.year !== last.year) {
    text = `${d1} ${m1} ${y1} تا ${d2} ${m2} ${y2}`;
  } else if (first.month !== last.month || m1 !== m2) {
    text = `${d1} ${m1} تا ${d2} ${m2} ${y1}`;
  } else {
    text = `${d1} تا ${d2} ${m1} ${y1}`;
  }

  return { text, hasEstimate };
}

export function formatHijriFull(isoDate, dayInfo) {
  if (!dayInfo || !dayInfo.hijri) return null;
  const h = dayInfo.hijri;
  let dayName = h.weekdayFa;
  if (!dayName && isoDate) {
    const [y, m, d] = isoDate.split('-').map(Number);
    const jsDay = new Date(y, m - 1, d).getDay();
    dayName = PERSIAN_WEEK_DAYS[(jsDay + 1) % 7] || '';
  }
  const text = `${dayName}، ${toPersianDigits(h.day)} ${h.monthNameFa} ${toPersianDigits(h.year)}`;
  return { text, isEstimate: Boolean(h.estimate) };
}

export function formatHijriShort(dayInfo) {
  if (!dayInfo || !dayInfo.hijri) return null;
  const h = dayInfo.hijri;
  return {
    text: `${toPersianDigits(h.day)} ${h.monthNameFa} ${toPersianDigits(h.year)}`,
    isEstimate: Boolean(h.estimate),
  };
}

export const HIJRI_MONTH_NAMES = [
  'محرم',
  'صفر',
  'ربیع‌الاول',
  'ربیع‌الثانی',
  'جمادی‌الاول',
  'جمادی‌الثانی',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذیقعده',
  'ذیحجه',
];

const hijriApproxFormatter =
  typeof Intl !== 'undefined'
    ? new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        numberingSystem: 'latn',
        timeZone: 'UTC',
      })
    : null;

function dateToApproxHijri(utcDate) {
  if (!hijriApproxFormatter) {
    return { hy: 1448, hm: 1, hd: 1 };
  }
  const parts = hijriApproxFormatter.formatToParts(utcDate);
  const hy = parseInt(parts.find((p) => p.type === 'year')?.value || '1448', 10);
  const hm = parseInt(parts.find((p) => p.type === 'month')?.value || '1', 10);
  const hd = parseInt(parts.find((p) => p.type === 'day')?.value || '1', 10);
  return { hy, hm, hd };
}

export function approxIsoToHijri(isoDateStr) {
  if (!isoDateStr) return { hy: 1448, hm: 1, hd: 1 };
  const [y, m, d] = isoDateStr.split('-').map(Number);
  return dateToApproxHijri(new Date(Date.UTC(y, m - 1, d, 12, 0, 0)));
}

export function approxHijriToIso(hy, hm, hd) {
  const approxDaysSinceEpoch = Math.round(
    (hy - 1) * 354.367 + (hm - 1) * 29.530588 + (hd - 1)
  );
  // 1 Muharram 1 AH ≈ 622-07-19 UTC
  const baseMs = Date.UTC(622, 6, 19, 12, 0, 0);
  let cursorMs = baseMs + approxDaysSinceEpoch * 86400000;

  for (let i = 0; i < 6; i++) {
    const cur = dateToApproxHijri(new Date(cursorMs));
    const curTotal = cur.hy * 354.367 + cur.hm * 29.53 + cur.hd;
    const targetTotal = hy * 354.367 + hm * 29.53 + hd;
    const diffDays = Math.round(targetTotal - curTotal);
    if (diffDays === 0) break;
    cursorMs += diffDays * 86400000;
  }

  // Fine-tune +/- 5 days for exact match
  for (let offset = -5; offset <= 5; offset++) {
    const candidate = new Date(cursorMs + offset * 86400000);
    const cur = dateToApproxHijri(candidate);
    if (cur.hy === hy && cur.hm === hm && cur.hd === hd) {
      return candidate.toISOString().slice(0, 10);
    }
  }

  return new Date(cursorMs).toISOString().slice(0, 10);
}

/**
 * واکشی و نگاشت یک ماه قمری (۱ تا ۲۹/۳۰) به تاریخ میلادی با اولویت API رسمی persian-calendar.com
 * (با بررسی ۱ تا ۲ ماه شمسی هم‌پوشان با ماه قمری مورد نظر)
 */
export async function findHijriMonthMapping(hy, hm) {
  const midIso = approxHijriToIso(hy, hm, 15);
  const [y, m, d] = midIso.split('-').map(Number);
  const midDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));

  const sampleDates = [
    new Date(midDate.getTime() - 16 * 86400000),
    midDate,
    new Date(midDate.getTime() + 16 * 86400000),
  ];

  const jalaliMonths = new Map();
  sampleDates.forEach((dt) => {
    const j = isoToJalali(dt.toISOString().slice(0, 10));
    jalaliMonths.set(`${j.jy}-${j.jm}`, j);
  });

  const results = await Promise.all(
    Array.from(jalaliMonths.values()).map((j) => getLunarMonth(j.jy, j.jm))
  );

  const dayToIso = new Map();
  let hasEstimate = false;

  results.forEach((res) => {
    if (res.status !== 'ready' || !res.monthData?.daysByIso) return;
    Object.values(res.monthData.daysByIso).forEach((cell) => {
      if (cell?.hijri && cell.hijri.year === hy && cell.hijri.month === hm) {
        dayToIso.set(cell.hijri.day, {
          isoDate: cell.isoDate,
          estimate: Boolean(cell.hijri.estimate),
          monthNameFa: cell.hijri.monthNameFa || HIJRI_MONTH_NAMES[hm - 1] || '',
        });
        if (cell.hijri.estimate) hasEstimate = true;
      }
    });
  });

  if (dayToIso.size >= 28) {
    const monthLength = Math.max(...Array.from(dayToIso.keys()));
    return {
      status: 'ready',
      source: 'api',
      monthLength,
      dayToIso,
      hasEstimate,
      monthNameFa: HIJRI_MONTH_NAMES[hm - 1] || '',
    };
  }

  // Fallback offline approximation (never crashes offline)
  const fallbackDayToIso = new Map();
  let fallbackLen = 29;
  for (let hd = 1; hd <= 30; hd++) {
    const iso = approxHijriToIso(hy, hm, hd);
    const check = approxIsoToHijri(iso);
    if (check.hy === hy && check.hm === hm && check.hd === hd) {
      fallbackDayToIso.set(hd, {
        isoDate: iso,
        estimate: true,
        monthNameFa: HIJRI_MONTH_NAMES[hm - 1] || '',
      });
      fallbackLen = Math.max(fallbackLen, hd);
    }
  }

  return {
    status: 'fallback',
    source: 'offline-approx',
    monthLength: fallbackLen,
    dayToIso: fallbackDayToIso,
    hasEstimate: true,
    monthNameFa: HIJRI_MONTH_NAMES[hm - 1] || '',
  };
}

