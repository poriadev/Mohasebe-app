import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  formatJalaliFull,
  persianToEnglishDigits,
  toPersianDigits,
} from '../utils/jalali.js';
import { formatHijriFull } from '../services/lunarCalendar.js';
import { registerModalBackHandler } from '../services/nativeBridge.js';
import { Trash2, Check, X, Calendar, Edit3, PlusCircle } from 'lucide-react';

export function LogModal({
  isOpen,
  task,
  dayInfo,
  existingLog,
  allowedScores,
  calendarType = 'solar',
  lunarDayInfo = null,
  onSave,
  onDelete,
  onClose,
}) {
  const [shouldRender, setShouldRender] = useState(Boolean(isOpen));
  const [isClosing, setIsClosing] = useState(false);

  const snapshotRef = useRef({
    task,
    dayInfo,
    existingLog,
    lunarDayInfo,
  });

  if (isOpen && task && dayInfo) {
    snapshotRef.current = { task, dayInfo, existingLog, lunarDayInfo };
  }

  useEffect(() => {
    if (isOpen && task && dayInfo) {
      setShouldRender(true);
      setIsClosing(false);
    } else if (shouldRender) {
      setIsClosing(true);
      const timer = setTimeout(() => {
        setShouldRender(false);
        setIsClosing(false);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [isOpen, task, dayInfo, shouldRender]);

  // Body scroll lock & Escape key while modal is visible
  useEffect(() => {
    if (!shouldRender) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [shouldRender, onClose]);

  useEffect(() => {
    if (!isOpen || !task || !dayInfo) return;
    return registerModalBackHandler(onClose);
  }, [isOpen, task, dayInfo, onClose]);

  const activeTask = isOpen && task ? task : snapshotRef.current.task;
  const activeDay = isOpen && dayInfo ? dayInfo : snapshotRef.current.dayInfo;
  const activeExistingLog =
    isOpen && task ? existingLog : snapshotRef.current.existingLog;
  const activeLunarDay =
    isOpen && task ? lunarDayInfo : snapshotRef.current.lunarDayInfo;

  const isCustom = Boolean(activeTask && !activeTask.isPrayer && activeTask.trackingType);
  const trackingType = isCustom ? activeTask.trackingType : 'score';

  const [selectedScore, setSelectedScore] = useState(null);
  const [boolValue, setBoolValue] = useState(true);
  const [countInput, setCountInput] = useState('');
  const [note, setNote] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (!isOpen || !task) return;

    if (trackingType === 'boolean') {
      if (existingLog) {
        setBoolValue(
          existingLog.value === 'almost' ? 'almost' : Boolean(existingLog.value)
        );
      } else {
        setBoolValue(true);
      }
      setNote(existingLog?.note || '');
    } else if (trackingType === 'countable') {
      setCountInput(
        existingLog !== null && existingLog !== undefined && existingLog.value !== undefined
          ? String(existingLog.value)
          : ''
      );
      setNote(existingLog?.note || '');
    } else {
      if (existingLog) {
        setSelectedScore(existingLog.score);
        setNote(existingLog.note || '');
      } else {
        const defaultPositive = allowedScores.find((s) => s > 0) ?? allowedScores[0] ?? 1;
        setSelectedScore(defaultPositive);
        setNote('');
      }
    }
    setShowDeleteConfirm(false);
  }, [isOpen, task, trackingType, existingLog, allowedScores]);

  if (!shouldRender || !activeTask || !activeDay || typeof document === 'undefined') {
    return null;
  }

  const isEditing = Boolean(activeExistingLog);

  const normalizedCountStr = persianToEnglishDigits(countInput).trim();
  const parsedCount =
    normalizedCountStr !== '' && /^\d+$/.test(normalizedCountStr)
      ? parseInt(normalizedCountStr, 10)
      : null;

  const canSave =
    trackingType === 'boolean'
      ? boolValue === true || boolValue === false || boolValue === 'almost'
      : trackingType === 'countable'
      ? parsedCount !== null && parsedCount >= 0
      : selectedScore !== null;

  const handleSave = (e) => {
    if (e) e.preventDefault();
    if (!canSave || isClosing) return;

    const cleanNote = note.trim() || undefined;
    if (trackingType === 'boolean') {
      onSave(boolValue, cleanNote);
    } else if (trackingType === 'countable') {
      onSave(parsedCount, cleanNote);
    } else {
      onSave(selectedScore, cleanNote);
    }
  };

  const handleCountChange = (e) => {
    const english = persianToEnglishDigits(e.target.value);
    const digitsOnly = english.replace(/[^0-9]/g, '');
    setCountInput(digitsOnly);
  };

  const getScoreColorClasses = (val, isSelected) => {
    if (val > 0) {
      return isSelected
        ? 'bg-emerald-600 text-white border-emerald-600 shadow-md ring-2 ring-emerald-500/40'
        : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 dark:hover:bg-emerald-900/60';
    }
    if (val === 0) {
      return isSelected
        ? 'bg-stone-700 text-white border-stone-700 shadow-md ring-2 ring-stone-500/40 dark:bg-stone-600 dark:border-stone-600'
        : 'bg-stone-100 text-stone-800 border-stone-200 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700 dark:hover:bg-stone-700';
    }
    return isSelected
      ? 'bg-rose-600 text-white border-rose-600 shadow-md ring-2 ring-rose-500/40'
      : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800 dark:hover:bg-rose-900/60';
  };

  const modalTitle =
    trackingType === 'score'
      ? isEditing
        ? 'ویرایش امتیاز'
        : 'ثبت امتیاز'
      : isEditing
      ? 'ویرایش ثبت عمل'
      : 'ثبت انجام عمل';

  const solarFull = formatJalaliFull(activeDay.isoDate);
  const hijriFormatted =
    calendarType === 'lunar' ? formatHijriFull(activeDay.isoDate, activeLunarDay) : null;

  return createPortal(
    <div
      onClick={onClose}
      className={`fixed inset-0 z-[70] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs overflow-y-auto ${
        isClosing ? 'animate-modal-backdrop-out' : 'animate-modal-backdrop-in'
      }`}
    >
      <form
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md my-auto rounded-3xl bg-white p-5 sm:p-6 shadow-2xl border border-amber-200/60 dark:bg-stone-900 dark:border-stone-800 overflow-hidden ${
          isClosing ? 'animate-modal-panel-out' : 'animate-modal-panel-in'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-stone-200/70 dark:border-stone-800">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400">
              {isEditing ? <Edit3 size={19} /> : <PlusCircle size={19} />}
            </div>
            <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
              {modalTitle}
            </h3>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 active:scale-95 transition-all"
          >
            <X size={20} />
          </button>
        </div>

        {/* Task & Date */}
        <div className="mt-4 p-3.5 rounded-2xl bg-amber-50/50 dark:bg-stone-800/50 border border-amber-100/80 dark:border-stone-800 space-y-1.5">
          <div className="flex items-baseline justify-between text-xs gap-2">
            <span className="text-stone-500 dark:text-stone-400 shrink-0">عمل:</span>
            <span className="font-bold text-stone-900 dark:text-stone-100 text-sm sm:text-base truncate">
              {activeTask.name}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs gap-2">
            <span className="text-stone-500 dark:text-stone-400 flex items-center gap-1 shrink-0">
              <Calendar size={14} className="text-amber-500" />
              تاریخ:
            </span>
            <div className="flex flex-col items-end text-left">
              {calendarType === 'lunar' ? (
                hijriFormatted ? (
                  <>
                    <div className="flex items-center gap-1.5 font-semibold text-stone-800 dark:text-stone-200">
                      <span>{hijriFormatted.text}</span>
                      {hijriFormatted.isEstimate && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-400/40">
                          تخمینی
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-stone-400 dark:text-stone-500 mt-0.5">
                      شمسی: {solarFull}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                      تاریخ قمری در دسترس نیست
                    </span>
                    <span className="text-[10px] text-stone-500 dark:text-stone-400">
                      {solarFull}
                    </span>
                  </>
                )
              ) : (
                <span className="font-semibold text-stone-700 dark:text-stone-300">
                  {solarFull}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Mode 1: Prayer Score Buttons */}
        {trackingType === 'score' && (
          <div className="mt-4">
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-2">
              انتخاب امتیاز:
            </label>
            <div className="grid grid-cols-5 gap-2 sm:gap-2.5">
              {allowedScores.map((scoreVal) => {
                const isSelected = selectedScore === scoreVal;
                const displayVal =
                  scoreVal > 0
                    ? `+${toPersianDigits(scoreVal)}`
                    : toPersianDigits(scoreVal);

                return (
                  <button
                    key={scoreVal}
                    type="button"
                    onClick={() => setSelectedScore(scoreVal)}
                    className={`min-h-[50px] py-3 px-1 rounded-2xl text-center font-extrabold text-base sm:text-lg border transition-all active:scale-90 tabular-nums ${getScoreColorClasses(
                      scoreVal,
                      isSelected
                    )}`}
                  >
                    {displayVal}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Mode 2: Boolean Checkable Task (3 options: انجام شد / تقریبا انجام شد / انجام نشد) */}
        {trackingType === 'boolean' && (
          <div className="mt-4">
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-2">
              وضعیت انجام:
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setBoolValue(true)}
                className={`min-h-[56px] py-2.5 px-2 rounded-2xl border font-bold text-xs sm:text-sm flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-all active:scale-95 ${
                  boolValue === true
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-md ring-2 ring-emerald-500/40'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 dark:hover:bg-emerald-900/60'
                }`}
              >
                <Check size={17} strokeWidth={2.5} />
                <span>انجام شد</span>
              </button>

              <button
                type="button"
                onClick={() => setBoolValue('almost')}
                className={`min-h-[56px] py-2.5 px-2 rounded-2xl border font-bold text-xs sm:text-sm flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-all active:scale-95 ${
                  boolValue === 'almost'
                    ? 'bg-amber-500 text-white border-amber-500 shadow-md ring-2 ring-amber-500/40'
                    : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800 dark:hover:bg-amber-900/60'
                }`}
              >
                <span className="text-base font-black leading-none">~</span>
                <span className="text-center leading-tight">تقریبا انجام شد</span>
              </button>

              <button
                type="button"
                onClick={() => setBoolValue(false)}
                className={`min-h-[56px] py-2.5 px-2 rounded-2xl border font-bold text-xs sm:text-sm flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 transition-all active:scale-95 ${
                  boolValue === false
                    ? 'bg-rose-600 text-white border-rose-600 shadow-md ring-2 ring-rose-500/40'
                    : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800 dark:hover:bg-rose-900/60'
                }`}
              >
                <X size={17} strokeWidth={2.5} />
                <span>انجام نشد</span>
              </button>
            </div>
          </div>
        )}

        {/* Mode 3: Countable Typed Input */}
        {trackingType === 'countable' && (
          <div className="mt-4">
            <label
              htmlFor="custom-count-input"
              className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-2"
            >
              تعداد دفعات انجام:
            </label>
            <input
              id="custom-count-input"
              type="text"
              inputMode="numeric"
              dir="ltr"
              autoFocus
              value={countInput}
              onChange={handleCountChange}
              placeholder="مثلاً ۳"
              className="w-full h-14 px-4 text-center text-xl font-extrabold tabular-nums rounded-2xl border border-amber-300/80 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100 placeholder:text-stone-400 placeholder:text-sm placeholder:font-normal focus:outline-hidden focus:ring-2 focus:ring-amber-500/40"
            />
            <p className="mt-1.5 text-[11px] text-stone-500 dark:text-stone-400">
              تعداد دلخواه (۰ یا بیشتر) را تایپ کنید.
              {parsedCount !== null && (
                <span className="mr-1.5 font-bold text-amber-700 dark:text-amber-400">
                  ({toPersianDigits(parsedCount)} بار)
                </span>
              )}
            </p>
          </div>
        )}

        {/* Note */}
        <div className="mt-4">
          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
            یادداشت:
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="توضیح اختیاری..."
            rows={2}
            className="w-full text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 p-2.5 text-stone-800 dark:text-stone-200 placeholder:text-stone-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/40 resize-none"
          />
        </div>

        {/* Delete Confirm */}
        {showDeleteConfirm && (
          <div className="mt-3.5 p-3 rounded-2xl bg-rose-50 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200 flex items-center justify-between">
            <span className="font-medium">آیا این ثبت حذف شود؟</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onDelete();
                }}
                className="h-9 px-3.5 rounded-xl bg-rose-600 text-white font-bold hover:bg-rose-700 active:scale-95 transition-all"
              >
                بله، حذف
              </button>
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="h-9 px-3 rounded-xl bg-stone-200 dark:bg-stone-800 text-stone-800 dark:text-stone-200 active:scale-95 transition-all"
              >
                خیر
              </button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="mt-5 pt-3 flex items-center justify-between border-t border-stone-200/70 dark:border-stone-800">
          <div>
            {isEditing && !showDeleteConfirm && (
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(true)}
                className="h-11 px-3 text-xs font-bold rounded-xl text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 active:scale-95 transition-all flex items-center gap-1.5"
              >
                <Trash2 size={16} />
                حذف ثبت
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-11 px-4 text-xs sm:text-sm font-bold rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 dark:bg-stone-800 dark:hover:bg-stone-700 dark:text-stone-300 active:scale-95 transition-all"
            >
              انصراف
            </button>
            <button
              type="submit"
              disabled={!canSave}
              className="h-11 px-5 text-xs sm:text-sm font-bold rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white shadow-xs active:scale-95 transition-all flex items-center gap-1.5"
            >
              <Check size={16} />
              ذخیره
            </button>
          </div>
        </div>
      </form>
    </div>,
    document.body
  );
}
