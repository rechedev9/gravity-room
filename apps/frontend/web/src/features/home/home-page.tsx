import { useMemo } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useDocumentTitle } from '@/hooks/use-document-title';
import { queryKeys } from '@/lib/query-keys';
import { fetchPrograms } from '@/lib/api-functions';
import { useAuth } from '@/contexts/auth-context';
import { useGuest } from '@/contexts/guest-context';
import { GuestBanner } from '@/components/guest-banner';
import { readActiveGuestInstance } from '@/lib/guest-storage';
import { Kicker } from '@/components/kicker';
import { Button } from '@/components/button';
import { DashboardShell } from '@/features/dashboard/dashboard-shell';
import { NextSetHero } from '@/features/dashboard/next-set-hero';
import type { ProgramInstance } from '@/features/dashboard/next-set-hero';
import { KpiStripBrutalist } from '@/features/dashboard/kpi-strip-brutalist';
import { WeekHeatmap } from '@/features/dashboard/week-heatmap';
import { PrRoadCard } from '@/features/dashboard/pr-road-card';
import { usePrRoad } from '@/features/dashboard/use-pr-road';
import { MentorPill } from '@/features/dashboard/mentor-pill';
import { RecentSessionsList } from '@/features/dashboard/recent-sessions-list';
import { useDashboardData } from '@/features/dashboard/use-dashboard-data';
import { HomeHeader } from './home-header';
import { HomeEmptyState } from './home-empty-state';
import { HomeGuestResume } from './home-guest-resume';
import { HomeMentorWidget } from './home-mentor-widget';
import { getHomeDashboardLayout, HOME_SPLIT_MIN_SESSIONS } from './home-dashboard-layout';
import { EarlyHistoryCard } from './early-history-card';

function getMentorTips(t: TFunction): readonly string[] {
  const tips = t('home.mentor_tips', { returnObjects: true });
  if (!Array.isArray(tips)) return [];
  return tips.filter((tip): tip is string => typeof tip === 'string');
}

function DashboardSkeleton(): React.ReactNode {
  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto px-5 sm:px-6 py-6 animate-pulse">
      <div className="bg-card border border-rule rounded-card p-8 h-48" />
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-card border border-rule rounded-card h-24" />
        <div className="bg-card border border-rule rounded-card h-24" />
        <div className="bg-card border border-rule rounded-card h-24" />
      </div>
      <div className="bg-card border border-rule rounded-card h-20" />
    </div>
  );
}

export function HomePage(): React.ReactNode {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { isGuest } = useGuest();

  useDocumentTitle(t('home.page_title'));

  const programsQuery = useQuery({
    queryKey: queryKeys.programs.all,
    queryFn: fetchPrograms,
    enabled: user !== null && !isGuest,
    // Mutations refresh the detail cache. Refetching on every return from the tracker duplicates GETs.
  });

  const activeProgram = programsQuery.data?.find((p) => p.status === 'active') ?? null;
  const mentorTips = getMentorTips(t);

  // All dashboard widgets share the active program query, disabled when there is no active plan.
  const dashboard = useDashboardData(activeProgram);

  // Use live workout dates so recent sessions appear before the next analytics refresh.
  const heatmapWorkouts = useMemo(
    () => dashboard.workoutDates.map((d) => ({ completedAt: d })),
    [dashboard.workoutDates]
  );

  const daysSinceLast = useMemo(() => {
    const latest = dashboard.workoutDates.reduce<number>((max, d) => {
      const ms = new Date(d).getTime();
      return Number.isNaN(ms) ? max : Math.max(max, ms);
    }, Number.NEGATIVE_INFINITY);
    if (!Number.isFinite(latest)) return null;
    return Math.max(0, Math.floor((Date.now() - latest) / 86_400_000));
  }, [dashboard.workoutDates]);

  const streakDays = dashboard.currentStreak;
  const totalSessions = dashboard.totalSessions;
  // Pristine = active program but no sessions logged yet. Show an encouraging
  // prompt instead of a strip of literal zeros (the hero already owns the gold CTA).
  const isPristine = totalSessions === 0 && streakDays === 0;

  // PR road: derived from the active program's logged sets (empty until there's
  // a lift climbing toward a new PR).
  const prRoad = usePrRoad(dashboard.liftHistory);

  // Read guest progress once to resume the local program without parsing storage on each render.
  const header = (
    <HomeHeader
      userName={user?.name ?? null}
      streakDays={isGuest ? null : streakDays}
      daysSinceLast={isGuest ? null : daysSinceLast}
    />
  );

  const guestInstance = useMemo(() => (isGuest ? readActiveGuestInstance() : null), [isGuest]);

  if (isGuest) {
    return (
      <div className="min-h-dvh bg-body">
        {header}
        <div className="max-w-5xl mx-auto px-5 sm:px-6 py-6 sm:py-8">
          <GuestBanner className="mb-6" />
          {guestInstance ? (
            <HomeGuestResume programId={guestInstance.programId} programName={guestInstance.name} />
          ) : (
            <HomeEmptyState variant="guest" />
          )}
        </div>
      </div>
    );
  }

  if (programsQuery.isLoading || dashboard.isLoading) {
    return (
      <div className="min-h-dvh bg-body">
        {header}
        <DashboardSkeleton />
      </div>
    );
  }

  // Show a retry on fetch failure so a missing response never looks like lost history.
  if (programsQuery.isError || dashboard.isError) {
    return (
      <div className="min-h-dvh bg-body">
        {header}
        <div className="max-w-5xl mx-auto px-5 sm:px-6 py-6">
          <div className="bg-card rounded-card border border-rule p-6 text-center">
            <p className="text-sm text-muted mb-3">{t('home.load_error')}</p>
            <Button
              onClick={() => {
                void programsQuery.refetch();
                dashboard.refetch();
              }}
            >
              {t('programs.retry')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!activeProgram) {
    return (
      <div className="min-h-dvh bg-body">
        {header}
        <div className="flex flex-col gap-6 max-w-5xl mx-auto px-5 sm:px-6 py-6">
          <HomeEmptyState variant="no-program" />
        </div>
      </div>
    );
  }

  // The hero uses the day-one layout when logged sets are absent.
  const programInstance: ProgramInstance = {
    id: activeProgram.id,
    programId: activeProgram.programId,
    name: activeProgram.name,
    status: activeProgram.status,
    ...dashboard.hero,
  };

  // Progressive disclosure: sparse history hides empty heatmap / PR widgets.
  const layout = getHomeDashboardLayout(totalSessions);

  return (
    <div className="min-h-dvh bg-body">
      {header}
      <DashboardShell
        mentor={<HomeMentorWidget />}
        hero={<NextSetHero programInstance={programInstance} />}
        // Pristine users already get the day-one message + CTA from the hero
        // above; a second card here would just repeat it with no way out.
        kpi={
          isPristine ? undefined : (
            <KpiStripBrutalist
              streakDays={streakDays}
              totalSessions={totalSessions}
              totalWorkouts={dashboard.totalWorkouts}
              weekPr={null}
            />
          )
        }
        guide={
          totalSessions > 0 && totalSessions < HOME_SPLIT_MIN_SESSIONS ? (
            <EarlyHistoryCard completedSessions={totalSessions} />
          ) : undefined
        }
        heatmap={layout.showHeatmap ? <WeekHeatmap workouts={heatmapWorkouts} /> : undefined}
        split={
          layout.showPrRoad || layout.showMentorPill ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {layout.showPrRoad ? <PrRoadCard road={prRoad} /> : null}
              {layout.showMentorPill ? <MentorPill tips={mentorTips} /> : null}
            </div>
          ) : undefined
        }
        recent={
          layout.showRecent ? <RecentSessionsList sessions={dashboard.recentSessions} /> : undefined
        }
      />
      {!isGuest && layout.showQuickLinks ? (
        <div className="max-w-5xl mx-auto px-5 sm:px-6 pb-8">
          <Kicker className="mb-3">{t('home.footer.quick_links')}</Kicker>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link
              to="/app/profile"
              className="group flex items-center justify-between gap-3 bg-card border border-rule rounded-card px-4 py-3 hover:border-rule-light transition-colors"
            >
              <span className="text-sm text-main">{t('home.footer.view_stats')}</span>
              <span
                aria-hidden="true"
                className="text-muted group-hover:text-main transition-colors"
              >
                &rarr;
              </span>
            </Link>
            <Link
              to="/app/profile"
              className="group flex items-center justify-between gap-3 bg-card border border-rule rounded-card px-4 py-3 hover:border-rule-light transition-colors"
            >
              <span className="text-sm text-main">{t('home.footer.change_language')}</span>
              <span
                aria-hidden="true"
                className="text-muted group-hover:text-main transition-colors"
              >
                &rarr;
              </span>
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}
