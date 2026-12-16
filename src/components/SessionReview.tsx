import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Trophy,
  Clock,
  Lightbulb,
  ArrowLeft,
  RotateCcw,
  Filter,
} from 'lucide-react';
import { useI18n } from '../i18n';
import {
  extractSpokenEnglish,
  getCorrectSpokenEnglish,
  isEnglishSentence,
  stopSpeaking,
} from '../speech';
import { AudioButton } from './AudioButton';
import { SegmentReplayButton, stopDictationAudio } from './DictationAudioPlayer';
import type { QuestionOption, SessionDetail } from '../types';

interface SessionReviewProps {
  session: SessionDetail;
  onBack: () => void;
  onRetry?: () => void;
  backLabel: string;
}

export const SessionReview: React.FC<SessionReviewProps> = ({
  session,
  onBack,
  onRetry,
  backLabel,
}) => {
  const { t, pick, pickField } = useI18n();
  const [filter, setFilter] = useState<'all' | 'wrong' | 'correct'>('all');

  useEffect(() => () => {
    stopSpeaking();
    stopDictationAudio();
  }, []);

  const wrongCount = session.totalQuestions - session.correctCount;
  const filteredItems = session.items.filter((item) => {
    if (filter === 'wrong') return !item.isCorrect;
    if (filter === 'correct') return item.isCorrect;
    return true;
  });

  const scoreTone =
    session.scorePercent >= 90
      ? 'from-emerald-600 to-teal-600'
      : session.scorePercent >= 70
      ? 'from-indigo-600 to-violet-600'
      : 'from-amber-500 to-orange-600';

  const praise =
    session.scorePercent === 100
      ? t.praise100
      : session.scorePercent >= 85
      ? t.praise85
      : session.scorePercent >= 60
      ? t.praise60
      : t.praiseLow;

  const mins = Math.floor(session.durationSeconds / 60);
  const secs = session.durationSeconds % 60;

  const displayOptionLabel = (answer: string, options: QuestionOption[]) => {
    if (!answer) return t.notAnswered;
    const match = options.find((o) => o.value.toLowerCase() === answer.toLowerCase());
    return match ? pick(match.label, answer) : answer;
  };

  const topicLabel = pickField(session.topicI18n, 'title', session.topicTitle);
  const moduleLabel = session.moduleTitle
    ? pickField(session.moduleI18n, 'title', session.moduleTitle)
    : '';

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-fade-in">
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-indigo-600 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </button>
        {onRetry && (
          <button
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 transition cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            {t.retryBtn}
          </button>
        )}
      </div>

      {/* Score Summary Card */}
      <div className={`rounded-2xl sm:rounded-3xl bg-gradient-to-br ${scoreTone} text-white p-5 sm:p-8 shadow-lg`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 sm:gap-6">
          <div className="space-y-2 min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold max-w-full">
              <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-200" />
              <span className="truncate">
                {session.learnerName} · {topicLabel}
                {moduleLabel ? ` / ${moduleLabel}` : ''}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              {t.scoreHeading(session.scorePercent)}
            </h1>
            <p className="text-xs sm:text-base text-white/90 max-w-xl leading-relaxed">{praise}</p>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0">
            <div className="rounded-xl sm:rounded-2xl bg-white/15 px-2.5 sm:px-4 py-2.5 sm:py-3 text-center">
              <div className="text-lg sm:text-2xl font-extrabold">
                {session.correctCount}/{session.totalQuestions}
              </div>
              <div className="text-[11px] sm:text-xs text-white/85 mt-0.5">{t.statCorrectCount}</div>
            </div>
            <div className="rounded-xl sm:rounded-2xl bg-white/15 px-2.5 sm:px-4 py-2.5 sm:py-3 text-center">
              <div className="text-lg sm:text-2xl font-extrabold">{wrongCount}</div>
              <div className="text-[11px] sm:text-xs text-white/85 mt-0.5">{t.statWrongCount}</div>
            </div>
            <div className="rounded-xl sm:rounded-2xl bg-white/15 px-2.5 sm:px-4 py-2.5 sm:py-3 text-center">
              <div className="text-sm sm:text-lg font-extrabold flex items-center justify-center gap-1 pt-0.5">
                <Clock className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" />
                <span className="truncate">{t.formatDuration(mins, secs)}</span>
              </div>
              <div className="text-[11px] sm:text-xs text-white/85 mt-1">{t.statDuration}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
          <Filter className="h-4 w-4 text-indigo-600" />
          {t.reviewSectionTitle}
        </h2>
        <div className="grid grid-cols-3 sm:inline-flex rounded-xl bg-slate-200/70 p-1 text-xs font-semibold w-full sm:w-auto">
          <button
            onClick={() => setFilter('all')}
            className={`rounded-lg px-2.5 sm:px-3 py-1.5 transition cursor-pointer text-center ${
              filter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            {t.filterAll(session.totalQuestions)}
          </button>
          <button
            onClick={() => setFilter('wrong')}
            className={`rounded-lg px-2.5 sm:px-3 py-1.5 transition cursor-pointer text-center ${
              filter === 'wrong' ? 'bg-white text-rose-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            {t.filterWrong(wrongCount)}
          </button>
          <button
            onClick={() => setFilter('correct')}
            className={`rounded-lg px-2.5 sm:px-3 py-1.5 transition cursor-pointer text-center ${
              filter === 'correct' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'
            }`}
          >
            {t.filterCorrect(session.correctCount)}
          </button>
        </div>
      </div>

      {/* Question Review Cards */}
      <div className="space-y-4">
        {filteredItems.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center text-slate-500">
            {t.noFilterMatch}
          </div>
        ) : (
          filteredItems.map((item, idx) => {
            const feedbackText = pick(item.feedbackNote);
            const tipText = pickField(item.i18n, 'tip', item.tip);
            const gpText = pickField(item.i18n, 'grammarPoint', item.grammarPoint);
            const ctxText = pickField(item.i18n, 'contextSentence', item.contextSentence);
            const spokenCorrect = getCorrectSpokenEnglish({
              type: item.type,
              contextSentence: ctxText,
              acceptedAnswers: item.acceptedAnswers,
              options: item.options,
            });

            const hasChoiceOptions =
              (item.type === 'single_choice' ||
                item.type === 'category_match' ||
                item.type === 'error_correction') &&
              item.options.length > 0;

            return (
              <div
                key={`${item.questionId}-${idx}`}
                className={`rounded-2xl bg-white border p-4 sm:p-6 space-y-3.5 shadow-xs ${
                  item.isCorrect ? 'border-emerald-200/90' : 'border-rose-200'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {item.isCorrect ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {t.badgeCorrect}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800">
                        <XCircle className="h-3.5 w-3.5" />
                        {t.badgeNeedsReview}
                      </span>
                    )}
                    <span className="text-xs font-semibold text-slate-400">#{idx + 1}</span>
                  </div>
                  {gpText && (
                    <span className="rounded-full bg-indigo-50 px-3 py-0.5 text-xs font-semibold text-indigo-700">
                      {gpText}
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {pickField(item.i18n, 'prompt', item.prompt)}
                  </h3>
                  {ctxText && (
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 sm:px-4 py-2.5 text-sm sm:text-base font-medium text-slate-800 border border-slate-100 break-words">
                      <span>{ctxText}</span>
                      {item.type === 'listening_dictation' && item.audioMeta?.audioFile && (
                        <SegmentReplayButton audioMeta={item.audioMeta} />
                      )}
                    </div>
                  )}
                </div>

                {/* Full Options Breakdown for choice questions so user can inspect confusing distractors */}
                {hasChoiceOptions ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-500">
                        {t.optionsReviewTitle}
                      </span>
                      {!item.userAnswer && (
                        <span className="text-xs font-semibold text-rose-600">{t.notAnswered}</span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {item.options.map((opt, optIdx) => {
                        const letter = String.fromCharCode(65 + optIdx);
                        const optLabel = pick(opt.label, opt.value);
                        const isAccepted = item.acceptedAnswers.some(
                          (a) => a.toLowerCase() === opt.value.toLowerCase()
                        );
                        const isUserPick =
                          item.userAnswer.toLowerCase() === opt.value.toLowerCase();

                        let rowCls = 'border-slate-200/80 bg-slate-50/40 text-slate-600';
                        let letterCls = 'bg-slate-200/70 text-slate-600';
                        if (isAccepted) {
                          rowCls = 'border-emerald-400 bg-emerald-50/80 text-emerald-950 font-semibold';
                          letterCls = 'bg-emerald-600 text-white';
                        } else if (isUserPick) {
                          rowCls = 'border-rose-400 bg-rose-50/85 text-rose-950 font-semibold';
                          letterCls = 'bg-rose-600 text-white';
                        }

                        return (
                          <div
                            key={opt.value}
                            className={`flex items-start sm:items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 text-sm ${rowCls}`}
                          >
                            <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                              <span
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${letterCls}`}
                              >
                                {letter}
                              </span>
                              <span className="break-words leading-snug">{optLabel}</span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {isAccepted && isUserPick && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">
                                  <CheckCircle2 className="h-3 w-3" />
                                  {t.optionBadgeYourCorrect}
                                </span>
                              )}
                              {isAccepted && !isUserPick && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 border border-emerald-300 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                                  <CheckCircle2 className="h-3 w-3" />
                                  {t.optionBadgeCorrect}
                                </span>
                              )}
                              {!isAccepted && isUserPick && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white">
                                  <XCircle className="h-3 w-3" />
                                  {t.optionBadgeYourWrong}
                                </span>
                              )}
                              {isEnglishSentence(optLabel) && (
                                <AudioButton
                                  text={extractSpokenEnglish(optLabel)}
                                  audioId={`review-opt-${item.questionId}-${opt.value}-${idx}`}
                                  compact
                                  variant="subtle"
                                />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {spokenCorrect && (
                      <div className="pt-1">
                        <AudioButton
                          text={spokenCorrect}
                          audioId={`review-${item.questionId}-${idx}`}
                          label={t.audioPlayCorrect}
                          showSlow
                          variant="emerald"
                        />
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div
                      className={`rounded-xl px-4 py-3 border ${
                        item.isCorrect
                          ? 'bg-emerald-50/70 border-emerald-200'
                          : 'bg-rose-50/70 border-rose-200'
                      }`}
                    >
                      <div className="text-xs font-semibold text-slate-500 mb-1">{t.yourAnswer}</div>
                      <div
                        className={`font-semibold break-words ${
                          item.isCorrect ? 'text-emerald-900' : 'text-rose-900'
                        }`}
                      >
                        {displayOptionLabel(item.userAnswer, item.options)}
                      </div>
                    </div>

                    <div className="rounded-xl bg-emerald-50/50 border border-emerald-200/80 px-4 py-3 space-y-2">
                      <div className="text-xs font-semibold text-slate-500">{t.standardAnswer}</div>
                      <div className="font-semibold text-emerald-900 break-words">
                        {item.acceptedAnswers
                          .map((ans) => displayOptionLabel(ans, item.options))
                          .join('  /  ')}
                      </div>
                      {spokenCorrect && (
                        <div className="pt-0.5">
                          <AudioButton
                            text={spokenCorrect}
                            audioId={`review-${item.questionId}-${idx}`}
                            label={t.audioPlayCorrect}
                            showSlow
                            variant="emerald"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {feedbackText && (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs sm:text-sm font-medium text-amber-950">
                    {t.gradingNotePrefix}
                    {feedbackText}
                  </div>
                )}

                <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 p-4 space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    {t.explanationHeading}
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {pickField(item.i18n, 'explanation', item.explanation)}
                  </p>
                  {tipText && (
                    <div className="flex items-start gap-2 pt-2 border-t border-slate-200/70 text-xs text-amber-900">
                      <Lightbulb className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
                      <span className="font-medium">
                        {t.tipPrefix}
                        {tipText}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
