import React from 'react';
import { Globe, ChevronDown } from 'lucide-react';
import { useI18n } from '../i18n';
import type { Locale } from '../types';

const OPTIONS: { code: Locale; label: string }[] = [
  { code: 'zh-TW', label: '繁體中文' },
  { code: 'zh-CN', label: '简体中文' },
  { code: 'en', label: 'English' },
  { code: 'ja', label: '日本語' },
  { code: 'th', label: 'ภาษาไทย' },
];

export const LanguageSwitcher: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { locale, setLocale } = useI18n();

  return (
    <div className="relative inline-flex items-center">
      <Globe className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
      <select
        aria-label="Language"
        value={locale}
        onChange={(e) => setLocale(e.target.value as Locale)}
        className={`appearance-none rounded-xl border border-slate-200/90 bg-slate-50 hover:bg-white hover:border-indigo-300 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-100 font-semibold text-slate-700 transition cursor-pointer ${
          compact ? 'pl-7 pr-7 py-1.5 text-xs' : 'pl-8 pr-8 py-1.5 text-xs sm:text-sm'
        }`}
      >
        {OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code}>
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-slate-400" />
    </div>
  );
};
