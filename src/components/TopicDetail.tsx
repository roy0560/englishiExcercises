import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpenCheck,
  Shuffle,
  Flame,
  Play,
  Trophy,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  Star,
  Clock,
  Circle,
  ChevronRight,
} from 'lucide-react';
import { CATEGORY_THEMES } from '../categories';
import { useI18n } from '../i18n';
import { extractSpokenEnglish } from '../speech';
import { AudioButton } from './AudioButton';
import { PatternCheatSheet } from './PatternCheatSheet';
import type { TopicCategory, TopicDetailData } from '../types';

interface TopicDetailProps {
  topic: TopicDetailData;
  onBackHome: () => void;
  onBackCategory: (category: TopicCategory) => void;
  onStartPractice: (config: {
    topicSlug: string;
    mode: 'module' | 'quiz' | 'wrong_review';
    moduleSlug?: string;
    limit?: number;
  }) => void;
}

const badgeColors: Record<string, string> = {
  sky: 'bg-sky-50 border-sky-200 text-sky-900',
  amber: 'bg-amber-50 border-amber-200 text-amber-900',
  rose: 'bg-rose-50 border-rose-200 text-rose-900',
  emerald: 'bg-emerald-50 border-emerald-200 text-emerald-900',
  violet: 'bg-violet-50 border-violet-200 text-violet-900',
};

const pillColors: Record<string, string> = {
  sky: 'bg-sky-100 text-sky-800',
  amber: 'bg-amber-100 text-amber-800',
  rose: 'bg-rose-100 text-rose-800',
  emerald: 'bg-emerald-100 text-emerald-800',
  violet: 'bg-violet-100 text-violet-800',
};

export const TopicDetail: React.FC<TopicDetailProps> = ({
  topic,
  onBackHome,
  onBackCategory,
  onStartPractice,
}) => {
  const { t, pick, pickField } = useI18n();
  const [tab, setTab] = useState<'practice' | 'guide'>('practice');
  const [unitFilter, setUnitFilter] = useState<string>('all');
  React.useEffect(() => {
    setUnitFilter('all');
  }, [topic.slug]);
  const category: TopicCategory = topic.category || 'grammar';
  const theme = CATEGORY_THEMES[category];
  const catMeta = t.categories[category];

  // Extract Unit groups if topic has >12 modules with uXX- slugs (e.g. Listening Units 1-10)
  const unitGroups = React.useMemo(() => {
    if (topic.modules.length <= 12) return [];
    const seen = new Map<string, number>();
    for (const m of topic.modules) {
      const match = m.slug.match(/^u(\d+)-/i);
      if (match) {
        const key = `u${match[1]}`;
        seen.set(key, Number(match[1]));
      }
    }
    return Array.from(seen.entries())
      .sort((a, b) => a[1] - b[1])
      .map(([key, num]) => ({ key, label: `Unit ${num}` }));
  }, [topic.modules]);

  const visibleModules = React.useMemo(() => {
    if (unitFilter === 'all' || unitGroups.length === 0) return topic.modules;
    return topic.modules.filter((m) => m.slug.startsWith(`${unitFilter}-`));
  }, [topic.modules, unitFilter, unitGroups.length]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top 3-level breadcrumb + header */}
      <div className="space-y-3">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm">
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-slate-500 hover:bg-slate-200/60 hover:text-slate-800 transition cursor-pointer"
          >
            {t.breadcrumbHome}
          </button>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <button
            type="button"
            onClick={() => onBackCategory(category)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-0.5 font-bold hover:opacity-85 transition cursor-pointer ${theme.breadcrumbPill}`}
          >
            <ArrowLeft className="h-3 w-3" />
            <span>{catMeta.name}</span>
          </button>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span className="font-semibold text-slate-700 truncate max-w-[220px] sm:max-w-none">
            {pickField(topic.i18n, 'title', topic.title)}
          </span>
        </nav>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              {pickField(topic.i18n, 'title', topic.title)}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {pickField(topic.i18n, 'subtitle', topic.subtitle)}
            </p>
          </div>

          {/* Tab Switcher */}
          <div className="grid grid-cols-2 sm:inline-flex rounded-2xl bg-slate-200/70 p-1 w-full sm:w-auto">
            <button
              onClick={() => setTab('practice')}
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                tab === 'practice'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Play className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {category === 'listening' ? t.tabPracticeListening : t.tabPractice}
              </span>
            </button>
            <button
              onClick={() => setTab('guide')}
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                tab === 'guide'
                  ? 'bg-white text-indigo-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpenCheck className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {category === 'listening'
                  ? t.tabGuideListening
                  : category === 'patterns'
                  ? t.tabGuidePatterns
                  : category === 'vocabulary'
                  ? t.tabGuideVocabulary
                  : t.tabGuide}
              </span>
            </button>
          </div>
        </div>
      </div>

      {tab === 'practice' ? (
        <div className="space-y-6">
          {/* Quick Modes Bar */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white p-5 shadow-md shadow-indigo-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-indigo-100 mb-1">
                  <Shuffle className="h-3.5 w-3.5" />
                  {t.quickQuizBadge}
                </div>
                <h3 className="text-base sm:text-lg font-bold">{t.quickQuizTitle}</h3>
                <p className="text-xs text-indigo-100 mt-1 leading-relaxed">{t.quickQuizDesc(topic.totalQuestions)}</p>
              </div>
              <button
                onClick={() =>
                  onStartPractice({ topicSlug: topic.slug, mode: 'quiz', limit: 12 })
                }
                className="w-full sm:w-auto shrink-0 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-indigo-700 hover:bg-indigo-50 transition cursor-pointer shadow-xs text-center"
              >
                {t.startQuiz}
              </button>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 mb-1">
                  <Flame className="h-3.5 w-3.5" />
                  {t.wrongBadge}
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 flex flex-wrap items-center gap-2">
                  <span>{t.wrongTitle}</span>
                  <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-700">
                    {t.wrongCountBadge(topic.wrongCount)}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {topic.wrongCount > 0 ? t.wrongHasDesc : t.wrongEmptyDesc}
                </p>
              </div>
              <button
                disabled={topic.wrongCount === 0}
                onClick={() =>
                  onStartPractice({ topicSlug: topic.slug, mode: 'wrong_review' })
                }
                className="w-full sm:w-auto shrink-0 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-700 disabled:bg-slate-200 disabled:text-slate-400 transition cursor-pointer disabled:cursor-not-allowed text-center"
              >
                {t.retryWrongBtn}
              </button>
            </div>
          </div>

          {/* Progressive Levels */}
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-800">
                {category === 'listening'
                  ? t.levelsHeadingListening(topic.modules.length)
                  : t.levelsHeading(topic.modules.length)}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t.levelStatusCompleted}{' '}
                  {topic.modules.filter((m) => m.stats?.status === 'completed').length}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-amber-700">
                  <Clock className="h-3.5 w-3.5" />
                  {t.levelStatusInProgress}{' '}
                  {topic.modules.filter((m) => m.stats?.status === 'in_progress').length}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-slate-600">
                  <Circle className="h-3 w-3" />
                  {t.levelStatusNotStarted}{' '}
                  {
                    topic.modules.filter(
                      (m) => !m.stats || m.stats.status === 'not_started'
                    ).length
                  }
                </span>
              </div>
            </div>

            {unitGroups.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => setUnitFilter('all')}
                  className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    unitFilter === 'all'
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-white border border-slate-200 text-slate-600 hover:border-indigo-300'
                  }`}
                >
                  {t.dictationUnitAll(topic.modules.length)}
                </button>
                {unitGroups.map((ug) => (
                  <button
                    key={ug.key}
                    type="button"
                    onClick={() => setUnitFilter(ug.key)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      unitFilter === ug.key
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-white border border-slate-200 text-slate-600 hover:border-indigo-300'
                    }`}
                  >
                    {ug.label}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleModules.map((mod) => {
                const idx = topic.modules.findIndex((m) => m.slug === mod.slug);
                const status = mod.stats?.status ?? 'not_started';
                const attempts = mod.stats?.attempts ?? 0;
                const best = mod.stats?.bestScore ?? 0;
                const inProgCount = mod.stats?.inProgressAnswered ?? 0;
                const inProgPct = Math.min(
                  100,
                  Math.round((inProgCount / Math.max(1, mod.questionCount)) * 100)
                );

                const cardBorder =
                  status === 'in_progress'
                    ? 'border-amber-300 bg-amber-50/25 hover:border-amber-400'
                    : status === 'completed'
                    ? 'border-emerald-200/90 bg-white hover:border-emerald-300'
                    : 'border-slate-200/90 bg-white hover:border-indigo-300';

                const btnStyle =
                  status === 'in_progress'
                    ? 'bg-amber-500 hover:bg-amber-600 text-white'
                    : status === 'completed'
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    : 'bg-indigo-600 hover:bg-indigo-700 text-white';

                return (
                  <div
                    key={mod.slug}
                    className={`rounded-2xl border p-5 sm:p-6 flex flex-col justify-between hover:shadow-md transition ${cardBorder}`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700">
                            {category === 'listening'
                              ? t.levelBadgeListening(idx + 1, mod.questionCount)
                              : t.levelBadge(idx + 1, mod.questionCount)}
                          </span>

                          {status === 'completed' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {t.levelStatusCompleted}
                            </span>
                          )}
                          {status === 'in_progress' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                              <Clock className="h-3.5 w-3.5" />
                              {t.levelStatusInProgress}
                            </span>
                          )}
                          {status === 'not_started' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
                              <Circle className="h-3 w-3" />
                              {t.levelStatusNotStarted}
                            </span>
                          )}
                        </div>

                        <div
                          className="flex items-center gap-0.5 text-amber-400"
                          title={t.difficultyTitle(mod.difficulty)}
                        >
                          {Array.from({ length: 4 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`h-3.5 w-3.5 ${
                                i < mod.difficulty ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <h3 className="text-lg font-bold text-slate-900">
                        {pickField(mod.i18n, 'title', mod.title)}
                      </h3>
                      <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                        {pickField(mod.i18n, 'description', mod.description)}
                      </p>

                      {status === 'in_progress' && (
                        <div className="mt-3.5 space-y-1">
                          <div className="flex items-center justify-between text-xs font-semibold text-amber-800">
                            <span>{t.inProgressCount(inProgCount, mod.questionCount)}</span>
                            <span>{inProgPct}%</span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-amber-100 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-amber-500 transition-all"
                              style={{ width: `${inProgPct}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs text-slate-500">
                        {attempts > 0 ? (
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            {best >= 80 ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                            ) : (
                              <Trophy className="h-4 w-4 text-amber-500" />
                            )}
                            <span className={best >= 80 ? 'text-emerald-700 font-semibold' : ''}>
                              {t.attemptsBest(attempts, best)}
                            </span>
                          </span>
                        ) : status === 'in_progress' ? (
                          <span className="text-amber-700 font-medium">
                            {t.inProgressCount(inProgCount, mod.questionCount)}
                          </span>
                        ) : (
                          <span>{t.notChallenged}</span>
                        )}
                      </div>

                      <button
                        onClick={() =>
                          onStartPractice({
                            topicSlug: topic.slug,
                            mode: 'module',
                            moduleSlug: mod.slug,
                          })
                        }
                        className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition cursor-pointer ${btnStyle}`}
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        {status === 'in_progress'
                          ? t.continuePractice
                          : status === 'completed'
                          ? t.practiceAgain
                          : t.startPractice}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Grammar Guide Cheat Sheet Tab */
        <div className="space-y-6 animate-fade-in">
          {topic.grammarGuide.overview && (
            <div className="rounded-2xl bg-indigo-50/80 border border-indigo-200 p-5 sm:p-6">
              <div className="flex items-center gap-2 text-indigo-800 font-bold mb-2">
                <Sparkles className="h-5 w-5 text-indigo-600" />
                {t.guideOverviewTitle}
              </div>
              <p className="text-sm sm:text-base text-indigo-950/90 leading-relaxed">
                {pick(topic.grammarGuide.overview)}
              </p>
            </div>
          )}

          {topic.grammarGuide.patterns && topic.grammarGuide.patterns.length > 0 && (
            <PatternCheatSheet
              singleBookTitle={pickField(topic.i18n, 'title', topic.title)}
              patterns={topic.grammarGuide.patterns}
            />
          )}

          {topic.grammarGuide.categories && (
            <div className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">{t.guideCategoriesTitle}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {topic.grammarGuide.categories.map((cat, idx) => (
                  <div
                    key={idx}
                    className={`rounded-2xl border p-5 space-y-3 ${
                      badgeColors[cat.color] || 'bg-white border-slate-200'
                    }`}
                  >
                    <h3 className="text-base font-extrabold">{pick(cat.name)}</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {cat.words.map((w) => (
                        <span
                          key={w}
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold font-mono ${
                            pillColors[cat.color] || 'bg-slate-100 text-slate-800'
                          }`}
                        >
                          {w}
                        </span>
                      ))}
                    </div>
                    <p className="text-xs sm:text-sm opacity-90">{pick(cat.summary)}</p>
                    <ul className="space-y-2 text-xs sm:text-sm bg-white/75 rounded-xl p-3">
                      {cat.examples.map((ex, i) => (
                        <li key={i} className="flex items-start justify-between gap-2 leading-relaxed">
                          <span>• {ex}</span>
                          <AudioButton
                            text={extractSpokenEnglish(ex)}
                            audioId={`guide-cat-${idx}-${i}`}
                            compact
                            variant="subtle"
                          />
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {topic.grammarGuide.commaRule && (
            <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-3">
              <h2 className="text-lg font-bold text-slate-900">
                ✍️ {pick(topic.grammarGuide.commaRule.title)}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {topic.grammarGuide.commaRule.rules.map((r, i) => (
                  <div key={i} className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-1.5">
                    <div className="text-xs font-bold text-indigo-700">{pick(r.pattern)}</div>
                    <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-semibold text-slate-900 font-mono bg-white rounded-lg px-3 py-2 border border-slate-100 break-words">
                      <span>{r.example}</span>
                      <AudioButton
                        text={extractSpokenEnglish(r.example)}
                        audioId={`guide-comma-${i}`}
                        compact
                        variant="subtle"
                      />
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{pick(r.note)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {topic.grammarGuide.keyTraps && (
            <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 space-y-4">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                {t.guideTrapsTitle}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {topic.grammarGuide.keyTraps.map((trap, idx) => (
                  <div key={idx} className="rounded-xl bg-amber-50/60 border border-amber-200/70 p-4">
                    <div className="text-sm font-bold text-amber-950 mb-1">{pick(trap.title)}</div>
                    <p className="text-xs sm:text-sm text-amber-900/85 leading-relaxed">
                      {pick(trap.detail)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-center pt-2">
            <button
              onClick={() => setTab('practice')}
              className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-md shadow-indigo-200 hover:bg-indigo-700 transition cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              {t.guideGoPractice}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
