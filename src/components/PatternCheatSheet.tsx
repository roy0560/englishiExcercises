import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  BookOpen,
  Sparkles,
  Wrench,
  MapPin,
  MessageSquareQuote,
  X,
  ArrowRight,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { extractSpokenEnglish, stopSpeaking } from '../speech';
import { AudioButton } from './AudioButton';
import type { PatternCheatSheetBook, PatternSheetItem } from '../types';

interface PatternCheatSheetProps {
  /** Single-book mode (inside TopicDetail guide tab) */
  singleBookTitle?: string;
  patterns?: PatternSheetItem[];
  /** Multi-book master mode (inside CategoryHub for Patterns pillar) */
  books?: PatternCheatSheetBook[];
  onOpenBook?: (slug: string) => void;
}

interface FlatEntry {
  bookSlug: string;
  bookTitle: string;
  item: PatternSheetItem;
}

export const PatternCheatSheet: React.FC<PatternCheatSheetProps> = ({
  singleBookTitle,
  patterns,
  books,
  onOpenBook,
}) => {
  const { t, pick, pickField } = useI18n();
  const [query, setQuery] = useState('');
  const [selectedBook, setSelectedBook] = useState<string>('all');
  const [compactView, setCompactView] = useState(false);

  useEffect(() => () => stopSpeaking(), []);

  const isMultiBook = Boolean(books && books.length > 0);

  const normalizedBooks = useMemo(() => {
    if (books && books.length > 0) {
      return books.map((b) => ({
        slug: b.slug,
        title: pickField(b.i18n, 'title', b.title),
        patterns: b.patterns || [],
      }));
    }
    if (patterns && patterns.length > 0) {
      return [
        {
          slug: 'current',
          title: singleBookTitle || '',
          patterns,
        },
      ];
    }
    return [];
  }, [books, patterns, pickField, singleBookTitle]);

  const allEntries: FlatEntry[] = useMemo(() => {
    const list: FlatEntry[] = [];
    for (const b of normalizedBooks) {
      for (const item of b.patterns) {
        list.push({ bookSlug: b.slug, bookTitle: b.title, item });
      }
    }
    return list;
  }, [normalizedBooks]);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allEntries.filter(({ bookSlug, bookTitle, item }) => {
      if (isMultiBook && selectedBook !== 'all' && bookSlug !== selectedBook) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        bookTitle,
        item.code,
        item.pattern,
        pick(item.intro),
        pick(item.usage),
        pick(item.scenarios),
        ...item.follows.map((f) => pick(f)),
        ...item.examples,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allEntries, isMultiBook, pick, query, selectedBook]);

  if (allEntries.length === 0) return null;

  return (
    <section className="space-y-4 animate-fade-in">
      {/* Header & Controls */}
      <div className="rounded-2xl bg-white border border-emerald-200/80 p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-emerald-600 shrink-0" />
              <span>
                {isMultiBook
                  ? t.patternSheetMasterTitle
                  : t.patternSheetBookTitle}
              </span>
              <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                {t.patternSheetCount(filteredEntries.length, allEntries.length)}
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {t.patternSheetSubtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setCompactView((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition cursor-pointer"
          >
            {compactView ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>{t.patternSheetExpandAll}</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>{t.patternSheetCompactMode}</span>
              </>
            )}
          </button>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.patternSheetSearchPlaceholder}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-10 pr-9 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-100 transition"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Book Filter Pills (multi-book master view) */}
        {isMultiBook && normalizedBooks.length > 1 && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedBook('all')}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                selectedBook === 'all'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
              }`}
            >
              {t.patternSheetAllBooks(allEntries.length)}
            </button>
            {normalizedBooks.map((b) => (
              <button
                key={b.slug}
                type="button"
                onClick={() => setSelectedBook(b.slug)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  selectedBook === b.slug
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-emerald-50 hover:text-emerald-700'
                }`}
              >
                {b.title} ({b.patterns.length})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-sm text-slate-500">
          {t.patternSheetNoMatch}
        </div>
      ) : compactView ? (
        /* Compact Quick-Scan Table View */
        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-emerald-50/80 border-b border-emerald-100 text-emerald-900">
                <tr>
                  <th className="px-3.5 py-3 font-bold whitespace-nowrap">#</th>
                  <th className="px-3.5 py-3 font-bold whitespace-nowrap">{t.patternSheetColPattern}</th>
                  <th className="px-3.5 py-3 font-bold">{t.patternSheetColIntro}</th>
                  <th className="px-3.5 py-3 font-bold">{t.patternSheetColFollows}</th>
                  <th className="px-3.5 py-3 font-bold">{t.patternSheetColExample}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEntries.map(({ bookSlug, bookTitle, item }, i) => (
                  <tr key={`${bookSlug}-${item.code}-${i}`} className="hover:bg-slate-50/70 align-top">
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                        {item.code}
                      </span>
                      {isMultiBook && (
                        <div className="text-[10px] text-slate-400 mt-1 max-w-[110px] truncate">
                          {bookTitle}
                        </div>
                      )}
                    </td>
                    <td className="px-3.5 py-3 font-mono font-bold text-slate-900 whitespace-nowrap">
                      {item.pattern}
                    </td>
                    <td className="px-3.5 py-3 text-slate-700 min-w-[180px]">
                      <div>{pick(item.intro)}</div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        <strong className="text-slate-600">{t.patternSheetLabelScenarios}:</strong>{' '}
                        {pick(item.scenarios)}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 min-w-[160px]">
                      <div className="flex flex-wrap gap-1">
                        {item.follows.map((f, fi) => (
                          <span
                            key={fi}
                            className="inline-flex items-center rounded-md bg-indigo-50 border border-indigo-200/70 px-2 py-0.5 text-[11px] font-semibold text-indigo-800"
                          >
                            {pick(f)}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 min-w-[220px]">
                      {item.examples[0] && (
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-slate-800 font-medium">{item.examples[0]}</span>
                          {extractSpokenEnglish(item.examples[0]) && (
                            <AudioButton
                              text={extractSpokenEnglish(item.examples[0])}
                              audioId={`ps-tbl-${bookSlug}-${item.code}-${i}`}
                              compact
                              variant="subtle"
                            />
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Detailed Card Grid View */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredEntries.map(({ bookSlug, bookTitle, item }, i) => (
            <article
              key={`${bookSlug}-${item.code}-${i}`}
              className="rounded-2xl bg-white border border-slate-200/90 hover:border-emerald-300 shadow-xs hover:shadow-md transition p-4 sm:p-5 flex flex-col justify-between gap-3.5"
            >
              <div className="space-y-3">
                {/* Top Formula Header */}
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center rounded-lg bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                        {item.code}
                      </span>
                      {isMultiBook && (
                        <button
                          type="button"
                          onClick={() => onOpenBook && onOpenBook(bookSlug)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 px-2 py-0.5 text-[11px] font-semibold text-slate-600 transition cursor-pointer"
                        >
                          <span>{bookTitle}</span>
                          {onOpenBook && <ArrowRight className="h-3 w-3" />}
                        </button>
                      )}
                    </div>
                    <h3 className="text-base sm:text-lg font-extrabold font-mono text-slate-900 break-words leading-snug">
                      {item.pattern}
                    </h3>
                  </div>
                </div>

                {/* 1. Intro */}
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/60 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-950 leading-relaxed">
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-800 mr-1.5">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    {t.patternSheetLabelIntro}：
                  </span>
                  <span>{pick(item.intro)}</span>
                </div>

                {/* 2. What Can Follow */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-indigo-700 flex items-center gap-1">
                    <Wrench className="h-3.5 w-3.5 shrink-0" />
                    <span>{t.patternSheetLabelFollows}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {item.follows.map((f, fi) => (
                      <span
                        key={fi}
                        className="inline-flex items-center rounded-lg bg-indigo-50 border border-indigo-200/80 px-2.5 py-1 text-xs font-semibold text-indigo-900"
                      >
                        {pick(f)}
                      </span>
                    ))}
                  </div>
                </div>

                {/* 3. Usage & Nuance */}
                <div className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  <span className="font-bold text-slate-900">{t.patternSheetLabelUsage}：</span>
                  <span>{pick(item.usage)}</span>
                </div>

                {/* 4. Real-Life Scenarios */}
                <div className="flex items-start gap-1.5 rounded-xl bg-amber-50/70 border border-amber-200/60 px-3 py-2 text-xs text-amber-950 leading-relaxed">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-600 mt-0.5" />
                  <div>
                    <span className="font-bold text-amber-900">{t.patternSheetLabelScenarios}：</span>
                    <span>{pick(item.scenarios)}</span>
                  </div>
                </div>
              </div>

              {/* 5. Authentic Examples with TTS Audio */}
              <div className="pt-2.5 border-t border-slate-100 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                  <MessageSquareQuote className="h-3.5 w-3.5 text-emerald-600" />
                  <span>{t.patternSheetLabelExamples}</span>
                </div>
                <ul className="space-y-1.5">
                  {item.examples.map((ex, ei) => {
                    const spoken = extractSpokenEnglish(ex);
                    return (
                      <li
                        key={ei}
                        className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2 text-xs sm:text-sm font-medium text-slate-800"
                      >
                        <span className="leading-snug break-words">{ex}</span>
                        {spoken && (
                          <AudioButton
                            text={spoken}
                            audioId={`ps-card-${bookSlug}-${item.code}-${i}-${ei}`}
                            compact
                            variant="subtle"
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
