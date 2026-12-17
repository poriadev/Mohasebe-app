import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { registerModalBackHandler } from '../services/nativeBridge.js';

// ۱۰ نماد مایکروسافت فلوئنت سه‌بعدی (۵ مثبت و ۵ منفی)
export const BADGE_CATALOG = [
  // ۵ نماد مثبت
  { id: 'trophy_gold', name: 'جام زرین', category: 'مثبت' },
  { id: 'star_sparkle', name: 'ستاره درخشان', category: 'مثبت' },
  { id: 'rocket_launch', name: 'موشک پیشرفت', category: 'مثبت' },
  { id: 'target_bullseye', name: 'سیبل هدف', category: 'مثبت' },
  { id: 'sprout_leaf', name: 'جوانه رویش', category: 'مثبت' },

  // ۵ نماد منفی
  { id: 'warning_triangle', name: 'علامت هشدار', category: 'منفی' },
  { id: 'stop_sign', name: 'تابلوی ایست', category: 'منفی' },
  { id: 'battery_empty', name: 'باتری خالی', category: 'منفی' },
  { id: 'cloud_storm', name: 'ابر طوفانی', category: 'منفی' },
  { id: 'turtle_slow', name: 'لاک‌پشت کند', category: 'منفی' },
];

export const FLUENT_EMOJI_URLS = {
  // ۵ مثبت
  trophy_gold: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/Trophy/3D/trophy_3d.png',
  star_sparkle: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/Glowing%20star/3D/glowing_star_3d.png',
  rocket_launch: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/Rocket/3D/rocket_3d.png',
  target_bullseye: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/Bullseye/3D/bullseye_3d.png',
  sprout_leaf: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/Seedling/3D/seedling_3d.png',

  // ۵ منفی
  warning_triangle: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/Warning/3D/warning_3d.png',
  stop_sign: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/Stop%20sign/3D/stop_sign_3d.png',
  battery_empty: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/Low%20battery/3D/low_battery_3d.png',
  cloud_storm: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/Cloud%20with%20lightning%20and%20rain/3D/cloud_with_lightning_and_rain_3d.png',
  turtle_slow: 'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/Turtle/3D/turtle_3d.png',
};

function VectorFallback({ id, size }) {
  const s = size;
  switch (id) {
    case 'trophy_gold':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none">
          <path d="M14 42H34V44H14V42Z" fill="#78350F" />
          <path d="M18 36H30V40H18V36Z" fill="#CA8A04" />
          <path d="M13 8H35V19C35 25.1 30.1 30 24 30C17.9 30 13 25.1 13 19V8Z" fill="#EAB308" />
          <polygon points="24,13 25.5,17 29.5,17.2 26.3,19.6 27.6,23.5 24,21 20.4,23.5 21.7,19.6 18.5,17.2 22.5,17" fill="#FEF08A" />
        </svg>
      );
    case 'star_sparkle':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none">
          <polygon points="24,4 28.8,16.5 42,18.2 32.2,27.2 34.7,40.5 24,34.2 13.3,40.5 15.8,27.2 6,18.2 19.2,16.5" fill="#F59E0B" />
        </svg>
      );
    case 'rocket_launch':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none">
          <path d="M24 5C20 12 17 20 17 33H31C31 20 28 12 24 5Z" fill="#E2E8F0" />
          <path d="M24 5C22.5 8 20.5 12 20 15H28C27.5 12 25.5 8 24 5Z" fill="#EF4444" />
          <circle cx="24" cy="22" r="5" fill="#0284C7" />
        </svg>
      );
    case 'target_bullseye':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none">
          <circle cx="24" cy="24" r="20" fill="#EF4444" />
          <circle cx="24" cy="24" r="14" fill="#FFFFFF" />
          <circle cx="24" cy="24" r="8" fill="#EF4444" />
          <circle cx="24" cy="24" r="3" fill="#FEF08A" />
        </svg>
      );
    case 'sprout_leaf':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none">
          <path d="M24 40C24 32 23 24 20 20" stroke="#15803D" strokeWidth="3" strokeLinecap="round" />
          <path d="M22 22C14 20 12 26 14 32C18 34 22 28 22 22Z" fill="#22C55E" />
          <path d="M23 20C32 14 36 20 34 26C30 30 24 24 23 20Z" fill="#16A34A" />
        </svg>
      );
    case 'warning_triangle':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none">
          <path d="M24 6L44 40H4L24 6Z" fill="#EF4444" stroke="#B91C1C" strokeWidth="2" />
          <rect x="22" y="19" width="4" height="11" rx="2" fill="#FFFFFF" />
          <circle cx="24" cy="34" r="2.5" fill="#FFFFFF" />
        </svg>
      );
    case 'stop_sign':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none">
          <polygon points="14,6 34,6 42,14 42,34 34,42 14,42 6,34 6,14" fill="#DC2626" />
          <rect x="14" y="21" width="20" height="6" rx="2" fill="#FFFFFF" />
        </svg>
      );
    case 'battery_empty':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none">
          <rect x="6" y="14" width="32" height="20" rx="4" fill="#334155" />
          <rect x="9" y="17" width="6" height="14" rx="2" fill="#EF4444" />
        </svg>
      );
    case 'cloud_storm':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none">
          <path d="M10 39H36C40.4 39 44 35.4 44 31C44 26.6 40.4 23 36 23C35 15.8 28.5 10 20.5 10C13 10 7 15.5 7 23C3.5 24.5 1 28 1 32C1 35.9 4.1 39 8 39" fill="#475569" />
          <polygon points="24,24 18,34 23,34 20,44 30,32 25,32 28,24" fill="#FACC15" />
        </svg>
      );
    case 'turtle_slow':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none">
          <circle cx="37" cy="27" r="4.5" fill="#65A30D" />
          <path d="M10 28C10 19 16 12 25 12C33 12 37 19 37 28H10Z" fill="#4D7C0F" />
        </svg>
      );
    default:
      return (
        <div style={{ width: s, height: s }} className="rounded-full bg-amber-500/20 text-amber-700 flex items-center justify-center font-bold">
          ★
        </div>
      );
  }
}

export function BadgeIcon({ id, size = 26, className = '' }) {
  const [hasError, setHasError] = useState(false);
  const badgeId = id in FLUENT_EMOJI_URLS ? id : 'trophy_gold';
  const imgUrl = FLUENT_EMOJI_URLS[badgeId];

  if (hasError || !imgUrl) {
    return (
      <div style={{ width: size, height: size }} className={`shrink-0 flex items-center justify-center ${className}`}>
        <VectorFallback id={badgeId} size={size} />
      </div>
    );
  }

  return (
    <img
      src={imgUrl}
      alt={id}
      width={size}
      height={size}
      loading="eager"
      onError={() => setHasError(true)}
      style={{ width: size, height: size }}
      className={`shrink-0 object-contain drop-shadow-xs select-none pointer-events-none ${className}`}
    />
  );
}

export function evaluatePercentage(pct, bands) {
  if (!bands || bands.length === 0) {
    return {
      label: 'نامشخص',
      emojiId: 'star_sparkle',
    };
  }

  const match = bands.find((b) => pct >= b.min && pct <= b.max);
  if (match) {
    return {
      label: match.label,
      emojiId: match.emojiId,
      band: match,
    };
  }

  const highest = [...bands].sort((a, b) => b.max - a.max)[0];
  if (highest && pct > highest.max) {
    return {
      label: highest.label,
      emojiId: highest.emojiId,
      band: highest,
    };
  }

  const lowest = [...bands].sort((a, b) => a.min - b.min)[0];
  if (lowest && pct < lowest.min) {
    return {
      label: lowest.label,
      emojiId: lowest.emojiId,
      band: lowest,
    };
  }

  const last = bands[bands.length - 1];
  return {
    label: last.label,
    emojiId: last.emojiId,
    band: last,
  };
}

export function BadgeGalleryModal({ isOpen, selectedId, onSelect, onClose }) {
  const [shouldRender, setShouldRender] = useState(Boolean(isOpen));
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    if (isOpen) {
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
  }, [isOpen, shouldRender]);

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

  if (!shouldRender || typeof document === 'undefined') return null;

  const positiveBadges = BADGE_CATALOG.filter((b) => b.category === 'مثبت');
  const negativeBadges = BADGE_CATALOG.filter((b) => b.category === 'منفی');

  return createPortal(
    <div
      onClick={onClose}
      className={`fixed inset-0 z-[70] flex items-center justify-center p-4 bg-stone-900/60 backdrop-blur-xs overflow-y-auto ${
        isClosing ? 'animate-modal-backdrop-out' : 'animate-modal-backdrop-in'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md my-auto rounded-3xl bg-white p-5 sm:p-6 shadow-2xl border border-amber-200/60 dark:bg-stone-900 dark:border-stone-800 ${
          isClosing ? 'animate-modal-panel-out' : 'animate-modal-panel-in'
        }`}
      >
        <div className="flex items-center justify-between pb-3 border-b border-stone-200/70 dark:border-stone-800">
          <h3 className="text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
            انتخاب نشان ارزیابی (سه‌بعدی)
          </h3>
          <button
            onClick={onClose}
            type="button"
            className="w-8 h-8 rounded-xl flex items-center justify-center text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 active:scale-95 transition-all"
          >
            ✕
          </button>
        </div>

        <div className="mt-4 space-y-4 max-h-96 overflow-y-auto p-1">
          <div>
            <div className="text-xs font-bold text-emerald-800 dark:text-emerald-400 mb-2 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              ۵ نماد مثبت:
            </div>
            <div className="grid grid-cols-2 gap-2">
              {positiveBadges.map((b) => {
                const isSelected = b.id === selectedId;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      onSelect(b.id);
                      onClose();
                    }}
                    className={`h-14 flex items-center gap-2.5 p-2 rounded-2xl border text-right transition-all active:scale-95 ${
                      isSelected
                        ? 'border-amber-500 bg-amber-500/10 text-amber-950 dark:text-amber-200 ring-2 ring-amber-500/30'
                        : 'border-stone-200/80 bg-stone-50/50 hover:bg-amber-50/40 text-stone-700 dark:border-stone-800 dark:bg-stone-800/40 dark:text-stone-300'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-white dark:bg-stone-900/80 shadow-2xs border border-stone-100 dark:border-stone-800 flex items-center justify-center shrink-0">
                      <BadgeIcon id={b.id} size={28} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-xs leading-tight truncate">
                        {b.name}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-xs font-bold text-rose-800 dark:text-rose-400 mb-2 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              ۵ نماد منفی و هشداردهنده:
            </div>
            <div className="grid grid-cols-2 gap-2">
              {negativeBadges.map((b) => {
                const isSelected = b.id === selectedId;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      onSelect(b.id);
                      onClose();
                    }}
                    className={`h-14 flex items-center gap-2.5 p-2 rounded-2xl border text-right transition-all active:scale-95 ${
                      isSelected
                        ? 'border-amber-500 bg-amber-500/10 text-amber-950 dark:text-amber-200 ring-2 ring-amber-500/30'
                        : 'border-stone-200/80 bg-stone-50/50 hover:bg-rose-50/30 text-stone-700 dark:border-stone-800 dark:bg-stone-800/40 dark:text-stone-300'
                    }`}
                  >
                    <div className="w-10 h-10 rounded-xl bg-white dark:bg-stone-900/80 shadow-2xs border border-stone-100 dark:border-stone-800 flex items-center justify-center shrink-0">
                      <BadgeIcon id={b.id} size={28} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-xs leading-tight truncate">
                        {b.name}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3 flex justify-end border-t border-stone-200/70 dark:border-stone-800">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 text-xs sm:text-sm font-semibold rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 dark:bg-stone-800 dark:hover:bg-stone-700 dark:text-stone-300 active:scale-95 transition-all"
          >
            بستن
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

