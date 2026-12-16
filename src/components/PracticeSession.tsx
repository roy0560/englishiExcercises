import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Clock,
  RotateCcw,
  Send,
  Lightbulb,
  BookOpen,
  Sparkles,
  Check,
  Loader2,
  Eye,
} from 'lucide-react';
import { api } from '../api';
import { useI18n } from '../i18n';
import {
  extractSpokenEnglish,
  getCorrectSpokenEnglish,
  isEnglishSentence,
  stopSpeaking,
} from '../speech';
import { AudioButton } from './AudioButton';
import { DictationAudioPlayer, stopDictationAudio } from './DictationAudioPlayer';
import type {
  DictationCheckResult,
  I18nFieldMap,
  InProgressSession,
  PracticeQuestion,
  SessionDetail,
  SingleCheckResult,
} from '../types';

interface PracticeSessionProps {
  learnerId: number;
  topicSlug: string;
  topicTitle: string;
  topicI18n?: I18nFieldMap;
  moduleSlug?: string;
  moduleTitle?: string;
  moduleI18n?: I18nFieldMap;
  mode: 'module' | 'quiz' | 'wrong_review';
  inProgressSession: InProgressSession | null;
  questions: PracticeQuestion[];
  onExit: (pendingSave?: Promise<unknown>) => void;
  onCompleted: (result: SessionDetail) => void;
}

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function assembleClauseTokens(tokens: string[]): string {
  return tokens
    .join(' ')
    .replace(/\s+,/g, ',')
    .replace(/\s+\./g, '.')
    .trim();
}

function restoreClauseSelections(
  questions: PracticeQuestion[],
  savedAnswers: Record<string, string>
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const q of questions) {
    if (q.type !== 'clause_order') continue;
    const saved = (savedAnswers[q.id] || '').trim();
    if (!saved) continue;
    let remaining = saved;
    const matched: string[] = [];
    const available = [...q.options.map((o) => o.value)].sort((a, b) => b.length - a.length);
    while (remaining.length > 0) {
      const idx = available.findIndex((tok) => {
        if (!remaining.startsWith(tok)) return false;
        const nextChar = remaining[tok.length];
        return !nextChar || nextChar === ' ' || nextChar === ',' || nextChar === '.' || tok === ',';
      });
      if (idx === -1) break;
      const tok = available.splice(idx, 1)[0];
      matched.push(tok);
      remaining = remaining.slice(tok.length).trim();
    }
    if (matched.length > 0) result[q.id] = matched;
  }
  return result;
}

export const PracticeSession: React.FC<PracticeSessionProps> = ({
  learnerId,
  topicSlug,
  topicTitle,
  topicI18n,
  moduleSlug,
  moduleTitle,
  moduleI18n,
  mode,
  inProgressSession,
  questions,
  onExit,
  onCompleted,
}) => {
  const { t, pick, pickField } = useI18n();

  const initialAnswers = inProgressSession?.answers || {};
  const firstUnansweredIdx = Math.max(
    0,
    questions.findIndex((q) => !(initialAnswers[q.id] || '').trim())
  );

  const [currentIdx, setCurrentIdx] = useState(
    Object.keys(initialAnswers).length > 0 ? firstUnansweredIdx : 0
  );
  const [answers, setAnswers] = useState<Record<string, string>>(initialAnswers);
  const [clauseSelections, setClauseSelections] = useState<Record<string, string[]>>(() =>
    restoreClauseSelections(questions, initialAnswers)
  );
  // Default to per-question instant review mode (逐題看解析)
  const [feedbackMode, setFeedbackMode] = useState<'exam' | 'instant'>('instant');
  const [instantChecks, setInstantChecks] = useState<Record<string, SingleCheckResult>>({});
  const [dictationFeedback, setDictationFeedback] = useState<Record<string, DictationCheckResult>>({});
  const [dictationAttempts, setDictationAttempts] = useState<Record<string, number>>({});
  const [dictationHintLevel, setDictationHintLevel] = useState<Record<string, number>>({});
  const [checkingSingle, setCheckingSingle] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(inProgressSession?.durationSeconds || 0);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>(
    inProgressSession ? 'saved' : 'idle'
  );
  const [resumedBanner, setResumedBanner] = useState(
    Boolean(inProgressSession && Object.keys(initialAnswers).length > 0)
  );

  const sessionIdRef = useRef<number | null>(inProgressSession?.sessionId ?? null);
  const elapsedRef = useRef<number>(elapsedSeconds);
  const saveQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedValueRef = useRef<Record<string, string>>({ ...initialAnswers });
  const queuedValueRef = useRef<Record<string, string>>({ ...initialAnswers });

  elapsedRef.current = elapsedSeconds;

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => {
      clearInterval(timer);
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      stopSpeaking();
      stopDictationAudio();
    };
  }, []);

  useEffect(() => {
    stopSpeaking();
    stopDictationAudio();
  }, [currentIdx]);

  // Enqueue a single-question save into SQLite sequentially so sessionId is never duplicated
  const persistAnswer = useCallback(
    (questionId: string, value: string, reveal = false) => {
      const trimmed = value.trim();
      if (!trimmed && !reveal) return Promise.resolve(null);
      if (!reveal && queuedValueRef.current[questionId] === trimmed) {
        return Promise.resolve(null);
      }

      queuedValueRef.current[questionId] = trimmed;
      setSaveState('saving');
      setResumedBanner(false);

      const job = saveQueueRef.current
        .catch(() => {})
        .then(async () => {
          const res = await api.saveAnswer({
            sessionId: sessionIdRef.current,
            learnerId,
            topicSlug,
            moduleSlug,
            mode,
            totalQuestions: questions.length,
            durationSeconds: elapsedRef.current,
            questionId,
            userAnswer: trimmed,
            reveal,
          });
          sessionIdRef.current = res.sessionId;
          lastSavedValueRef.current[questionId] = trimmed;
          setSaveState('saved');
          return res;
        })
        .catch((err) => {
          if (queuedValueRef.current[questionId] === trimmed) {
            delete queuedValueRef.current[questionId];
          }
          setSaveState('idle');
          throw err;
        });

      saveQueueRef.current = job;
      return job;
    },
    [learnerId, mode, moduleSlug, questions.length, topicSlug]
  );

  const flushPendingTextSave = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    const q = questions[currentIdx];
    if (!q) return;
    const val = answers[q.id] || '';
    if (val.trim() && lastSavedValueRef.current[q.id] !== val.trim()) {
      persistAnswer(q.id, val, false).catch(() => {});
    }
  }, [answers, currentIdx, persistAnswer, questions]);

  const currentQ = questions[currentIdx];
  const currentAnswer = currentQ ? answers[currentQ.id] || '' : '';
  const currentCheck = currentQ ? instantChecks[currentQ.id] : undefined;
  const answeredCount = questions.filter((q) => (answers[q.id] || '').trim().length > 0).length;

  const localizedTopicTitle = pickField(topicI18n, 'title', topicTitle);
  const sessionHeaderTitle =
    mode === 'module' && moduleTitle
      ? pickField(moduleI18n, 'title', moduleTitle)
      : mode === 'wrong_review'
      ? t.modeTitleWrong(localizedTopicTitle)
      : t.modeTitleQuiz(localizedTopicTitle, questions.length);

  function goToQuestion(nextIdx: number) {
    flushPendingTextSave();
    setCurrentIdx(nextIdx);
  }

  function handleOptionSelect(qId: string, val: string) {
    if (instantChecks[qId]) return;
    setAnswers((prev) => ({ ...prev, [qId]: val }));
    persistAnswer(qId, val, false).catch((err) => {
      setError(err instanceof Error ? err.message : t.saveFailed);
    });
  }

  function handleTextChange(qId: string, val: string) {
    if (instantChecks[qId]) return;
    setAnswers((prev) => ({ ...prev, [qId]: val }));
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    if (val.trim()) {
      debounceTimerRef.current = setTimeout(() => {
        persistAnswer(qId, val, false).catch(() => {});
      }, 550);
    }
  }

  function toggleClauseChip(qId: string, chipVal: string) {
    if (instantChecks[qId]) return;
    setClauseSelections((prev) => {
      const curr = prev[qId] || [];
      const next = curr.includes(chipVal) ? curr.filter((x) => x !== chipVal) : [...curr, chipVal];
      const assembled = assembleClauseTokens(next);
      setAnswers((aPrev) => ({ ...aPrev, [qId]: assembled }));
      if (assembled.trim()) {
        persistAnswer(qId, assembled, false).catch(() => {});
      }
      return { ...prev, [qId]: next };
    });
  }

  function resetClauseChips(qId: string) {
    if (instantChecks[qId]) return;
    setClauseSelections((prev) => ({ ...prev, [qId]: [] }));
    setAnswers((prev) => ({ ...prev, [qId]: '' }));
  }

  async function handleInstantCheck() {
    if (!currentQ || !currentAnswer.trim()) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    const trimmed = currentAnswer.trim();
    setCheckingSingle(true);
    setError('');
    try {
      // If this exact answer is already saved or in-flight to SQLite, avoid waiting behind
      // saveQueueRef (eliminates the double sequential round-trip in instant review mode).
      if (queuedValueRef.current[currentQ.id] === trimmed) {
        const res = await api.checkSingleAnswer(currentQ.id, trimmed);
        setInstantChecks((prev) => ({
          ...prev,
          [currentQ.id]: res,
        }));
      } else {
        const res = await persistAnswer(currentQ.id, currentAnswer, true);
        if (res && res.acceptedAnswers) {
          setInstantChecks((prev) => ({
            ...prev,
            [currentQ.id]: {
              questionId: currentQ.id,
              isCorrect: Boolean(res.isCorrect),
              feedbackNote: res.feedbackNote || '',
              acceptedAnswers: res.acceptedAnswers || [],
              explanation: res.explanation || '',
              grammarPoint: res.grammarPoint || '',
              tip: res.tip || '',
              i18n: res.i18n,
            },
          }));
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.saveFailed);
    } finally {
      setCheckingSingle(false);
    }
  }

  async function handleDictationVerify(opts?: { bumpHint?: boolean; reveal?: boolean }) {
    if (!currentQ) return;
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    const qId = currentQ.id;
    const prevHint = dictationHintLevel[qId] || 0;
    const prevAttempts = dictationAttempts[qId] || 0;
    const isReveal = Boolean(opts?.reveal);
    const isBumpHint = Boolean(opts?.bumpHint);

    let nextHint = prevHint;
    if (isBumpHint) {
      nextHint = Math.min(3, prevHint + 1);
    } else if (!isReveal && prevAttempts >= 1 && prevHint === 0) {
      // Auto-upgrade to word-length hint on repeated wrong attempts
      nextHint = 1;
    }

    setCheckingSingle(true);
    setError('');
    try {
      const res = await api.checkDictation({
        questionId: qId,
        userAnswer: currentAnswer,
        hintLevel: nextHint,
        reveal: isReveal,
      });

      setDictationFeedback((prev) => ({ ...prev, [qId]: res }));
      if (nextHint !== prevHint) {
        setDictationHintLevel((prev) => ({ ...prev, [qId]: nextHint }));
      }
      if (!isBumpHint && !isReveal && !res.isCorrect) {
        setDictationAttempts((prev) => ({ ...prev, [qId]: prevAttempts + 1 }));
      }

      if (currentAnswer.trim()) {
        persistAnswer(qId, currentAnswer, false).catch(() => {});
      }

      if (res.isCorrect || isReveal) {
        setInstantChecks((prev) => ({
          ...prev,
          [qId]: {
            questionId: qId,
            isCorrect: res.isCorrect,
            feedbackNote: '',
            acceptedAnswers: res.acceptedAnswers || (res.fullAnswer ? [res.fullAnswer] : []),
            explanation: res.explanation || '',
            grammarPoint: res.grammarPoint || '',
            tip: res.tip || '',
            i18n: res.i18n,
          },
        }));
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.saveFailed);
    } finally {
      setCheckingSingle(false);
    }
  }

  async function handleSubmitAll() {
    flushPendingTextSave();
    if (answeredCount < questions.length) {
      const ok = window.confirm(t.confirmIncomplete(questions.length - answeredCount));
      if (!ok) return;
    }

    setSubmitting(true);
    setError('');
    try {
      // Wait for any in-flight per-question save before finalizing the session
      await saveQueueRef.current.catch(() => {});
      const payload = {
        sessionId: sessionIdRef.current,
        learnerId,
        topicSlug,
        moduleSlug,
        mode,
        durationSeconds: elapsedSeconds,
        answers: questions.map((q) => ({
          questionId: q.id,
          userAnswer: answers[q.id] || '',
        })),
      };
      const result = await api.submitPractice(payload);
      onCompleted(result);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t.saveFailed);
      setSubmitting(false);
    }
  }

  function handleExitClick() {
    flushPendingTextSave();
    if (answeredCount > 0 && !window.confirm(t.confirmExitSaved)) return;
    onExit(saveQueueRef.current);
  }

  if (!currentQ) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center border border-slate-200">
        <p className="text-slate-600">{t.noQuestions}</p>
        <button
          onClick={() => onExit()}
          className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white cursor-pointer"
        >
          {t.back}
        </button>
      </div>
    );
  }

  const promptText = pickField(currentQ.i18n, 'prompt', currentQ.prompt);
  const contextText = pickField(currentQ.i18n, 'contextSentence', currentQ.contextSentence);
  const spokenContext = extractSpokenEnglish(contextText);
  const spokenCorrect = currentCheck
    ? getCorrectSpokenEnglish({
        type: currentQ.type,
        contextSentence: contextText,
        acceptedAnswers: currentCheck.acceptedAnswers,
        options: currentQ.options,
      })
    : '';

  const renderContextSentence = (sentence: string) => {
    if (!sentence) return null;
    const content =
      currentQ.type === 'fill_blank' && sentence.includes('______') ? (
        <>
          {sentence.split('______')[0]}
          <span className="inline-block min-w-[76px] sm:min-w-[88px] mx-1 border-b-2 border-indigo-500 px-2 py-0.5 text-center font-bold text-indigo-700 bg-indigo-50/70 rounded-t-md">
            {currentAnswer.trim() || '______'}
          </span>
          {sentence.split('______').slice(1).join('______')}
        </>
      ) : (
        sentence
      );

    return (
      <div className="rounded-2xl bg-slate-50 border border-slate-200/80 px-4 py-3.5 sm:px-5 sm:py-4 space-y-2.5">
        <div className="text-base sm:text-lg font-medium text-slate-900 leading-relaxed break-words">
          {content}
        </div>
        {spokenContext && (
          <div className="pt-0.5">
            <AudioButton
              text={spokenContext}
              audioId={`practice-q-${currentQ.id}`}
              showSlow
            />
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4 sm:space-y-5 animate-fade-in">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <button
          onClick={handleExitClick}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.exitPractice}
        </button>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-200/70 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setFeedbackMode('instant')}
              className={`rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
                feedbackMode === 'instant' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
              }`}
              title={t.modeInstantTitle}
            >
              {t.modeInstant}
            </button>
            <button
              type="button"
              onClick={() => setFeedbackMode('exam')}
              className={`rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
                feedbackMode === 'exam' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
              }`}
              title={t.modeExamTitle}
            >
              {t.modeExam}
            </button>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-200 px-2.5 sm:px-3 py-1.5 text-xs font-mono font-semibold text-slate-700">
            <Clock className="h-3.5 w-3.5 text-indigo-500" />
            {formatTime(elapsedSeconds)}
          </span>
        </div>
      </div>

      {/* Progress Header + Auto-Save Status */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-bold text-slate-800 truncate">{sessionHeaderTitle}</span>
          <div className="flex items-center gap-2.5 shrink-0">
            {saveState === 'saving' && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {t.savingProgress}
              </span>
            )}
            {saveState === 'saved' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                <Check className="h-3.5 w-3.5" />
                {t.savedProgress}
              </span>
            )}
            <span className="font-semibold text-indigo-600 text-xs sm:text-sm">
              {t.questionProgress(currentIdx + 1, questions.length, answeredCount)}
            </span>
          </div>
        </div>

        {resumedBanner && (
          <div className="rounded-xl bg-indigo-50 border border-indigo-100 px-3 py-2 text-xs font-medium text-indigo-700">
            ✨ {t.resumedNotice}
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {questions.map((q, idx) => {
            const isCurr = idx === currentIdx;
            const hasAns = (answers[q.id] || '').trim().length > 0;
            const chk = instantChecks[q.id];
            let cls = 'bg-slate-100 text-slate-500 hover:bg-slate-200';
            if (chk) {
              cls = chk.isCorrect
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                : 'bg-rose-100 text-rose-800 border border-rose-300';
            } else if (hasAns) {
              cls = 'bg-indigo-100 text-indigo-800 border border-indigo-200';
            }
            if (isCurr) {
              cls += ' ring-2 ring-indigo-600 ring-offset-1 font-bold';
            }
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => goToQuestion(idx)}
                className={`h-8 w-8 rounded-lg text-xs transition cursor-pointer ${cls}`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Question Card */}
      <div className="rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 p-4 sm:p-8 shadow-xs space-y-4 sm:space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700">
            <BookOpen className="h-3.5 w-3.5" />
            {t.typeLabels[currentQ.type] || currentQ.type}
          </span>
          {currentQ.sourceTag && (
            <span className="text-xs text-slate-400">
              {t.sourceLabel}
              {pickField(currentQ.i18n, 'sourceTag', currentQ.sourceTag)}
            </span>
          )}
        </div>

        <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">{promptText}</h2>

        {currentQ.type !== 'listening_dictation' && renderContextSentence(contextText)}

        {(currentQ.type === 'single_choice' ||
          currentQ.type === 'category_match' ||
          currentQ.type === 'error_correction') && (
          <div className="grid grid-cols-1 gap-2.5 pt-1">
            {currentQ.options.map((opt, idx) => {
              const selected = currentAnswer === opt.value;
              const letter = String.fromCharCode(65 + idx);
              let style =
                'border-slate-200 bg-white hover:border-indigo-300 hover:bg-indigo-50/30 text-slate-800';
              if (currentCheck) {
                const isAccepted = currentCheck.acceptedAnswers.some(
                  (a) => a.toLowerCase() === opt.value.toLowerCase()
                );
                if (isAccepted) {
                  style = 'border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold';
                } else if (selected && !currentCheck.isCorrect) {
                  style = 'border-rose-400 bg-rose-50 text-rose-900';
                } else {
                  style = 'border-slate-100 bg-slate-50/50 text-slate-400';
                }
              } else if (selected) {
                style = 'border-indigo-600 bg-indigo-50/80 text-indigo-950 ring-2 ring-indigo-100';
              }

              return (
                <div
                  key={opt.value}
                  className={`flex items-start sm:items-center gap-2 rounded-2xl border transition ${style}`}
                >
                  <button
                    type="button"
                    disabled={Boolean(currentCheck)}
                    onClick={() => handleOptionSelect(currentQ.id, opt.value)}
                    className="flex flex-1 items-start sm:items-center gap-3 sm:gap-3.5 p-3.5 sm:p-4 text-left cursor-pointer disabled:cursor-default min-w-0"
                  >
                    <span
                      className={`flex h-7 w-7 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                        selected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {letter}
                    </span>
                    <span className="text-sm sm:text-base leading-snug break-words min-w-0 flex-1">
                      {pick(opt.label)}
                    </span>
                  </button>
                  {isEnglishSentence(pick(opt.label)) && (
                    <div className="pr-3 pt-3.5 sm:pt-0 shrink-0">
                      <AudioButton
                        text={extractSpokenEnglish(pick(opt.label))}
                        audioId={`practice-opt-${currentQ.id}-${opt.value}`}
                        compact
                        variant="subtle"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {currentQ.type === 'fill_blank' && (
          <div className="space-y-2 pt-1">
            <label className="block text-xs font-semibold text-slate-500">{t.fillBlankLabel}</label>
            <input
              type="text"
              disabled={Boolean(currentCheck)}
              value={currentAnswer}
              onChange={(e) => handleTextChange(currentQ.id, e.target.value)}
              onBlur={flushPendingTextSave}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  feedbackMode === 'instant' &&
                  currentAnswer.trim() &&
                  !currentCheck
                ) {
                  handleInstantCheck();
                }
              }}
              placeholder={t.fillBlankPlaceholder}
              className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3.5 text-base font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 disabled:bg-slate-50"
            />
          </div>
        )}

        {currentQ.type === 'clause_order' && (
          <div className="space-y-4 pt-1">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-500">{t.clauseOrderHint}</span>
                {!currentCheck && (clauseSelections[currentQ.id]?.length ?? 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => resetClauseChips(currentQ.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t.clauseReset}
                  </button>
                )}
              </div>
              <div className="min-h-[60px] rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 px-4 py-3.5 flex flex-wrap items-center gap-2">
                {(clauseSelections[currentQ.id] || []).length === 0 ? (
                  <span className="text-sm text-slate-400">{t.clauseEmpty}</span>
                ) : (
                  (clauseSelections[currentQ.id] || []).map((tok, i) => (
                    <button
                      key={`${tok}-${i}`}
                      type="button"
                      disabled={Boolean(currentCheck)}
                      onClick={() => toggleClauseChip(currentQ.id, tok)}
                      className="rounded-xl bg-indigo-600 text-white px-3 py-1.5 sm:px-3.5 sm:py-2 text-xs sm:text-sm font-semibold shadow-xs hover:bg-indigo-700 cursor-pointer disabled:cursor-default text-left break-words max-w-full"
                    >
                      {tok}
                    </button>
                  ))
                )}
              </div>
              {currentAnswer && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-500 break-words">
                    {t.clausePreview}
                    <span className="font-mono font-semibold text-slate-800">{currentAnswer}</span>
                  </p>
                  {extractSpokenEnglish(currentAnswer) && (
                    <AudioButton
                      text={extractSpokenEnglish(currentAnswer)}
                      audioId={`practice-yours-${currentQ.id}`}
                      label={t.audioPlayYours}
                      variant="subtle"
                    />
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {currentQ.options.map((opt) => {
                const used = (clauseSelections[currentQ.id] || []).includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={Boolean(currentCheck) || used}
                    onClick={() => toggleClauseChip(currentQ.id, opt.value)}
                    className={`rounded-xl border px-3.5 py-2 sm:px-4 sm:py-2.5 text-xs sm:text-sm font-semibold transition cursor-pointer text-left break-words max-w-full ${
                      used
                        ? 'border-slate-200 bg-slate-100 text-slate-300 cursor-not-allowed'
                        : 'border-slate-300 bg-white text-slate-800 hover:border-indigo-500 hover:bg-indigo-50 shadow-xs'
                    }`}
                  >
                    {pick(opt.label)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {currentQ.type === 'sentence_combine' && (
          <div className="space-y-2.5 pt-1">
            <label className="block text-xs font-semibold text-slate-500">{t.combineLabel}</label>
            <textarea
              rows={3}
              disabled={Boolean(currentCheck)}
              value={currentAnswer}
              onChange={(e) => handleTextChange(currentQ.id, e.target.value)}
              onBlur={flushPendingTextSave}
              placeholder={t.combinePlaceholder}
              className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-base font-medium text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100 disabled:bg-slate-50"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500">{t.combineChecklist}</p>
              {extractSpokenEnglish(currentAnswer) && (
                <AudioButton
                  text={extractSpokenEnglish(currentAnswer)}
                  audioId={`practice-combine-yours-${currentQ.id}`}
                  label={t.audioPlayYours}
                  variant="subtle"
                />
              )}
            </div>
          </div>
        )}

        {currentQ.type === 'listening_dictation' && (
          <div className="space-y-4 pt-1">
            {currentQ.audioMeta?.audioFile && (
              <DictationAudioPlayer audioMeta={currentQ.audioMeta} />
            )}

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-500">
                {t.dictationInputLabel}
              </label>
              <textarea
                rows={3}
                disabled={Boolean(currentCheck)}
                value={currentAnswer}
                onChange={(e) => handleTextChange(currentQ.id, e.target.value)}
                onBlur={flushPendingTextSave}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !currentCheck) {
                    e.preventDefault();
                    if (currentAnswer.trim() && !checkingSingle) {
                      handleDictationVerify();
                    }
                  }
                }}
                placeholder={t.dictationPlaceholder}
                className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-base font-medium text-slate-900 focus:border-sky-500 focus:outline-none focus:ring-4 focus:ring-sky-100 disabled:bg-slate-50"
              />
            </div>

            {!currentCheck && (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={!currentAnswer.trim() || checkingSingle}
                  onClick={() => handleDictationVerify()}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50 transition cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  {checkingSingle ? t.checkingSingle : t.dictationCheckBtn}
                </button>

                <button
                  type="button"
                  disabled={checkingSingle || (dictationHintLevel[currentQ.id] || 0) >= 3}
                  onClick={() => handleDictationVerify({ bumpHint: true })}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50 transition cursor-pointer"
                >
                  <Lightbulb className="h-4 w-4" />
                  {t.dictationHintBtn(dictationHintLevel[currentQ.id] || 0)}
                </button>

                <button
                  type="button"
                  disabled={checkingSingle}
                  onClick={() => handleDictationVerify({ reveal: true })}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-semibold transition cursor-pointer ${
                    (dictationAttempts[currentQ.id] || 0) >= 2
                      ? 'border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Eye className="h-4 w-4" />
                  {t.dictationRevealBtn}
                </button>
              </div>
            )}

            {/* Live word-level accuracy & progressive hints (when attempted or hinted, before locked) */}
            {dictationFeedback[currentQ.id] && !currentCheck && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 sm:p-5 space-y-3 animate-fade-in">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${
                        dictationFeedback[currentQ.id].accuracyPercent >= 80
                          ? 'bg-emerald-100 text-emerald-800'
                          : dictationFeedback[currentQ.id].accuracyPercent >= 50
                          ? 'bg-amber-100 text-amber-900'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {t.dictationAccuracy(
                        dictationFeedback[currentQ.id].accuracyPercent,
                        dictationFeedback[currentQ.id].matchedWords,
                        dictationFeedback[currentQ.id].totalWords
                      )}
                    </span>
                    {(dictationAttempts[currentQ.id] || 0) > 0 && (
                      <span className="text-xs font-medium text-slate-500">
                        {t.dictationAttemptBadge(dictationAttempts[currentQ.id])}
                      </span>
                    )}
                  </div>
                </div>

                {/* Word-by-word slots */}
                <div className="flex flex-wrap gap-1.5 leading-relaxed">
                  {dictationFeedback[currentQ.id].slots.map((slot, idx) =>
                    slot.status === 'match' ? (
                      <span
                        key={idx}
                        className="inline-flex items-center rounded-lg bg-emerald-100 border border-emerald-200 px-2.5 py-1 text-sm font-semibold text-emerald-900"
                      >
                        {slot.text}
                      </span>
                    ) : (
                      <span
                        key={idx}
                        className="inline-flex items-center rounded-lg border border-dashed border-amber-400 bg-white px-2.5 py-1 text-sm font-mono font-semibold text-amber-800"
                      >
                        {slot.hint || '_____'}
                      </span>
                    )
                  )}
                </div>

                {dictationFeedback[currentQ.id].wrongTyped.length > 0 && (
                  <div className="text-xs text-rose-700 flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold">{t.dictationWrongWordsLabel}</span>
                    {dictationFeedback[currentQ.id].wrongTyped.map((w, i) => (
                      <span
                        key={`${w}-${i}`}
                        className="rounded-md bg-rose-100 px-2 py-0.5 font-mono font-semibold text-rose-800"
                      >
                        {w}
                      </span>
                    ))}
                  </div>
                )}

                {(dictationAttempts[currentQ.id] || 0) >= 2 && (
                  <p className="text-xs text-amber-900/85 flex items-center gap-1.5">
                    <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <span>{t.dictationEncourageHint}</span>
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {feedbackMode === 'instant' && !currentCheck && currentQ.type !== 'listening_dictation' && (
          <div className="pt-1">
            <button
              type="button"
              disabled={!currentAnswer.trim() || checkingSingle}
              onClick={handleInstantCheck}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50 transition cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              {checkingSingle ? t.checkingSingle : t.checkSingleBtn}
            </button>
          </div>
        )}

        {currentCheck && (
          <div
            className={`rounded-2xl border p-5 space-y-3 animate-fade-in ${
              currentCheck.isCorrect
                ? 'bg-emerald-50/80 border-emerald-200'
                : 'bg-rose-50/80 border-rose-200'
            }`}
          >
            <div className="flex items-center gap-2 font-bold">
              {currentCheck.isCorrect ? (
                <>
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span className="text-emerald-900">{t.correctTitle}</span>
                </>
              ) : (
                <>
                  <XCircle className="h-5 w-5 text-rose-600" />
                  <span className="text-rose-900">{t.wrongFeedbackTitle}</span>
                </>
              )}
              {currentCheck.grammarPoint && (
                <span className="ml-auto rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                  {pickField(currentCheck.i18n, 'grammarPoint', currentCheck.grammarPoint)}
                </span>
              )}
            </div>

            {pick(currentCheck.feedbackNote) && (
              <p className="text-sm font-semibold text-slate-800">{pick(currentCheck.feedbackNote)}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-800">
              <div>
                <span className="font-semibold text-slate-600">{t.modelAnswerLabel}</span>
                <span className="font-mono font-bold text-emerald-800">
                  {currentCheck.acceptedAnswers.join('  /  ')}
                </span>
              </div>
              {spokenCorrect && (
                <AudioButton
                  text={spokenCorrect}
                  audioId={`practice-correct-${currentQ.id}`}
                  label={t.audioPlayCorrect}
                  showSlow
                  variant="emerald"
                />
              )}
            </div>

            <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {pickField(currentCheck.i18n, 'explanation', currentCheck.explanation)}
            </p>

            {pickField(currentCheck.i18n, 'tip', currentCheck.tip) && (
              <div className="flex items-start gap-2 rounded-xl bg-white/80 px-3.5 py-2.5 text-xs text-amber-900 border border-amber-200/70">
                <Lightbulb className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
                <span>{pickField(currentCheck.i18n, 'tip', currentCheck.tip)}</span>
              </div>
            )}
          </div>
        )}

        {error && <p className="text-sm text-rose-600 font-medium">{error}</p>}
      </div>

      {/* Bottom Navigation & Final Submit */}
      <div className="flex items-center justify-between gap-2.5 pt-1">
        <button
          type="button"
          disabled={currentIdx === 0}
          onClick={() => goToQuestion(Math.max(0, currentIdx - 1))}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.prevQuestion}
        </button>

        <div className="flex items-center gap-2 min-w-0">
          {currentIdx < questions.length - 1 ? (
            <button
              type="button"
              onClick={() => goToQuestion(Math.min(questions.length - 1, currentIdx + 1))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700 transition cursor-pointer shrink-0"
            >
              {t.nextQuestion}
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmitAll}
              className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl bg-emerald-600 px-4 sm:px-6 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md shadow-emerald-200 hover:bg-emerald-700 disabled:opacity-60 transition cursor-pointer"
            >
              <Send className="h-4 w-4 shrink-0" />
              <span className="truncate">{submitting ? t.submitting : t.submitAllBtn}</span>
            </button>
          )}
        </div>
      </div>

      {currentIdx < questions.length - 1 && answeredCount === questions.length && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmitAll}
            className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-7 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-200 hover:bg-emerald-700 transition cursor-pointer"
          >
            <Send className="h-4 w-4" />
            {submitting ? t.submitting : t.submitReadyBtn}
          </button>
        </div>
      )}
    </div>
  );
};
