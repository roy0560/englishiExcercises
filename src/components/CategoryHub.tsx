import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  GitBranch,
  Headphones,
  History,
  Layers,
  Link2,
  MessageSquareText,
  PenTool,
  Shuffle,
  Trophy,
  Zap,
} from 'lucide-react';
import { api } from '../api';
import { CATEGORY_THEMES } from '../categories';
import { useI18n } from '../i18n';
import { PatternCheatSheet } from './PatternCheatSheet';
import type { PatternCheatSheetBook, TopicCategory, TopicSummary } from '../types';

interface CategoryHubProps {
  category: TopicCategory;
  topics: TopicSummary[];
  onBackHome: () => void;
  onSelectTopic: (slug: string) => void;
}

function getCategoryIcon(cat: TopicCategory, cls = 'h-6 w-6') {
  switch (cat) {
    case 'grammar':
      return <BookOpen className={cls} />;
    case 'patterns':
      return <MessageSquareText className={cls} />;
    case 'vocabulary':
      return <BookMarked className={cls} />;
    case 'listening':
      return <Headphones className={cls} />;
  }
}

function getTopicIcon(icon: string) {
  switch (icon) {
    case 'history':
      return <History className="h-5 w-5" />;
    case 'git-branch':
      return <GitBranch className="h-5 w-5" />;
    case 'link':
      return <Link2 className="h-5 w-5" />;
    case 'shuffle':
      return <Shuffle className="h-5 w-5" />;
    case 'clock':
      return <Clock className="h-5 w-5" />;
    case 'message-square':
      return <MessageSquareText className="h-5 w-5" />;
    case 'compass':
      return <Compass className="h-5 w-5" />;
    case 'book-marked':
      return <BookMarked className="h-5 w-5" />;
    case 'zap':
      return <Zap className="h-5 w-5" />;
    case 'pen-tool':
      return <PenTool className="h-5 w-5" />;
    case 'headphones':
      return <Headphones className="h-5 w-5" />;
    default:
      return <BookOpen className="h-5 w-5" />;
  }
}

export const CategoryHub: React.FC<CategoryHubProps> = ({
  category,
  topics,
  onBackHome,
  onSelectTopic,
}) => {
  const { t, pickField } = useI18n();
  const theme = CATEGORY_THEMES[category];
  const meta = t.categories[category];
  const [patternTab, setPatternTab] = useState<'books' | 'cheatsheet'>('books');
  const [cheatSheetBooks, setCheatSheetBooks] = useState<PatternCheatSheetBook[] | null>(null);
  const [sheetLoading, setSheetLoading] = useState(false);

  useEffect(() => {
    setPatternTab('books');
  }, [category]);

  useEffect(() => {
    if (category !== 'patterns' || patternTab !== 'cheatsheet' || cheatSheetBooks !== null) return;
    let active = true;
    setSheetLoading(true);
    api
      .getPatternCheatSheet()
      .then((res) => {
        if (active) setCheatSheetBooks(res.books);
      })
      .catch(() => {
        if (active) setCheatSheetBooks([]);
      })
      .finally(() => {
        if (active) setSheetLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category, cheatSheetBooks, patternTab]);

  const categoryTopics = topics.filter(
    (tp) => tp.status === 'active' && (tp.category || 'grammar') === category
  );

  const totalModules = categoryTopics.reduce((sum, tp) => sum + tp.moduleCount, 0);
  const totalQuestions = categoryTopics.reduce((sum, tp) => sum + tp.questionCount, 0);
  const totalMastered = categoryTopics.reduce(
    (sum, tp) => sum + (tp.progress?.masteredCount ?? 0),
    0
  );
  const overallPct =
    totalQuestions > 0 ? Math.min(100, Math.round((totalMastered / totalQuestions) * 100)) : 0;

  return (
    <div className="space-y-6 sm:space-y-7 animate-fade-in">
      {/* Level-2 Breadcrumb Bar */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 font-medium text-slate-500 hover:bg-slate-200/60 hover:text-slate-800 transition cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{t.breadcrumbHome}</span>
        </button>
        <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
        <span
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 font-bold ${theme.breadcrumbPill}`}
        >
          {meta.name}
        </span>
      </nav>

      {/* Category Hero Banner */}
      <section
        className={`relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br ${theme.bannerBg} text-white p-5 sm:p-8 shadow-xl ${theme.bannerShadow}`}
      >
        <div className="pointer-events-none absolute -right-14 -top-14 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-white/10 blur-2xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex items-center gap-2.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/15 backdrop-blur-xs border border-white/20">
                {getCategoryIcon(category, 'h-5 w-5')}
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                  {t.pillarTag(theme.orderLabel, theme.englishTag)}
                </div>
                <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                  {meta.fullTitle}
                </h1>
              </div>
            </div>
            <p className="text-xs sm:text-base text-white/90 leading-relaxed">
              {meta.level2Desc}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0">
            <div className="rounded-xl sm:rounded-2xl bg-white/12 backdrop-blur-xs border border-white/15 px-3 sm:px-4 py-2.5 text-center">
              <div className="text-lg sm:text-2xl font-extrabold">{categoryTopics.length}</div>
              <div className="text-[11px] text-white/85 mt-0.5">{meta.unitCollectionLabel}</div>
            </div>
            <div className="rounded-xl sm:rounded-2xl bg-white/12 backdrop-blur-xs border border-white/15 px-3 sm:px-4 py-2.5 text-center">
              <div className="text-lg sm:text-2xl font-extrabold">{totalModules}</div>
              <div className="text-[11px] text-white/85 mt-0.5">{meta.unitLevelLabel}</div>
            </div>
            <div className="rounded-xl sm:rounded-2xl bg-white/12 backdrop-blur-xs border border-white/15 px-3 sm:px-4 py-2.5 text-center">
              <div className="text-lg sm:text-2xl font-extrabold">{overallPct}%</div>
              <div className="text-[11px] text-white/85 mt-0.5">{t.pillarMasteryLabel}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Patterns Pillar Tab Switcher: Textbooks vs All-Patterns Master Cheat Sheet */}
      {category === 'patterns' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="grid grid-cols-2 sm:inline-flex rounded-2xl bg-slate-200/70 p-1 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setPatternTab('books')}
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-3.5 sm:px-5 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                patternTab === 'books'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.patternTabBooks}</span>
            </button>
            <button
              type="button"
              onClick={() => setPatternTab('cheatsheet')}
              className={`inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-xl px-3.5 sm:px-5 py-2 text-xs sm:text-sm font-bold transition cursor-pointer ${
                patternTab === 'cheatsheet'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpenCheck className="h-4 w-4 shrink-0" />
              <span className="truncate">{t.patternTabMasterSheet}</span>
            </button>
          </div>
          {patternTab === 'books' && (
            <button
              type="button"
              onClick={() => setPatternTab('cheatsheet')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 px-3.5 py-2 text-xs sm:text-sm font-bold text-emerald-800 transition cursor-pointer"
            >
              <BookOpenCheck className="h-4 w-4 shrink-0" />
              <span>{t.patternQuickOpenSheet}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {category === 'patterns' && patternTab === 'cheatsheet' ? (
        sheetLoading || cheatSheetBooks === null ? (
          <div className="space-y-4">
            <div className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-56 rounded-2xl bg-white border border-slate-200 animate-pulse" />
              ))}
            </div>
          </div>
        ) : (
          <PatternCheatSheet books={cheatSheetBooks} onOpenBook={onSelectTopic} />
        )
      ) : (
      /* Level-2 Sub-Topics / Books Section */
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
              <Layers className="h-5 w-5 text-slate-600" />
              {meta.level2Heading}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{meta.level2Sub}</p>
          </div>
          <span className="text-xs font-semibold text-slate-400">
            {t.categoryItemCount(categoryTopics.length, totalQuestions, category)}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {categoryTopics.map((topic, index) => {
            const mastered = topic.progress?.masteredCount ?? 0;
            const total = topic.questionCount || 1;
            const pct = Math.min(100, Math.round((mastered / total) * 100));
            const numLabel = String(index + 1).padStart(2, '0');

            return (
              <div
                key={topic.slug}
                onClick={() => onSelectTopic(topic.slug)}
                className={`group relative overflow-hidden flex flex-col justify-between rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 pl-6 sm:pl-8 pr-5 sm:pr-7 py-5 sm:py-6 shadow-xs hover:shadow-xl transition-all duration-200 cursor-pointer ${theme.cardHoverBorder}`}
              >
                {/* Distinct Level-2 left vertical accent bar */}
                <div className={`absolute left-0 top-0 bottom-0 w-1.5 ${theme.leftAccent}`} />

                <div>
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-colors ${theme.iconBg} ${theme.iconHover}`}
                    >
                      {getTopicIcon(topic.icon)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-bold ${theme.pillBg} ${theme.pillText}`}
                        >
                          {meta.itemBadgePrefix} {numLabel}
                        </span>
                        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          {t.subTopicMetaBadge(topic.moduleCount, topic.questionCount, category)}
                        </span>
                      </div>

                      <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 group-hover:text-slate-950 leading-snug">
                        {pickField(topic.i18n, 'title', topic.title)}
                      </h3>
                      <p className="text-xs font-medium text-slate-500 mt-0.5 break-words">
                        {pickField(topic.i18n, 'subtitle', topic.subtitle)}
                      </p>
                    </div>
                  </div>

                  <p className="mt-3.5 text-sm text-slate-600 leading-relaxed">
                    {pickField(topic.i18n, 'description', topic.description)}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
                  {topic.progress && (
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                        <span className="text-slate-500 font-medium inline-flex items-center gap-1">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                          {t.masteredCount(mastered, topic.questionCount)}
                        </span>
                        <span className={`font-semibold ${theme.pillText}`}>
                          {topic.progress.attempts > 0 ? (
                            <span className="inline-flex items-center gap-1">
                              <Trophy className="h-3.5 w-3.5 text-amber-500" />
                              {t.bestScoreLabel(topic.progress.bestScore)}
                            </span>
                          ) : (
                            t.notStarted
                          )}
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${theme.progressBar} transition-all duration-500`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-xs text-slate-400">{meta.cardFooterHint}</span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs sm:text-sm font-bold transition-colors ${theme.ctaBg} ${theme.ctaText}`}
                    >
                      {meta.enterItemCta}
                      <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      )}
    </div>
  );
};
