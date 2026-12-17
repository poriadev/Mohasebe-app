import React, { useState, useRef } from 'react';
import { BadgeGalleryModal, BadgeIcon } from './Badges.jsx';
import {
  Moon,
  Sun,
  Palette,
  Sliders,
  Award,
  Download,
  Upload,
  RotateCcw,
  Plus,
  Trash2,
  Edit2,
  AlertTriangle,
  Calendar,
  MoonStar,
} from 'lucide-react';
import { DEFAULT_QUALITATIVE_BANDS, DEFAULT_SCORES } from '../services/storage.js';
import { toPersianDigits } from '../utils/jalali.js';

export function SettingsView({
  settings,
  onUpdateSettings,
  onToggleTheme,
  onExportBackup,
  onImportBackup,
  onResetAllData,
}) {
  const { theme, calendarType = 'solar', scores, qualitativeBands } = settings;

  const [newScoreInput, setNewScoreInput] = useState('');
  const [editingBand, setEditingBand] = useState(null);
  const [galleryModalBandId, setGalleryModalBandId] = useState(null);

  const [isAddingBand, setIsAddingBand] = useState(false);
  const [newBandMin, setNewBandMin] = useState('0');
  const [newBandMax, setNewBandMax] = useState('100');
  const [newBandLabel, setNewBandLabel] = useState('');
  const [newBandEmoji, setNewBandEmoji] = useState('warning_triangle');
  const [isNewBandGalleryOpen, setIsNewBandGalleryOpen] = useState(false);

  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const fileInputRef = useRef(null);

  const handleAddScore = (e) => {
    e.preventDefault();
    const val = parseInt(newScoreInput.trim(), 10);
    if (isNaN(val)) return;

    if (!scores.includes(val)) {
      const updated = [...scores, val].sort((a, b) => a - b);
      onUpdateSettings({ scores: updated });
    }
    setNewScoreInput('');
  };

  const handleRemoveScore = (scoreToRemove) => {
    if (scores.length <= 1) return;
    const updated = scores.filter((s) => s !== scoreToRemove);
    onUpdateSettings({ scores: updated });
  };

  const handleResetScores = () => {
    onUpdateSettings({ scores: DEFAULT_SCORES });
  };

  const positiveScores = scores.filter((s) => s > 0);
  const sMax = positiveScores.length > 0 ? Math.max(...positiveScores) : 1;

  const handleSaveBandEdit = (band) => {
    const updated = qualitativeBands.map((b) => (b.id === band.id ? band : b));
    onUpdateSettings({ qualitativeBands: updated });
    setEditingBand(null);
  };

  const handleDeleteBand = (id) => {
    if (qualitativeBands.length <= 1) return;
    const updated = qualitativeBands.filter((b) => b.id !== id);
    onUpdateSettings({ qualitativeBands: updated });
  };

  const handleAddBand = (e) => {
    e.preventDefault();
    const min = parseInt(newBandMin, 10);
    const max = parseInt(newBandMax, 10);
    if (isNaN(min) || isNaN(max) || !newBandLabel.trim()) return;

    const newBand = {
      id: `band_${Date.now()}`,
      min,
      max,
      label: newBandLabel.trim(),
      emojiId: newBandEmoji,
    };

    onUpdateSettings({
      qualitativeBands: [...qualitativeBands, newBand].sort((a, b) => b.min - a.min),
    });

    setIsAddingBand(false);
    setNewBandLabel('');
    setNewBandMin('0');
    setNewBandMax('100');
  };

  const handleResetBands = () => {
    onUpdateSettings({ qualitativeBands: DEFAULT_QUALITATIVE_BANDS });
  };

  return (
    <div className="space-y-4 pb-4 max-w-2xl mx-auto">
      {/* 1. پوسته و حالت نمایش */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-stone-900 border border-amber-200/70 dark:border-stone-800 shadow-xs space-y-2.5">
        <div className="flex items-center gap-2">
          <Palette size={18} className="text-amber-500" />
          <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
            حالت نمایش
          </h3>
        </div>

        <div className="relative grid grid-cols-2 p-1 rounded-2xl bg-stone-100 dark:bg-stone-800/80 border border-stone-200/70 dark:border-stone-700/60">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 right-1 w-[calc(50%-4px)] rounded-xl bg-white dark:bg-stone-900 shadow-xs border border-amber-400/50 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform: `translateX(${theme === 'dark' ? -100 : 0}%)`,
            }}
          />

          <button
            type="button"
            onClick={(e) =>
              onToggleTheme ? onToggleTheme(e, 'light') : onUpdateSettings({ theme: 'light' })
            }
            className={`relative z-10 h-11 flex items-center justify-center gap-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors active:scale-95 ${
              theme === 'light'
                ? 'text-amber-900 dark:text-amber-200'
                : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
            }`}
          >
            <Sun size={17} className="text-amber-600" />
            <span>روشن</span>
          </button>

          <button
            type="button"
            onClick={(e) =>
              onToggleTheme ? onToggleTheme(e, 'dark') : onUpdateSettings({ theme: 'dark' })
            }
            className={`relative z-10 h-11 flex items-center justify-center gap-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors active:scale-95 ${
              theme === 'dark'
                ? 'text-amber-300'
                : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
            }`}
          >
            <Moon size={17} className="text-amber-400" />
            <span>تاریک</span>
          </button>
        </div>
      </div>

      {/* 1.5 نوع تقویم نمایشی */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-stone-900 border border-amber-200/70 dark:border-stone-800 shadow-xs space-y-2.5">
        <div className="flex items-center gap-2">
          <Calendar size={18} className="text-amber-500" />
          <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
            نوع تقویم
          </h3>
        </div>

        <div className="relative grid grid-cols-2 p-1 rounded-2xl bg-stone-100 dark:bg-stone-800/80 border border-stone-200/70 dark:border-stone-700/60">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 right-1 w-[calc(50%-4px)] rounded-xl bg-white dark:bg-stone-900 shadow-xs border border-amber-400/50 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              transform: `translateX(${calendarType === 'lunar' ? -100 : 0}%)`,
            }}
          />

          <button
            type="button"
            onClick={() => onUpdateSettings({ calendarType: 'solar' })}
            className={`relative z-10 h-11 flex items-center justify-center gap-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors active:scale-95 ${
              calendarType === 'solar'
                ? 'text-amber-800 dark:text-amber-300'
                : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
            }`}
          >
            <Calendar size={16} />
            <span>تقویم شمسی</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateSettings({ calendarType: 'lunar' })}
            className={`relative z-10 h-11 flex items-center justify-center gap-2 px-3 rounded-xl text-xs sm:text-sm font-bold transition-colors active:scale-95 ${
              calendarType === 'lunar'
                ? 'text-amber-800 dark:text-amber-300'
                : 'text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200'
            }`}
          >
            <MoonStar size={16} />
            <span>تقویم قمری</span>
          </button>
        </div>

        <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
          {calendarType === 'lunar'
            ? 'تاریخ‌های قمری بر اساس تقویم رسمی ایران دریافت و به‌صورت آفلاین ذخیره می‌شوند. روزهای تخمینی با نشان «تخمینی» مشخص می‌شوند.'
            : 'تقویم اصلی برنامه بر پایه هجری شمسی است. می‌توانید در صورت تمایل نمایش تاریخ‌ها را به هجری قمری تغییر دهید.'}
        </p>
      </div>

      {/* 2. امتیازهای مجاز */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-stone-900 border border-amber-200/70 dark:border-stone-800 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders size={18} className="text-amber-500" />
            <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
              امتیازهای مجاز
            </h3>
          </div>
          <button
            type="button"
            onClick={handleResetScores}
            className="text-xs text-amber-600 dark:text-amber-400 hover:underline active:scale-95 transition-all flex items-center gap-1"
          >
            <RotateCcw size={12} />
            پیش‌فرض
          </button>
        </div>

        <div className="text-xs text-stone-500 dark:text-stone-400">
          حداکثر امتیاز هر کار: <strong className="text-stone-800 dark:text-stone-200">{toPersianDigits(sMax)}</strong>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          {scores.map((s) => (
            <div
              key={s}
              className={`h-10 flex items-center gap-1.5 px-3 rounded-xl text-xs sm:text-sm font-bold border ${
                s > 0
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                  : s === 0
                  ? 'bg-stone-100 text-stone-800 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700'
                  : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
              }`}
            >
              <span>{s > 0 ? `+${toPersianDigits(s)}` : toPersianDigits(s)}</span>
              {scores.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveScore(s)}
                  className="w-5 h-5 rounded-md flex items-center justify-center hover:bg-black/10 dark:hover:bg-white/10 active:scale-90"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleAddScore} className="flex items-center gap-2 pt-1">
          <input
            type="number"
            value={newScoreInput}
            onChange={(e) => setNewScoreInput(e.target.value)}
            placeholder="امتیاز جدید..."
            className="h-10 w-36 px-3 text-xs sm:text-sm rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100 focus:outline-hidden"
          />
          <button
            type="submit"
            disabled={!newScoreInput.trim()}
            className="h-10 px-4 rounded-xl text-xs sm:text-sm font-bold bg-amber-500 hover:bg-amber-600 active:scale-95 disabled:opacity-40 text-white transition-all flex items-center gap-1"
          >
            <Plus size={15} />
            افزودن
          </button>
        </form>
      </div>

      {/* 3. بازه‌های ارزیابی کیفی */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-stone-900 border border-amber-200/70 dark:border-stone-800 shadow-xs space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award size={18} className="text-amber-500" />
            <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
              بازه‌های ارزیابی کیفی
            </h3>
          </div>
          <button
            type="button"
            onClick={handleResetBands}
            className="text-xs text-amber-600 dark:text-amber-400 hover:underline active:scale-95 transition-all flex items-center gap-1"
          >
            <RotateCcw size={12} />
            پیش‌فرض
          </button>
        </div>

        <div className="space-y-1.5 pt-1">
          {qualitativeBands.map((band) => {
            const isEditingThis = editingBand?.id === band.id;

            if (isEditingThis && editingBand) {
              return (
                <div
                  key={band.id}
                  className="p-3 rounded-2xl bg-amber-50/50 dark:bg-stone-800/80 border border-amber-300 dark:border-amber-500/40 space-y-2.5"
                >
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] text-stone-500">حداقل %:</label>
                      <input
                        type="number"
                        value={editingBand.min}
                        onChange={(e) =>
                          setEditingBand({
                            ...editingBand,
                            min: parseInt(e.target.value, 10) || 0,
                          })
                        }
                        className="w-full text-xs sm:text-sm p-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-stone-500">حداکثر %:</label>
                      <input
                        type="number"
                        value={editingBand.max}
                        onChange={(e) =>
                          setEditingBand({
                            ...editingBand,
                            max: parseInt(e.target.value, 10) || 0,
                          })
                        }
                        className="w-full text-xs sm:text-sm p-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-stone-500">عنوان:</label>
                      <input
                        type="text"
                        value={editingBand.label}
                        onChange={(e) =>
                          setEditingBand({ ...editingBand, label: e.target.value })
                        }
                        className="w-full text-xs sm:text-sm p-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setGalleryModalBandId(editingBand.id)}
                      className="h-10 flex items-center gap-2 px-3 rounded-xl bg-white dark:bg-stone-900 border text-xs sm:text-sm font-semibold active:scale-95 transition-all"
                    >
                      <BadgeIcon id={editingBand.emojiId} size={20} />
                      <span>تغییر نشان</span>
                    </button>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingBand(null)}
                        className="h-10 px-3 text-xs sm:text-sm rounded-xl bg-stone-200 dark:bg-stone-700 active:scale-95 transition-all"
                      >
                        انصراف
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveBandEdit(editingBand)}
                        className="h-10 px-4 text-xs sm:text-sm font-bold rounded-xl bg-amber-500 text-white active:scale-95 transition-all"
                      >
                        ذخیره
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={band.id}
                className="h-12 flex items-center justify-between px-3 rounded-xl bg-stone-50 dark:bg-stone-800/40 border border-stone-100 dark:border-stone-800"
              >
                <div className="flex items-center gap-2.5">
                  <BadgeIcon id={band.emojiId} size={22} />
                  <span className="text-xs sm:text-sm font-bold text-stone-800 dark:text-stone-200">
                    {band.label}
                  </span>
                  <span className="text-[11px] text-stone-400 font-mono">
                    ({toPersianDigits(band.min)}٪ تا {toPersianDigits(band.max)}٪)
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setEditingBand(band)}
                    className="p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200 active:scale-90 transition-transform"
                    title="ویرایش"
                  >
                    <Edit2 size={14} />
                  </button>
                  {qualitativeBands.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleDeleteBand(band.id)}
                      className="p-1.5 text-rose-400 hover:text-rose-600 active:scale-90 transition-transform"
                      title="حذف"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {!isAddingBand ? (
          <button
            type="button"
            onClick={() => setIsAddingBand(true)}
            className="w-full h-11 border border-dashed border-amber-300 dark:border-stone-700 hover:border-amber-500 rounded-xl text-xs sm:text-sm font-bold text-amber-700 dark:text-amber-400 flex items-center justify-center gap-1.5 active:scale-95 transition-all mt-2"
          >
            <Plus size={15} />
            افزودن بازه جدید
          </button>
        ) : (
          <form
            onSubmit={handleAddBand}
            className="p-3 rounded-2xl bg-amber-50/50 dark:bg-stone-800/80 border border-amber-300 dark:border-amber-500/40 space-y-2.5 mt-2"
          >
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] text-stone-500">حداقل %:</label>
                <input
                  type="number"
                  value={newBandMin}
                  onChange={(e) => setNewBandMin(e.target.value)}
                  className="w-full text-xs sm:text-sm p-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                />
              </div>
              <div>
                <label className="text-[10px] text-stone-500">حداکثر %:</label>
                <input
                  type="number"
                  value={newBandMax}
                  onChange={(e) => setNewBandMax(e.target.value)}
                  className="w-full text-xs sm:text-sm p-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                />
              </div>
              <div>
                <label className="text-[10px] text-stone-500">عنوان:</label>
                <input
                  type="text"
                  placeholder="عنوان بازه..."
                  value={newBandLabel}
                  onChange={(e) => setNewBandLabel(e.target.value)}
                  className="w-full text-xs sm:text-sm p-1.5 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900"
                />
              </div>
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setIsNewBandGalleryOpen(true)}
                className="h-10 flex items-center gap-2 px-3 rounded-xl bg-white dark:bg-stone-900 border text-xs sm:text-sm font-semibold active:scale-95 transition-all"
              >
                <BadgeIcon id={newBandEmoji} size={20} />
                <span>نشان</span>
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddingBand(false)}
                  className="h-10 px-3 text-xs sm:text-sm rounded-xl bg-stone-200 dark:bg-stone-700 active:scale-95 transition-all"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={!newBandLabel.trim()}
                  className="h-10 px-4 text-xs sm:text-sm font-bold rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white active:scale-95 transition-all"
                >
                  افزودن
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* 4. پشتیبان‌گیری */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-stone-900 border border-amber-200/70 dark:border-stone-800 shadow-xs space-y-2.5">
        <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100 flex items-center gap-2">
          <Download size={18} className="text-amber-500" />
          پشتیبان‌گیری و اطلاعات
        </h3>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onExportBackup}
            className="h-11 px-4 rounded-xl text-xs sm:text-sm font-bold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 active:scale-95 transition-all flex items-center gap-1.5"
          >
            <Download size={15} />
            دریافت فایل پشتیبان
          </button>

          <input
            type="file"
            ref={fileInputRef}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportBackup(file);
                e.target.value = '';
              }
            }}
            accept=".json,application/json"
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-11 px-4 rounded-xl text-xs sm:text-sm font-bold bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-800 dark:text-stone-200 active:scale-95 transition-all flex items-center gap-1.5"
          >
            <Upload size={15} />
            بازیابی فایل پشتیبان
          </button>

          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="h-11 px-4 rounded-xl text-xs sm:text-sm font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 active:scale-95 transition-all flex items-center gap-1.5 mr-auto"
          >
            <Trash2 size={15} />
            پاک‌سازی کل داده‌ها
          </button>
        </div>

        {showResetConfirm && (
          <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs sm:text-sm text-rose-800 dark:text-rose-200 space-y-2">
            <div className="flex items-center gap-1.5 font-bold">
              <AlertTriangle size={15} />
              آیا از پاک‌سازی تمام اطلاعات مطمئن هستید؟
            </div>
            <div className="flex gap-2 justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  onResetAllData();
                  setShowResetConfirm(false);
                }}
                className="h-9 px-4 rounded-xl bg-rose-600 text-white font-bold hover:bg-rose-700 active:scale-95 transition-all"
              >
                بله، پاک شود
              </button>
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="h-9 px-3 rounded-xl bg-stone-200 dark:bg-stone-800 text-stone-800 dark:text-stone-200 active:scale-95 transition-all"
              >
                انصراف
              </button>
            </div>
          </div>
        )}
      </div>

      <BadgeGalleryModal
        isOpen={Boolean(galleryModalBandId && editingBand)}
        selectedId={editingBand?.emojiId || 'trophy_gold'}
        onSelect={(badgeId) => {
          if (editingBand) {
            setEditingBand({ ...editingBand, emojiId: badgeId });
          }
          setGalleryModalBandId(null);
        }}
        onClose={() => setGalleryModalBandId(null)}
      />

      <BadgeGalleryModal
        isOpen={isNewBandGalleryOpen}
        selectedId={newBandEmoji}
        onSelect={(badgeId) => {
          setNewBandEmoji(badgeId);
          setIsNewBandGalleryOpen(false);
        }}
        onClose={() => setIsNewBandGalleryOpen(false)}
      />
    </div>
  );
}
