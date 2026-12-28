import type {
  AdminOverviewData,
  DictationCheckResult,
  I18nFieldMap,
  InProgressSession,
  Learner,
  LearnerHistoryData,
  PatternCheatSheetBook,
  PracticeQuestion,
  PublicStats,
  SaveAnswerResult,
  SessionDetail,
  SingleCheckResult,
  TopicDetailData,
  TopicSummary,
} from './types';

function getOrCreateVisitorId(): string {
  const key = 'grammarflow_visitor_id';
  let id = localStorage.getItem(key);
  if (!id) {
    id =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(key, id);
  }
  return id;
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  recordVisit(pagePath: string, learnerName?: string) {
    return request<{ totalVisits: number; uniqueVisitors: number }>('/api/visits', {
      method: 'POST',
      body: JSON.stringify({
        pagePath,
        visitorId: getOrCreateVisitorId(),
        learnerName: learnerName || '',
      }),
    });
  },

  getPublicStats() {
    return request<PublicStats>('/api/stats/public');
  },

  identifyLearner(name: string) {
    return request<Learner>('/api/learners/identify', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  getTopics(learnerId?: number) {
    const qs = learnerId ? `?learnerId=${learnerId}` : '';
    return request<{ topics: TopicSummary[] }>(`/api/topics${qs}`);
  },

  getTopicDetail(slug: string, learnerId?: number) {
    const qs = learnerId ? `?learnerId=${learnerId}` : '';
    return request<TopicDetailData>(`/api/topics/${encodeURIComponent(slug)}${qs}`);
  },

  getPatternCheatSheet() {
    return request<{ books: PatternCheatSheetBook[] }>('/api/patterns/cheatsheet');
  },

  getPracticeQuestions(params: {
    topicSlug: string;
    mode: 'module' | 'quiz' | 'wrong_review';
    moduleSlug?: string;
    learnerId?: number;
    limit?: number;
  }) {
    const sp = new URLSearchParams({
      topicSlug: params.topicSlug,
      mode: params.mode,
    });
    if (params.moduleSlug) sp.set('moduleSlug', params.moduleSlug);
    if (params.learnerId) sp.set('learnerId', String(params.learnerId));
    if (params.limit) sp.set('limit', String(params.limit));
    return request<{
      topic: { id: number; slug: string; title: string; i18n?: I18nFieldMap };
      module: { id: number; slug: string; title: string; i18n?: I18nFieldMap } | null;
      mode: string;
      inProgressSession: InProgressSession | null;
      questions: PracticeQuestion[];
    }>(`/api/practice/questions?${sp.toString()}`);
  },

  saveAnswer(payload: {
    sessionId?: number | null;
    learnerId: number;
    topicSlug: string;
    moduleSlug?: string;
    mode: string;
    totalQuestions: number;
    durationSeconds: number;
    questionId: string;
    userAnswer: string;
    reveal?: boolean;
  }) {
    return request<SaveAnswerResult>('/api/practice/save-answer', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  checkSingleAnswer(questionId: string, userAnswer: string) {
    return request<SingleCheckResult>('/api/practice/check-single', {
      method: 'POST',
      body: JSON.stringify({ questionId, userAnswer }),
    });
  },

  checkDictation(payload: {
    questionId: string;
    userAnswer: string;
    hintLevel?: number;
    reveal?: boolean;
  }) {
    return request<DictationCheckResult>('/api/practice/check-dictation', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  submitPractice(payload: {
    sessionId?: number | null;
    learnerId: number;
    topicSlug: string;
    moduleSlug?: string;
    mode: string;
    durationSeconds: number;
    answers: { questionId: string; userAnswer: string }[];
  }) {
    return request<SessionDetail>('/api/practice/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getLearnerHistory(learnerId: number) {
    return request<LearnerHistoryData>(`/api/learners/${learnerId}/history`);
  },

  getSessionDetail(sessionId: number) {
    return request<SessionDetail>(`/api/sessions/${sessionId}`);
  },

  adminLogin(password: string) {
    return request<{ ok: boolean }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  },

  adminOverview(password: string) {
    return request<AdminOverviewData>('/api/admin/overview', {
      headers: { 'x-admin-password': password },
    });
  },

  adminSyncContent(password: string) {
    return request<{
      ok: boolean;
      summary: {
        filesScanned: number;
        topicsUpserted: number;
        modulesUpserted: number;
        questionsUpserted: number;
      };
    }>('/api/admin/sync', {
      method: 'POST',
      headers: { 'x-admin-password': password },
    });
  },
};
