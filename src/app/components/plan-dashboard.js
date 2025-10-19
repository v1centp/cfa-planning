'use client';

import { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const MODULE_PALETTE = [
  { bg: '#E0F2FE', text: '#0F3B67', border: '#B6E0FE', dot: '#0284C7' },
  { bg: '#FDE7E7', text: '#7F1D1D', border: '#FBC5C5', dot: '#DC2626' },
  { bg: '#ECFDF5', text: '#03543F', border: '#BBF7D0', dot: '#10B981' },
  { bg: '#FEF3C7', text: '#7C2D12', border: '#FDE68A', dot: '#F59E0B' },
  { bg: '#F3E8FF', text: '#4C1D95', border: '#E9D5FF', dot: '#8B5CF6' },
  { bg: '#FDF2F8', text: '#831843', border: '#FBCFE8', dot: '#DB2777' },
  { bg: '#EEF2FF', text: '#312E81', border: '#C7D2FE', dot: '#6366F1' },
  { bg: '#E8FFFB', text: '#064E3B', border: '#B8FFEF', dot: '#0D9488' },
];

function ensureState(entry) {
  return entry ?? { video: false, exercises: false };
}

function getStatusBadge(state) {
  if (state.video && state.exercises) {
    return { label: 'Done', color: 'bg-emerald-100 text-emerald-700' };
  }

  if (state.video || state.exercises) {
    return { label: 'In progress', color: 'bg-amber-100 text-amber-700' };
  }

  return { label: 'Not started', color: 'bg-slate-200 text-slate-700' };
}

function percentage(part, total) {
  if (!total) {
    return 0;
  }
  return Math.round((part / total) * 100);
}

function formatDateLabel(dateISO) {
  if (!dateISO) {
    return 'Date not set';
  }

  const parts = dateFormatter.formatToParts(new Date(`${dateISO}T00:00:00Z`));
  const lookup = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const weekday = lookup.weekday ?? '';
  const day = lookup.day ?? '';
  const month = lookup.month ?? '';

  return `${weekday} ${day} ${month}`.trim();
}

function getDueStatus(dateISO, todayISO) {
  if (!dateISO || !todayISO) {
    return null;
  }

  if (dateISO === todayISO) {
    return {
      label: 'Due today',
      tone: '#F97316',
    };
  }

  if (dateISO < todayISO) {
    return {
      label: 'Overdue',
      tone: '#DC2626',
    };
  }

  return null;
}

export default function PlanDashboard({ items }) {
  const initialProgress = useMemo(() => {
    const map = {};
    for (const item of items) {
      map[item.id] = {
        video: Boolean(item.videoDone),
        exercises: Boolean(item.exercisesDone),
      };
    }
    return map;
  }, [items]);

  const [progress, setProgress] = useState(initialProgress);
  const [search, setSearch] = useState('');
  const [selectedModule, setSelectedModule] = useState('all');
  const [todayISO, setTodayISO] = useState(null);
  const [pendingItem, setPendingItem] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [showCompleted, setShowCompleted] = useState(false);
  const [completedExpanded, setCompletedExpanded] = useState(false);

  useEffect(() => {
    setProgress(initialProgress);
  }, [initialProgress]);

  useEffect(() => {
    const now = new Date();
    const iso = new Date(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()),
    )
      .toISOString()
      .slice(0, 10);
    setTodayISO(iso);
  }, []);

  const modules = useMemo(() => {
    return Array.from(
      new Set(items.map((item) => item.module).filter((module) => module && module.trim() !== '')),
    ).sort((a, b) => a.localeCompare(b));
  }, [items]);

  useEffect(() => {
    if (selectedModule === 'all') {
      return;
    }
    if (!modules.includes(selectedModule)) {
      setSelectedModule('all');
    }
  }, [modules, selectedModule]);

  const moduleColorMap = useMemo(() => {
    const map = new Map();
    modules.forEach((module, index) => {
      map.set(module, MODULE_PALETTE[index % MODULE_PALETTE.length]);
    });
    return map;
  }, [modules]);

  const stats = useMemo(() => {
    const total = items.length;
    let videoDone = 0;
    let exercisesDone = 0;
    let fullyDone = 0;
    let totalMinutes = 0;
    let completedMinutes = 0;

    for (const item of items) {
      const state = ensureState(progress[item.id]);
      if (state.video) {
        videoDone += 1;
      }
      if (state.exercises) {
        exercisesDone += 1;
      }
      if (state.video && state.exercises) {
        fullyDone += 1;
        completedMinutes += item.durationMinutes;
      }
      totalMinutes += item.durationMinutes;
    }

    return {
      total,
      videoDone,
      exercisesDone,
      fullyDone,
      totalMinutes,
      completedMinutes,
    };
  }, [items, progress]);

  const moduleStats = useMemo(() => {
    const totals = new Map();
    for (const item of items) {
      const key = item.module || 'Module';
      if (!totals.has(key)) {
        totals.set(key, { total: 0, completed: 0 });
      }
      const entry = totals.get(key);
      entry.total += 1;
      const state = ensureState(progress[item.id]);
      if (state.video && state.exercises) {
        entry.completed += 1;
      }
    }

    return Array.from(totals.entries())
      .map(([module, { total, completed }]) => ({
        module,
        total,
        completed,
        percent: percentage(completed, total),
        colors: moduleColorMap.get(module) ?? MODULE_PALETTE[0],
      }))
      .sort((a, b) => a.module.localeCompare(b.module));
  }, [items, progress, moduleColorMap]);

  const moduleStatsMap = useMemo(() => {
    const map = new Map();
    for (const entry of moduleStats) {
      map.set(entry.module, entry);
    }
    return map;
  }, [moduleStats]);

  const dailyStats = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      if (!item.dateISO) {
        continue;
      }
      if (!map.has(item.dateISO)) {
        map.set(item.dateISO, { total: 0, completed: 0 });
      }
      const entry = map.get(item.dateISO);
      entry.total += 1;
      const state = ensureState(progress[item.id]);
      if (state.video && state.exercises) {
        entry.completed += 1;
      }
    }
    return map;
  }, [items, progress]);

  const completedItems = useMemo(() => {
    return items.filter((item) => {
      const state = ensureState(progress[item.id]);
      return state.video && state.exercises;
    });
  }, [items, progress]);

  const completedByModule = useMemo(() => {
    const summary = new Map();
    for (const item of completedItems) {
      const key = item.module || 'Module';
      const current = summary.get(key) ?? { count: 0 };
      summary.set(key, { count: current.count + 1 });
    }

    return Array.from(summary.entries())
      .map(([module, { count }]) => ({
        module,
        count,
        colors: moduleColorMap.get(module) ?? MODULE_PALETTE[0],
      }))
      .sort((a, b) => a.module.localeCompare(b.module));
  }, [completedItems, moduleColorMap]);

  const streakInfo = useMemo(() => {
    const result = {
      current: 0,
      longest: 0,
      today: {
        total: 0,
        completed: 0,
        remaining: 0,
        complete: false,
      },
      message: 'No sessions scheduled.',
      daysTracked: 0,
    };

    if (dailyStats.size === 0) {
      return result;
    }

    const todayEntry = todayISO ? dailyStats.get(todayISO) : undefined;
    const todayTotal = todayEntry?.total ?? 0;
    const todayCompleted = todayEntry?.completed ?? 0;
    const todayRemaining = Math.max(todayTotal - todayCompleted, 0);
    const todayComplete = todayTotal > 0 && todayRemaining === 0;

    const entries = Array.from(dailyStats.entries())
      .filter(([, stats]) => stats.total > 0)
      .filter(([date]) => (todayISO ? date <= todayISO : true))
      .map(([date, stats]) => ({ date, stats }))
      .sort((a, b) => new Date(a.date).valueOf() - new Date(b.date).valueOf());

    result.daysTracked = entries.length;

    let longest = 0;
    let run = 0;
    for (const entry of entries) {
      if (entry.stats.completed >= entry.stats.total) {
        run += 1;
        longest = Math.max(longest, run);
      } else {
        run = 0;
      }
    }

    let current = 0;
    for (const entry of [...entries].reverse()) {
      if (entry.stats.completed >= entry.stats.total) {
        current += 1;
      } else {
        break;
      }
    }

    const message = (() => {
      if (todayTotal === 0) {
        return 'No sessions scheduled for today. Use the free time wisely!';
      }
      if (todayComplete) {
        return 'All of today\'s sessions are complete. Great job!';
      }
      return `${todayRemaining} session${todayRemaining === 1 ? '' : 's'} left today.`;
    })();

    result.current = current;
    result.longest = Math.max(longest, current);
    result.today = {
      total: todayTotal,
      completed: todayCompleted,
      remaining: todayRemaining,
      complete: todayComplete,
    };
    result.message = message;

    return result;
  }, [dailyStats, todayISO]);

  const completedDetails = useMemo(() => {
    return [...completedItems]
      .map((item) => ({
        ...item,
        moduleColors: moduleColorMap.get(item.module) ?? MODULE_PALETTE[0],
      }))
      .sort((a, b) => {
        if (!a.dateISO && !b.dateISO) {
          return a.chapter.localeCompare(b.chapter);
        }
        if (!a.dateISO) {
          return 1;
        }
        if (!b.dateISO) {
          return -1;
        }
        return new Date(a.dateISO).valueOf() - new Date(b.dateISO).valueOf();
      });
  }, [completedItems, moduleColorMap]);

  const filteredItems = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return items.filter((item) => {
      const state = ensureState(progress[item.id]);
      if (!showCompleted && state.video && state.exercises) {
        return false;
      }

      if (selectedModule !== 'all' && item.module !== selectedModule) {
        return false;
      }

      if (!normalizedSearch) {
        return true;
      }

      return [item.module, item.chapter].some((value) =>
        value.toLowerCase().includes(normalizedSearch),
      );
    });
  }, [items, progress, search, selectedModule, showCompleted]);

  const groupedByDate = useMemo(() => {
    const groups = new Map();

    for (const item of filteredItems) {
      const key = item.dateISO ?? 'no-date';
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key).push(item);
    }

    const sortedKeys = Array.from(groups.keys()).sort((a, b) => {
      if (a === 'no-date') {
        return 1;
      }
      if (b === 'no-date') {
        return -1;
      }
      return new Date(a).valueOf() - new Date(b).valueOf();
    });

    return sortedKeys.map((key) => ({
      dateISO: key === 'no-date' ? null : key,
      items: groups.get(key),
    }));
  }, [filteredItems]);

  const handleToggle = async (item, field, desiredValue) => {
    const itemKey = item.id;
    const previousState = { ...ensureState(progress[itemKey]) };
    const currentValue = previousState[field];
    const nextValue = desiredValue ?? !currentValue;

    if (currentValue === nextValue) {
      return;
    }

    const optimisticState = { ...previousState, [field]: nextValue };
    const wasComplete = previousState.video && previousState.exercises;
    const isComplete = optimisticState.video && optimisticState.exercises;
    const shouldCelebrate = !wasComplete && isComplete;

    setProgress((prev) => ({ ...prev, [itemKey]: optimisticState }));
    setPendingItem(`${itemKey}-${field}`);
    setSaveError(null);

    try {
      const response = await fetch('/api/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rowIndex: item.rowIndex,
          field,
          value: nextValue,
        }),
      });

      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }

      if (shouldCelebrate && typeof window !== 'undefined') {
        launchConfetti();
      }
    } catch (error) {
      console.error('Failed to persist progress', error);
      setProgress((prev) => ({ ...prev, [itemKey]: previousState }));
      setSaveError('Unable to save progress. Please try again.');
    } finally {
      setPendingItem(null);
    }
  };

  const minutesLeft = stats.totalMinutes - stats.completedMinutes;

  const handleModuleSelect = (moduleName) => {
    setSelectedModule((prev) => (prev === moduleName ? 'all' : moduleName));
  };

  const handleMarkPending = async (item) => {
    const state = ensureState(progress[item.id]);
    try {
      if (state.video) {
        await handleToggle(item, 'video', false);
      }
      if (state.exercises) {
        await handleToggle(item, 'exercises', false);
      }
    } catch (error) {
      console.error('Failed to mark session as pending', error);
    }
  };

  return (
    <div className="space-y-8">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StreakCard info={streakInfo} className="md:col-span-2" />
        <SummaryCard
          title="Sessions planned"
          value={stats.total}
          subtitle={`${stats.fullyDone} completed`}
        />
        <SummaryCard
          title="Video progress"
          value={`${percentage(stats.videoDone, stats.total)}%`}
          subtitle={`${stats.videoDone}/${stats.total} done`}
        />
        <SummaryCard
          title="Exercises progress"
          value={`${percentage(stats.exercisesDone, stats.total)}%`}
          subtitle={`${stats.exercisesDone}/${stats.total} done`}
        />
        <SummaryCard
          title="Study time"
          value={stats.totalMinutes ? `${Math.round(stats.totalMinutes / 60)} h` : '—'}
          subtitle={
            stats.totalMinutes
              ? `${Math.max(minutesLeft, 0)} min remaining`
              : 'No duration provided'
          }
        />
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <label className="relative block w-64 max-w-full">
            <span className="sr-only">Search module or chapter</span>
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search module or chapter"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200"
            />
          </label>
          <label className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 shadow-sm">
            <input
              type="checkbox"
              checked={showCompleted}
              onChange={(event) => setShowCompleted(event.target.checked)}
              className="size-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Show completed in timeline
          </label>
        </div>

        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {modules.map((module) => {
            const stats = moduleStatsMap.get(module);
            return (
              <ModuleProgressCard
                key={module}
                module={module}
                total={stats?.total ?? 0}
                completed={stats?.completed ?? 0}
                percent={stats?.percent ?? 0}
                colors={moduleColorMap.get(module) ?? MODULE_PALETTE[0]}
                active={selectedModule === module}
                onSelect={() => handleModuleSelect(module)}
              />
            );
          })}
        </div>

        {saveError ? (
          <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {saveError}
          </div>
        ) : null}

        <CompletedFolder
          total={completedItems.length}
          modules={completedByModule}
          items={completedDetails}
          expanded={completedExpanded}
          onToggleExpanded={() => setCompletedExpanded((prev) => !prev)}
          onMarkPending={handleMarkPending}
          showCompleted={showCompleted}
          onToggleShowCompleted={() => setShowCompleted((prev) => !prev)}
          pendingItem={pendingItem}
        />
      </div>

      <div className="space-y-6">
        {groupedByDate.map((group) => {
          const formattedDate = formatDateLabel(group.dateISO);

          return (
            <section key={group.dateISO ?? 'no-date'} className="rounded-lg border border-slate-200 bg-white shadow-sm">
              <header className="border-b border-slate-200 bg-slate-50 px-4 py-3">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
                  {formattedDate}
                </h2>
              </header>
              <ul className="divide-y divide-slate-200">
                {group.items.map((item) => {
                  const state = ensureState(progress[item.id]);
                  const badge = getStatusBadge(state);
                  const moduleColors = moduleColorMap.get(item.module) ?? MODULE_PALETTE[0];
                  const dueStatus = getDueStatus(item.dateISO, todayISO);
                  const videoKey = `${item.id}-video`;
                  const exercisesKey = `${item.id}-exercises`;

                  return (
                    <li
                      key={item.id}
                      className="flex flex-col gap-4 px-4 py-4 md:flex-row md:items-start md:justify-between"
                      style={
                        dueStatus
                          ? {
                              borderLeft: `4px solid ${dueStatus.tone}`,
                              paddingLeft: 'calc(1rem - 4px)',
                            }
                          : undefined
                      }
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                            style={{
                              backgroundColor: moduleColors.bg,
                              color: moduleColors.text,
                              border: `1px solid ${moduleColors.border}`,
                            }}
                          >
                            {item.module || 'Module' }
                          </span>
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.color}`}>
                            {badge.label}
                          </span>
                          {dueStatus ? (
                            <span
                              className="rounded-full px-2.5 py-0.5 text-xs font-semibold text-white"
                              style={{ backgroundColor: dueStatus.tone }}
                            >
                              {dueStatus.label}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-base font-medium text-slate-900">
                          {item.chapter || 'Untitled chapter'}
                        </p>
                        <p className="text-sm text-slate-500">
                          {item.durationLabel ? `${item.durationLabel} planned` : 'No duration provided'}
                        </p>
                      </div>

                      <div className="flex items-center gap-6 self-end md:self-center">
                        <label className="flex items-center gap-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={state.video}
                            onChange={() => handleToggle(item, 'video')}
                            className="size-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            disabled={pendingItem === videoKey}
                          />
                          Video
                        </label>
                        <label className="flex items-center gap-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={state.exercises}
                            onChange={() => handleToggle(item, 'exercises')}
                            className="size-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            disabled={pendingItem === exercisesKey}
                          />
                          Exercises
                        </label>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}

        {groupedByDate.length === 0 && (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-sm text-slate-500">
            Nothing matches your filters. Try clearing the search or show all sessions.
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryCard({ title, value, subtitle }) {
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      <p className="mt-2 text-2xl font-bold text-slate-900">{value}</p>
      {subtitle ? <p className="mt-1 text-xs text-slate-500">{subtitle}</p> : null}
    </article>
  );
}

function StreakCard({ info, className }) {
  const { current, longest, today, message } = info;
  const todayProgress = today.total > 0 ? Math.min(today.completed / today.total, 1) : 0;

  return (
    <article
      className={`flex flex-col justify-between rounded-lg border border-orange-200 bg-gradient-to-br from-orange-50 via-white to-white p-4 shadow-sm ${className ?? ''}`}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-orange-700">
          Daily streak
        </div>
        <div className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-orange-700">
          Longest {longest}
        </div>
      </header>
      <div className="mt-4 flex items-end justify-between gap-4">
        <div>
          <p className="text-4xl font-extrabold text-orange-600">{current}</p>
          <p className="text-xs font-semibold uppercase tracking-wide text-orange-700">
            day{current === 1 ? '' : 's'} in a row
          </p>
        </div>
        <div className="flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-orange-700">Today</p>
          <p className="mt-1 text-sm font-medium text-orange-900">
            {today.total > 0
              ? `${today.completed}/${today.total} sessions`
              : 'No sessions scheduled'}
          </p>
          <div className="mt-2 h-2 rounded-full bg-orange-100">
            <div
              className="h-full rounded-full bg-orange-400 transition-all"
              style={{ width: `${todayProgress * 100}%` }}
            />
          </div>
        </div>
      </div>
      <p className="mt-4 text-xs text-orange-800/80">{message}</p>
    </article>
  );
}

function ModuleProgressCard({ module, total, completed, percent, colors, active, onSelect }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-left shadow-sm transition ${
        active ? 'border-indigo-400 bg-indigo-50/80' : 'border-slate-200 bg-white hover:bg-slate-50'
      }`}
      style={{ borderColor: active ? '#818cf8' : colors.border }}
      aria-pressed={active}
    >
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{module}</p>
        <p className="mt-1 text-lg font-bold text-slate-900">{percent}% complete</p>
        <p className="text-xs text-slate-500">
          {completed}/{total} chapters done
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span
          className="inline-block size-3 rounded-full"
          style={{ backgroundColor: colors.dot }}
        />
      </div>
    </button>
  );
}

function CompletedFolder({
  total,
  modules,
  items,
  expanded,
  onToggleExpanded,
  onMarkPending,
  showCompleted,
  onToggleShowCompleted,
  pendingItem,
}) {
  return (
    <section className="overflow-hidden rounded-lg border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-white shadow-sm">
      <header className="flex items-center justify-between border-b border-emerald-100 bg-emerald-100/60 px-4 py-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
          <span aria-hidden className="text-lg">📁</span>
          Completed sessions
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleShowCompleted}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
              showCompleted
                ? 'border-emerald-400 bg-white text-emerald-700 shadow-sm'
                : 'border-transparent bg-emerald-200/70 text-emerald-800 hover:bg-emerald-200'
            }`}
            disabled={total === 0}
          >
            {showCompleted ? 'Hide in timeline' : 'Show in timeline'}
          </button>
          <button
            type="button"
            onClick={onToggleExpanded}
            className="rounded-full border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700 shadow-sm hover:bg-emerald-50 disabled:opacity-50"
            disabled={total === 0}
          >
            {expanded ? 'Hide list' : 'View list'}
          </button>
          <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-emerald-700">
            {total}
          </span>
        </div>
      </header>
      <div className="px-4 py-3">
        {total === 0 ? (
          <p className="text-xs text-emerald-700/70">No sessions fully completed yet.</p>
        ) : (
          <div className="space-y-4">
            <div>
              <p className="text-2xl font-bold text-emerald-900">{total} done</p>
              <ul className="mt-2 space-y-2 text-xs text-emerald-900/80">
                {modules.map((entry) => (
                  <li key={entry.module} className="flex items-center justify-between rounded-md bg-white/80 px-2 py-1">
                    <span className="flex items-center gap-2 font-medium">
                      <span
                        aria-hidden
                        className="inline-block size-2.5 rounded-full"
                        style={{ backgroundColor: entry.colors.dot }}
                      />
                      {entry.module}
                    </span>
                    <span className="font-semibold text-emerald-800">{entry.count}</span>
                  </li>
                ))}
              </ul>
            </div>

            {expanded ? (
              <ul className="space-y-3 rounded-md border border-emerald-100 bg-white/70 p-3">
                {items.map((item) => {
                  const isBusy = pendingItem?.startsWith(item.id);
                  return (
                    <li key={item.id} className="space-y-2 text-xs text-emerald-900/80">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: item.moduleColors.bg,
                          color: item.moduleColors.text,
                          border: `1px solid ${item.moduleColors.border}`,
                        }}
                      >
                        {item.module || 'Module'}
                      </span>
                      {item.dateISO ? (
                        <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                          {formatDateLabel(item.dateISO)}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-sm font-semibold text-emerald-900">{item.chapter || 'Untitled chapter'}</p>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-[11px] uppercase tracking-wide text-emerald-700/80">
                        {item.durationLabel ? `${item.durationLabel} planned` : 'Duration unknown'}
                      </p>
                      <button
                        type="button"
                        onClick={() => onMarkPending(item)}
                        disabled={isBusy}
                        className="rounded-full border border-emerald-300 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100/80 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        Mark as pending
                      </button>
                    </div>
                  </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}

function launchConfetti() {
  confetti({
    particleCount: 120,
    spread: 80,
    origin: { y: 0.6 },
    ticks: 180,
    scalar: 0.9,
  });

  window.setTimeout(() => {
    confetti({
      particleCount: 80,
      spread: 120,
      origin: { x: 0.2, y: 0.7 },
      gravity: 0.9,
      ticks: 160,
    });
    confetti({
      particleCount: 80,
      spread: 120,
      origin: { x: 0.8, y: 0.7 },
      gravity: 0.9,
      ticks: 160,
    });
  }, 180);
}
