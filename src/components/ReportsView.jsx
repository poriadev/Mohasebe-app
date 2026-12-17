import React, { useState, useMemo } from 'react';
import {
  dateToJalali,
  getJalaliMonthLength,
  getMonthCalendarWeeks,
  isoToJalali,
  JALALI_MONTH_NAMES,
  toPersianDigits,
} from '../utils/jalali.js';
import { BadgeIcon, evaluatePercentage } from './Badges.jsx';
import {
  CalendarDays,
  Calendar,
  ChevronRight,
  ChevronLeft,
  CalendarRange,
} from 'lucide-react';

export function ReportsView({
  tasks,
  logs,
  settings,
}) {
  const { scores, qualitativeBands } = settings;
  const [subTab, setSubTab] = useState('weekly');
  const [monthOffset, setMonthOffset] = useState(0);

  const now = new Date();
  const currentJ = dateToJalali(now);

  const positiveScores = scores.filter((s) => s > 0);
  const sMax = positiveScores.length > 0 ? Math.max(...positiveScores) : 1;
  const taskCount = tasks.length;
  const maxPerDay = taskCount * sMax;

  const [selectedYear, setSelectedYear] = useState(currentJ.jy);

  const logMap = useMemo(() => {
    const map = new Map();
    logs.forEach((l) => map.set(`${l.taskId}_${l.date}`, l));
    return map;
  }, [logs]);

  const logsWithJalali = useMemo(() => {
    return logs.map((l) => {
      const j = isoToJalali(l.date);
      return { ...l, jy: j.jy, jm: j.jm, jd: j.jd };
    });
  }, [logs]);

  const availableYears = useMemo(() => {
    const yearsSet = new Set();
    yearsSet.add(currentJ.jy);
    logsWithJalali.forEach((l) => yearsSet.add(l.jy));
    return Array.from(yearsSet).sort((a, b) => b - a);
  }, [logsWithJalali, currentJ.jy]);

  // Weekly comparison within selected Jalali month (Saturday-to-Friday calendar weeks)
  const totalSelectedMonths = currentJ.jy * 12 + (currentJ.jm - 1) + monthOffset;
  const reportJy = Math.floor(totalSelectedMonths / 12);
  const reportJm = (totalSelectedMonths % 12) + 1;
  const reportMonthName = JALALI_MONTH_NAMES[reportJm - 1] || '';
  const isCurrentReportMonth = reportJy === currentJ.jy && reportJm === currentJ.jm;

  const monthWeeks = useMemo(() => {
    return getMonthCalendarWeeks(reportJy, reportJm, new Date()).map((week) => {
      let weekScore = 0;
      let hasAnyLog = false;

      week.elapsedDays.forEach((day) => {
        tasks.forEach((t) => {
          const entry = logMap.get(`${t.id}_${day.isoDate}`);
          if (entry) {
            weekScore += entry.score;
            hasAnyLog = true;
          }
        });
      });

      const weekMax = week.isFutureWeek ? 0 : maxPerDay * week.elapsedDays.length;
      const weekPct = weekMax > 0 ? Math.round((weekScore / weekMax) * 100) : 0;
      const weekEval =
        !week.isFutureWeek && hasAnyLog
          ? evaluatePercentage(weekPct, qualitativeBands)
          : null;

      return {
        ...week,
        weekScore,
        weekMax,
        weekPct,
        weekEval,
        hasAnyLog,
      };
    });
  }, [reportJy, reportJm, tasks, logMap, maxPerDay, qualitativeBands]);

  const reportMonthTotalScore = monthWeeks.reduce((sum, w) => sum + w.weekScore, 0);
  const reportMonthMaxPossible = monthWeeks.reduce((sum, w) => sum + w.weekMax, 0);
  const reportMonthPercentage =
    reportMonthMaxPossible > 0
      ? Math.round((reportMonthTotalScore / reportMonthMaxPossible) * 100)
      : 0;
  const reportMonthEvaluation = evaluatePercentage(
    reportMonthPercentage,
    qualitativeBands
  );

  // Monthly data
  const monthlyCardsData = useMemo(() => {
    const ymMap = new Map();
    ymMap.set(`${currentJ.jy}-${currentJ.jm}`, {
      jy: currentJ.jy,
      jm: currentJ.jm,
    });

    logsWithJalali.forEach((l) => {
      ymMap.set(`${l.jy}-${l.jm}`, { jy: l.jy, jm: l.jm });
    });

    const sortedYm = Array.from(ymMap.values()).sort((a, b) => {
      if (a.jy !== b.jy) return b.jy - a.jy;
      return b.jm - a.jm;
    });

    return sortedYm.map(({ jy, jm }) => {
      const isCurrentMonth = jy === currentJ.jy && jm === currentJ.jm;
      const isPastMonth =
        jy < currentJ.jy || (jy === currentJ.jy && jm < currentJ.jm);

      let elapsedDays = 0;
      if (isCurrentMonth) {
        elapsedDays = currentJ.jd;
      } else if (isPastMonth) {
        elapsedDays = getJalaliMonthLength(jy, jm);
      } else {
        elapsedDays = 0;
      }

      const monthMax = taskCount > 0 ? taskCount * sMax * elapsedDays : 0;
      const monthLogs = logsWithJalali.filter((l) => l.jy === jy && l.jm === jm);
      const totalScore = monthLogs.reduce((sum, l) => sum + l.score, 0);
      const uniqueDaysCount = new Set(monthLogs.map((l) => l.date)).size;

      const percentage =
        monthMax > 0 ? Math.round((totalScore / monthMax) * 100) : 0;
      const evaluation = evaluatePercentage(percentage, qualitativeBands);

      return {
        jy,
        jm,
        monthName: JALALI_MONTH_NAMES[jm - 1] || '',
        isCurrentMonth,
        elapsedDays,
        monthLength: getJalaliMonthLength(jy, jm),
        monthMax,
        totalScore,
        uniqueDaysCount,
        percentage,
        evaluation,
      };
    });
  }, [logsWithJalali, currentJ, taskCount, sMax, qualitativeBands]);

  // Annual data
  const annualData = useMemo(() => {
    let yearTotalScore = 0;
    let yearMaxPossible = 0;

    const monthsRows = Array.from({ length: 12 }, (_, i) => {
      const jm = i + 1;
      const isCurrentMonth =
        selectedYear === currentJ.jy && jm === currentJ.jm;
      const isPastMonth =
        selectedYear < currentJ.jy ||
        (selectedYear === currentJ.jy && jm < currentJ.jm);
      const isFutureMonth =
        selectedYear > currentJ.jy ||
        (selectedYear === currentJ.jy && jm > currentJ.jm);

      let elapsedDays = 0;
      if (isCurrentMonth) {
        elapsedDays = currentJ.jd;
      } else if (isPastMonth) {
        elapsedDays = getJalaliMonthLength(selectedYear, jm);
      } else {
        elapsedDays = 0;
      }

      const monthLogs = logsWithJalali.filter(
        (l) => l.jy === selectedYear && l.jm === jm
      );
      const mScore = monthLogs.reduce((sum, l) => sum + l.score, 0);
      const mMax = isFutureMonth ? 0 : taskCount * sMax * elapsedDays;

      if (!isFutureMonth) {
        yearTotalScore += mScore;
        yearMaxPossible += mMax;
      }

      const mPct = mMax > 0 ? Math.round((mScore / mMax) * 100) : null;
      const mEvaluation =
        mPct !== null ? evaluatePercentage(mPct, qualitativeBands) : null;

      return {
        jm,
        name: JALALI_MONTH_NAMES[jm - 1] || '',
        isCurrentMonth,
        isFutureMonth,
        totalScore: mScore,
        maxPossible: mMax,
        percentage: mPct,
        evaluation: mEvaluation,
      };
    });

    const yearPercentage =
      yearMaxPossible > 0
        ? Math.round((yearTotalScore / yearMaxPossible) * 100)
        : 0;
    const yearEvaluation = evaluatePercentage(yearPercentage, qualitativeBands);

    return {
      monthsRows,
      yearTotalScore,
      yearMaxPossible,
      yearPercentage,
      yearEvaluation,
    };
  }, [
    selectedYear,
    currentJ,
    logsWithJalali,
    taskCount,
    sMax,
    qualitativeBands,
  ]);

  const subTabIndex = subTab === 'weekly' ? 0 : subTab === 'monthly' ? 1 : 2;

  return (
    <div className="space-y-3.5 pb-4">
      {/* Subtabs with Smooth Sliding Pill */}
      <div className="relative flex items-center justify-center p-1 rounded-2xl bg-stone-100 dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 max-w-sm mx-auto">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1 bottom-1 right-1 w-[calc((100%-8px)/3)] rounded-xl bg-white dark:bg-stone-800 shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            transform: `translateX(${subTabIndex * -100}%)`,
          }}
        />

        <button
          type="button"
          onClick={() => setSubTab('weekly')}
          className={`relative z-10 flex-1 h-10 px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors active:scale-95 flex items-center justify-center gap-1 ${
            subTab === 'weekly'
              ? 'text-amber-700 dark:text-amber-300'
              : 'text-stone-500 hover:text-stone-900 dark:hover:text-stone-200'
          }`}
        >
          <CalendarDays size={15} />
          هفتگی
        </button>

        <button
          type="button"
          onClick={() => setSubTab('monthly')}
          className={`relative z-10 flex-1 h-10 px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors active:scale-95 flex items-center justify-center gap-1 ${
            subTab === 'monthly'
              ? 'text-amber-700 dark:text-amber-300'
              : 'text-stone-500 hover:text-stone-900 dark:hover:text-stone-200'
          }`}
        >
          <Calendar size={15} />
          ماهانه
        </button>

        <button
          type="button"
          onClick={() => setSubTab('annual')}
          className={`relative z-10 flex-1 h-10 px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors active:scale-95 flex items-center justify-center gap-1 ${
            subTab === 'annual'
              ? 'text-amber-700 dark:text-amber-300'
              : 'text-stone-500 hover:text-stone-900 dark:hover:text-stone-200'
          }`}
        >
          <CalendarRange size={15} />
          سالانه
        </button>
      </div>

      {/* WEEKLY REPORT (Compare Weeks of Selected Month) */}
      {subTab === 'weekly' && (
        <div key="weekly" className="space-y-3 animate-tab-enter">
          <div className="flex items-center justify-between gap-2 p-2.5 sm:p-3 rounded-2xl bg-white dark:bg-stone-900 border border-amber-200/60 dark:border-stone-800">
            <button
              type="button"
              onClick={() => setMonthOffset((prev) => prev - 1)}
              className="h-11 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-bold bg-stone-100 hover:bg-stone-200 active:scale-95 text-stone-700 dark:bg-stone-800 dark:hover:bg-stone-700 dark:text-stone-300 transition-all flex items-center gap-1 shrink-0"
            >
              <ChevronRight size={16} />
              قبل
            </button>

            <div className="flex items-center justify-center gap-1.5 min-w-0 text-center">
              <span className="text-xs sm:text-sm font-bold text-amber-900 dark:text-amber-200 truncate">
                هفته‌های {reportMonthName} {toPersianDigits(reportJy)}
              </span>
              {isCurrentReportMonth && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500 text-white shrink-0">
                  جاری
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (monthOffset < 0) setMonthOffset((prev) => prev + 1);
              }}
              disabled={monthOffset >= 0}
              className={`h-11 px-3 sm:px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center gap-1 shrink-0 ${
                monthOffset >= 0
                  ? 'opacity-35 cursor-not-allowed bg-stone-100 dark:bg-stone-800 text-stone-400'
                  : 'bg-stone-100 hover:bg-stone-200 active:scale-95 text-stone-700 dark:bg-stone-800 dark:hover:bg-stone-700 dark:text-stone-300'
              }`}
            >
              بعد
              <ChevronLeft size={16} />
            </button>
          </div>

          <div className="rounded-2xl bg-white dark:bg-stone-900 border border-amber-200/70 dark:border-stone-800 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="bg-amber-50/70 dark:bg-stone-800/60 border-b border-amber-200/60 dark:border-stone-800 font-bold text-stone-600 dark:text-stone-300 text-[11px]">
                    <th className="py-2.5 px-3">هفته</th>
                    <th className="py-2.5 px-2 text-center">مجموع</th>
                    <th className="py-2.5 px-2 text-center">حداکثر</th>
                    <th className="py-2.5 px-2 text-center">درصد</th>
                    <th className="py-2.5 px-2 text-center">ارزیابی</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {monthWeeks.map((week) => {
                    return (
                      <tr
                        key={week.weekNumber}
                        className={`transition-colors ${
                          week.isCurrentWeek
                            ? 'bg-amber-500/10 dark:bg-amber-500/15 font-semibold'
                            : week.isFutureWeek
                            ? 'opacity-40'
                            : 'hover:bg-stone-50 dark:hover:bg-stone-800/30'
                        }`}
                      >
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="flex flex-col leading-tight">
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-stone-900 dark:text-stone-100">
                                {week.title}
                              </span>
                              {week.isCurrentWeek && (
                                <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-amber-500 text-white">
                                  جاری
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-stone-400 dark:text-stone-500 mt-0.5 tabular-nums">
                              {week.rangeLabel}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-center font-bold tabular-nums">
                          {week.isFutureWeek ? (
                            <span className="text-stone-400">-</span>
                          ) : week.hasAnyLog ? (
                            <span
                              className={
                                week.weekScore > 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : week.weekScore < 0
                                  ? 'text-rose-700 dark:text-rose-400'
                                  : 'text-stone-700 dark:text-stone-300'
                              }
                            >
                              {toPersianDigits(week.weekScore)}
                            </span>
                          ) : (
                            <span className="text-stone-400">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-center text-stone-600 dark:text-stone-400 tabular-nums">
                          {week.isFutureWeek ? '-' : toPersianDigits(week.weekMax)}
                        </td>
                        <td className="py-2.5 px-2 text-center font-bold tabular-nums">
                          {week.isFutureWeek || !week.hasAnyLog ? (
                            <span className="text-stone-400">-</span>
                          ) : (
                            <span>{toPersianDigits(week.weekPct)}٪</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          {week.weekEval ? (
                            <div className="inline-flex items-center gap-1 text-xs">
                              <BadgeIcon id={week.weekEval.emojiId} size={18} />
                              <span className="text-[11px] font-medium text-stone-800 dark:text-stone-200">
                                {week.weekEval.label}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-stone-400">-</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-500/10 dark:bg-amber-500/15 border border-amber-300/50 dark:border-amber-500/30 flex items-center justify-between gap-2">
            <div className="text-xs text-stone-800 dark:text-stone-200 tabular-nums">
              مجموع {reportMonthName} {toPersianDigits(reportJy)}:{' '}
              <strong>{toPersianDigits(reportMonthTotalScore)}</strong> از{' '}
              <strong>{toPersianDigits(reportMonthMaxPossible)}</strong> ({toPersianDigits(reportMonthPercentage)}٪)
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white dark:bg-stone-900 border border-amber-200 dark:border-stone-800 shadow-2xs">
              <BadgeIcon id={reportMonthEvaluation.emojiId} size={20} />
              <span className="text-xs font-bold text-stone-900 dark:text-stone-100">
                {reportMonthEvaluation.label}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* MONTHLY REPORT */}
      {subTab === 'monthly' && (
        <div key="monthly" className="grid grid-cols-1 md:grid-cols-2 gap-3 animate-tab-enter">
          {monthlyCardsData.map((m) => (
            <div
              key={`${m.jy}-${m.jm}`}
              className={`p-3.5 rounded-2xl bg-white dark:bg-stone-900 border shadow-xs space-y-2.5 ${
                m.isCurrentMonth
                  ? 'border-amber-400/80 dark:border-amber-500/40 ring-1 ring-amber-500/20'
                  : 'border-stone-200/80 dark:border-stone-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h4 className="text-xs sm:text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-1">
                    {m.monthName} {toPersianDigits(m.jy)}
                    {m.isCurrentMonth && (
                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-md bg-amber-500 text-white">
                        جاری
                      </span>
                    )}
                  </h4>
                  <span className="text-[11px] text-stone-400">
                    ({toPersianDigits(m.elapsedDays)} روز)
                  </span>
                </div>

                <div className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 dark:bg-stone-800 border border-amber-200/60 dark:border-stone-700">
                  <BadgeIcon id={m.evaluation.emojiId} size={18} />
                  <span className="text-[11px] font-bold text-stone-800 dark:text-stone-200">
                    {m.evaluation.label}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-stone-50/70 dark:bg-stone-800/40 text-center text-xs">
                <div>
                  <div className="text-[10px] text-stone-500 dark:text-stone-400">امتیاز</div>
                  <div className="font-bold text-stone-900 dark:text-stone-100 text-xs mt-0.5">
                    {toPersianDigits(m.totalScore)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-stone-500 dark:text-stone-400">حداکثر</div>
                  <div className="font-bold text-stone-700 dark:text-stone-300 text-xs mt-0.5">
                    {toPersianDigits(m.monthMax)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-stone-500 dark:text-stone-400">روزهای ثبت</div>
                  <div className="font-bold text-amber-700 dark:text-amber-400 text-xs mt-0.5">
                    {toPersianDigits(m.uniqueDaysCount)}
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-stone-500">درصد:</span>
                  <span className="font-bold text-stone-900 dark:text-stone-100">
                    {toPersianDigits(m.percentage)}٪
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-stone-100 dark:bg-stone-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      m.percentage >= 70
                        ? 'bg-emerald-500'
                        : m.percentage >= 40
                        ? 'bg-amber-500'
                        : 'bg-rose-500'
                    }`}
                    style={{
                      width: `${Math.min(Math.max(m.percentage, 0), 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ANNUAL REPORT */}
      {subTab === 'annual' && (
        <div key="annual" className="space-y-3 animate-tab-enter">
          <div className="flex items-center justify-between p-2.5 rounded-2xl bg-white dark:bg-stone-900 border border-amber-200/60 dark:border-stone-800">
            <span className="text-xs font-semibold text-stone-600 dark:text-stone-300">
              سال:
            </span>
            <div className="flex items-center gap-1.5">
              {availableYears.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setSelectedYear(yr)}
                  className={`h-9 px-3.5 rounded-xl text-xs font-bold transition-all active:scale-95 ${
                    selectedYear === yr
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'bg-stone-100 hover:bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300'
                  }`}
                >
                  {toPersianDigits(yr)}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-stone-900 border border-amber-200/70 dark:border-stone-800 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-xs">
                <thead>
                  <tr className="bg-amber-50/70 dark:bg-stone-800/60 border-b border-amber-200/60 dark:border-stone-800 font-bold text-stone-600 dark:text-stone-300 text-[11px]">
                    <th className="py-2.5 px-3">ماه</th>
                    <th className="py-2.5 px-2 text-center">مجموع</th>
                    <th className="py-2.5 px-2 text-center">حداکثر</th>
                    <th className="py-2.5 px-2 text-center">درصد</th>
                    <th className="py-2.5 px-2 text-center">ارزیابی</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 dark:divide-stone-800">
                  {annualData.monthsRows.map((m) => (
                    <tr
                      key={m.jm}
                      className={`transition-colors ${
                        m.isCurrentMonth
                          ? 'bg-amber-500/10 dark:bg-amber-500/15 font-semibold'
                          : m.isFutureMonth
                          ? 'opacity-40'
                          : 'hover:bg-stone-50 dark:hover:bg-stone-800/30'
                      }`}
                    >
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="font-semibold text-stone-900 dark:text-stone-100">
                          {m.name}
                        </span>
                        {m.isCurrentMonth && (
                          <span className="mr-1.5 text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-amber-500 text-white">
                            جاری
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center font-bold">
                        {m.isFutureMonth ? (
                          <span className="text-stone-400">-</span>
                        ) : (
                          <span
                            className={
                              m.totalScore > 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : m.totalScore < 0
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-stone-700 dark:text-stone-300'
                            }
                          >
                            {toPersianDigits(m.totalScore)}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center text-stone-600 dark:text-stone-400">
                        {m.isFutureMonth ? '-' : toPersianDigits(m.maxPossible)}
                      </td>
                      <td className="py-2.5 px-2 text-center font-bold">
                        {m.percentage !== null ? (
                          <span>{toPersianDigits(m.percentage)}٪</span>
                        ) : (
                          <span className="text-stone-400">-</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        {m.evaluation ? (
                          <div className="inline-flex items-center gap-1 text-xs">
                            <BadgeIcon id={m.evaluation.emojiId} size={18} />
                            <span className="text-[11px] font-medium text-stone-800 dark:text-stone-200">
                              {m.evaluation.label}
                            </span>
                          </div>
                        ) : (
                          <span className="text-stone-400">-</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-amber-500/10 dark:bg-amber-500/15 border border-amber-300/60 dark:border-amber-500/30 flex items-center justify-between gap-2">
            <div className="text-xs text-stone-800 dark:text-stone-200">
              عملکرد سال {toPersianDigits(selectedYear)}:{' '}
              <strong>{toPersianDigits(annualData.yearTotalScore)}</strong> از{' '}
              <strong>{toPersianDigits(annualData.yearMaxPossible)}</strong> ({toPersianDigits(annualData.yearPercentage)}٪)
            </div>
            <div className="flex items-center gap-2 px-3 py-1 rounded-xl bg-white dark:bg-stone-900 border border-amber-200 dark:border-stone-800 shadow-xs">
              <BadgeIcon id={annualData.yearEvaluation.emojiId} size={22} />
              <span className="text-xs font-bold text-stone-900 dark:text-stone-100">
                {annualData.yearEvaluation.label}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
