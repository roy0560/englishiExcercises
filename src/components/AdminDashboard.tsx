import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  ArrowLeft,
  RefreshCw,
  Download,
  Eye,
  Users,
  ClipboardCheck,
  TrendingUp,
  AlertCircle,
  Database,
  Lock,
  LogOut,
} from 'lucide-react';
import { api } from '../api';
import { useI18n } from '../i18n';
import type { AdminOverviewData, Locale } from '../types';

interface AdminDashboardProps {
  onBack: () => void;
  onInspectSession: (sessionId: number) => void;
  onContentSynced: () => void;
}

function formatUtc(utcStr: string, locale: Locale) {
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

// In-memory cache so re-entering /admin while already logged in shows dashboard instantly without login flash
let cachedAdminOverview: AdminOverviewData | null = null;

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onBack,
  onInspectSession,
  onContentSynced,
}) => {
  const { locale, t, pickField } = useI18n();
  const initialPwd = sessionStorage.getItem('grammarflow_admin_pwd') || '';
  const [password, setPassword] = useState(initialPwd);
  const [inputPwd, setInputPwd] = useState('');
  const [authed, setAuthed] = useState(() => Boolean(initialPwd && cachedAdminOverview));
  const [checkingSavedAuth, setCheckingSavedAuth] = useState(
    () => Boolean(initialPwd && !cachedAdminOverview)
  );
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<AdminOverviewData | null>(() =>
    initialPwd ? cachedAdminOverview : null
  );
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');

  async function fetchOverview(pwd: string, silent = false) {
    if (!silent) setLoading(true);
    setAuthError('');
    try {
      const overview = await api.adminOverview(pwd);
      cachedAdminOverview = overview;
      setData(overview);
      setAuthed(true);
      sessionStorage.setItem('grammarflow_admin_pwd', pwd);
      setPassword(pwd);
    } catch {
      cachedAdminOverview = null;
      setAuthed(false);
      setData(null);
      sessionStorage.removeItem('grammarflow_admin_pwd');
      setAuthError(t.adminAuthFailed);
    } finally {
      setLoading(false);
      setCheckingSavedAuth(false);
    }
  }

  useEffect(() => {
    if (password) {
      fetchOverview(password, Boolean(cachedAdminOverview));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!inputPwd.trim()) return;
    await fetchOverview(inputPwd.trim());
  }

  async function handleSync() {
    setSyncing(true);
    setSyncMessage('');
    try {
      const res = await api.adminSyncContent(password);
      setSyncMessage(
        t.adminSyncOk(
          res.summary.filesScanned,
          res.summary.topicsUpserted,
          res.summary.modulesUpserted,
          res.summary.questionsUpserted
        )
      );
      await fetchOverview(password);
      onContentSynced();
    } catch (err: unknown) {
      setSyncMessage(err instanceof Error ? err.message : t.saveFailed);
    } finally {
      setSyncing(false);
    }
  }

  function handleExportCsv() {
    window.open(`/api/admin/export.csv?adminPassword=${encodeURIComponent(password)}`, '_blank');
  }

  function handleLogout() {
    cachedAdminOverview = null;
    sessionStorage.removeItem('grammarflow_admin_pwd');
    setPassword('');
    setInputPwd('');
    setAuthed(false);
    setCheckingSavedAuth(false);
    setData(null);
  }

  if (checkingSavedAuth) {
    return (
      <div className="space-y-4 animate-fade-in">
        <div className="h-14 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
        <div className="h-64 rounded-2xl bg-white border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (!authed) {
    return (
      <div className="max-w-md mx-auto py-10 animate-fade-in">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600 mb-5 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.backPracticeHome}
        </button>

        <div className="rounded-3xl bg-white border border-slate-200 p-7 shadow-sm space-y-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900 text-white">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">{t.adminTitle}</h1>
              <p className="text-xs text-slate-500">{t.adminSub}</p>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                {t.adminPasswordLabel}
              </label>
              <input
                type="password"
                autoFocus
                value={inputPwd}
                onChange={(e) => setInputPwd(e.target.value)}
                placeholder={t.adminPasswordPlaceholder}
                className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100"
              />
              {authError && <p className="mt-1.5 text-xs text-rose-600 font-medium">{authError}</p>}
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition cursor-pointer"
            >
              {loading ? t.adminVerifying : t.adminLoginBtn}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const maxDailyVisits = Math.max(1, ...data.dailyVisits.map((d) => d.visits));

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600 mb-2 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            {t.backPracticeHome}
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-2.5">
            <ShieldCheck className="h-7 w-7 text-indigo-600" />
            {t.adminDashboardTitle}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleSync}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? t.adminSyncing : t.adminSyncBtn}
          </button>
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            <Download className="h-4 w-4" />
            {t.adminExportCsv}
          </button>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs sm:text-sm font-semibold text-slate-500 hover:text-rose-600 transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            {t.adminLogout}
          </button>
        </div>
      </div>

      {syncMessage && (
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-900">
          {syncMessage}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold gap-1">
            <span className="truncate">{t.kpiPV}</span>
            <Eye className="h-4 w-4 shrink-0 text-indigo-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">{data.kpis.totalVisits}</div>
          <div className="text-[11px] sm:text-xs text-slate-500 mt-1">
            {t.kpiUV}
            <strong className="text-slate-700">{data.kpis.uniqueVisitors}</strong> · {t.kpiToday}{' '}
            <strong className="text-indigo-600">{data.kpis.todayVisits}</strong>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold gap-1">
            <span className="truncate">{t.kpiLearners}</span>
            <Users className="h-4 w-4 shrink-0 text-emerald-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">{data.kpis.totalLearners}</div>
          <div className="text-[11px] sm:text-xs text-slate-500 mt-1">
            {t.kpiSessionsDone}{' '}
            <strong className="text-slate-700">{data.kpis.totalSessions}</strong> {t.kpiTimesUnit}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold gap-1">
            <span className="truncate">{t.kpiSiteAvg}</span>
            <TrendingUp className="h-4 w-4 shrink-0 text-amber-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-indigo-600 mt-2">{data.kpis.avgScore}%</div>
          <div className="text-[11px] sm:text-xs text-slate-500 mt-1">
            {t.kpiTotalAnswers}{' '}
            <strong className="text-slate-700">{data.kpis.totalAnswers}</strong> {t.kpiQuestionsUnit}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold gap-1">
            <span className="truncate">{t.kpiBankSize}</span>
            <Database className="h-4 w-4 shrink-0 text-violet-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">{data.kpis.totalQuestions}</div>
          <div className="text-[11px] sm:text-xs text-slate-500 mt-1">
            {t.kpiActiveTopics}{' '}
            <strong className="text-slate-700">{data.kpis.activeTopics}</strong> {t.kpiTopicsUnit}
          </div>
        </div>
      </div>

      {/* 14-day Visits Chart & Topic Inventory */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-4 sm:p-6">
          <h2 className="text-base font-bold text-slate-900 mb-4">{t.dailyChartTitle}</h2>
          {data.dailyVisits.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">{t.noVisitData}</p>
          ) : (
            <div className="overflow-x-auto pb-1">
              <div className="flex items-end gap-1.5 sm:gap-2 h-44 pt-4 min-w-[300px]">
                {data.dailyVisits.map((d) => {
                  const hPct = Math.max(8, Math.round((d.visits / maxDailyVisits) * 100));
                  return (
                    <div key={d.day} className="flex-1 flex flex-col items-center gap-1.5 min-w-[26px]">
                      <span className="text-[11px] font-bold text-indigo-700">{d.visits}</span>
                      <div className="w-full flex justify-center h-28 items-end">
                        <div
                          className="w-full max-w-[34px] rounded-t-lg bg-gradient-to-t from-indigo-600 to-indigo-400 transition-all"
                          style={{ height: `${hPct}%` }}
                          title={`${d.day}: ${d.visits} PV, ${d.uniqueVisitors} UV`}
                        />
                      </div>
                      <span className="text-[10px] text-slate-400 truncate">{d.day.slice(5)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6">
          <h2 className="text-base font-bold text-slate-900 mb-4">{t.topicInventoryTitle}</h2>
          <div className="space-y-2.5">
            {data.topics.map((tp) => (
              <div
                key={tp.slug}
                className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-800 truncate">
                    {pickField(tp.i18n, 'title', tp.title)}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 truncate">{tp.slug}</div>
                </div>
                {tp.status === 'active' ? (
                  <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                    {t.questionsBadge(tp.questionCount)}
                  </span>
                ) : (
                  <span className="shrink-0 rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                    {t.slotBadge}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Learners Summary Table */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Users className="h-4 w-4 text-indigo-600" />
            {t.learnersTableTitle(data.learners.length)}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left whitespace-nowrap">
            <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-4 sm:px-5 py-3">{t.colName}</th>
                <th className="px-4 sm:px-5 py-3">{t.colSessions}</th>
                <th className="px-4 sm:px-5 py-3">{t.colAnswered}</th>
                <th className="px-4 sm:px-5 py-3">{t.colAvg}</th>
                <th className="px-4 sm:px-5 py-3">{t.colBest}</th>
                <th className="px-4 sm:px-5 py-3">{t.colLastActive}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.learners.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 sm:px-5 py-8 text-center text-slate-400">
                    {t.noLearners}
                  </td>
                </tr>
              ) : (
                data.learners.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="px-4 sm:px-5 py-3 font-bold text-slate-900">{l.name}</td>
                    <td className="px-4 sm:px-5 py-3 text-slate-700">{l.sessionCount}</td>
                    <td className="px-4 sm:px-5 py-3 text-slate-700">{l.totalQuestions}</td>
                    <td className="px-4 sm:px-5 py-3 font-semibold text-indigo-700">{l.avgScore}%</td>
                    <td className="px-4 sm:px-5 py-3 font-semibold text-emerald-700">{l.bestScore}%</td>
                    <td className="px-4 sm:px-5 py-3 text-xs text-slate-500">{formatUtc(l.lastActiveAt, locale)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Sessions & Hardest Questions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ClipboardCheck className="h-4 w-4 text-emerald-600" />
              {t.recentSessionsTitle}
            </h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
            {data.recentSessions.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">{t.noRecentSessions}</p>
            ) : (
              data.recentSessions.map((s) => (
                <div
                  key={s.id}
                  onClick={() => onInspectSession(s.id)}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-indigo-50/40 cursor-pointer transition"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {s.learnerName}{' '}
                      <span className="font-normal text-slate-500">
                        ·{' '}
                        {s.moduleTitle
                          ? pickField(s.moduleI18n, 'title', s.moduleTitle)
                          : pickField(s.topicI18n, 'title', s.topicTitle)}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {formatUtc(s.completedAt, locale)} · {t.correctRatio(s.correctCount, s.totalQuestions)} ·{' '}
                      {t.secondsUnit(s.durationSeconds)}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-extrabold ${
                      s.scorePercent >= 80
                        ? 'bg-emerald-100 text-emerald-800'
                        : s.scorePercent >= 60
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {s.scorePercent}%
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-rose-600" />
              {t.hardestTitle}
            </h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
            {data.hardestQuestions.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-400">{t.noHardestData}</p>
            ) : (
              data.hardestQuestions.map((hq) => (
                <div key={hq.id} className="px-5 py-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 rounded-full px-2.5 py-0.5">
                      {pickField(hq.i18n, 'grammarPoint', hq.grammarPoint) ||
                        pickField(hq.topicI18n, 'title', hq.topicTitle)}
                    </span>
                    <span className="text-xs font-extrabold text-rose-600">
                      {t.wrongRateText(hq.wrongRate, hq.wrongCount, hq.attempts)}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-800 line-clamp-2">
                    {pickField(hq.i18n, 'contextSentence', hq.contextSentence) ||
                      pickField(hq.i18n, 'prompt', hq.prompt)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
