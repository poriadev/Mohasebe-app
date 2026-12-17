import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  dateToJalali,
  getMonthCalendarWeeks,
  getWeekOffsetForSaturdayIso,
  JALALI_MONTH_NAMES,
  toPersianDigits,
} from '../utils/jalali.js';
import { getLunarMonth } from '../services/lunarCalendar.js';
import { registerModalBackHandler } from '../services/nativeBridge.js';
import { Calendar, ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-react';

const SHORT_WEEKDAY_LABELS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

export function WeekPickerModal({
  isOpen,
  selectedWeekStartIso,
  initialFocusJy,
  initialFocusJm,
  calendarType = 'solar',
  onSelectWeekOffset,
  onClose,
}) {
  const [shouldRender, setShouldRender] = useState(Boolean(isOpen));
  const [isClosing, setIsClosing] = useState(false);

  const now = new Date();
  const currentJ = dateToJalali(now);

  const [viewJy, setViewJy] = useState(initialFocusJy || currentJ.jy);
  const [viewJm, setViewJm] = useState(initialFocusJm || currentJ.jm);
  const [lunarMonthState, setLunarMonthState] = useState({
    status: 'idle',
    monthData: null,
  });

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      setIsClosing(false);
      setViewJy(initialFocusJy || currentJ.jy);
      setViewJm(initialFocusJm || currentJ.jm);
    } else if (shouldRender) {
      setIsClosing(true);
      const timer = setTimeout(() => {
        setShouldRender(false);
        setIsClosing(false);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [isOpen, initialFocusJy, initialFocusJm, currentJ.jy, currentJ.jm, shouldRender]);

  useEffect(() => {
    if (!shouldRender) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [shouldRender, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    return registerModalBackHandler(onClose);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!shouldRender || calendarType !== 'lunar') {
      setLunarMonthState({ status: 'idle', monthData: null });
      return;
    }

    let cancelled = false;
    setLunarMonthState((prev) => ({
      status: 'loading',
      monthData: prev.monthData,
    }));

    getLunarMonth(viewJy, viewJm, {
      onBackgroundUpdate: (freshMonth) => {
        if (!cancelled) {
          setLunarMonthState({ status: 'ready', monthData: freshMonth });
        }
      },
    }).then((res) => {
      if (cancelled) return;
      if (res.status === 'ready' && res.monthData) {
        setLunarMonthState({ status: 'ready', monthData: res.monthData });
      } else {
        setLunarMonthState({ status: 'unavailable', monthData: null });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [shouldRender, calendarType, viewJy, viewJm]);

  const weeks = useMemo(() => {
    return getMonthCalendarWeeks(viewJy, viewJm, new Date());
  }, [viewJy, viewJm]);

  const yearsOptions = useMemo(() => {
    const startYear = Math.min(currentJ.jy - 10, viewJy);
    const endYear = currentJ.jy;
    const list = [];
    for (let y = endYear; y >= startYear; y--) {
      list.push(y);
    }
    return list;
  }, [currentJ.jy, viewJy]);

  const isViewingFutureMonth =
    viewJy > currentJ.jy || (viewJy === currentJ.jy && viewJm > currentJ.jm);
  const canGoNextMonth =
    viewJy < currentJ.jy || (viewJy === currentJ.jy && viewJm < currentJ.jm);

  const handlePrevMonth = () => {
    if (viewJm === 1) {
      setViewJy((y) => y - 1);
      setViewJm(12);
    } else {
      setViewJm((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (!canGoNextMonth) return;
    if (viewJm === 12) {
      setViewJy((y) => y + 1);
      setViewJm(1);
    } else {
      setViewJm((m) => m + 1);
    }
  };

  const handleSelectWeek = (week) => {
    if (week.isFutureWeek) return;
    const satIso = week.days[0]?.isoDate;
    if (!satIso) return;
    const offset = getWeekOffsetForSaturdayIso(satIso, new Date());
    if (offset > 0) return;
    onSelectWeekOffset(offset);
    onClose();
  };

  if (!shouldRender || typeof document === 'undefined') return null;

  const daysByIso = lunarMonthState.monthData?.daysByIso || null;
  const hijriSpanLabel = lunarMonthState.monthData?.hijriSpan || '';

  return createPortal(
    <div
      onClick={onClose}
      className={`fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-stone-900/60 backdrop-blur-xs overflow-y-auto ${
        isClosing ? 'animate-modal-backdrop-out' : 'animate-modal-backdrop-in'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md my-auto rounded-3xl bg-white p-4 sm:p-5 shadow-2xl border border-amber-200/60 dark:bg-stone-900 dark:border-stone-800 ${
          isClosing ? 'animate-modal-panel-out' : 'animate-modal-panel-in'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-stone-200/70 dark:border-stone-800">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400">
              <Calendar size={18} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                انتخاب هفته از تقویم
              </h3>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                روی هر هفته کلیک کنید تا در صفحه اصلی بارگذاری شود
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 active:scale-95 transition-all"
          >
            <X size={19} />
          </button>
        </div>

        {/* Month & Year Controls */}
        <div className="mt-3.5 flex items-center justify-between gap-2 p-2 rounded-2xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200/70 dark:border-stone-700/70">
          <button
            type="button"
            onClick={handlePrevMonth}
            title="ماه قبل"
            className="w-10 h-10 rounded-xl bg-white dark:bg-stone-900 border border-stone-200/70 dark:border-stone-700 flex items-center justify-center text-stone-700 dark:text-stone-200 hover:bg-amber-50 dark:hover:bg-stone-800 active:scale-90 transition-all shrink-0"
          >
            <ChevronRight size={18} />
          </button>

          <div className="flex flex-col items-center min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <select
                value={viewJm}
                onChange={(e) => setViewJm(Number(e.target.value))}
                className="h-8 px-2 rounded-lg text-xs sm:text-sm font-bold bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:outline-hidden focus:ring-2 focus:ring-amber-500/40"
              >
                {JALALI_MONTH_NAMES.map((mName, idx) => {
                  const jm = idx + 1;
                  const disabledFuture = viewJy === currentJ.jy && jm > currentJ.jm;
                  return (
                    <option key={mName} value={jm} disabled={disabledFuture}>
                      {mName}
                    </option>
                  );
                })}
              </select>

              <select
                value={viewJy}
                onChange={(e) => {
                  const nextY = Number(e.target.value);
                  setViewJy(nextY);
                  if (nextY === currentJ.jy && viewJm > currentJ.jm) {
                    setViewJm(currentJ.jm);
                  }
                }}
                className="h-8 px-2 rounded-lg text-xs sm:text-sm font-bold tabular-nums bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-900 dark:text-stone-100 focus:outline-hidden focus:ring-2 focus:ring-amber-500/40"
              >
                {yearsOptions.map((y) => (
                  <option key={y} value={y}>
                    {toPersianDigits(y)}
                  </option>
                ))}
              </select>
            </div>

            {calendarType === 'lunar' && (
              <div className="mt-1 text-[10px] font-medium text-amber-700 dark:text-amber-300 truncate max-w-full">
                {lunarMonthState.status === 'loading' && !hijriSpanLabel
                  ? 'در حال دریافت تقویم قمری...'
                  : hijriSpanLabel
                  ? hijriSpanLabel
                  : 'عدم دسترسی به تقویم قمری'}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleNextMonth}
            disabled={!canGoNextMonth || isViewingFutureMonth}
            title="ماه بعد"
            className={`w-10 h-10 rounded-xl border flex items-center justify-center transition-all shrink-0 ${
              !canGoNextMonth || isViewingFutureMonth
                ? 'opacity-35 cursor-not-allowed bg-stone-100 dark:bg-stone-900 border-stone-200 dark:border-stone-800 text-stone-400'
                : 'bg-white dark:bg-stone-900 border-stone-200/70 dark:border-stone-700 text-stone-700 dark:text-stone-200 hover:bg-amber-50 dark:hover:bg-stone-800 active:scale-90'
            }`}
          >
            <ChevronLeft size={18} />
          </button>
        </div>

        {/* Weekday Column Headers */}
        <div className="mt-3 grid grid-cols-7 gap-1 px-2 text-center text-[11px] font-bold text-stone-400 dark:text-stone-500">
          {SHORT_WEEKDAY_LABELS.map((lbl) => (
            <div key={lbl} className="py-1">
              {lbl}
            </div>
          ))}
        </div>

        {/* Grouped Saturday-to-Friday Week Rows */}
        <div className="mt-1 space-y-2 max-h-[55vh] overflow-y-auto p-0.5">
          {weeks.map((week) => {
            const satIso = week.days[0]?.isoDate;
            const isSelectedWeek = satIso === selectedWeekStartIso;
            const isDisabled = week.isFutureWeek;

            return (
              <button
                key={satIso}
                type="button"
                disabled={isDisabled}
                onClick={() => handleSelectWeek(week)}
                className={`w-full rounded-2xl p-2 border text-right transition-all ${
                  isDisabled
                    ? 'opacity-40 cursor-not-allowed bg-stone-50 dark:bg-stone-900/50 border-stone-200/60 dark:border-stone-800'
                    : isSelectedWeek
                    ? 'bg-amber-500/15 dark:bg-amber-500/20 border-amber-500 ring-2 ring-amber-500/30 shadow-xs active:scale-[0.985]'
                    : week.isCurrentWeek
                    ? 'bg-amber-50/60 dark:bg-amber-950/20 border-amber-300/70 dark:border-amber-500/40 hover:border-amber-500 active:scale-[0.985]'
                    : 'bg-stone-50/70 dark:bg-stone-800/40 border-stone-200/80 dark:border-stone-800 hover:bg-amber-50/40 hover:border-amber-300 dark:hover:bg-stone-800 active:scale-[0.985]'
                }`}
              >
                <div className="flex items-center justify-between px-1 mb-1.5 text-[10px]">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-stone-700 dark:text-stone-200">
                      {week.title}
                    </span>
                    {week.isCurrentWeek && (
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-500 text-white font-bold text-[9px]">
                        هفته جاری
                      </span>
                    )}
                    {isSelectedWeek && !week.isCurrentWeek && (
                      <span className="px-1.5 py-0.5 rounded-md bg-amber-600/20 text-amber-800 dark:text-amber-300 font-bold text-[9px]">
                        انتخاب‌شده
                      </span>
                    )}
                  </div>
                  <span className="text-stone-500 dark:text-stone-400 tabular-nums">
                    {week.rangeLabel}
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-1">
                  {week.days.map((day) => {
                    const isOutsideMonth = day.jy !== viewJy || day.jm !== viewJm;
                    const lunarCell = daysByIso?.[day.isoDate] || null;
                    const showLunarDay =
                      calendarType === 'lunar' && lunarCell && lunarCell.hijri;

                    return (
                      <div
                        key={day.isoDate}
                        className={`h-10 rounded-xl flex flex-col items-center justify-center leading-none tabular-nums transition-colors ${
                          day.isToday
                            ? 'bg-amber-500 text-white font-extrabold shadow-xs'
                            : isOutsideMonth
                            ? 'text-stone-400/75 dark:text-stone-600'
                            : 'bg-white/80 dark:bg-stone-900/70 text-stone-800 dark:text-stone-200 font-semibold'
                        }`}
                      >
                        <span className="text-xs">
                          {showLunarDay
                            ? toPersianDigits(lunarCell.hijri.day)
                            : toPersianDigits(day.jd)}
                        </span>
                        {showLunarDay && lunarCell.hijri.estimate && (
                          <span
                            className={`text-[8px] mt-0.5 ${
                              day.isToday
                                ? 'text-amber-100'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            تخمینی
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="mt-3.5 pt-3 flex items-center justify-between border-t border-stone-200/70 dark:border-stone-800">
          <button
            type="button"
            onClick={() => {
              onSelectWeekOffset(0);
              onClose();
            }}
            className="h-10 px-3.5 rounded-xl text-xs font-bold bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 active:scale-95 transition-all flex items-center gap-1.5"
          >
            <RotateCcw size={13} />
            رفتن به هفته جاری
          </button>

          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-xl text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-700 dark:bg-stone-800 dark:hover:bg-stone-700 dark:text-stone-300 active:scale-95 transition-all"
          >
            بستن
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
