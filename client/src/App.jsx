import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { api } from './api.js';
import Sidebar from './components/Sidebar.jsx';
import Topbar from './components/Topbar.jsx';
import Toast from './components/Toast.jsx';
import GoalFormModal from './components/GoalFormModal.jsx';
import LogModal from './components/LogModal.jsx';
import GoalDetailModal from './components/GoalDetailModal.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import Overview from './views/Overview.jsx';
import Goals from './views/Goals.jsx';
import Report from './views/Report.jsx';
import {
  clampDate,
  formatDate,
  getDefaultYear,
  todayStr,
  yearEnd,
  yearStart,
} from './lib/dates.js';
import { formatValue } from './lib/format.js';
import { computeYearSummary, round4, yearDayInfo } from './lib/metrics.js';

const YEAR_STORAGE_KEY = 'yearmark:selectedYear';
const VIEWS = ['overview', 'goals', 'report'];

function readStoredYear() {
  try {
    const value = Number(window.localStorage.getItem(YEAR_STORAGE_KEY));
    if (Number.isInteger(value) && value >= 2000 && value <= 2100) return value;
  } catch {
    // storage might be unavailable
  }
  return null;
}

function persistYear(value) {
  try {
    window.localStorage.setItem(YEAR_STORAGE_KEY, String(value));
  } catch {
    // ignore storage failures
  }
}

function readViewFromHash() {
  const hash = window.location.hash.replace('#', '');
  return VIEWS.includes(hash) ? hash : 'overview';
}

function LoadingState() {
  return (
    <div className="loading-state" aria-label="Loading your goals" aria-busy="true">
      <div className="skeleton skeleton-hero" />
      <div className="skeleton-grid-4">
        <div className="skeleton skeleton-stat" />
        <div className="skeleton skeleton-stat" />
        <div className="skeleton skeleton-stat" />
        <div className="skeleton skeleton-stat" />
      </div>
      <div className="skeleton-grid-3">
        <div className="skeleton skeleton-card" />
        <div className="skeleton skeleton-card" />
        <div className="skeleton skeleton-card" />
      </div>
    </div>
  );
}

function LoadErrorState({ message, onRetry }) {
  return (
    <div className="empty-panel error-panel" role="alert">
      <span className="empty-panel-icon"><AlertCircle size={26} /></span>
      <h2>We couldn’t load your goals</h2>
      <p>{message}</p>
      <button type="button" className="btn btn-primary" onClick={onRetry}>
        <RefreshCw size={16} aria-hidden="true" />
        Try again
      </button>
    </div>
  );
}

export default function App() {
  const today = todayStr();
  const currentYear = Number(today.slice(0, 4));

  const [year, setYear] = useState(() => readStoredYear() ?? getDefaultYear(today));
  const [view, setView] = useState(readViewFromHash);
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retryKey, setRetryKey] = useState(0);

  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState(null);
  const [undoBusy, setUndoBusy] = useState(false);
  const [quickBusyId, setQuickBusyId] = useState(null);
  const [addingTemplateId, setAddingTemplateId] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  const yearRef = useRef(year);
  yearRef.current = year;
  const quickBusyRef = useRef(null);
  const templateBusyRef = useRef(false);
  const confirmBusyRef = useRef(false);

  const yearOptions = useMemo(() => {
    const values = new Set([
      currentYear - 1,
      currentYear,
      currentYear + 1,
      currentYear + 2,
      currentYear + 3,
      year,
    ]);
    return [...values].sort((a, b) => a - b);
  }, [currentYear, year]);

  // Load goals whenever the selected year changes (or the user retries).
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError('');
    setGoals([]);

    api
      .listGoals(year)
      .then((data) => {
        if (cancelled) return;
        setGoals(data);
        setLoading(false);
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(error.message || 'Could not load goals.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [year, retryKey]);

  // Keep the view in sync with the URL hash (back/forward friendly).
  useEffect(() => {
    const onHashChange = () => setView(readViewFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Auto-dismiss toasts.
  useEffect(() => {
    if (!toast) return undefined;
    const ttl = toast.tone === 'error' ? 6000 : toast.undo ? 7000 : 4200;
    const timer = window.setTimeout(() => {
      setToast((current) => (current && current.id === toast.id ? null : current));
    }, ttl);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refresh = useCallback(async () => {
    const targetYear = yearRef.current;
    try {
      const data = await api.listGoals(targetYear);
      if (yearRef.current === targetYear) {
        setGoals(data);
        setLoadError('');
      }
      return data;
    } catch (error) {
      if (yearRef.current === targetYear) {
        setLoadError(error.message || 'Could not refresh your goals.');
      }
      return null;
    }
  }, []);

  const showToast = useCallback((nextToast) => {
    setToast({ id: Date.now(), tone: 'success', ...nextToast });
  }, []);

  const navigate = useCallback((nextView) => {
    setView(nextView);
    if (window.location.hash !== `#${nextView}`) {
      window.history.replaceState(null, '', `#${nextView}`);
    }
    window.scrollTo(0, 0);
  }, []);

  const handleYearChange = (nextYear) => {
    if (nextYear === year) return;
    persistYear(nextYear);
    setYear(nextYear);
    setModal(null);
    setToast(null);
    setLoadError('');
    confirmBusyRef.current = false;
    setConfirmBusy(false);
    setConfirmError('');
  };

  // ---------------- goal actions ----------------

  const openNewGoal = () => setModal({ type: 'goal-form', goal: null, returnToDetail: null });
  const closeGoalForm = () => setModal(null);

  const handleGoalSubmit = async (payload) => {
    const editingGoal = modal?.type === 'goal-form' ? modal.goal : null;
    const returnToDetail = modal?.type === 'goal-form' ? modal.returnToDetail : null;

    // Errors are intentionally allowed to propagate so the form can show them inline.
    const saved = editingGoal
      ? await api.updateGoal(editingGoal.id, payload)
      : await api.createGoal(payload);

    const message = editingGoal
      ? `Updated “${saved.title}”`
      : `Created “${saved.title}” for ${saved.year}`;

    if (saved.year !== yearRef.current) {
      persistYear(saved.year);
      setYear(saved.year);
      setModal(null);
      showToast({ message });
      return;
    }

    await refresh();
    if (returnToDetail) setModal({ type: 'detail', goalId: saved.id });
    else setModal(null);
    showToast({ message });
  };

  const quickLog = useCallback(
    async (goal) => {
      if (quickBusyRef.current) return;
      const isReduce = goal.mode === 'reduce';
      const rawAmount = isReduce
        ? Math.min(goal.quickAmount, Math.max(goal.remaining, 0))
        : goal.quickAmount;
      const amount = round4(rawAmount);
      if (!(amount > 0)) return;

      const date = clampDate(today, goal.startDate, goal.endDate);
      quickBusyRef.current = goal.id;
      setQuickBusyId(goal.id);

      try {
        const result = await api.addLog(goal.id, { amount, date, note: '' });
        await refresh();
        showToast({
          message: `Logged ${formatValue(amount, goal.unit)} to “${goal.title}”`,
          undo: {
            logId: result.log.id,
            goalId: goal.id,
            label: `Logged ${formatValue(amount, goal.unit)} to “${goal.title}”`,
          },
        });
      } catch (error) {
        showToast({
          tone: 'error',
          message: error.message || 'Could not log progress. Please try again.',
        });
      } finally {
        quickBusyRef.current = null;
        setQuickBusyId(null);
      }
    },
    [today, refresh, showToast],
  );

  const handleUndo = async () => {
    if (!toast?.undo || undoBusy) return;
    setUndoBusy(true);
    try {
      await api.deleteLog(toast.undo.logId);
      await refresh();
      showToast({ message: 'Entry removed — you’re back where you started.' });
    } catch (error) {
      showToast({ tone: 'error', message: error.message || 'Could not undo that entry.' });
    } finally {
      setUndoBusy(false);
    }
  };

  const addTemplate = async (template) => {
    if (templateBusyRef.current) return;
    templateBusyRef.current = true;
    setAddingTemplateId(template.id);
    try {
      await api.createGoal({
        year,
        title: template.title,
        description: template.description || '',
        category: template.category,
        icon: template.icon,
        mode: template.mode,
        targetValue: template.targetValue,
        unit: template.unit,
        cadence: template.cadence,
        startDate: template.startDate || yearStart(year),
        endDate: template.endDate || yearEnd(year),
        ...(template.quickAmount !== null && template.quickAmount !== undefined
          ? { quickAmount: template.quickAmount }
          : {}),
      });
      await refresh();
      showToast({ message: `Added “${template.title}” to ${year}` });
    } catch (error) {
      showToast({
        tone: 'error',
        message: error.message || 'Could not add that template. Please try again.',
      });
    } finally {
      templateBusyRef.current = false;
      setAddingTemplateId(null);
    }
  };

  // ---------------- detail + log actions ----------------

  const openDetail = (goal) => setModal({ type: 'detail', goalId: goal.id });

  const openLogFromDetail = (goal) => {
    setModal({ type: 'log', goalId: goal.id, editingLog: null, returnToDetail: true });
  };

  const openEditLog = (goal, log) => {
    setModal({ type: 'log', goalId: goal.id, editingLog: log, returnToDetail: true });
  };

  const closeLogModal = () => {
    const fromDetail = modal?.type === 'log' && modal.returnToDetail;
    const goalId = modal?.type === 'log' ? modal.goalId : null;
    if (fromDetail && goals.some((goal) => goal.id === goalId)) {
      setModal({ type: 'detail', goalId });
    } else {
      setModal(null);
    }
  };

  const handleLogSaved = async (result, { isEdit }) => {
    const goalId = result.log.goalId;
    const baseGoal = goals.find((goal) => goal.id === goalId) || result.goal;
    const unit = baseGoal?.unit || result.goal.unit;
    const title = baseGoal?.title || result.goal.title;
    const fromDetail = modal?.type === 'log' && modal.returnToDetail;

    await refresh();
    if (fromDetail) setModal({ type: 'detail', goalId });
    else setModal(null);

    showToast({
      message: isEdit
        ? `Updated entry for “${title}”`
        : `Logged ${formatValue(result.log.amount, unit)} to “${title}”`,
    });
  };

  const openEditGoal = (goal) => {
    setModal({ type: 'goal-form', goal, returnToDetail: true });
  };

  // ---------------- deletes ----------------

  const requestDeleteGoal = (goal) => {
    confirmBusyRef.current = false;
    setConfirmBusy(false);
    setConfirmError('');
    setModal({ type: 'confirm-delete-goal', goalId: goal.id, returnToDetail: true });
  };

  const requestDeleteLog = (goal, log) => {
    confirmBusyRef.current = false;
    setConfirmBusy(false);
    setConfirmError('');
    setModal({ type: 'confirm-delete-log', goalId: goal.id, log, returnToDetail: true });
  };

  const closeConfirm = () => {
    if (confirmBusyRef.current) return;
    setConfirmError('');
    if (modal?.returnToDetail && goals.some((goal) => goal.id === modal.goalId)) {
      setModal({ type: 'detail', goalId: modal.goalId });
    } else {
      setModal(null);
    }
  };

  const confirmDeleteGoal = async () => {
    if (confirmBusyRef.current || modal?.type !== 'confirm-delete-goal') return;
    confirmBusyRef.current = true;
    setConfirmBusy(true);
    setConfirmError('');
    const target = goals.find((goal) => goal.id === modal.goalId);
    try {
      await api.deleteGoal(modal.goalId);
      await refresh();
      setModal(null);
      showToast({ message: `Deleted “${target?.title || 'goal'}”` });
    } catch (error) {
      setConfirmError(error.message || 'Could not delete this goal.');
    } finally {
      confirmBusyRef.current = false;
      setConfirmBusy(false);
    }
  };

  const confirmDeleteLog = async () => {
    if (confirmBusyRef.current || modal?.type !== 'confirm-delete-log') return;
    confirmBusyRef.current = true;
    setConfirmBusy(true);
    setConfirmError('');
    const { log, goalId } = modal;
    const target = goals.find((goal) => goal.id === goalId);
    try {
      await api.deleteLog(log.id);
      await refresh();
      if (goals.some((goal) => goal.id === goalId)) {
        setModal({ type: 'detail', goalId });
      } else {
        setModal(null);
      }
      showToast({
        message: `Removed ${formatValue(log.amount, target?.unit || '')} from “${
          target?.title || 'goal'
        }”`,
      });
    } catch (error) {
      setConfirmError(error.message || 'Could not remove this entry.');
    } finally {
      confirmBusyRef.current = false;
      setConfirmBusy(false);
    }
  };

  // ---------------- derived render data ----------------

  const summary = useMemo(
    () => computeYearSummary(goals, today, { countAllLogs: true }),
    [goals, today],
  );
  const dayInfo = useMemo(() => yearDayInfo(year, today), [year, today]);
  const activeGoal =
    modal && modal.goalId ? goals.find((goal) => goal.id === modal.goalId) : null;

  let content;
  if (loading) {
    content = <LoadingState />;
  } else if (loadError && goals.length === 0) {
    content = (
      <LoadErrorState message={loadError} onRetry={() => setRetryKey((key) => key + 1)} />
    );
  } else if (view === 'overview') {
    content = (
      <Overview
        year={year}
        goals={goals}
        today={today}
        onNewGoal={openNewGoal}
        onOpenGoal={openDetail}
        onQuickLog={quickLog}
        onAddTemplate={addTemplate}
        onViewAll={() => navigate('goals')}
        onViewReport={() => navigate('report')}
        quickBusyId={quickBusyId}
        addingTemplateId={addingTemplateId}
      />
    );
  } else if (view === 'goals') {
    content = (
      <Goals
        year={year}
        goals={goals}
        today={today}
        onOpenGoal={openDetail}
        onQuickLog={quickLog}
        onNewGoal={openNewGoal}
        quickBusyId={quickBusyId}
      />
    );
  } else {
    content = <Report key={`report-${year}`} year={year} goals={goals} today={today} onNewGoal={openNewGoal} />;
  }

  return (
    <div className="app-shell">
      <Sidebar
        view={view}
        onNavigate={navigate}
        year={year}
        completionPct={summary.actualPct}
        goalCount={goals.length}
        dayInfo={dayInfo}
      />

      <div className="main-wrap">
        <Topbar
          today={today}
          year={year}
          years={yearOptions}
          onYearChange={handleYearChange}
          onNewGoal={openNewGoal}
          onHome={() => navigate('overview')}
        />

        <main className="main-content" id="main-content">
          {loadError && !loading && goals.length > 0 && (
            <div className="error-banner" role="alert">
              <AlertCircle size={17} aria-hidden="true" />
              <span>{loadError}</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setRetryKey((key) => key + 1)}
              >
                <RefreshCw size={14} aria-hidden="true" />
                Retry
              </button>
            </div>
          )}
          {content}
        </main>
      </div>

      <Toast
        toast={toast}
        onDismiss={() => setToast(null)}
        onUndo={handleUndo}
        undoBusy={undoBusy}
      />

      {modal?.type === 'goal-form' && (
        <GoalFormModal
          key={`goal-form-${modal.goal?.id ?? 'new'}-${modal.preset?.id ?? 'blank'}`}
          goal={modal.goal}
          preset={modal.preset}
          defaultYear={modal.goal?.year ?? year}
          years={yearOptions}
          onClose={closeGoalForm}
          onSubmit={handleGoalSubmit}
        />
      )}

      {modal?.type === 'detail' && activeGoal && (
        <GoalDetailModal
          key={`detail-${activeGoal.id}`}
          goal={activeGoal}
          today={today}
          onClose={() => setModal(null)}
          onLog={openLogFromDetail}
          onEdit={openEditGoal}
          onEditLog={openEditLog}
          onDeleteLog={requestDeleteLog}
          onDeleteGoal={requestDeleteGoal}
        />
      )}

      {modal?.type === 'log' && activeGoal && (
        <LogModal
          key={`log-${activeGoal.id}-${modal.editingLog?.id ?? 'new'}`}
          goal={activeGoal}
          editingLog={modal.editingLog}
          onClose={closeLogModal}
          onSaved={handleLogSaved}
        />
      )}

      {modal?.type === 'confirm-delete-goal' && (
        <ConfirmDialog
          title="Delete this goal?"
          message={
            <>
              <strong>{activeGoal?.title || 'This goal'}</strong> and all{' '}
              {activeGoal?.logCount ?? 0} logged {activeGoal?.logCount === 1 ? 'entry' : 'entries'}{' '}
              will be permanently removed. This can’t be undone.
            </>
          }
          confirmLabel="Delete goal"
          busy={confirmBusy}
          error={confirmError}
          onConfirm={confirmDeleteGoal}
          onClose={closeConfirm}
        />
      )}

      {modal?.type === 'confirm-delete-log' && (
        <ConfirmDialog
          title="Remove this entry?"
          message={
            <>
              Remove the <strong>{formatValue(modal.log.amount, activeGoal?.unit || '')}</strong>{' '}
              entry from <strong>{formatDate(modal.log.date)}</strong>? The goal’s totals will
              update automatically.
            </>
          }
          confirmLabel="Remove entry"
          busy={confirmBusy}
          error={confirmError}
          onConfirm={confirmDeleteLog}
          onClose={closeConfirm}
        />
      )}
    </div>
  );
}
