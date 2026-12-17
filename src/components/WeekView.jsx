import React, { useEffect, useMemo, useState } from 'react';
import {
  formatIsoDate,
  formatJalaliShort,
  formatWeekHeader,
  getWeekDays,
  toPersianDigits,
} from '../utils/jalali.js';
import {
  formatHijriWeekHeader,
  getLunarWeekInfo,
  getWednesdayJalaliOfWeek,
} from '../services/lunarCalendar.js';
import { evaluatePercentage, BadgeIcon } from './Badges.jsx';
import { LogModal } from './LogModal.jsx';
import { WeekPickerModal } from './WeekPickerModal.jsx';
import {
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Calendar,
  Sparkles,
  RotateCcw,
  Plus,
  FileText,
  Check,
  X,
  ListChecks,
  ArrowLeft,
} from 'lucide-react';

export function WeekView({
  tasks,
  logs,
  customTasks = [],
  customLogs = [],
  settings,
  weekOffset,
  onWeekOffsetChange,
  onSaveLog,
  onDeleteLog,
  onSaveCustomLog,
  onDeleteCustomLog,
  onNavigateToTasks,
}) {
  const { scores, qualitativeBands, calendarType = 'solar' } = settings;
  const [activeCell, setActiveCell] = useState(null);
  const [isWeekPickerOpen, setIsWeekPickerOpen] = useState(false);

  const now = new Date();
  const todayIso = formatIsoDate(now);
  const weekDays = useMemo(() => getWeekDays(new Date(), weekOffset), [weekOffset]);
  const solarHeaderLabel = formatWeekHeader(weekDays);
  const weekStartIso = weekDays[0]?.isoDate || todayIso;
  const wednesdayJ = useMemo(() => getWednesdayJalaliOfWeek(weekDays), [weekDays]);

  const [lunarWeek, setLunarWeek] = useState({
    status: 'idle',
    daysMap: new Map(),
    reason: null,
  });

  useEffect(() => {
    if (calendarType !== 'lunar') {
      setLunarWeek({ status: 'idle', daysMap: new Map(), reason: null });
      return;
    }

    let cancelled = false;
    setLunarWeek((prev) => ({
      status: 'loading',
      daysMap: prev.daysMap,
      reason: null,
    }));

    getLunarWeekInfo(weekDays, {
      onBackgroundUpdate: (updated) => {
        if (!cancelled && updated.status === 'ready') {
          setLunarWeek({
            status: 'ready',
            daysMap: updated.daysMap,
            reason: null,
          });
        }
      },
    }).then((res) => {
      if (cancelled) return;
      if (res.status === 'ready') {
        setLunarWeek({
          status: 'ready',
          daysMap: res.daysMap,
          reason: null,
        });
      } else {
        setLunarWeek({
          status: 'unavailable',
          daysMap: new Map(),
          reason: res.reason || 'UNAVAILABLE',
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [calendarType, weekStartIso, weekDays]);

  const hijriWeekHeader = useMemo(() => {
    if (calendarType !== 'lunar' || lunarWeek.status !== 'ready') return null;
    return formatHijriWeekHeader(weekDays, lunarWeek.daysMap);
  }, [calendarType, lunarWeek.status, lunarWeek.daysMap, weekDays]);

  const positiveScores = scores.filter((s) => s > 0);
  const sMax = positiveScores.length > 0 ? Math.max(...positiveScores) : 1;

  const logMap = useMemo(() => {
    const map = new Map();
    logs.forEach((l) => {
      map.set(`${l.taskId}_${l.date}`, l);
    });
    return map;
  }, [logs]);

  const customLogMap = useMemo(() => {
    const map = new Map();
    customLogs.forEach((l) => {
      map.set(`${l.taskId}_${l.date}`, l);
    });
    return map;
  }, [customLogs]);

  const isCurrentWeek = weekOffset === 0;
  const elapsedDays = isCurrentWeek
    ? weekDays.filter((d) => d.isPastOrToday)
    : weekDays;

  const elapsedDayCount = Math.max(elapsedDays.length, 1);
  const taskCount = tasks.length;
  const maxPossible = taskCount > 0 ? taskCount * sMax * elapsedDayCount : 0;

  let totalScore = 0;
  elapsedDays.forEach((day) => {
    tasks.forEach((task) => {
      const entry = logMap.get(`${task.id}_${day.isoDate}`);
      if (entry) {
        totalScore += entry.score;
      }
    });
  });

  const percentage =
    maxPossible > 0 ? Math.round((totalScore / maxPossible) * 100) : 0;
  const evaluation = evaluatePercentage(percentage, qualitativeBands);

  const visibleCustomTasks = useMemo(() => {
    return customTasks.filter((task) => {
      if (isCurrentWeek) {
        return !task.endDate || todayIso <= task.endDate;
      }
      return !task.endDate || task.endDate >= weekStartIso;
    });
  }, [customTasks, isCurrentWeek, todayIso, weekStartIso]);

  const getScoreBadge = (score) => {
    const formatted =
      score > 0
        ? `+${toPersianDigits(score)}`
        : toPersianDigits(score);

    if (score > 0) {
      return (
        <span className="inline-flex items-center justify-center font-bold px-1.5 py-1 rounded-lg text-xs sm:text-sm tabular-nums bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-800">
          {formatted}
        </span>
      );
    }
    if (score === 0) {
      return (
        <span className="inline-flex items-center justify-center font-medium px-1.5 py-1 rounded-lg text-xs sm:text-sm tabular-nums bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300 border border-stone-200 dark:border-stone-700">
          {formatted}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center justify-center font-bold px-1.5 py-1 rounded-lg text-xs sm:text-sm tabular-nums bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-300/60 dark:border-rose-800">
        {formatted}
      </span>
    );
  };

  const getCustomValueBadge = (task, entry) => {
    if (task.trackingType === 'boolean') {
      if (entry.value === 'almost') {
        return (
          <span
            title="تقریبا انجام شد"
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border border-amber-300/70 dark:border-amber-700 font-black text-base leading-none"
          >
            ~
          </span>
        );
      }
      if (entry.value) {
        return (
          <span
            title="انجام شد"
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300 border border-emerald-300/60 dark:border-emerald-800"
          >
            <Check size={14} strokeWidth={2.6} />
          </span>
        );
      }
      return (
        <span
          title="انجام نشد"
          className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300 border border-rose-300/60 dark:border-rose-800"
        >
          <X size={14} strokeWidth={2.6} />
        </span>
      );
    }

    const numVal = Number(entry.value) || 0;
    return (
      <span
        className={`inline-flex items-center justify-center font-bold px-2 py-1 rounded-lg text-xs sm:text-sm tabular-nums border ${
          numVal > 0
            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-300/60 dark:border-emerald-800'
            : 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300 border-stone-200 dark:border-stone-700'
        }`}
      >
        {toPersianDigits(numVal)}
      </span>
    );
  };

  const currentModalLog = activeCell
    ? activeCell.isCustom
      ? customLogMap.get(`${activeCell.task.id}_${activeCell.day.isoDate}`) || null
      : logMap.get(`${activeCell.task.id}_${activeCell.day.isoDate}`) || null
    : null;

  const currentModalLunarDay =
    activeCell && calendarType === 'lunar'
      ? lunarWeek.daysMap.get(activeCell.day.isoDate) || null
      : null;

  const getShortTaskHeader = (fullName) => {
    return fullName.replace(/^نماز\s+/, '');
  };

  const customTaskWeeklyTotals = visibleCustomTasks.map((task) => {
    let total = 0;
    let almostTotal = 0;
    weekDays.forEach((day) => {
      if (task.endDate && day.isoDate > task.endDate) return;
      const entry = customLogMap.get(`${task.id}_${day.isoDate}`);
      if (!entry) return;
      if (task.trackingType === 'boolean') {
        if (entry.value === 'almost') {
          almostTotal += 1;
        } else if (entry.value) {
          total += 1;
        }
      } else {
        total += Number(entry.value) || 0;
      }
    });
    return { taskId: task.id, trackingType: task.trackingType, total, almostTotal };
  });

  const renderDayCellContent = (day) => {
    const lunarDay =
      calendarType === 'lunar' ? lunarWeek.daysMap.get(day.isoDate) : null;
    const hasHijri = Boolean(lunarDay && lunarDay.hijri);
    const hasEvents = Boolean(hasHijri && lunarDay.events?.length > 0);
    const dayNumber = hasHijri ? lunarDay.hijri.day : day.jd;
    const isEstimated = Boolean(hasHijri && lunarDay.hijri.estimate);

    return (
      <div className="flex items-center justify-center">
        {day.isToday && (
          <div
            className="absolute right-0 top-2 bottom-2 w-1.5 rounded-full bg-amber-500 shadow-xs"
            title="امروز"
          />
        )}

        <div className="flex flex-col items-center leading-tight">
          <span
            className={`text-[11px] sm:text-xs ${
              day.isToday
                ? 'font-bold text-amber-800 dark:text-amber-300'
                : hasHijri && lunarDay.isHoliday
                ? 'font-semibold text-rose-700 dark:text-rose-400'
                : 'text-stone-800 dark:text-stone-200'
            }`}
          >
            {day.dayName}
          </span>
          <div className="flex items-center gap-0.5 tabular-nums">
            <span className="text-[10px] text-stone-400 dark:text-stone-500">
              {toPersianDigits(dayNumber)}
            </span>
            {isEstimated && (
              <span
                title="تاریخ قمری تخمینی"
                className="text-[8px] font-bold text-amber-600 dark:text-amber-400"
              >
                ~
              </span>
            )}
            {hasEvents && (
              <span
                title={lunarDay.events.map((e) => e.titleFa).join(' • ')}
                className={`w-1 h-1 rounded-full ${
                  lunarDay.isHoliday ? 'bg-rose-500' : 'bg-amber-500'
                }`}
              />
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-4">
      {/* Week Navigation Header Bar */}
      <div className="flex items-center justify-between gap-2 p-2.5 sm:p-3 rounded-2xl bg-white dark:bg-stone-900 border border-amber-200/60 dark:border-stone-800 shadow-xs">
        <button
          type="button"
          onClick={() => onWeekOffsetChange(weekOffset - 1)}
          title="هفته قبل"
          className="h-11 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-bold bg-stone-100 hover:bg-amber-100/80 active:scale-95 text-stone-800 dark:bg-stone-800 dark:hover:bg-stone-700 dark:text-stone-200 border border-stone-200/60 dark:border-stone-700 transition-all flex items-center gap-1 shrink-0"
        >
          <ChevronRight size={17} className="text-amber-600 dark:text-amber-400" />
          <span>قبل</span>
        </button>

        <button
          type="button"
          onClick={() => setIsWeekPickerOpen(true)}
          title="انتخاب هفته از تقویم"
          className="flex flex-col items-center justify-center px-2.5 sm:px-3 py-1.5 min-h-[44px] rounded-xl bg-amber-500/10 hover:bg-amber-500/15 dark:bg-amber-500/15 dark:hover:bg-amber-500/20 border border-amber-300/40 dark:border-amber-500/30 flex-1 min-w-0 active:scale-[0.98] transition-all cursor-pointer"
        >
          <div className="flex items-center justify-center gap-1.5 w-full min-w-0">
            <Calendar size={15} className="text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-amber-950 dark:text-amber-200 truncate text-center">
              {calendarType === 'lunar'
                ? hijriWeekHeader
                  ? hijriWeekHeader.text
                  : lunarWeek.status === 'loading'
                  ? 'در حال دریافت تقویم قمری...'
                  : solarHeaderLabel
                : solarHeaderLabel}
            </span>
            <ChevronDown size={14} className="text-amber-600/80 dark:text-amber-400/80 shrink-0" />
          </div>

          {calendarType === 'lunar' && (
            <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-amber-800/80 dark:text-amber-300/80 truncate max-w-full">
              {hijriWeekHeader?.hasEstimate && (
                <span className="px-1 py-0.2 rounded bg-amber-500/20 font-bold">
                  تخمینی
                </span>
              )}
              {lunarWeek.status === 'unavailable' && (
                <span className="text-rose-600 dark:text-rose-400 font-semibold">
                  عدم دسترسی به تقویم قمری
                </span>
              )}
              {hijriWeekHeader && (
                <span className="opacity-75 truncate">{solarHeaderLabel}</span>
              )}
            </div>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            if (weekOffset < 0) {
              onWeekOffsetChange(weekOffset + 1);
            }
          }}
          disabled={weekOffset >= 0}
          title={weekOffset >= 0 ? 'هفته‌های آینده در دسترس نیست' : 'هفته بعد'}
          className={`h-11 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-1 shrink-0 border ${
            weekOffset >= 0
              ? 'opacity-35 cursor-not-allowed bg-stone-100 text-stone-400 border-stone-200 dark:bg-stone-900 dark:text-stone-600 dark:border-stone-800'
              : 'bg-stone-100 hover:bg-amber-100/80 active:scale-95 text-stone-800 dark:bg-stone-800 dark:hover:bg-stone-700 dark:text-stone-200 border-stone-200/60 dark:border-stone-700'
          }`}
        >
          <span>بعد</span>
          <ChevronLeft size={17} className="text-amber-600 dark:text-amber-400" />
        </button>
      </div>

      {!isCurrentWeek && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => onWeekOffsetChange(0)}
            className="h-10 px-4 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 active:scale-95 text-white shadow-xs transition-all flex items-center gap-1.5"
          >
            <RotateCcw size={13} />
            بازگشت به هفته جاری
          </button>
        </div>
      )}

      {/* SECTION 1: Mandatory Five Daily Prayers */}
      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-200">
            نمازهای پنج‌گانه
          </h2>
          <span className="text-[11px] text-stone-400 dark:text-stone-500">
            ثابت روزانه
          </span>
        </div>

        <div className="rounded-2xl bg-white dark:bg-stone-900 border border-amber-200/70 dark:border-stone-800 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse table-fixed">
              <thead>
                <tr className="bg-amber-50/70 dark:bg-stone-800/60 border-b border-amber-200/60 dark:border-stone-800 text-[11px] font-bold text-stone-600 dark:text-stone-300">
                  <th className="py-2.5 pr-3 pl-1 sm:px-2 w-[70px] sm:w-24 text-center">روز</th>
                  {tasks.map((task) => (
                    <th
                      key={task.id}
                      className="py-2.5 px-0.5 text-center font-bold text-stone-700 dark:text-stone-200"
                    >
                      <span className="hidden sm:inline truncate max-w-[80px]" title={task.name}>
                        {task.name}
                      </span>
                      <span className="sm:hidden text-[11px]" title={task.name}>
                        {getShortTaskHeader(task.name)}
                      </span>
                    </th>
                  ))}
                  <th className="py-2.5 px-1 text-center w-11 sm:w-14 bg-amber-100/50 dark:bg-stone-800/80 text-amber-900 dark:text-amber-300">
                    جمع
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 dark:divide-stone-800/70 text-xs">
                {weekDays.map((day) => {
                  let daySum = 0;
                  let hasAnyLog = false;
                  tasks.forEach((t) => {
                    const l = logMap.get(`${t.id}_${day.isoDate}`);
                    if (l) {
                      daySum += l.score;
                      hasAnyLog = true;
                    }
                  });

                  return (
                    <tr
                      key={day.isoDate}
                      className={`transition-colors ${
                        day.isToday
                          ? 'bg-amber-500/10 dark:bg-amber-500/15 font-semibold'
                          : 'hover:bg-amber-50/30 dark:hover:bg-stone-800/30'
                      }`}
                    >
                      <td className="py-2 pr-3.5 pl-1 text-center relative">
                        {renderDayCellContent(day)}
                      </td>

                      {tasks.map((task) => {
                        const entry = logMap.get(`${task.id}_${day.isoDate}`);

                        return (
                          <td
                            key={task.id}
                            className="py-1 px-0.5 sm:px-1 text-center align-middle"
                          >
                            <button
                              type="button"
                              onClick={() => setActiveCell({ task, day, isCustom: false })}
                              className={`group relative w-full min-h-[44px] flex items-center justify-center rounded-xl p-0.5 transition-all active:scale-90 ${
                                entry
                                  ? 'hover:scale-105'
                                  : 'hover:bg-amber-100/40 dark:hover:bg-stone-800/60 border border-dashed border-stone-200 dark:border-stone-800'
                              }`}
                            >
                              {entry ? (
                                <div className="flex items-center justify-center gap-0.5">
                                  {getScoreBadge(entry.score)}
                                  {entry.note && (
                                    <span
                                      title={entry.note}
                                      className="text-stone-400 hover:text-stone-600 dark:text-stone-500 dark:hover:text-stone-300"
                                    >
                                      <FileText size={10} />
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-stone-300 dark:text-stone-700 group-hover:text-amber-500 transition-colors">
                                  <Plus size={14} />
                                </span>
                              )}
                            </button>
                          </td>
                        );
                      })}

                      <td className="py-1 px-1 text-center align-middle bg-amber-50/30 dark:bg-stone-800/40 font-bold tabular-nums">
                        {hasAnyLog ? (
                          <span
                            className={`text-xs sm:text-sm ${
                              daySum > 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : daySum < 0
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-stone-600 dark:text-stone-400'
                            }`}
                          >
                            {daySum > 0
                              ? `+${toPersianDigits(daySum)}`
                              : toPersianDigits(daySum)}
                          </span>
                        ) : (
                          <span className="text-stone-300 dark:text-stone-700 text-xs">-</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Prayers Bottom Summary */}
        <div className="rounded-2xl bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent p-3.5 sm:p-4 border border-amber-200/80 dark:border-amber-500/20 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5">
                <Sparkles size={15} className="text-amber-600 dark:text-amber-400" />
                <h4 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100">
                  {isCurrentWeek ? 'مجموع تا امروز' : 'مجموع هفته'}
                </h4>
              </div>
              <p className="text-[10px] sm:text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                {isCurrentWeek
                  ? `${toPersianDigits(elapsedDayCount)} روز سپری‌شده`
                  : '۷ روز کامل هفته'}
              </p>
            </div>

            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white dark:bg-stone-900 border border-amber-300/60 dark:border-amber-500/30 shadow-xs">
              <BadgeIcon id={evaluation.emojiId} size={26} />
              <div>
                <div className="text-xs font-bold text-stone-900 dark:text-stone-100">
                  {evaluation.label}
                </div>
                <div className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold tabular-nums">
                  {toPersianDigits(percentage)}٪
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-600 dark:text-stone-400 text-[11px] sm:text-xs">
                امتیاز:{' '}
                <strong className="text-stone-900 dark:text-stone-100 tabular-nums">
                  {toPersianDigits(totalScore)}
                </strong>
              </span>
              <span className="text-stone-600 dark:text-stone-400 text-[11px] sm:text-xs">
                حداکثر:{' '}
                <strong className="text-stone-900 dark:text-stone-100 tabular-nums">
                  {toPersianDigits(maxPossible)}
                </strong>
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-stone-200/80 dark:bg-stone-800 overflow-hidden p-0.5">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  percentage >= 70
                    ? 'bg-emerald-500'
                    : percentage >= 40
                    ? 'bg-amber-500'
                    : 'bg-rose-500'
                }`}
                style={{
                  width: `${Math.min(Math.max(percentage, 0), 100)}%`,
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 2: Monthly/Personal Acts (اعمال ماه) */}
      <div className="pt-2 space-y-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <ListChecks size={17} className="text-amber-600 dark:text-amber-400" />
            <h2 className="text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-200">
              اعمال ماه
            </h2>
          </div>
          <button
            type="button"
            onClick={onNavigateToTasks}
            className="text-xs font-semibold text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-1 active:scale-95 transition-transform"
          >
            <span>مدیریت اعمال</span>
            <ArrowLeft size={13} />
          </button>
        </div>

        {visibleCustomTasks.length === 0 ? (
          <div className="p-6 text-center rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 shadow-xs space-y-2.5">
            <p className="text-xs sm:text-sm font-medium text-stone-600 dark:text-stone-400">
              عمل فعالی برای این هفته تعریف نشده است.
            </p>
            <button
              type="button"
              onClick={onNavigateToTasks}
              className="h-11 px-4 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 active:scale-95 text-white inline-flex items-center gap-1.5 transition-all"
            >
              <Plus size={15} />
              افزودن عمل جدید
            </button>
          </div>
        ) : (
          <div className="rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table
                className={`w-full text-right border-collapse ${
                  visibleCustomTasks.length <= 3 ? 'table-fixed' : ''
                }`}
              >
                <thead>
                  <tr className="bg-stone-50/90 dark:bg-stone-800/60 border-b border-stone-200/80 dark:border-stone-800 text-[11px] font-bold text-stone-600 dark:text-stone-300">
                    <th className="py-2.5 pr-3 pl-1 sm:px-2 w-[70px] sm:w-24 text-center">
                      روز
                    </th>
                    {visibleCustomTasks.map((task) => (
                      <th
                        key={task.id}
                        className={`py-2 px-1.5 text-center font-bold text-stone-700 dark:text-stone-200 ${
                          visibleCustomTasks.length > 3 ? 'min-w-[90px]' : ''
                        }`}
                        title={
                          task.endDate
                            ? `${task.name} (تا ${formatJalaliShort(task.endDate)})`
                            : task.name
                        }
                      >
                        <div className="flex flex-col items-center leading-tight gap-0.5">
                          <span className="truncate max-w-[110px]">{task.name}</span>
                          <span className="text-[10px] font-normal text-stone-400 dark:text-stone-500">
                            {task.trackingType === 'countable' ? 'تعدادی' : 'تیک‌زدنی'}
                          </span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800/70 text-xs">
                  {weekDays.map((day) => {
                    return (
                      <tr
                        key={day.isoDate}
                        className={`transition-colors ${
                          day.isToday
                            ? 'bg-amber-500/10 dark:bg-amber-500/15 font-semibold'
                            : 'hover:bg-stone-50/70 dark:hover:bg-stone-800/30'
                        }`}
                      >
                        <td className="py-2 pr-3.5 pl-1 text-center relative">
                          {renderDayCellContent(day)}
                        </td>

                        {visibleCustomTasks.map((task) => {
                          const isAfterEndDate = Boolean(
                            task.endDate && day.isoDate > task.endDate
                          );
                          const entry = customLogMap.get(`${task.id}_${day.isoDate}`);

                          if (isAfterEndDate) {
                            return (
                              <td
                                key={task.id}
                                className="py-1 px-1 text-center align-middle"
                              >
                                <div
                                  title="پس از تاریخ پایان عمل"
                                  className="w-full min-h-[44px] flex items-center justify-center rounded-xl text-stone-300 dark:text-stone-700 bg-stone-50/50 dark:bg-stone-900/40 select-none"
                                >
                                  —
                                </div>
                              </td>
                            );
                          }

                          return (
                            <td
                              key={task.id}
                              className="py-1 px-0.5 sm:px-1 text-center align-middle"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveCell({ task, day, isCustom: true })
                                }
                                className={`group relative w-full min-h-[44px] flex items-center justify-center rounded-xl p-0.5 transition-all active:scale-90 ${
                                  entry
                                    ? 'hover:scale-105'
                                    : 'hover:bg-amber-100/40 dark:hover:bg-stone-800/60 border border-dashed border-stone-200 dark:border-stone-800'
                                }`}
                              >
                                {entry ? (
                                  <div className="flex items-center justify-center gap-0.5">
                                    {getCustomValueBadge(task, entry)}
                                    {entry.note && (
                                      <span
                                        title={entry.note}
                                        className="text-stone-400 hover:text-stone-600 dark:text-stone-500 dark:hover:text-stone-300"
                                      >
                                        <FileText size={10} />
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-stone-300 dark:text-stone-700 group-hover:text-amber-500 transition-colors">
                                    <Plus size={14} />
                                  </span>
                                )}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-stone-50 dark:bg-stone-800/70 border-t border-stone-200/80 dark:border-stone-700 text-[11px] font-bold text-stone-700 dark:text-stone-200">
                    <td className="py-2.5 pr-3 pl-1 text-center">جمع هفته</td>
                    {customTaskWeeklyTotals.map((stat) => (
                      <td
                        key={stat.taskId}
                        className="py-2.5 px-1 text-center tabular-nums text-amber-800 dark:text-amber-300"
                      >
                        {stat.trackingType === 'boolean' ? (
                          <span>
                            {toPersianDigits(stat.total)} روز
                            {stat.almostTotal > 0 && (
                              <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 mr-1">
                                · {toPersianDigits(stat.almostTotal)}~
                              </span>
                            )}
                          </span>
                        ) : (
                          `${toPersianDigits(stat.total)} بار`
                        )}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Week Picker Calendar Modal */}
      <WeekPickerModal
        isOpen={isWeekPickerOpen}
        selectedWeekStartIso={weekStartIso}
        initialFocusJy={wednesdayJ.jy}
        initialFocusJm={wednesdayJ.jm}
        calendarType={calendarType}
        onSelectWeekOffset={onWeekOffsetChange}
        onClose={() => setIsWeekPickerOpen(false)}
      />

      {/* Log Modal (kept mounted so exit animation plays smoothly) */}
      <LogModal
        isOpen={Boolean(activeCell)}
        task={activeCell?.task || null}
        dayInfo={activeCell?.day || null}
        existingLog={currentModalLog}
        allowedScores={scores}
        calendarType={calendarType}
        lunarDayInfo={currentModalLunarDay}
        onSave={(valOrScore, note) => {
          if (!activeCell) return;
          if (activeCell.isCustom) {
            onSaveCustomLog(
              activeCell.task.id,
              activeCell.day.isoDate,
              valOrScore,
              note
            );
          } else {
            onSaveLog(
              activeCell.task.id,
              activeCell.day.isoDate,
              valOrScore,
              note
            );
          }
          setActiveCell(null);
        }}
        onDelete={() => {
          if (!activeCell) return;
          if (activeCell.isCustom) {
            onDeleteCustomLog(activeCell.task.id, activeCell.day.isoDate);
          } else {
            onDeleteLog(activeCell.task.id, activeCell.day.isoDate);
          }
          setActiveCell(null);
        }}
        onClose={() => setActiveCell(null)}
      />
    </div>
  );
}
