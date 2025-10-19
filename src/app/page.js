import PlanDashboard from './components/plan-dashboard';
import { getPlanItems } from '../lib/plan-data';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const items = await getPlanItems();

  return (
    <div className="min-h-screen bg-slate-100 px-4 py-10 text-slate-900 sm:px-8">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-10">
        <header className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            CFA Level 3
          </p>
          <h1 className="text-3xl font-bold sm:text-4xl">Study dashboard</h1>
          <p className="max-w-2xl text-sm text-slate-600">
            Track your progress for each study session. Mark the video and exercises as you
            complete them, search for modules, and focus on what still needs your attention.
          </p>
        </header>

        <PlanDashboard items={items} />
      </div>
    </div>
  );
}
