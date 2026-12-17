import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  ListTodo,
  Archive,
  Calendar,
  CheckSquare,
  Hash,
  GripVertical,
} from 'lucide-react';
import {
  dateToJalali,
  formatIsoDate,
  formatJalaliShort,
  getJalaliMonthLength,
  getWeekDays,
  isoToJalali,
  JALALI_MONTH_NAMES,
  jalaliToIso,
  toPersianDigits,
} from '../utils/jalali.js';
import {
  approxHijriToIso,
  approxIsoToHijri,
  findHijriMonthMapping,
  formatHijriShort,
  getLunarDayInfo,
  HIJRI_MONTH_NAMES,
} from '../services/lunarCalendar.js';
import { isCustomTaskArchived } from '../services/storage.js';

function useHijriMonthMapping(hy, hm, enabled) {
  const [mapping, setMapping] = useState({
    status: 'idle',
    source: 'api',
    monthLength: 30,
    dayToIso: new Map(),
    hasEstimate: false,
  });

  useEffect(() => {
    if (!enabled || !hy || !hm) return;
    let cancelled = false;

    setMapping((prev) => ({ ...prev, status: 'loading' }));
    findHijriMonthMapping(hy, hm).then((res) => {
      if (cancelled) return;
      setMapping(res);
    });

    return () => {
      cancelled = true;
    };
  }, [hy, hm, enabled]);

  return mapping;
}

function resolveHijriToIso(hy, hm, hd, mapping) {
  const clampedDay = Math.min(Math.max(1, hd), mapping?.monthLength || 30);
  const exact = mapping?.dayToIso?.get(clampedDay);
  if (exact?.isoDate) {
    return {
      isoDate: exact.isoDate,
      estimate: Boolean(exact.estimate),
      source: mapping.source || 'api',
    };
  }
  return {
    isoDate: approxHijriToIso(hy, hm, clampedDay),
    estimate: true,
    source: 'approx',
  };
}

function JalaliDateSelector({ value, onChange }) {
  const maxDay = getJalaliMonthLength(value.jy, value.jm);
  const currentJ = dateToJalali(new Date());
  const years = Array.from({ length: 6 }, (_, i) => currentJ.jy + i);

  const handleYearChange = (jy) => {
    const clampedDay = Math.min(value.jd, getJalaliMonthLength(jy, value.jm));
    onChange({ jy, jm: value.jm, jd: clampedDay });
  };

  const handleMonthChange = (jm) => {
    const clampedDay = Math.min(value.jd, getJalaliMonthLength(value.jy, jm));
    onChange({ jy: value.jy, jm, jd: clampedDay });
  };

  const handleDayChange = (jd) => {
    onChange({ ...value, jd });
  };

  return (
    <div className="grid grid-cols-3 gap-2">
      <div>
        <label className="block text-[10px] font-semibold text-stone-500 dark:text-stone-400 mb-1">
          روز
        </label>
        <select
          value={Math.min(value.jd, maxDay)}
          onChange={(e) => handleDayChange(Number(e.target.value))}
          className="w-full h-10 px-2 text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 text-stone-900 dark:text-stone-100 focus:outline-hidden focus:ring-2 focus:ring-amber-500/40"
        >
          {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>
              {toPersianDigits(d)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[10px] font-semibold text-stone-500 dark:text-stone-400 mb-1">
          ماه
        </label>
        <select
          value={value.jm}
          onChange={(e) => handleMonthChange(Number(e.target.value))}
          className="w-full h-10 px-2 text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 text-stone-900 dark:text-stone-100 focus:outline-hidden focus:ring-2 focus:ring-amber-500/40"
        >
          {JALALI_MONTH_NAMES.map((mName, idx) => (
            <option key={mName} value={idx + 1}>
              {mName}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[10px] font-semibold text-stone-500 dark:text-stone-400 mb-1">
          سال
        </label>
        <select
          value={value.jy}
          onChange={(e) => handleYearChange(Number(e.target.value))}
          className="w-full h-10 px-2 text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 text-stone-900 dark:text-stone-100 focus:outline-hidden focus:ring-2 focus:ring-amber-500/40"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {toPersianDigits(y)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

function HijriDateSelector({ value, monthMapping, baseYear, onChange }) {
  const maxDay = monthMapping?.monthLength || 30;
  const startYear = Math.min(baseYear, value.hy);
  const years = Array.from({ length: 6 }, (_, i) => startYear + i);

  const handleYearChange = (hy) => {
    const clampedDay = Math.min(value.hd, maxDay);
    onChange({ hy, hm: value.hm, hd: clampedDay });
  };

  const handleMonthChange = (hm) => {
    const clampedDay = Math.min(value.hd, maxDay);
    onChange({ hy: value.hy, hm, hd: clampedDay });
  };

  const handleDayChange = (hd) => {
    onChange({ ...value, hd });
  };

  return (
    <div className="grid grid-cols-3 gap-2">
      <div>
        <label className="block text-[10px] font-semibold text-stone-500 dark:text-stone-400 mb-1">
          روز (قمری)
        </label>
        <select
          value={Math.min(value.hd, maxDay)}
          onChange={(e) => handleDayChange(Number(e.target.value))}
          className="w-full h-10 px-2 text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 text-stone-900 dark:text-stone-100 focus:outline-hidden focus:ring-2 focus:ring-amber-500/40"
        >
          {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>
              {toPersianDigits(d)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[10px] font-semibold text-stone-500 dark:text-stone-400 mb-1">
          ماه (قمری)
        </label>
        <select
          value={value.hm}
          onChange={(e) => handleMonthChange(Number(e.target.value))}
          className="w-full h-10 px-2 text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 text-stone-900 dark:text-stone-100 focus:outline-hidden focus:ring-2 focus:ring-amber-500/40"
        >
          {HIJRI_MONTH_NAMES.map((mName, idx) => (
            <option key={mName} value={idx + 1}>
              {mName}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-[10px] font-semibold text-stone-500 dark:text-stone-400 mb-1">
          سال (قمری)
        </label>
        <select
          value={value.hy}
          onChange={(e) => handleYearChange(Number(e.target.value))}
          className="w-full h-10 px-2 text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-950 text-stone-900 dark:text-stone-100 focus:outline-hidden focus:ring-2 focus:ring-amber-500/40"
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {toPersianDigits(y)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export function TasksView({
  customTasks = [],
  calendarType = 'solar',
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  onReorderTasks,
}) {
  const isLunar = calendarType === 'lunar';
  const now = new Date();
  const todayIso = formatIsoDate(now);
  const currentJ = dateToJalali(now);
  const weekDays = useMemo(() => getWeekDays(new Date(), 0), []);
  const endOfWeekDay = weekDays[weekDays.length - 1];
  const endOfMonthJ = {
    jy: currentJ.jy,
    jm: currentJ.jm,
    jd: getJalaliMonthLength(currentJ.jy, currentJ.jm),
  };

  // Initial approximate Hijri date (updated promptly from persian-calendar.com)
  const approxTodayH = approxIsoToHijri(todayIso);
  const approxWeekEndH = approxIsoToHijri(endOfWeekDay.isoDate);

  const [todayHijri, setTodayHijri] = useState(approxTodayH);
  const [weekEndHijri, setWeekEndHijri] = useState(approxWeekEndH);
  const [lunarTaskEndLabels, setLunarTaskEndLabels] = useState(new Map());

  const [newTaskName, setNewTaskName] = useState('');
  const [trackingType, setTrackingType] = useState('boolean');
  const [hasEndDate, setHasEndDate] = useState(false);
  const [endDateJ, setEndDateJ] = useState(endOfMonthJ);
  const [endDateH, setEndDateH] = useState({
    hy: approxTodayH.hy,
    hm: approxTodayH.hm,
    hd: 29,
  });

  const [editingTaskId, setEditingTaskId] = useState(null);
  const [editingName, setEditingName] = useState('');
  const [editingHasEndDate, setEditingHasEndDate] = useState(false);
  const [editingEndDateJ, setEditingEndDateJ] = useState(endOfMonthJ);
  const [editingEndDateH, setEditingEndDateH] = useState({
    hy: approxTodayH.hy,
    hm: approxTodayH.hm,
    hd: 29,
  });
  const [deletingTaskId, setDeletingTaskId] = useState(null);

  // Resolve today & week-end Hijri dates from official API/cache when lunar mode is active
  useEffect(() => {
    if (!isLunar) return;
    let cancelled = false;

    getLunarDayInfo(todayIso).then((res) => {
      if (cancelled) return;
      if (res.status === 'ready' && res.dayInfo?.hijri) {
        const h = res.dayInfo.hijri;
        const nextTodayH = { hy: h.year, hm: h.month, hd: h.day };
        setTodayHijri(nextTodayH);
        findHijriMonthMapping(h.year, h.month).then((mapRes) => {
          if (cancelled) return;
          setEndDateH((prev) => {
            if (prev.hy === approxTodayH.hy && prev.hm === approxTodayH.hm) {
              return { hy: h.year, hm: h.month, hd: mapRes.monthLength };
            }
            return prev;
          });
        });
      }
    });

    getLunarDayInfo(endOfWeekDay.isoDate).then((res) => {
      if (cancelled) return;
      if (res.status === 'ready' && res.dayInfo?.hijri) {
        const h = res.dayInfo.hijri;
        setWeekEndHijri({ hy: h.year, hm: h.month, hd: h.day });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isLunar, todayIso, endOfWeekDay.isoDate]);

  // Resolve lunar labels for all customTasks that have an endDate
  useEffect(() => {
    if (!isLunar) {
      setLunarTaskEndLabels(new Map());
      return;
    }

    const uniqueEndDates = Array.from(
      new Set(customTasks.map((t) => t.endDate).filter(Boolean))
    );
    if (uniqueEndDates.length === 0) {
      setLunarTaskEndLabels(new Map());
      return;
    }

    let cancelled = false;
    Promise.all(
      uniqueEndDates.map(async (iso) => {
        const res = await getLunarDayInfo(iso);
        if (res.status === 'ready' && res.dayInfo?.hijri) {
          const formatted = formatHijriShort(res.dayInfo);
          const h = res.dayInfo.hijri;
          return [
            iso,
            {
              text: formatted.text,
              isEstimate: formatted.isEstimate,
              parts: { hy: h.year, hm: h.month, hd: h.day },
            },
          ];
        }
        const approx = approxIsoToHijri(iso);
        return [
          iso,
          {
            text: `${toPersianDigits(approx.hd)} ${HIJRI_MONTH_NAMES[approx.hm - 1] || ''} ${toPersianDigits(approx.hy)}`,
            isEstimate: true,
            parts: approx,
          },
        ];
      })
    ).then((entries) => {
      if (!cancelled) {
        setLunarTaskEndLabels(new Map(entries));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isLunar, customTasks]);

  const addHijriMonthMap = useHijriMonthMapping(
    endDateH.hy,
    endDateH.hm,
    isLunar && hasEndDate
  );

  const editHijriMonthMap = useHijriMonthMapping(
    editingEndDateH.hy,
    editingEndDateH.hm,
    isLunar && Boolean(editingTaskId) && editingHasEndDate
  );

  // Clamp selected Hijri day when resolved month length is 29
  useEffect(() => {
    if (isLunar && hasEndDate && endDateH.hd > addHijriMonthMap.monthLength) {
      setEndDateH((prev) => ({ ...prev, hd: addHijriMonthMap.monthLength }));
    }
  }, [isLunar, hasEndDate, endDateH.hd, addHijriMonthMap.monthLength]);

  useEffect(() => {
    if (
      isLunar &&
      editingTaskId &&
      editingHasEndDate &&
      editingEndDateH.hd > editHijriMonthMap.monthLength
    ) {
      setEditingEndDateH((prev) => ({
        ...prev,
        hd: editHijriMonthMap.monthLength,
      }));
    }
  }, [isLunar, editingTaskId, editingHasEndDate, editingEndDateH.hd, editHijriMonthMap.monthLength]);

  const activeTasks = customTasks.filter((t) => !isCustomTaskArchived(t, todayIso));
  const archivedTasks = customTasks.filter((t) => isCustomTaskArchived(t, todayIso));

  // Press-and-hold Drag & Drop state for active tasks
  const [dragState, setDragState] = useState(null);
  const dragStateRef = useRef(null);
  const rowRefs = useRef(new Map());
  const rowMetricsRef = useRef([]);
  const pendingHoldRef = useRef(null);
  const activeTasksRef = useRef(activeTasks);
  activeTasksRef.current = activeTasks;
  const onReorderRef = useRef(onReorderTasks);
  onReorderRef.current = onReorderTasks;

  const setDragStateSynced = (next) => {
    dragStateRef.current = next;
    setDragState(next);
  };

  const cancelPendingHold = () => {
    if (pendingHoldRef.current) {
      clearTimeout(pendingHoldRef.current.timer);
      pendingHoldRef.current = null;
    }
  };

  const beginDrag = (taskId, startIndex, clientY) => {
    const metrics = activeTasksRef.current.map((t) => {
      const el = rowRefs.current.get(t.id);
      if (!el) return { id: t.id, top: 0, height: 64, mid: 32 };
      const rect = el.getBoundingClientRect();
      return {
        id: t.id,
        top: rect.top,
        height: rect.height,
        mid: rect.top + rect.height / 2,
      };
    });
    rowMetricsRef.current = metrics;

    try {
      navigator.vibrate?.(15);
    } catch {
      // ignore
    }

    setDragStateSynced({
      taskId,
      startIndex,
      currentIndex: startIndex,
      startY: clientY,
      deltaY: 0,
      itemHeight: metrics[startIndex]?.height || 64,
    });
  };

  useEffect(() => {
    const handlePointerMove = (e) => {
      if (pendingHoldRef.current && !dragStateRef.current) {
        const dist = Math.hypot(
          e.clientX - pendingHoldRef.current.startX,
          e.clientY - pendingHoldRef.current.startY
        );
        if (dist > 8) {
          cancelPendingHold();
        }
        return;
      }

      const activeDrag = dragStateRef.current;
      if (!activeDrag) return;

      const deltaY = e.clientY - activeDrag.startY;
      const metrics = rowMetricsRef.current;
      const originMetric = metrics[activeDrag.startIndex];
      if (!originMetric) return;

      const draggedMid = originMetric.mid + deltaY;
      let nextIndex = activeDrag.startIndex;

      if (deltaY > 0) {
        for (let i = activeDrag.startIndex + 1; i < metrics.length; i++) {
          if (draggedMid > metrics[i].mid) {
            nextIndex = i;
          }
        }
      } else if (deltaY < 0) {
        for (let i = activeDrag.startIndex - 1; i >= 0; i--) {
          if (draggedMid < metrics[i].mid) {
            nextIndex = i;
          }
        }
      }

      setDragStateSynced({
        ...activeDrag,
        deltaY,
        currentIndex: nextIndex,
      });
    };

    const handlePointerEnd = () => {
      cancelPendingHold();
      const activeDrag = dragStateRef.current;
      if (!activeDrag) return;

      if (
        activeDrag.currentIndex !== activeDrag.startIndex &&
        typeof onReorderRef.current === 'function'
      ) {
        const ids = activeTasksRef.current.map((t) => t.id);
        const [movedId] = ids.splice(activeDrag.startIndex, 1);
        ids.splice(activeDrag.currentIndex, 0, movedId);
        onReorderRef.current(ids);
      }

      setDragStateSynced(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);

    return () => {
      cancelPendingHold();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
    };
  }, []);

  useEffect(() => {
    if (!dragState) return;
    const preventTouchScroll = (e) => {
      e.preventDefault();
    };
    window.addEventListener('touchmove', preventTouchScroll, { passive: false });
    return () => {
      window.removeEventListener('touchmove', preventTouchScroll);
    };
  }, [Boolean(dragState)]);

  const handleRowPointerDown = (e, task, idx, immediate = false) => {
    if (activeTasks.length < 2) return;
    if (editingTaskId === task.id || deletingTaskId === task.id) return;
    if (!immediate && e.target.closest('button, input, select, textarea')) return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;

    cancelPendingHold();
    const startX = e.clientX;
    const startY = e.clientY;
    const delay = immediate ? 60 : 210;

    pendingHoldRef.current = {
      startX,
      startY,
      timer: setTimeout(() => {
        pendingHoldRef.current = null;
        beginDrag(task.id, idx, startY);
      }, delay),
    };
  };

  const resolvedAddHijri = useMemo(() => {
    if (!isLunar || !hasEndDate) return null;
    return resolveHijriToIso(
      endDateH.hy,
      endDateH.hm,
      endDateH.hd,
      addHijriMonthMap
    );
  }, [isLunar, hasEndDate, endDateH, addHijriMonthMap]);

  const resolvedEditHijri = useMemo(() => {
    if (!isLunar || !editingTaskId || !editingHasEndDate) return null;
    return resolveHijriToIso(
      editingEndDateH.hy,
      editingEndDateH.hm,
      editingEndDateH.hd,
      editHijriMonthMap
    );
  }, [isLunar, editingTaskId, editingHasEndDate, editingEndDateH, editHijriMonthMap]);

  const handleAdd = (e) => {
    e.preventDefault();
    if (!newTaskName.trim()) return;

    const computedEndDate = hasEndDate
      ? isLunar
        ? resolvedAddHijri?.isoDate ||
          approxHijriToIso(endDateH.hy, endDateH.hm, endDateH.hd)
        : jalaliToIso(endDateJ.jy, endDateJ.jm, endDateJ.jd)
      : null;

    onAddTask({
      name: newTaskName.trim(),
      trackingType,
      endDate: computedEndDate,
    });

    setNewTaskName('');
    setTrackingType('boolean');
    setHasEndDate(false);
    setEndDateJ(endOfMonthJ);
  };

  const startEdit = (task) => {
    setEditingTaskId(task.id);
    setEditingName(task.name);
    if (task.endDate) {
      setEditingHasEndDate(true);
      setEditingEndDateJ(isoToJalali(task.endDate));
      const cachedLunar = lunarTaskEndLabels.get(task.endDate);
      if (cachedLunar?.parts) {
        setEditingEndDateH(cachedLunar.parts);
      } else {
        setEditingEndDateH(approxIsoToHijri(task.endDate));
      }
    } else {
      setEditingHasEndDate(false);
      setEditingEndDateJ(endOfMonthJ);
      setEditingEndDateH({ hy: todayHijri.hy, hm: todayHijri.hm, hd: 29 });
    }
    setDeletingTaskId(null);
  };

  const saveEdit = (id) => {
    if (!editingName.trim()) return;
    const computedEndDate = editingHasEndDate
      ? isLunar
        ? resolvedEditHijri?.isoDate ||
          approxHijriToIso(
            editingEndDateH.hy,
            editingEndDateH.hm,
            editingEndDateH.hd
          )
        : jalaliToIso(editingEndDateJ.jy, editingEndDateJ.jm, editingEndDateJ.jd)
      : null;
    onUpdateTask(id, {
      name: editingName.trim(),
      endDate: computedEndDate,
    });
    setEditingTaskId(null);
  };

  const handleQuickEndOfHijriMonth = async () => {
    const mapRes = await findHijriMonthMapping(todayHijri.hy, todayHijri.hm);
    setEndDateH({
      hy: todayHijri.hy,
      hm: todayHijri.hm,
      hd: mapRes.monthLength,
    });
  };

  const previewEndIso = hasEndDate
    ? isLunar
      ? resolvedAddHijri?.isoDate ||
        approxHijriToIso(endDateH.hy, endDateH.hm, endDateH.hd)
      : jalaliToIso(endDateJ.jy, endDateJ.jm, endDateJ.jd)
    : null;

  const previewHijriLabel = `${toPersianDigits(
    Math.min(endDateH.hd, addHijriMonthMap.monthLength || 30)
  )} ${HIJRI_MONTH_NAMES[endDateH.hm - 1] || ''} ${toPersianDigits(endDateH.hy)}`;

  const formatTaskEndDateBadge = (endDateIso, isArchived) => {
    if (!endDateIso) return 'دائمی';
    if (isLunar) {
      const info = lunarTaskEndLabels.get(endDateIso);
      const label = info
        ? info.text
        : (() => {
            const a = approxIsoToHijri(endDateIso);
            return `${toPersianDigits(a.hd)} ${HIJRI_MONTH_NAMES[a.hm - 1] || ''} ${toPersianDigits(a.hy)}`;
          })();
      const suffix = info?.isEstimate ? ' (تخمینی)' : '';
      return isArchived
        ? `پایان‌یافته در ${label}${suffix}`
        : `فعال تا ${label}${suffix}`;
    }
    return isArchived
      ? `پایان‌یافته در ${formatJalaliShort(endDateIso)}`
      : `فعال تا ${formatJalaliShort(endDateIso)}`;
  };

  const getRowDragStyle = (idx, isArchived) => {
    if (isArchived || !dragState) return undefined;
    if (idx === dragState.startIndex) {
      return {
        transform: `translateY(${dragState.deltaY}px) scale(1.015)`,
        zIndex: 30,
        position: 'relative',
      };
    }

    let shiftY = 0;
    if (
      dragState.startIndex < dragState.currentIndex &&
      idx > dragState.startIndex &&
      idx <= dragState.currentIndex
    ) {
      shiftY = -dragState.itemHeight;
    } else if (
      dragState.startIndex > dragState.currentIndex &&
      idx >= dragState.currentIndex &&
      idx < dragState.startIndex
    ) {
      shiftY = dragState.itemHeight;
    }

    return {
      transform: `translateY(${shiftY}px)`,
      transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
    };
  };

  const renderTaskRow = (task, idx, isArchived) => {
    const isEditing = editingTaskId === task.id;
    const isDeleting = deletingTaskId === task.id;
    const isBeingDragged = !isArchived && dragState?.taskId === task.id;
    const canReorder = !isArchived && activeTasks.length > 1 && !isEditing && !isDeleting;

    return (
      <div
        key={task.id}
        ref={(el) => {
          if (!isArchived) {
            if (el) rowRefs.current.set(task.id, el);
            else rowRefs.current.delete(task.id);
          }
        }}
        onPointerDown={
          canReorder ? (e) => handleRowPointerDown(e, task, idx, false) : undefined
        }
        style={getRowDragStyle(idx, isArchived)}
        className={`p-3.5 transition-colors select-none ${
          isBeingDragged
            ? 'bg-amber-50 dark:bg-stone-800 shadow-xl ring-2 ring-amber-500/60 rounded-2xl'
            : isArchived
            ? 'bg-stone-50/60 dark:bg-stone-900/50'
            : 'hover:bg-amber-50/20 dark:hover:bg-stone-800/30'
        }`}
      >
        {isEditing ? (
          <div className="space-y-3">
            <input
              type="text"
              value={editingName}
              onChange={(e) => setEditingName(e.target.value)}
              placeholder="عنوان عمل..."
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-amber-400 bg-white dark:bg-stone-950 text-stone-900 dark:text-stone-100 focus:outline-hidden"
              autoFocus
            />

            <div className="space-y-2">
              <div className="relative grid grid-cols-2 p-1 rounded-xl bg-stone-100 dark:bg-stone-800/80 border border-stone-200/70 dark:border-stone-700/60">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1 bottom-1 right-1 w-[calc(50%-4px)] rounded-lg bg-white dark:bg-stone-900 shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    transform: `translateX(${editingHasEndDate ? -100 : 0}%)`,
                  }}
                />
                <button
                  type="button"
                  onClick={() => setEditingHasEndDate(false)}
                  className={`relative z-10 h-10 px-2 rounded-lg text-xs font-bold transition-colors ${
                    !editingHasEndDate
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                >
                  دائمی (بدون تاریخ پایان)
                </button>
                <button
                  type="button"
                  onClick={() => setEditingHasEndDate(true)}
                  className={`relative z-10 h-10 px-2 rounded-lg text-xs font-bold transition-colors ${
                    editingHasEndDate
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                >
                  تاریخ پایان مشخص
                </button>
              </div>

              {editingHasEndDate &&
                (isLunar ? (
                  <HijriDateSelector
                    value={editingEndDateH}
                    monthMapping={editHijriMonthMap}
                    baseYear={todayHijri.hy}
                    onChange={setEditingEndDateH}
                  />
                ) : (
                  <JalaliDateSelector
                    value={editingEndDateJ}
                    onChange={setEditingEndDateJ}
                  />
                ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingTaskId(null)}
                className="h-10 px-3 rounded-xl text-xs font-bold text-stone-600 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 active:scale-95 transition-all flex items-center gap-1"
              >
                <X size={15} />
                انصراف
              </button>
              <button
                type="button"
                onClick={() => saveEdit(task.id)}
                disabled={!editingName.trim()}
                className="h-10 px-4 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white active:scale-95 transition-all flex items-center gap-1"
              >
                <Check size={15} />
                ذخیره
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              {!isArchived && activeTasks.length > 1 && (
                <div
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    handleRowPointerDown(e, task, idx, true);
                  }}
                  title="نگه دارید و بکشید"
                  className="touch-none cursor-grab active:cursor-grabbing p-1 -mr-1 text-stone-400 hover:text-amber-600 dark:text-stone-500 dark:hover:text-amber-400 transition-colors shrink-0"
                >
                  <GripVertical size={17} />
                </div>
              )}

              <span
                className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 tabular-nums ${
                  isArchived
                    ? 'bg-stone-200/70 text-stone-500 dark:bg-stone-800 dark:text-stone-400'
                    : 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                }`}
              >
                {toPersianDigits(idx + 1)}
              </span>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div
                  className={`text-xs sm:text-sm font-semibold truncate ${
                    isArchived
                      ? 'text-stone-500 dark:text-stone-400'
                      : 'text-stone-800 dark:text-stone-200'
                  }`}
                >
                  {task.name}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400">
                  <span>
                    {task.trackingType === 'countable' ? 'تعدادی' : 'تیک‌زدنی'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatTaskEndDateBadge(task.endDate, isArchived)}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {isDeleting ? (
                <div className="flex items-center gap-1.5 bg-rose-50 dark:bg-rose-950/40 p-1 rounded-xl border border-rose-200 dark:border-rose-900">
                  <span className="text-[11px] text-rose-800 dark:text-rose-200 font-medium px-1">
                    حذف شود؟
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteTask(task.id);
                      setDeletingTaskId(null);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 active:scale-95 transition-all"
                  >
                    بله
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingTaskId(null)}
                    className="px-2.5 py-1.5 rounded-lg bg-stone-200 dark:bg-stone-800 text-stone-700 dark:text-stone-300 text-[11px] active:scale-95 transition-all"
                  >
                    خیر
                  </button>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => startEdit(task)}
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 active:scale-90 transition-all"
                    title="ویرایش"
                  >
                    <Edit2 size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingTaskId(task.id)}
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 active:scale-90 transition-all"
                    title="حذف"
                  >
                    <Trash2 size={15} />
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 pb-4 max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
          <ListTodo size={18} className="text-amber-500" />
          مدیریت اعمال
        </h3>
        <span className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
          {toPersianDigits(activeTasks.length)} فعال
        </span>
      </div>

      {/* Add New Custom Act Form */}
      <form
        onSubmit={handleAdd}
        className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-stone-900 border border-amber-200/70 dark:border-stone-800 shadow-xs space-y-3.5"
      >
        <div>
          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
            عنوان عمل جدید
          </label>
          <input
            type="text"
            value={newTaskName}
            onChange={(e) => setNewTaskName(e.target.value)}
            placeholder="مثلاً مطالعه، ورزش، ذکر روزانه..."
            className="w-full h-11 px-3 text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-950 text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-hidden focus:ring-2 focus:ring-amber-500/40"
          />
        </div>

        {/* Evaluation Type Selection with Smooth Sliding Pill */}
        <div>
          <label className="block text-xs font-bold text-stone-700 dark:text-stone-300 mb-1.5">
            نوع ارزیابی
          </label>
          <div className="relative grid grid-cols-2 p-1 rounded-xl bg-stone-100 dark:bg-stone-800/80 border border-stone-200/70 dark:border-stone-700/60">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 right-1 w-[calc(50%-4px)] rounded-lg bg-white dark:bg-stone-900 shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: `translateX(${trackingType === 'countable' ? -100 : 0}%)`,
              }}
            />

            <button
              type="button"
              onClick={() => setTrackingType('boolean')}
              className={`relative z-10 h-11 px-3 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 ${
                trackingType === 'boolean'
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
              }`}
            >
              <CheckSquare size={15} />
              <span>تیک‌زدنی</span>
            </button>

            <button
              type="button"
              onClick={() => setTrackingType('countable')}
              className={`relative z-10 h-11 px-3 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 ${
                trackingType === 'countable'
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
              }`}
            >
              <Hash size={15} />
              <span>تعدادی</span>
            </button>
          </div>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
            {trackingType === 'boolean'
              ? 'در مودال انجام شدن، تقریبا انجام شدن یا نشدن عمل ثبت می‌شود.'
              : 'در مودال تعداد دفعات انجام عمل به‌صورت عددی ثبت می‌شود.'}
          </p>
        </div>

        {/* Optional End Date with Smooth Sliding Pill */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-bold text-stone-700 dark:text-stone-300">
              مدت نمایش در تقویم هفته (اختیاری)
            </label>
            {isLunar && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-800 dark:text-amber-300">
                بر اساس تقویم قمری
              </span>
            )}
          </div>

          <div className="relative grid grid-cols-2 p-1 rounded-xl bg-stone-100 dark:bg-stone-800/80 border border-stone-200/70 dark:border-stone-700/60">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-1 bottom-1 right-1 w-[calc(50%-4px)] rounded-lg bg-white dark:bg-stone-900 shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transform: `translateX(${hasEndDate ? -100 : 0}%)`,
              }}
            />

            <button
              type="button"
              onClick={() => setHasEndDate(false)}
              className={`relative z-10 h-10 px-2 rounded-lg text-xs font-bold transition-colors ${
                !hasEndDate
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
              }`}
            >
              دائمی (بدون تاریخ پایان)
            </button>
            <button
              type="button"
              onClick={() => setHasEndDate(true)}
              className={`relative z-10 h-10 px-2 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1 ${
                hasEndDate
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
              }`}
            >
              <Calendar size={14} />
              <span>تعیین تاریخ پایان</span>
            </button>
          </div>

          {hasEndDate && (
            <div className="p-3 rounded-xl bg-amber-50/40 dark:bg-stone-800/40 border border-amber-200/60 dark:border-stone-800 space-y-2.5 animate-tab-enter">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (isLunar) {
                      setEndDateH(weekEndHijri);
                    } else {
                      setEndDateJ({
                        jy: endOfWeekDay.jy,
                        jm: endOfWeekDay.jm,
                        jd: endOfWeekDay.jd,
                      });
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-amber-400 active:scale-95 transition-all"
                >
                  تا پایان این هفته
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (isLunar) {
                      void handleQuickEndOfHijriMonth();
                    } else {
                      setEndDateJ(endOfMonthJ);
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-300 hover:border-amber-400 active:scale-95 transition-all"
                >
                  تا پایان این ماه
                </button>
              </div>

              {isLunar ? (
                <HijriDateSelector
                  value={endDateH}
                  monthMapping={addHijriMonthMap}
                  baseYear={todayHijri.hy}
                  onChange={setEndDateH}
                />
              ) : (
                <JalaliDateSelector value={endDateJ} onChange={setEndDateJ} />
              )}

              <div className="text-[11px] text-stone-600 dark:text-stone-400 leading-relaxed">
                نمایش در صفحه اصلی تا پایان روز{' '}
                <strong className="text-amber-800 dark:text-amber-300">
                  {isLunar ? previewHijriLabel : formatJalaliShort(previewEndIso)}
                </strong>
                {isLunar && (
                  <>
                    {(resolvedAddHijri?.estimate || addHijriMonthMap.status === 'fallback') && (
                      <span className="mr-1.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300">
                        {addHijriMonthMap.status === 'fallback'
                          ? 'تخمینی (آفلاین)'
                          : 'تخمینی'}
                      </span>
                    )}
                    {previewEndIso && (
                      <span className="mr-1.5 text-[10px] text-stone-400 dark:text-stone-500">
                        (معادل {formatJalaliShort(previewEndIso)})
                      </span>
                    )}
                  </>
                )}
                {previewEndIso && previewEndIso < todayIso && (
                  <span className="mr-1.5 text-rose-600 dark:text-rose-400 font-semibold">
                    (این تاریخ گذشته است و بلافاصله بایگانی می‌شود)
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={!newTaskName.trim()}
          className="w-full h-11 px-4 rounded-xl text-xs sm:text-sm font-bold bg-amber-500 hover:bg-amber-600 active:scale-[0.98] disabled:opacity-40 text-white transition-all flex items-center justify-center gap-1.5"
        >
          <Plus size={17} />
          <span>افزودن عمل</span>
        </button>
      </form>

      {/* Active Custom Acts List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1 gap-2">
          <h4 className="text-xs font-bold text-stone-600 dark:text-stone-400">
            اعمال فعال ({toPersianDigits(activeTasks.length)})
          </h4>
          {activeTasks.length > 1 && (
            <span className="text-[10px] text-stone-400 dark:text-stone-500">
              نگه دارید و برای تغییر ترتیب جابه‌جا کنید
            </span>
          )}
        </div>
        <div
          className={`rounded-2xl bg-white dark:bg-stone-900 border border-amber-200/70 dark:border-stone-800 shadow-xs divide-y divide-stone-100 dark:divide-stone-800 ${
            dragState ? 'overflow-visible' : 'overflow-hidden'
          }`}
        >
          {activeTasks.length === 0 ? (
            <div className="p-6 text-center text-xs text-stone-500 dark:text-stone-400">
              عمل فعالی تعریف نشده است. نمازهای پنج‌گانه به‌صورت ثابت در صفحه اصلی قرار دارند.
            </div>
          ) : (
            activeTasks.map((task, idx) => renderTaskRow(task, idx, false))
          )}
        </div>
      </div>

      {/* Archived Acts List */}
      {archivedTasks.length > 0 && (
        <div className="space-y-2 pt-2">
          <div className="flex items-center gap-1.5 px-1 text-xs font-bold text-stone-500 dark:text-stone-400">
            <Archive size={14} />
            <h4>اعمال بایگانی‌شده ({toPersianDigits(archivedTasks.length)})</h4>
          </div>
          <div className="rounded-2xl bg-white dark:bg-stone-900 border border-stone-200/80 dark:border-stone-800 shadow-xs overflow-hidden divide-y divide-stone-100 dark:divide-stone-800">
            {archivedTasks.map((task, idx) => renderTaskRow(task, idx, true))}
          </div>
        </div>
      )}
    </div>
  );
}
