import React from 'react';
import {
  BookOpen,
  BookMarked,
  MessageSquareText,
  Headphones,
  ArrowRight,
  CheckCircle2,
  Layers,
  Sparkles,
  Eye,
  Users,
  ChevronRight,
} from 'lucide-react';
import { CATEGORY_ORDER, CATEGORY_THEMES } from '../categories';
import { useI18n } from '../i18n';
import type { Learner, PublicStats, TopicCategory, TopicSummary } from '../types';

interface TopicsHubProps {
  learner: Learner | null;
  topics: TopicSummary[];
  publicStats: PublicStats | null;
  loading: boolean;
  onSelectCategory: (category: TopicCategory) => void;
  onSelectTopic: (slug: string) => void;
  onOpenHistory: () => void;
}

function getCategoryIcon(category: TopicCategory) {
  switch (category) {
    case 'grammar':
      return <BookOpen className="h-6 w-6" />;
    case 'patterns':
      return <MessageSquareText className="h-6 w-6" />;
    case 'vocabulary':
      return <BookMarked className="h-6 w-6" />;
    case 'listening':
      return <Headphones className="h-6 w-6" />;
  }
}

export const TopicsHub: React.FC<TopicsHubProps> = ({
  learner,
  topics,
  publicStats,
  loading,
  onSelectCategory,
  onSelectTopic,
  onOpenHistory,
}) => {
  const { t, pickField } = useI18n();
  const activeTopics = topics.filter((tp) => tp.status === 'active');

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Level-1 Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-indigo-900 text-white p-5 sm:p-9 shadow-xl shadow-slate-300/40">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-indigo-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-sky-400/15 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 sm:gap-6">
          <div className="space-y-2.5 sm:space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/12 border border-white/15 px-3 py-1 text-[11px] sm:text-xs font-medium backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>{t.heroBadge}</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight leading-snug">
              {learner ? t.heroGreeting(learner.name) : t.heroGuest}
            </h1>
            <p className="text-slate-200/90 text-xs sm:text-base leading-relaxed">{t.heroDesc}</p>
          </div>

          {learner && (
            <div className="grid grid-cols-3 gap-2 sm:gap-3.5 shrink-0">
              <div className="rounded-xl sm:rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15 px-2.5 sm:px-4 py-2.5 sm:py-3 text-center">
                <div className="text-xl sm:text-2xl font-extrabold">{learner.summary.sessionCount}</div>
                <div className="text-[11px] sm:text-xs text-slate-200 mt-0.5 leading-tight">{t.statSessions}</div>
              </div>
              <div className="rounded-xl sm:rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15 px-2.5 sm:px-4 py-2.5 sm:py-3 text-center">
                <div className="text-xl sm:text-2xl font-extrabold">{learner.summary.avgScore}%</div>
                <div className="text-[11px] sm:text-xs text-slate-200 mt-0.5 leading-tight">{t.statAvgScore}</div>
              </div>
              <button
                onClick={onOpenHistory}
                className="rounded-xl sm:rounded-2xl bg-white text-indigo-700 hover:bg-indigo-50 px-2.5 sm:px-4 py-2.5 sm:py-3 text-center transition shadow-sm cursor-pointer"
              >
                <div className="text-xl sm:text-2xl font-extrabold">{learner.summary.bestScore}%</div>
                <div className="text-[11px] sm:text-xs font-semibold text-indigo-600 mt-0.5 leading-tight">{t.statBestReview}</div>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Level-1: 3 Primary Learning Pillars */}
      <section className="space-y-4 sm:space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
              <Layers className="h-5 w-5 text-indigo-600" />
              {t.activeTopicsTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{t.activeTopicsSub}</p>
          </div>
          {publicStats && (
            <div className="hidden sm:flex items-center gap-4 text-xs text-slate-500 bg-white border border-slate-200/80 rounded-full px-4 py-1.5">
              <span className="inline-flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-indigo-500" />
                {t.totalVisitsLabel} <strong className="text-slate-700">{publicStats.totalVisits}</strong>
              </span>
              <span className="h-3 w-px bg-slate-200" />
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-emerald-500" />
                {t.learnersLabel} <strong className="text-slate-700">{publicStats.totalLearners}</strong>
              </span>
            </div>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-80 rounded-3xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            {CATEGORY_ORDER.map((catId) => {
              const theme = CATEGORY_THEMES[catId];
              const meta = t.categories[catId];
              const catTopics = activeTopics.filter((tp) => (tp.category || 'grammar') === catId);
              const totalModules = catTopics.reduce((s, tp) => s + tp.moduleCount, 0);
              const totalQuestions = catTopics.reduce((s, tp) => s + tp.questionCount, 0);
              const totalMastered = catTopics.reduce(
                (s, tp) => s + (tp.progress?.masteredCount ?? 0),
                0
              );
              const pct =
                totalQuestions > 0
                  ? Math.min(100, Math.round((totalMastered / totalQuestions) * 100))
                  : 0;

              return (
                <div
                  key={catId}
                  onClick={() => onSelectCategory(catId)}
                  className={`group relative overflow-hidden flex flex-col justify-between rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 shadow-xs hover:shadow-xl transition-all duration-200 cursor-pointer ${theme.cardHoverBorder}`}
                >
                  {/* Distinct Level-1 top gradient bar */}
                  <div className={`h-1.5 w-full bg-gradient-to-r ${theme.topBar}`} />

                  <div className="p-5 sm:p-6 flex-1 flex flex-col">
                    {/* Pillar Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-colors ${theme.iconBg} ${theme.iconHover}`}
                      >
                        {getCategoryIcon(catId)}
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${theme.pillBg} ${theme.pillText}`}
                      >
                        {t.pillarCountBadge(catTopics.length, totalModules, catId)}
                      </span>
                    </div>

                    <div className="mt-4">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        {t.pillarTag(theme.orderLabel, theme.englishTag)}
                      </div>
                      <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5 tracking-tight">
                        {meta.name}
                      </h3>
                      <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {meta.level1Desc}
                      </p>
                    </div>

                    {/* Included Level-2 Items Preview */}
                    <div className="mt-4 pt-3.5 border-t border-slate-100 space-y-2 flex-1">
                      <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">
                        {meta.includedHeading}
                      </div>
                      <div className="space-y-1.5">
                        {catTopics.map((tp) => (
                          <button
                            key={tp.slug}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectTopic(tp.slug);
                            }}
                            className="w-full flex items-center justify-between gap-2 rounded-xl bg-slate-50/90 hover:bg-slate-100 border border-slate-200/70 px-3 py-2 text-left transition cursor-pointer"
                          >
                            <span className="text-xs font-bold text-slate-800 truncate">
                              {pickField(tp.i18n, 'title', tp.title)}
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-400 shrink-0">
                              <span>{t.compactItemCount(tp.questionCount, catId)}</span>
                              <ChevronRight className="h-3.5 w-3.5" />
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Aggregated Progress */}
                    {learner && totalQuestions > 0 && (
                      <div className="mt-4 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-semibold">
                          <span className="text-slate-500 inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                            {t.masteredCount(totalMastered, totalQuestions)}
                          </span>
                          <span className={theme.pillText}>{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${theme.progressBar} transition-all duration-500`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Pillar CTA Footer */}
                  <div className="px-5 sm:px-6 pb-5">
                    <div
                      className={`w-full flex items-center justify-between rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${theme.ctaBg} ${theme.ctaText}`}
                    >
                      <span>{meta.enterPillarCta}</span>
                      <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
