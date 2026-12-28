export type Locale = 'zh-TW' | 'zh-CN' | 'en' | 'ja' | 'th';

export type LocalizedText = string | Partial<Record<Locale, string>>;

export type I18nFieldMap = Record<string, LocalizedText>;

export interface LearnerSummary {
  sessionCount: number;
  avgScore: number;
  bestScore: number;
  totalAnswered: number;
  totalCorrect?: number;
}

export interface Learner {
  id: number;
  name: string;
  createdAt?: string;
  lastActiveAt?: string;
  summary: LearnerSummary;
}

export interface TopicProgress {
  masteredCount: number;
  totalQuestions: number;
  attempts: number;
  bestScore: number;
}

export type TopicCategory = 'grammar' | 'patterns' | 'vocabulary' | 'listening';

export interface TopicSummary {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  icon: string;
  color: string;
  category: TopicCategory;
  status: 'active' | 'coming_soon';
  sortOrder: number;
  moduleCount: number;
  questionCount: number;
  i18n?: I18nFieldMap;
  progress: TopicProgress | null;
}

export interface GrammarCategory {
  name: LocalizedText;
  color: string;
  words: string[];
  summary: LocalizedText;
  examples: string[];
}

export interface PatternSheetItem {
  code: string;
  pattern: string;
  intro: LocalizedText;
  usage: LocalizedText;
  follows: LocalizedText[];
  scenarios: LocalizedText;
  examples: string[];
}

export interface PatternCheatSheetBook {
  slug: string;
  title: string;
  i18n?: I18nFieldMap;
  sortOrder: number;
  patterns: PatternSheetItem[];
}

export interface GrammarGuide {
  overview?: LocalizedText;
  commaRule?: {
    title: LocalizedText;
    rules: { pattern: LocalizedText; example: string; note: LocalizedText }[];
  };
  categories?: GrammarCategory[];
  keyTraps?: { title: LocalizedText; detail: LocalizedText }[];
  patterns?: PatternSheetItem[];
}

export type ModuleStatus = 'not_started' | 'in_progress' | 'completed';

export interface ModuleItem {
  id: number;
  slug: string;
  title: string;
  description: string;
  difficulty: number;
  sortOrder: number;
  questionCount: number;
  i18n?: I18nFieldMap;
  stats: {
    status: ModuleStatus;
    attempts: number;
    bestScore: number;
    inProgressAnswered: number;
  } | null;
}

export interface TopicDetailData {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  icon: string;
  color: string;
  category: TopicCategory;
  status: string;
  totalQuestions: number;
  wrongCount: number;
  i18n?: I18nFieldMap;
  grammarGuide: GrammarGuide;
  modules: ModuleItem[];
}

export type QuestionType =
  | 'single_choice'
  | 'category_match'
  | 'fill_blank'
  | 'clause_order'
  | 'sentence_combine'
  | 'error_correction'
  | 'listening_dictation';

export interface AudioMeta {
  audioFile: string;
  startSec: number;
  endSec: number;
  speaker?: string;
  itemLabel?: string;
  unitNumber?: number;
  trackNumber?: number;
}

export interface DictationSlot {
  status: 'match' | 'miss';
  text?: string;
  wordLength?: number;
  hint?: string;
}

export interface DictationCheckResult {
  questionId: string;
  isCorrect: boolean;
  accuracyPercent: number;
  matchedWords: number;
  totalWords: number;
  wrongTyped: string[];
  slots: DictationSlot[];
  hintLevel: number;
  revealed: boolean;
  fullAnswer?: string;
  acceptedAnswers?: string[];
  explanation?: string;
  grammarPoint?: string;
  tip?: string;
  i18n?: I18nFieldMap;
}

export interface QuestionOption {
  value: string;
  label: LocalizedText;
}

export interface PracticeQuestion {
  id: string;
  topicId: number;
  moduleId: number;
  moduleTitle?: string;
  moduleI18n?: I18nFieldMap;
  type: QuestionType;
  prompt: string;
  contextSentence: string;
  options: QuestionOption[];
  grammarPoint: string;
  difficulty: number;
  sourceTag: string;
  audioMeta?: AudioMeta | null;
  i18n?: I18nFieldMap;
}

export interface InProgressSession {
  sessionId: number;
  durationSeconds: number;
  answers: Record<string, string>;
}

export interface SaveAnswerResult {
  sessionId: number;
  questionId: string;
  savedCount: number;
  savedAt: string;
  isCorrect?: boolean;
  feedbackNote?: LocalizedText;
  acceptedAnswers?: string[];
  explanation?: string;
  grammarPoint?: string;
  tip?: string;
  i18n?: I18nFieldMap;
}

export interface SingleCheckResult {
  questionId: string;
  isCorrect: boolean;
  feedbackNote: LocalizedText;
  acceptedAnswers: string[];
  explanation: string;
  grammarPoint: string;
  tip: string;
  i18n?: I18nFieldMap;
}

export interface GradedItem {
  questionId: string;
  type: QuestionType;
  prompt: string;
  contextSentence: string;
  options: QuestionOption[];
  userAnswer: string;
  isCorrect: boolean;
  feedbackNote?: LocalizedText;
  acceptedAnswers: string[];
  explanation: string;
  grammarPoint: string;
  tip: string;
  sourceTag?: string;
  audioMeta?: AudioMeta | null;
  i18n?: I18nFieldMap;
}

export interface SessionDetail {
  sessionId: number;
  learnerName: string;
  topicSlug?: string;
  topicTitle: string;
  topicI18n?: I18nFieldMap;
  moduleTitle?: string | null;
  moduleI18n?: I18nFieldMap;
  mode: string;
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  durationSeconds: number;
  completedAt?: string;
  items: GradedItem[];
}

export interface HistorySessionItem {
  id: number;
  mode: string;
  status?: 'completed' | 'in_progress';
  answeredCount?: number;
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  durationSeconds: number;
  completedAt: string;
  topicSlug: string;
  topicTitle: string;
  topicI18n?: I18nFieldMap;
  moduleTitle: string | null;
  moduleI18n?: I18nFieldMap;
}

export interface WrongQuestionItem {
  id: string;
  type: QuestionType;
  prompt: string;
  contextSentence: string;
  options?: QuestionOption[];
  acceptedAnswers: string[];
  explanation: string;
  grammarPoint: string;
  tip: string;
  i18n?: I18nFieldMap;
  topicSlug: string;
  topicTitle: string;
  topicI18n?: I18nFieldMap;
  lastUserAnswer: string;
  lastAnsweredAt: string;
}

export interface LearnerHistoryData {
  learner: { id: number; name: string; lastActiveAt: string };
  summary: LearnerSummary;
  sessions: HistorySessionItem[];
  wrongQuestions: WrongQuestionItem[];
}

export interface PublicStats {
  totalVisits: number;
  uniqueVisitors: number;
  totalLearners: number;
  totalSessions: number;
  totalQuestions: number;
}

export interface AdminOverviewData {
  kpis: {
    totalVisits: number;
    uniqueVisitors: number;
    todayVisits: number;
    totalLearners: number;
    totalSessions: number;
    totalAnswers: number;
    avgScore: number;
    activeTopics: number;
    totalQuestions: number;
  };
  dailyVisits: { day: string; visits: number; uniqueVisitors: number }[];
  learners: {
    id: number;
    name: string;
    createdAt: string;
    lastActiveAt: string;
    sessionCount: number;
    totalQuestions: number;
    avgScore: number;
    bestScore: number;
  }[];
  recentSessions: {
    id: number;
    learnerName: string;
    topicTitle: string;
    topicI18n?: I18nFieldMap;
    moduleTitle: string | null;
    moduleI18n?: I18nFieldMap;
    mode: string;
    status?: 'completed' | 'in_progress';
    totalQuestions: number;
    correctCount: number;
    scorePercent: number;
    durationSeconds: number;
    completedAt: string;
  }[];
  hardestQuestions: {
    id: string;
    prompt: string;
    contextSentence: string;
    grammarPoint: string;
    i18n?: I18nFieldMap;
    topicTitle: string;
    topicI18n?: I18nFieldMap;
    attempts: number;
    wrongCount: number;
    wrongRate: number;
  }[];
  topics: {
    slug: string;
    title: string;
    i18n?: I18nFieldMap;
    status: string;
    updatedAt: string;
    moduleCount: number;
    questionCount: number;
  }[];
}
