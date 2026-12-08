import React, { useEffect, useState } from 'react';
import {
  History,
  Flame,
  Eye,
  Clock,
  Lightbulb,
  Play,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import { useI18n } from '../i18n';
import { getCorrectSpokenEnglish, stopSpeaking } from '../speech';
import { AudioButton } from './AudioButton';
import type { LearnerHistoryData, Locale } from '../types';

interface HistoryViewProps {
  data: LearnerHistoryData | null;
  loading: boolean;
  onBack: () => void;
  onViewSession: (sessionId: number) => void;
  onPracticeWrong: (topicSlug: string) => void;
}

function formatUtcToLocal(utcStr: string, locale: Locale) {
  if (!utcStr) return '-';
  const d = new Date(utcStr.includes('T') ? utcStr : `${utcStr.replace(' ', 'T')}Z`);
  if (Number.isNaN(d.getTime())) return utcStr;
  const intlLocale =
    locale === 'en' ? 'en-US' : locale === 'ja' ? 'ja-JP' : locale === 'th' ? 'th-TH' : locale;
  return d.toLocaleString(intlLocale, {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  data,
  loading,
  onBack,
  onViewSession,
  onPracticeWrong,
}) => {
  const { locale, t, pick, pickField } = useI18n();
  const [tab, setTab] = useState<'sessions' | 'wrong'>('sessions');

  useEffect(() => () => stopSpeaking(), []);

  if (loading || !data) {
    return (
      <div className="space-y-4">
        <div className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  const wrongByTopic = new Map<string, { title: string; count: number }>();
  for (const wq of data.wrongQuestions) {
    const existing = wrongByTopic.get(wq.topicSlug);
    const title = pickField(wq.topicI18n, 'title', wq.topicTitle);
    if (existing) existing.count++;
    else wrongByTopic.set(wq.topicSlug, { title, count: 1 });
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600 mb-2 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            {t.backHome}
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {t.historyTitle(data.learner.name)}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">{t.historySub}</p>
        </div>

        <div className="grid grid-cols-2 sm:inline-flex rounded-2xl bg-slate-200/70 p-1 w-full sm:w-auto">
          <button
            onClick={() => setTab('sessions')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
              tab === 'sessions' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            <History className="h-4 w-4 shrink-0" />
            <span className="truncate">{t.tabSessions(data.sessions.length)}</span>
          </button>
          <button
            onClick={() => setTab('wrong')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold transition cursor-pointer ${
              tab === 'wrong' ? 'bg-white text-rose-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            <Flame className="h-4 w-4 shrink-0" />
            <span className="truncate">{t.tabWrongBank(data.wrongQuestions.length)}</span>
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">{t.kpiTotalSessions}</div>
          <div className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">{data.summary.sessionCount}</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">{t.kpiTotalAnswered}</div>
          <div className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1">{data.summary.totalAnswered}</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">{t.kpiAvgAccuracy}</div>
          <div className="text-xl sm:text-2xl font-extrabold text-indigo-600 mt-1">{data.summary.avgScore}%</div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">{t.kpiPendingWrong}</div>
          <div className="text-xl sm:text-2xl font-extrabold text-rose-600 mt-1">{data.wrongQuestions.length}</div>
        </div>
      </div>

      {tab === 'sessions' ? (
        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          {data.sessions.length === 0 ? (
            <div className="p-10 text-center text-slate-500">{t.noSessionsYet}</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.sessions.map((s) => (
                <div
                  key={s.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900">
                        {pickField(s.topicI18n, 'title', s.topicTitle)}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                        {s.moduleTitle
                          ? pickField(s.moduleI18n, 'title', s.moduleTitle)
                          : s.mode === 'wrong_review'
                          ? t.modeWrongTag
                          : t.modeQuizTag}
                      </span>
                      {s.status === 'in_progress' && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          {t.statusInProgress}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                      <span>{formatUtcToLocal(s.completedAt, locale)}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {t.secondsUnit(s.durationSeconds)}
                      </span>
                      <span>·</span>
                      <span>{t.correctRatio(s.correctCount, s.totalQuestions)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-auto">
                    <span
                      className={`rounded-xl px-3 py-1 text-sm font-extrabold ${
                        s.scorePercent >= 80
                          ? 'bg-emerald-100 text-emerald-800'
                          : s.scorePercent >= 60
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {s.scorePercent}%
                    </span>
                    <button
                      onClick={() => onViewSession(s.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition cursor-pointer"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {t.viewExplanation}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {data.wrongQuestions.length === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
              <CheckCircle2 className="h-10 w-10 text-emerald-500 mx-auto" />
              <div className="font-bold text-slate-800">{t.wrongEmptyTitle}</div>
              <p className="text-sm text-slate-500">{t.wrongEmptySub}</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap gap-3">
                {Array.from(wrongByTopic.entries()).map(([slug, info]) => (
                  <button
                    key={slug}
                    onClick={() => onPracticeWrong(slug)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-rose-100 hover:bg-rose-700 transition cursor-pointer"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    {t.retryAllWrong(info.title, info.count)}
                  </button>
                ))}
              </div>

              {data.wrongQuestions.map((wq) => {
                const ctxText = pickField(wq.i18n, 'contextSentence', wq.contextSentence);
                const tipText = pickField(wq.i18n, 'tip', wq.tip);
                const spokenCorrect = getCorrectSpokenEnglish({
                  type: wq.type,
                  contextSentence: ctxText,
                  acceptedAnswers: wq.acceptedAnswers,
                  options: wq.options,
                });

                return (
                  <div
                    key={wq.id}
                    className="rounded-2xl bg-white border border-rose-200/80 p-5 sm:p-6 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {pickField(wq.topicI18n, 'title', wq.topicTitle)} ·{' '}
                        {pickField(wq.i18n, 'grammarPoint', wq.grammarPoint)}
                      </span>
                      <span className="text-xs text-slate-400">
                        {t.lastWrongAt}
                        {formatUtcToLocal(wq.lastAnsweredAt, locale)}
                      </span>
                    </div>

                    <h3 className="font-bold text-slate-900">
                      {pickField(wq.i18n, 'prompt', wq.prompt)}
                    </h3>
                    {ctxText && (
                      <p className="rounded-xl bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-800">
                        {ctxText}
                      </p>
                    )}

                    {wq.options &&
                      wq.options.length > 0 &&
                      (wq.type === 'single_choice' ||
                        wq.type === 'category_match' ||
                        wq.type === 'error_correction') && (
                        <div className="grid grid-cols-1 gap-1.5">
                          {wq.options.map((opt, optIdx) => {
                            const letter = String.fromCharCode(65 + optIdx);
                            const optLabel = pick(opt.label, opt.value);
                            const isAccepted = wq.acceptedAnswers.some(
                              (a) => a.toLowerCase() === opt.value.toLowerCase()
                            );
                            const isLastPick =
                              (wq.lastUserAnswer || '').toLowerCase() === opt.value.toLowerCase();
                            const cls = isAccepted
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-950 font-semibold'
                              : isLastPick
                              ? 'border-rose-300 bg-rose-50 text-rose-950 font-semibold'
                              : 'border-slate-200/80 bg-slate-50/50 text-slate-600';
                            return (
                              <div
                                key={opt.value}
                                className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs sm:text-sm ${cls}`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-bold">{letter}.</span>
                                  <span className="break-words">{optLabel}</span>
                                </div>
                                {isAccepted && (
                                  <span className="shrink-0 text-[11px] font-bold text-emerald-700">
                                    ✓ {t.optionBadgeCorrect}
                                  </span>
                                )}
                                {!isAccepted && isLastPick && (
                                  <span className="shrink-0 text-[11px] font-bold text-rose-700">
                                    ✗ {t.optionBadgeYourWrong}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <div className="rounded-xl bg-rose-50 px-3.5 py-2.5 border border-rose-200">
                        <span className="text-xs text-rose-700 font-semibold block">
                          {t.lastAnswer}
                        </span>
                        <span className="font-semibold text-rose-900">
                          {wq.lastUserAnswer || t.notAnswered}
                        </span>
                      </div>
                      <div className="rounded-xl bg-emerald-50 px-3.5 py-2.5 border border-emerald-200 space-y-2">
                        <div>
                          <span className="text-xs text-emerald-700 font-semibold block">
                            {t.standardAnswer}
                          </span>
                          <span className="font-semibold text-emerald-900 break-words">
                            {wq.acceptedAnswers.join(' / ')}
                          </span>
                        </div>
                        {spokenCorrect && (
                          <AudioButton
                            text={spokenCorrect}
                            audioId={`wrong-${wq.id}`}
                            label={t.audioPlayCorrect}
                            showSlow
                            variant="emerald"
                          />
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                      {pickField(wq.i18n, 'explanation', wq.explanation)}
                    </p>
                    {tipText && (
                      <div className="flex items-start gap-2 rounded-xl bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
                        <Lightbulb className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
                        <span>{tipText}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
};
