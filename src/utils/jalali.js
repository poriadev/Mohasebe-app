/**
 * تقویم شمسی (جلالی)
 * محاسبات نجومی و تقویم بدون تایپ‌اسکریپت (JS خالص)
 */

export const JALALI_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
];

export const PERSIAN_WEEK_DAYS = [
  'شنبه',
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنج‌شنبه',
  'جمعه',
];

export const PERSIAN_WEEK_DAYS_SHORT = [
  'شن',
  'یک',
  'دو',
  'سه',
  'چهار',
  'پنج',
  'جم',
];

export function toPersianDigits(n) {
  if (n === undefined || n === null) return '';
  const str = String(n);
  const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return str.replace(/[0-9]/g, (digit) => persianDigits[parseInt(digit, 10)]);
}

export function persianToEnglishDigits(str) {
  if (str === undefined || str === null) return '';
  return String(str)
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

const persFormatter = new Intl.DateTimeFormat('en-US-u-ca-persian', {
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  numberingSystem: 'latn',
  timeZone: 'UTC',
});

export function dateToJalali(d) {
  const utcDate = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0));
  const parts = persFormatter.formatToParts(utcDate);

  const py = parseInt(parts.find((p) => p.type === 'year')?.value || '1405', 10);
  const pm = parseInt(parts.find((p) => p.type === 'month')?.value || '1', 10);
  const pd = parseInt(parts.find((p) => p.type === 'day')?.value || '1', 10);

  return { jy: py, jm: pm, jd: pd };
}

export function isoToJalali(isoDateStr) {
  const [y, m, d] = isoDateStr.split('-').map(Number);
  const dateObj = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return dateToJalali(dateObj);
}

export function getJalaliMonthLength(jy, jm) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;

  try {
    const candidate = new Date(Date.UTC(jy + 621, 2, 20, 12, 0, 0));
    const parts = persFormatter.formatToParts(candidate);
    const m = parseInt(parts.find((p) => p.type === 'month')?.value || '1', 10);
    const day = parseInt(parts.find((p) => p.type === 'day')?.value || '1', 10);
    if (m === 12 && day === 30) return 30;
  } catch {
    // fallback
  }

  const remainder = (((jy - 474) % 2820 + 474 + 38) * 682) % 2816;
  return remainder < 682 ? 30 : 29;
}

export function jalaliToIso(jy, jm, jd) {
  let farv1 = new Date(Date.UTC(jy + 621, 2, 19, 12, 0, 0));
  for (let i = 0; i < 5; i++) {
    const parts = persFormatter.formatToParts(farv1);
    const py = parseInt(parts.find((p) => p.type === 'year')?.value || '0', 10);
    const pm = parseInt(parts.find((p) => p.type === 'month')?.value || '0', 10);
    const pd = parseInt(parts.find((p) => p.type === 'day')?.value || '0', 10);
    if (py === jy && pm === 1 && pd === 1) break;
    farv1.setUTCDate(farv1.getUTCDate() + 1);
  }

  const dayOfYear = (jm <= 6 ? (jm - 1) * 31 : 186 + (jm - 7) * 30) + jd;
  const target = new Date(farv1.getTime() + (dayOfYear - 1) * 86400000);
  return target.toISOString().slice(0, 10);
}

export function formatIsoDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getPersianWeekDayIndex(d) {
  const jsDay = d.getDay();
  return (jsDay + 1) % 7;
}

export function getWeekDays(referenceDate = new Date(), weekOffset = 0) {
  const today = new Date(referenceDate);
  today.setHours(12, 0, 0, 0);
  const todayIso = formatIsoDate(today);

  const currentDayIndex = getPersianWeekDayIndex(today);

  const saturday = new Date(today);
  saturday.setDate(today.getDate() - currentDayIndex + weekOffset * 7);
  saturday.setHours(12, 0, 0, 0);

  const days = [];

  for (let i = 0; i < 7; i++) {
    const curDate = new Date(saturday);
    curDate.setDate(saturday.getDate() + i);

    const isoDate = formatIsoDate(curDate);
    const j = dateToJalali(curDate);
    const isToday = isoDate === todayIso;
    const isPastOrToday = isoDate <= todayIso;
    const isFuture = isoDate > todayIso;

    days.push({
      date: curDate,
      isoDate,
      dayName: PERSIAN_WEEK_DAYS[i],
      dayIndex: i,
      jy: j.jy,
      jm: j.jm,
      jd: j.jd,
      isToday,
      isPastOrToday,
      isFuture,
    });
  }

  return days;
}

const PERSIAN_WEEK_ORDINALS = ['اول', 'دوم', 'سوم', 'چهارم', 'پنجم', 'ششم'];

/**
 * Returns full 7-day Saturday-to-Friday calendar weeks intersecting the given Jalali month (jy, jm)
 * without splitting weeks across month boundaries.
 */
export function getMonthCalendarWeeks(jy, jm, referenceDate = new Date()) {
  const today = new Date(referenceDate);
  today.setHours(12, 0, 0, 0);
  const todayIso = formatIsoDate(today);

  const monthLength = getJalaliMonthLength(jy, jm);
  const firstIso = jalaliToIso(jy, jm, 1);
  const lastIso = jalaliToIso(jy, jm, monthLength);

  const [y1, m1, d1] = firstIso.split('-').map(Number);
  const firstDate = new Date(y1, m1 - 1, d1, 12, 0, 0);
  const firstDayIndex = getPersianWeekDayIndex(firstDate);

  const cursorSat = new Date(firstDate);
  cursorSat.setDate(firstDate.getDate() - firstDayIndex);
  cursorSat.setHours(12, 0, 0, 0);

  const weeks = [];

  while (formatIsoDate(cursorSat) <= lastIso) {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const curDate = new Date(cursorSat);
      curDate.setDate(cursorSat.getDate() + i);
      const isoDate = formatIsoDate(curDate);
      const j = dateToJalali(curDate);

      days.push({
        isoDate,
        jy: j.jy,
        jm: j.jm,
        jd: j.jd,
        dayIndex: i,
        dayName: PERSIAN_WEEK_DAYS[i],
        isToday: isoDate === todayIso,
        isPastOrToday: isoDate <= todayIso,
        isFuture: isoDate > todayIso,
      });
    }

    weeks.push(days);
    cursorSat.setDate(cursorSat.getDate() + 7);
  }

  return weeks.map((days, idx) => {
    const first = days[0];
    const last = days[days.length - 1];
    const ordinal = PERSIAN_WEEK_ORDINALS[idx] || toPersianDigits(idx + 1);

    const m1Name = JALALI_MONTH_NAMES[first.jm - 1] || '';
    const m2Name = JALALI_MONTH_NAMES[last.jm - 1] || '';
    const d1Str = toPersianDigits(first.jd);
    const d2Str = toPersianDigits(last.jd);

    let rangeLabel;
    if (first.jy !== last.jy) {
      rangeLabel = `${d1Str} ${m1Name} ${toPersianDigits(first.jy)} تا ${d2Str} ${m2Name} ${toPersianDigits(last.jy)}`;
    } else if (first.jm !== last.jm) {
      rangeLabel = `${d1Str} ${m1Name} تا ${d2Str} ${m2Name}`;
    } else {
      rangeLabel = `${d1Str} تا ${d2Str} ${m1Name}`;
    }

    return {
      weekNumber: idx + 1,
      title: `هفته ${ordinal}`,
      rangeLabel,
      days,
      elapsedDays: days.filter((d) => d.isPastOrToday),
      isCurrentWeek: days.some((d) => d.isToday),
      isFutureWeek: days.every((d) => d.isFuture),
    };
  });
}

export function formatWeekHeader(weekDays) {
  if (!weekDays || weekDays.length === 0) return '';
  const first = weekDays[0];
  const last = weekDays[weekDays.length - 1];

  const d1 = toPersianDigits(first.jd);
  const d2 = toPersianDigits(last.jd);
  const m1 = JALALI_MONTH_NAMES[first.jm - 1] || '';
  const m2 = JALALI_MONTH_NAMES[last.jm - 1] || '';
  const y1 = toPersianDigits(first.jy);
  const y2 = toPersianDigits(last.jy);

  if (first.jy !== last.jy) {
    return `${d1} ${m1} ${y1} تا ${d2} ${m2} ${y2}`;
  }

  if (first.jm !== last.jm) {
    return `${d1} ${m1} تا ${d2} ${m2} ${y1}`;
  }

  return `${d1} تا ${d2} ${m1} ${y1}`;
}

export function formatJalaliFull(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dateObj = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const dayIdx = getPersianWeekDayIndex(new Date(y, m - 1, d));
  const j = dateToJalali(dateObj);
  const dayName = PERSIAN_WEEK_DAYS[dayIdx];
  const dayNum = toPersianDigits(j.jd);
  const monthName = JALALI_MONTH_NAMES[j.jm - 1] || '';
  const yearNum = toPersianDigits(j.jy);

  return `${dayName}، ${dayNum} ${monthName} ${yearNum}`;
}

export function formatJalaliShort(isoDate) {
  if (!isoDate) return '';
  const j = isoToJalali(isoDate);
  const monthName = JALALI_MONTH_NAMES[j.jm - 1] || '';
  return `${toPersianDigits(j.jd)} ${monthName} ${toPersianDigits(j.jy)}`;
}

export function getWeekOffsetForSaturdayIso(saturdayIso, referenceDate = new Date()) {
  const currentDays = getWeekDays(referenceDate, 0);
  const currentSatIso = currentDays[0]?.isoDate;
  if (!currentSatIso || !saturdayIso) return 0;

  const [y1, m1, d1] = currentSatIso.split('-').map(Number);
  const [y2, m2, d2] = saturdayIso.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / (7 * 86400000));
}

