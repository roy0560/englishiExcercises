import React from 'react';
import {
  GitBranch,
  MessageSquareText,
  Link as LinkIcon,
  Clock,
  PlusCircle,
  BookOpen,
  ArrowRight,
  Trophy,
  CheckCircle2,
  Layers,
  Sparkles,
  Eye,
  Users,
  FolderPlus,
} from 'lucide-react';
import { useI18n } from '../i18n';
import type { Learner, PublicStats, TopicSummary } from '../types';

interface TopicsHubProps {
  learner: Learner | null;
  topics: TopicSummary[];
  publicStats: PublicStats | null;
  loading: boolean;
  onSelectTopic: (slug: string) => void;
  onOpenHistory: () => void;
}

function getTopicIcon(icon: string) {
  switch (icon) {
    case 'git-branch':
      return <GitBranch className="h-6 w-6" />;
    case 'message-square':
      return <MessageSquareText className="h-6 w-6" />;
    case 'link':
      return <LinkIcon className="h-5 w-5" />;
    case 'clock':
      return <Clock className="h-5 w-5" />;
    case 'plus-circle':
      return <PlusCircle className="h-5 w-5" />;
    default:
      return <BookOpen className="h-6 w-6" />;
  }
}

export const TopicsHub: React.FC<TopicsHubProps> = ({
  learner,
  topics,
  publicStats,
  loading,
  onSelectTopic,
  onOpenHistory,
}) => {
  const { t, pickField } = useI18n();
  const activeTopics = topics.filter((tp) => tp.status === 'active');
  const upcomingTopics = topics.filter((tp) => tp.status !== 'active');

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 text-white p-5 sm:p-9 shadow-xl shadow-indigo-200/60">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-sky-400/20 blur-2xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 sm:gap-6">
          <div className="space-y-2.5 sm:space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] sm:text-xs font-medium backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>{t.heroBadge}</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight leading-snug">
              {learner ? t.heroGreeting(learner.name) : t.heroGuest}
            </h1>
            <p className="text-indigo-100 text-xs sm:text-base leading-relaxed">{t.heroDesc}</p>
          </div>

          {learner && (
            <div className="grid grid-cols-3 gap-2 sm:gap-4 shrink-0">
              <div className="rounded-xl sm:rounded-2xl bg-white/12 backdrop-blur-xs border border-white/15 px-2 sm:px-4 py-2.5 sm:py-3 text-center">
                <div className="text-xl sm:text-2xl font-extrabold">{learner.summary.sessionCount}</div>
                <div className="text-[11px] sm:text-xs text-indigo-100 mt-0.5 leading-tight">{t.statSessions}</div>
              </div>
              <div className="rounded-xl sm:rounded-2xl bg-white/12 backdrop-blur-xs border border-white/15 px-2 sm:px-4 py-2.5 sm:py-3 text-center">
                <div className="text-xl sm:text-2xl font-extrabold">{learner.summary.avgScore}%</div>
                <div className="text-[11px] sm:text-xs text-indigo-100 mt-0.5 leading-tight">{t.statAvgScore}</div>
              </div>
              <button
                onClick={onOpenHistory}
                className="rounded-xl sm:rounded-2xl bg-white text-indigo-700 hover:bg-indigo-50 px-2 sm:px-4 py-2.5 sm:py-3 text-center transition shadow-sm cursor-pointer"
              >
                <div className="text-xl sm:text-2xl font-extrabold">{learner.summary.bestScore}%</div>
                <div className="text-[11px] sm:text-xs font-semibold text-indigo-600 mt-0.5 leading-tight">{t.statBestReview}</div>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Active Learning Topics */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2">
              <Layers className="h-5 w-5 text-indigo-600" />
              {t.activeTopicsTitle}
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">{t.activeTopicsSub}</p>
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
            <div className="h-56 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {activeTopics.map((topic) => {
              const mastered = topic.progress?.masteredCount ?? 0;
              const total = topic.questionCount || 1;
              const pct = Math.min(100, Math.round((mastered / total) * 100));

              return (
                <div
                  key={topic.slug}
                  onClick={() => onSelectTopic(topic.slug)}
                  className="group relative flex flex-col justify-between rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-7 shadow-xs hover:shadow-xl hover:shadow-indigo-100/70 hover:border-indigo-300 transition-all duration-200 cursor-pointer"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start sm:items-center gap-3 sm:gap-3.5 min-w-0">
                        <div className="flex h-11 w-11 sm:h-13 sm:w-13 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                          {getTopicIcon(topic.icon)}
                        </div>
                        <div className="min-w-0">
                          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] sm:text-xs font-semibold text-emerald-700 mb-1">
                            {t.topicOpenBadge(topic.moduleCount, topic.questionCount)}
                          </span>
                          <h3 className="text-lg sm:text-xl font-bold text-slate-900 group-hover:text-indigo-700 transition-colors leading-snug">
                            {pickField(topic.i18n, 'title', topic.title)}
                          </h3>
                          <p className="text-xs font-medium text-slate-500 mt-0.5 break-words">
                            {pickField(topic.i18n, 'subtitle', topic.subtitle)}
                          </p>
                        </div>
                      </div>
                    </div>

                    <p className="mt-3.5 sm:mt-4 text-sm text-slate-600 leading-relaxed">
                      {pickField(topic.i18n, 'description', topic.description)}
                    </p>
                  </div>

                  <div className="mt-5 sm:mt-6 pt-4 sm:pt-5 border-t border-slate-100 space-y-3">
                    {topic.progress && (
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                          <span className="text-slate-500 font-medium inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                            {t.masteredCount(mastered, topic.questionCount)}
                          </span>
                          <span className="font-semibold text-indigo-600">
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
                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                      <span className="text-xs text-slate-400">{t.topicCardMeta}</span>
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 group-hover:translate-x-1 transition-transform">
                        {t.enterTopic}
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Extensible / Reserved Future Topic Slots */}
      {upcomingTopics.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-800 flex items-center gap-2">
                <FolderPlus className="h-5 w-5 text-slate-400" />
                {t.upcomingTitle}
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                {t.upcomingDesc1}
                <code className="rounded bg-slate-200/70 px-1.5 py-0.5 text-slate-700 font-mono text-xs">
                  ./lerningContent
                </code>
                {t.upcomingDesc2}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {upcomingTopics.map((slot) => (
              <div
                key={slot.slug}
                className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-slate-200 text-slate-400">
                      {getTopicIcon(slot.icon)}
                    </div>
                    <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                      {t.reservedBadge}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-700">
                    {pickField(slot.i18n, 'title', slot.title)}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {pickField(slot.i18n, 'subtitle', slot.subtitle)}
                  </p>
                  <p className="text-xs text-slate-500 mt-2.5 leading-relaxed">
                    {pickField(slot.i18n, 'description', slot.description)}
                  </p>
                </div>
                <div className="mt-4 pt-3 border-t border-slate-200/70 text-[11px] text-slate-400 font-mono break-all">
                  content/topics/{slot.slug}.json
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
