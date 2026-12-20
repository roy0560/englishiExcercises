import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  History,
  ShieldCheck,
  UserCheck,
  RefreshCw,
} from 'lucide-react';
import { api } from './api';
import { useI18n } from './i18n';
import type {
  I18nFieldMap,
  InProgressSession,
  Learner,
  LearnerHistoryData,
  PracticeQuestion,
  PublicStats,
  SessionDetail,
  TopicCategory,
  TopicDetailData,
  TopicSummary,
} from './types';
import { LanguageSwitcher } from './components/LanguageSwitcher';
import { NameGateModal } from './components/NameGateModal';
import { TopicsHub } from './components/TopicsHub';
import { CategoryHub } from './components/CategoryHub';
import { TopicDetail } from './components/TopicDetail';
import { PracticeSession } from './components/PracticeSession';
import { SessionReview } from './components/SessionReview';
import { HistoryView } from './components/HistoryView';
import { AdminDashboard } from './components/AdminDashboard';

type AppView =
  | { name: 'hub' }
  | { name: 'category'; category: TopicCategory }
  | { name: 'topic'; slug: string }
  | {
      name: 'practice';
      topicSlug: string;
      topicTitle: string;
      topicI18n?: I18nFieldMap;
      moduleSlug?: string;
      moduleTitle?: string;
      moduleI18n?: I18nFieldMap;
      mode: 'module' | 'quiz' | 'wrong_review';
      inProgressSession: InProgressSession | null;
      questions: PracticeQuestion[];
    }
  | {
      name: 'review';
      session: SessionDetail;
      returnTo: 'topic' | 'history' | 'admin';
      retryConfig?: {
        topicSlug: string;
        moduleSlug?: string;
        mode: 'module' | 'quiz' | 'wrong_review';
        limit?: number;
      };
    }
  | { name: 'history' }
  | { name: 'admin' };

const LEARNER_NAME_KEY = 'grammarflow_learner_name';

function isAdminPath() {
  return window.location.pathname.replace(/\/+$/, '') === '/admin';
}

export default function App() {
  const { t } = useI18n();
  const [learner, setLearner] = useState<Learner | null>(null);
  const [showNameModal, setShowNameModal] = useState(false);
  const [isSwitchingName, setIsSwitchingName] = useState(false);

  const [view, setView] = useState<AppView>(() =>
    isAdminPath() ? { name: 'admin' } : { name: 'hub' }
  );
  const [topics, setTopics] = useState<TopicSummary[]>([]);
  const [topicsLoading, setTopicsLoading] = useState(true);
  const [topicDetail, setTopicDetail] = useState<TopicDetailData | null>(null);
  const [historyData, setHistoryData] = useState<LearnerHistoryData | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [publicStats, setPublicStats] = useState<PublicStats | null>(null);
  const [toastError, setToastError] = useState('');

  const visitRecordedRef = useRef(false);
  const topicsCountRef = useRef(0);
  const topicDetailCacheRef = useRef<Map<string, TopicDetailData>>(new Map());
  const activeTopicSlugRef = useRef<string | null>(null);

  const loadPublicStats = useCallback(async () => {
    try {
      const stats = await api.getPublicStats();
      setPublicStats(stats);
    } catch {
      // non-critical
    }
  }, []);

  const loadTopics = useCallback(
    async (learnerId?: number) => {
      if (topicsCountRef.current === 0) {
        setTopicsLoading(true);
      }
      try {
        const res = await api.getTopics(learnerId);
        topicsCountRef.current = res.topics.length;
        setTopics(res.topics);
      } catch (err: unknown) {
        setToastError(err instanceof Error ? err.message : t.errLoadTopics);
      } finally {
        setTopicsLoading(false);
      }
    },
    [t.errLoadTopics]
  );

  const refreshLearner = useCallback(async (name: string) => {
    const identified = await api.identifyLearner(name);
    localStorage.setItem(LEARNER_NAME_KEY, identified.name);
    setLearner(identified);
    return identified;
  }, []);

  useEffect(() => {
    const onPopState = () => {
      if (isAdminPath()) {
        setView({ name: 'admin' });
        setShowNameModal(false);
      } else {
        setView({ name: 'hub' });
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToAdmin = () => {
    if (!isAdminPath()) {
      window.history.pushState({}, '', '/admin');
    }
    setShowNameModal(false);
    activeTopicSlugRef.current = null;
    setView({ name: 'admin' });
    window.scrollTo(0, 0);
  };

  const navigateToHub = useCallback(() => {
    if (isAdminPath()) {
      window.history.pushState({}, '', '/');
    }
    activeTopicSlugRef.current = null;
    setView({ name: 'hub' });
    window.scrollTo(0, 0);
    loadTopics(learner?.id);
    if (!learner) {
      setShowNameModal(true);
    }
  }, [learner, loadTopics]);

  useEffect(() => {
    async function init() {
      const savedName = localStorage.getItem(LEARNER_NAME_KEY);
      let currentLearner: Learner | null = null;
      const onAdmin = isAdminPath();

      if (savedName) {
        try {
          currentLearner = await refreshLearner(savedName);
        } catch {
          if (!onAdmin) setShowNameModal(true);
        }
      } else if (!onAdmin) {
        setShowNameModal(true);
      }

      if (!visitRecordedRef.current && !onAdmin) {
        visitRecordedRef.current = true;
        api.recordVisit(window.location.pathname, currentLearner?.name || '').catch(() => {});
      }

      await Promise.all([loadTopics(currentLearner?.id), loadPublicStats()]);
    }
    init();
  }, [loadPublicStats, loadTopics, refreshLearner]);

  async function handleIdentifySubmit(name: string) {
    const identified = await refreshLearner(name);
    setShowNameModal(false);
    setIsSwitchingName(false);
    await Promise.all([loadTopics(identified.id), loadPublicStats()]);
    if (view.name === 'topic') {
      const detail = await api.getTopicDetail(view.slug, identified.id);
      topicDetailCacheRef.current.set(`${identified.id}:${view.slug}`, detail);
      setTopicDetail(detail);
    } else if (view.name === 'history') {
      const hist = await api.getLearnerHistory(identified.id);
      setHistoryData(hist);
    }
  }

  function openCategory(category: TopicCategory) {
    setToastError('');
    activeTopicSlugRef.current = null;
    setView({ name: 'category', category });
    window.scrollTo(0, 0);
    loadTopics(learner?.id);
  }

  async function openTopic(slug: string, options?: { waitBeforeRefresh?: Promise<unknown> }) {
    setToastError('');
    const cacheKey = `${learner?.id ?? 0}:${slug}`;
    const cached = topicDetailCacheRef.current.get(cacheKey);
    activeTopicSlugRef.current = slug;

    if (cached) {
      setTopicDetail(cached);
      setView({ name: 'topic', slug });
      window.scrollTo(0, 0);
    }

    try {
      if (options?.waitBeforeRefresh) {
        await options.waitBeforeRefresh.catch(() => {});
      }
      const detail = await api.getTopicDetail(slug, learner?.id);
      topicDetailCacheRef.current.set(cacheKey, detail);
      if (activeTopicSlugRef.current === slug) {
        setTopicDetail(detail);
        if (!cached) {
          setView({ name: 'topic', slug });
          window.scrollTo(0, 0);
        }
      }
    } catch (err: unknown) {
      if (!cached) {
        setToastError(err instanceof Error ? err.message : t.errLoadTopic);
      }
    }
  }

  async function startPractice(config: {
    topicSlug: string;
    mode: 'module' | 'quiz' | 'wrong_review';
    moduleSlug?: string;
    limit?: number;
  }) {
    if (!learner) {
      setShowNameModal(true);
      return;
    }
    setToastError('');
    try {
      const res = await api.getPracticeQuestions({
        ...config,
        learnerId: learner.id,
      });
      if (res.questions.length === 0) {
        setToastError(t.errNoPracticeQuestions);
        return;
      }
      activeTopicSlugRef.current = null;
      setView({
        name: 'practice',
        topicSlug: config.topicSlug,
        topicTitle: res.topic.title,
        topicI18n: res.topic.i18n,
        moduleSlug: config.moduleSlug,
        moduleTitle: res.module?.title,
        moduleI18n: res.module?.i18n,
        mode: config.mode,
        inProgressSession: res.inProgressSession,
        questions: res.questions,
      });
      window.scrollTo(0, 0);
    } catch (err: unknown) {
      setToastError(err instanceof Error ? err.message : t.errLoadQuestions);
    }
  }

  async function openHistory() {
    if (!learner) {
      setShowNameModal(true);
      return;
    }
    activeTopicSlugRef.current = null;
    setView({ name: 'history' });
    window.scrollTo(0, 0);
    if (!historyData) setHistoryLoading(true);
    try {
      const hist = await api.getLearnerHistory(learner.id);
      setHistoryData(hist);
    } catch (err: unknown) {
      setToastError(err instanceof Error ? err.message : t.errLoadHistory);
    } finally {
      setHistoryLoading(false);
    }
  }

  async function inspectSession(sessionId: number, returnTo: 'history' | 'admin') {
    setToastError('');
    try {
      const detail = await api.getSessionDetail(sessionId);
      activeTopicSlugRef.current = null;
      setView({ name: 'review', session: detail, returnTo });
      window.scrollTo(0, 0);
    } catch (err: unknown) {
      setToastError(err instanceof Error ? err.message : t.errLoadSession);
    }
  }

  async function handlePracticeCompleted(result: SessionDetail) {
    const retryConfig =
      view.name === 'practice'
        ? {
            topicSlug: view.topicSlug,
            moduleSlug: view.moduleSlug,
            mode: view.mode,
          }
        : undefined;

    activeTopicSlugRef.current = null;
    setView({
      name: 'review',
      session: result,
      returnTo: 'topic',
      retryConfig,
    });
    window.scrollTo(0, 0);

    if (learner) {
      Promise.all([
        refreshLearner(learner.name),
        loadTopics(learner.id),
        loadPublicStats(),
      ]).catch(() => {});
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-3.5 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
          <button
            onClick={navigateToHub}
            className="flex items-center gap-2 sm:gap-2.5 text-left cursor-pointer group shrink-0 min-w-0"
          >
            <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-200 group-hover:bg-indigo-700 transition">
              <BookOpen className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-extrabold tracking-tight text-slate-900 leading-none truncate">
                GrammarFlow
              </div>
              <div className="text-[11px] font-medium text-slate-400 mt-0.5 hidden sm:block">
                {t.brandSubtitle}
              </div>
            </div>
          </button>

          {/* Desktop & Tablet inline nav */}
          <nav className="hidden sm:flex items-center gap-2">
            <LanguageSwitcher />

            {learner && (
              <button
                onClick={openHistory}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition cursor-pointer ${
                  view.name === 'history'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <History className="h-4 w-4" />
                <span className="hidden lg:inline">{t.navHistory}</span>
                <span className="lg:hidden">{t.navHistoryShort}</span>
              </button>
            )}

            {learner ? (
              <button
                onClick={() => {
                  setIsSwitchingName(true);
                  setShowNameModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 px-3 py-1.5 text-sm font-semibold text-slate-700 transition cursor-pointer"
                title={t.navSwitchTitle}
              >
                <UserCheck className="h-4 w-4 text-indigo-600" />
                <span className="max-w-[96px] truncate">{learner.name}</span>
                <RefreshCw className="h-3 w-3 text-slate-400" />
              </button>
            ) : (
              <button
                onClick={() => {
                  setIsSwitchingName(false);
                  setShowNameModal(true);
                }}
                className="rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                {t.navEnterName}
              </button>
            )}
          </nav>

          {/* Mobile Row 1 right: Language Switcher */}
          <div className="sm:hidden shrink-0">
            <LanguageSwitcher compact />
          </div>
        </div>

        {/* Mobile Row 2: Learner chip + History button (spacious & zero overflow on 320px+) */}
        <div className="sm:hidden border-t border-slate-100 bg-slate-50/70 px-3.5 py-2 flex items-center justify-between gap-2">
          {learner ? (
            <button
              onClick={() => {
                setIsSwitchingName(true);
                setShowNameModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 max-w-[52%] cursor-pointer"
              title={t.navSwitchTitle}
            >
              <UserCheck className="h-3.5 w-3.5 shrink-0 text-indigo-600" />
              <span className="truncate">{learner.name}</span>
              <RefreshCw className="h-3 w-3 shrink-0 text-slate-400" />
            </button>
          ) : (
            <button
              onClick={() => {
                setIsSwitchingName(false);
                setShowNameModal(true);
              }}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              {t.navEnterName}
            </button>
          )}

          {learner && (
            <button
              onClick={openHistory}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer shrink-0 ${
                view.name === 'history'
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>{t.navHistory}</span>
            </button>
          )}
        </div>
      </header>

      {/* Error Toast */}
      {toastError && (
        <div className="mx-auto max-w-6xl w-full px-4 sm:px-6 pt-4">
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-800 flex items-center justify-between">
            <span>{toastError}</span>
            <button
              onClick={() => setToastError('')}
              className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 mx-auto max-w-6xl w-full px-3.5 sm:px-6 py-5 sm:py-8">
        {view.name === 'hub' && (
          <TopicsHub
            learner={learner}
            topics={topics}
            publicStats={publicStats}
            loading={topicsLoading}
            onSelectCategory={openCategory}
            onSelectTopic={openTopic}
            onOpenHistory={openHistory}
          />
        )}

        {view.name === 'category' && (
          <CategoryHub
            category={view.category}
            topics={topics}
            onBackHome={navigateToHub}
            onSelectTopic={openTopic}
          />
        )}

        {view.name === 'topic' && topicDetail && (
          <TopicDetail
            topic={topicDetail}
            onBackHome={navigateToHub}
            onBackCategory={openCategory}
            onStartPractice={startPractice}
          />
        )}

        {view.name === 'practice' && learner && (
          <PracticeSession
            learnerId={learner.id}
            topicSlug={view.topicSlug}
            topicTitle={view.topicTitle}
            topicI18n={view.topicI18n}
            moduleSlug={view.moduleSlug}
            moduleTitle={view.moduleTitle}
            moduleI18n={view.moduleI18n}
            mode={view.mode}
            inProgressSession={view.inProgressSession}
            questions={view.questions}
            onExit={(pendingSave) => {
              openTopic(view.topicSlug, { waitBeforeRefresh: pendingSave });
              (pendingSave || Promise.resolve())
                .catch(() => {})
                .then(() => {
                  refreshLearner(learner.name).catch(() => {});
                  loadTopics(learner.id).catch(() => {});
                });
            }}
            onCompleted={handlePracticeCompleted}
          />
        )}

        {view.name === 'review' && (
          <SessionReview
            session={view.session}
            backLabel={
              view.returnTo === 'admin'
                ? t.returnAdmin
                : view.returnTo === 'history'
                ? t.returnHistory
                : t.returnTopic
            }
            onBack={() => {
              if (view.returnTo === 'admin') {
                setView({ name: 'admin' });
              } else if (view.returnTo === 'history') {
                openHistory();
              } else if (view.session.topicSlug) {
                openTopic(view.session.topicSlug);
              } else {
                setView({ name: 'hub' });
              }
            }}
            onRetry={
              view.retryConfig ? () => startPractice(view.retryConfig!) : undefined
            }
          />
        )}

        {view.name === 'history' && (
          <HistoryView
            data={historyData}
            loading={historyLoading}
            onBack={() => {
              setView({ name: 'hub' });
              loadTopics(learner?.id);
            }}
            onViewSession={(id) => inspectSession(id, 'history')}
            onPracticeWrong={(slug) => startPractice({ topicSlug: slug, mode: 'wrong_review' })}
          />
        )}

        {view.name === 'admin' && (
          <AdminDashboard
            onBack={navigateToHub}
            onInspectSession={(id) => inspectSession(id, 'admin')}
            onContentSynced={() => {
              topicDetailCacheRef.current.clear();
              loadTopics(learner?.id);
              loadPublicStats();
            }}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200/80 bg-white py-4 mt-8">
        <div className="mx-auto max-w-6xl px-3.5 sm:px-6 flex items-center justify-between gap-2 text-[11px] sm:text-xs text-slate-400">
          {publicStats ? (
            <span className="leading-relaxed">
              {t.footerStats(
                publicStats.totalVisits,
                publicStats.uniqueVisitors,
                publicStats.totalSessions
              )}
            </span>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={navigateToAdmin}
            className="p-1 shrink-0 text-slate-300 hover:text-slate-500 transition cursor-pointer"
            aria-label="Admin"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
          </button>
        </div>
      </footer>

      {/* Name Gate Modal */}
      {showNameModal && (
        <NameGateModal
          initialName={isSwitchingName ? learner?.name || '' : ''}
          isSwitching={isSwitchingName}
          onSubmit={handleIdentifySubmit}
          onCancel={
            isSwitchingName
              ? () => {
                  setShowNameModal(false);
                  setIsSwitchingName(false);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}
