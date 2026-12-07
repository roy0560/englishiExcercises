import React, { useState } from 'react';
import { BookOpen, Sparkles, User, ArrowRight } from 'lucide-react';
import { useI18n } from '../i18n';
import { LanguageSwitcher } from './LanguageSwitcher';

interface NameGateModalProps {
  initialName?: string;
  isSwitching?: boolean;
  onSubmit: (name: string) => Promise<void>;
  onCancel?: () => void;
}

export const NameGateModal: React.FC<NameGateModalProps> = ({
  initialName = '',
  isSwitching = false,
  onSubmit,
  onCancel,
}) => {
  const { t } = useI18n();
  const [name, setName] = useState(initialName);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t.nameRequired);
      return;
    }
    setLoading(true);
    setError('');
    try {
      await onSubmit(trimmed);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.saveFailed);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-xs p-3.5 sm:p-4">
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-slate-100 p-5 sm:p-8 animate-fade-in">
        <div className="flex justify-end mb-3">
          <LanguageSwitcher compact />
        </div>

        <div className="flex items-center gap-3 mb-4 sm:mb-5">
          <div className="flex h-11 w-11 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200">
            <BookOpen className="h-5 w-5 sm:h-6 sm:w-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
              {isSwitching ? t.switchLearnerTitle : t.welcomeTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">{t.welcomeSub}</p>
          </div>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          {t.welcomeDesc1}
          <strong className="text-slate-800">{t.welcomeDescBold}</strong>
          {t.welcomeDesc2}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="learner-name" className="block text-sm font-medium text-slate-700 mb-1.5">
              {t.nameLabel}
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="learner-name"
                type="text"
                autoFocus
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.namePlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-4 py-3 text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-indigo-100 transition"
              />
            </div>
            {error && <p className="mt-1.5 text-sm text-rose-600">{error}</p>}
          </div>

          <div className="flex items-center gap-2 pt-1">
            {isSwitching && onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
              >
                {t.cancel}
              </button>
            )}
            <button
              type="submit"
              disabled={loading}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-indigo-200 hover:bg-indigo-700 disabled:opacity-60 transition cursor-pointer"
            >
              {loading ? t.entering : isSwitching ? t.confirmSwitch : t.startPractice}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>

        <div className="mt-5 flex items-center gap-2 rounded-xl bg-indigo-50/70 px-3.5 py-2.5 text-xs text-indigo-700">
          <Sparkles className="h-4 w-4 shrink-0 text-indigo-500" />
          <span>{t.deviceTip}</span>
        </div>
      </div>
    </div>
  );
};
