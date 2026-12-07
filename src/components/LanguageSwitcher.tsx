import React from 'react';
import { Globe } from 'lucide-react';
import { useI18n } from '../i18n';
import type { Locale } from '../types';

const OPTIONS: { code: Locale; label: string }[] = [
  { code: 'zh-TW', label: '繁中' },
  { code: 'zh-CN', label: '简中' },
  { code: 'en', label: 'EN' },
];

export const LanguageSwitcher: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { locale, setLocale } = useI18n();

  return (
    <div
      className="inline-flex items-center rounded-xl bg-slate-100 border border-slate-200/80 p-0.5"
      role="group"
      aria-label="Language switcher"
    >
      {!compact && <Globe className="h-3.5 w-3.5 text-slate-400 ml-1.5 mr-1 hidden sm:block" />}
      {OPTIONS.map((opt) => {
        const active = locale === opt.code;
        return (
          <button
            key={opt.code}
            type="button"
            onClick={() => setLocale(opt.code)}
            className={`rounded-lg px-2 py-1 text-xs font-semibold transition cursor-pointer ${
              active
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
};
