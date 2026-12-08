import type { QuestionOption, QuestionType } from './types';

type Listener = (speakingId: string | null) => void;

let currentSpeakingId: string | null = null;
const listeners = new Set<Listener>();

function notify() {
  for (const fn of listeners) fn(currentSpeakingId);
}

export function subscribeSpeech(fn: Listener): () => void {
  listeners.add(fn);
  fn(currentSpeakingId);
  return () => listeners.delete(fn);
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function pickEnglishVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const preferredNames = [
    'Samantha',
    'Google US English',
    'Microsoft Aria',
    'Microsoft Jenny',
    'Alex',
    'Daniel',
    'Karen',
  ];
  for (const name of preferredNames) {
    const found = voices.find(
      (v) => v.lang.toLowerCase().startsWith('en') && v.name.includes(name)
    );
    if (found) return found;
  }

  return (
    voices.find((v) => v.lang.toLowerCase() === 'en-us') ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en-')) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
    null
  );
}

export function stopSpeaking() {
  if (!isSpeechSupported()) return;
  window.speechSynthesis.cancel();
  if (currentSpeakingId !== null) {
    currentSpeakingId = null;
    notify();
  }
}

export function speakEnglish(text: string, id: string, rate = 0.96) {
  if (!isSpeechSupported() || !text.trim()) return;

  // Toggle off if clicking the same active audio button
  if (currentSpeakingId === id) {
    stopSpeaking();
    return;
  }

  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text.trim());
  utterance.lang = 'en-US';
  utterance.rate = rate;
  utterance.pitch = 1;

  const voice = pickEnglishVoice();
  if (voice) utterance.voice = voice;

  currentSpeakingId = id;
  notify();

  utterance.onend = () => {
    if (currentSpeakingId === id) {
      currentSpeakingId = null;
      notify();
    }
  };
  utterance.onerror = () => {
    if (currentSpeakingId === id) {
      currentSpeakingId = null;
      notify();
    }
  };

  window.speechSynthesis.speak(utterance);
}

const NON_LATIN_SCRIPT = /[\u3040-\u30ff\u3400-\u9fff\u0e00-\u0e7f]/;

/**
 * Extracts pure spoken English text from a question sentence,
 * stripping non-English hints, emoji markers, and turning blanks into natural pauses.
 */
export function extractSpokenEnglish(raw: string): string {
  if (!raw) return '';
  let text = raw
    .replace(/^❌\s*/g, '')
    .replace(/^原題：\s*|^原题：\s*/g, '')
    .replace(/（[^）]*）/g, ' ')
    .replace(/\([^)]*(?:Hint|คำใบ้|Present Perfect|提示|ヒント)[^)]*\)/gi, ' ')
    .replace(/_{2,}/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!text || NON_LATIN_SCRIPT.test(text)) return '';
  const wordCount = (text.match(/[A-Za-z]+/g) || []).length;
  return wordCount >= 2 ? text : '';
}

export function isEnglishSentence(text: string): boolean {
  if (!text || NON_LATIN_SCRIPT.test(text)) return false;
  return (text.match(/[A-Za-z]+/g) || []).length >= 3;
}

/**
 * Builds the complete, correct spoken English sentence for post-answer review & listening.
 */
export function getCorrectSpokenEnglish(params: {
  type: QuestionType;
  contextSentence: string;
  acceptedAnswers: string[];
  options?: QuestionOption[];
}): string {
  const { type, contextSentence, acceptedAnswers, options = [] } = params;
  const primary = acceptedAnswers[0] || '';

  if (type === 'clause_order' || type === 'sentence_combine') {
    return extractSpokenEnglish(primary);
  }

  if (contextSentence.includes('______') && primary) {
    const filled = contextSentence.replace(/_{2,}/, primary);
    return extractSpokenEnglish(filled);
  }

  if (type === 'error_correction' || type === 'single_choice') {
    const matched = options.find((o) => o.value.toLowerCase() === primary.toLowerCase());
    if (matched && typeof matched.label === 'string' && isEnglishSentence(matched.label)) {
      return extractSpokenEnglish(matched.label);
    }
  }

  if (type === 'category_match') {
    return extractSpokenEnglish(contextSentence);
  }

  return extractSpokenEnglish(primary) || extractSpokenEnglish(contextSentence);
}
