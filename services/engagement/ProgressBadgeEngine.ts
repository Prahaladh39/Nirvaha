import type {
  BadgeDefinition,
  ContentProgressRecord,
  EngagementContentType,
  EngagementSummary,
  UserBadgeAward,
} from '../../types/engagement';

export const DEFAULT_BADGE_CATALOG: BadgeDefinition[] = [
  {
    id: 'first_step',
    name: 'First Step',
    description: 'Completed your first eligible wellbeing activity.',
    criteriaLabel: 'Complete 1 eligible wellbeing activity',
    criteriaType: 'first_activity',
    threshold: 1,
    icon: '🌱',
    isActive: true,
  },
  {
    id: 'consistency_3d',
    name: 'Consistency',
    description: 'Showed up for your wellbeing across 3 different days.',
    criteriaLabel: 'Complete activities on 3 different days',
    criteriaType: 'distinct_days',
    threshold: 3,
    icon: '🌿',
    isActive: true,
  },
  {
    id: 'explorer_5',
    name: 'Explorer',
    description: 'Explored and completed 5 different wellbeing experiences.',
    criteriaLabel: 'Complete 5 different eligible content items',
    criteriaType: 'distinct_items',
    threshold: 5,
    icon: '🧭',
    isActive: true,
  },
  {
    id: 'mindful_moment',
    name: 'Mindful Moment',
    description: 'Completed your first meditation or sound healing session.',
    criteriaLabel: 'Complete 1 meditation or sound session',
    criteriaType: 'category_first',
    threshold: 1,
    targetCategory: 'meditation',
    icon: '🪷',
    isActive: true,
  },
  {
    id: 'yoga_journey',
    name: 'Yoga Journey',
    description: 'Completed your first guided yoga practice.',
    criteriaLabel: 'Complete 1 eligible yoga practice',
    criteriaType: 'category_first',
    threshold: 1,
    targetCategory: 'yoga',
    icon: '🧘',
    isActive: true,
  },
];

export function createEmptyEngagementSummary(now = new Date()): EngagementSummary {
  return {
    progressMap: {},
    badges: {},
    activeDays: [],
    totalCompletedCount: 0,
    updatedAt: now.toISOString(),
  };
}

export function getUtcDayKey(isoOrDate: string | Date = new Date()): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

/**
 * Determines whether a media/activity session meets genuine completion criteria.
 * Mere viewing or brief opening (< 20s or < 75% of duration) does NOT mark complete.
 */
export function meetsCompletionCriteria(input: {
  contentType: EngagementContentType;
  positionSeconds: number;
  durationSeconds: number;
  explicitComplete?: boolean;
  didJustFinish?: boolean;
}): boolean {
  const pos = Math.max(0, Number(input.positionSeconds || 0));
  const dur = Math.max(0, Number(input.durationSeconds || 0));

  if (input.contentType === 'yoga' || input.contentType === 'breathing') {
    if (input.explicitComplete) return true;
    if (dur > 0 && pos >= Math.max(15, dur * 0.85)) return true;
    return false;
  }

  // Audio, video, meditation, wisdom
  if (input.didJustFinish) {
    // Guard against bogus didJustFinish at 0s if duration is known
    return dur === 0 || pos >= Math.min(dur * 0.75, Math.max(10, dur - 3));
  }

  if (dur <= 0) {
    return Boolean(input.explicitComplete && pos >= 20);
  }

  const requiredSeconds =
    dur <= 30 ? Math.max(15, dur * 0.75) : Math.min(dur * 0.75, Math.max(20, dur - 5));

  return pos >= requiredSeconds;
}

/**
 * Pure reducer that applies a progress checkpoint or completion to an EngagementSummary,
 * enforcing duplicate-completion & duplicate-badge protection.
 */
export function applyProgressUpdate(
  prev: EngagementSummary,
  input: {
    contentId: string;
    contentType: EngagementContentType;
    title: string;
    category: string;
    routePathname: string;
    routeParams?: Record<string, string>;
    positionSeconds: number;
    durationSeconds: number;
    explicitComplete?: boolean;
    didJustFinish?: boolean;
    badgeCatalog?: BadgeDefinition[];
    now?: Date;
  }
): {
  summary: EngagementSummary;
  newlyCompleted: boolean;
  newlyEarnedBadges: UserBadgeAward[];
} {
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const dayKey = getUtcDayKey(now);

  const existing = prev.progressMap[input.contentId];
  const pos = Math.max(0, Math.round(input.positionSeconds || 0));
  const dur = Math.max(0, Math.round(input.durationSeconds || existing?.durationSeconds || 0));

  const qualifiedComplete = meetsCompletionCriteria({
    contentType: input.contentType,
    positionSeconds: pos,
    durationSeconds: dur,
    explicitComplete: input.explicitComplete,
    didJustFinish: input.didJustFinish,
  });

  const wasAlreadyCompleted = existing?.status === 'completed';
  const nextStatus = wasAlreadyCompleted || qualifiedComplete ? 'completed' : 'in_progress';
  const newlyCompleted = !wasAlreadyCompleted && nextStatus === 'completed';

  const progressPercent =
    nextStatus === 'completed'
      ? 100
      : dur > 0
      ? Math.min(99, Math.max(0, Math.round((pos / dur) * 100)))
      : 0;

  const existingDays = Array.isArray(existing?.completedDays) ? existing!.completedDays : [];
  const nextCompletedDays =
    qualifiedComplete && !existingDays.includes(dayKey)
      ? [...existingDays, dayKey]
      : existingDays;

  // If completed, reset saved playback position to 0 so replay starts cleanly from the beginning
  const storedPosition = nextStatus === 'completed' && input.didJustFinish ? 0 : pos;

  const updatedRecord: ContentProgressRecord = {
    contentId: input.contentId,
    contentType: input.contentType,
    title: input.title,
    category: input.category,
    routePathname: input.routePathname,
    routeParams: input.routeParams,
    positionSeconds: storedPosition,
    durationSeconds: dur,
    progressPercent,
    status: nextStatus,
    completedAt: existing?.completedAt || (nextStatus === 'completed' ? nowIso : null),
    completedDays: nextCompletedDays,
    lastPositionSavedAt: nowIso,
    updatedAt: nowIso,
  };

  const nextProgressMap: Record<string, ContentProgressRecord> = {
    ...prev.progressMap,
    [input.contentId]: updatedRecord,
  };

  const nextActiveDays =
    qualifiedComplete && !prev.activeDays.includes(dayKey)
      ? [...prev.activeDays, dayKey]
      : [...prev.activeDays];

  const completedItems = Object.values(nextProgressMap).filter((p) => p.status === 'completed');

  // Evaluate badges strictly from verified completed records
  const catalog = input.badgeCatalog ?? DEFAULT_BADGE_CATALOG;
  const nextBadges: Record<string, UserBadgeAward> = { ...prev.badges };
  const newlyEarnedBadges: UserBadgeAward[] = [];

  for (const badge of catalog) {
    if (!badge.isActive) continue;
    if (nextBadges[badge.id]) continue; // Never award duplicate badge

    let earned = false;
    if (badge.criteriaType === 'first_activity') {
      earned = completedItems.length >= badge.threshold;
    } else if (badge.criteriaType === 'distinct_days') {
      earned = nextActiveDays.length >= badge.threshold;
    } else if (badge.criteriaType === 'distinct_items') {
      earned = completedItems.length >= badge.threshold;
    } else if (badge.criteriaType === 'category_first' && badge.targetCategory) {
      if (badge.targetCategory === 'meditation') {
        earned = completedItems.some(
          (item) => item.contentType === 'meditation' || item.contentType === 'audio'
        );
      } else {
        earned = completedItems.some((item) => item.contentType === badge.targetCategory);
      }
    }

    if (earned) {
      const award: UserBadgeAward = {
        badgeId: badge.id,
        name: badge.name,
        description: badge.description,
        criteriaLabel: badge.criteriaLabel,
        icon: badge.icon,
        earnedAt: nowIso,
        sourceActivityId: input.contentId,
      };
      nextBadges[badge.id] = award;
      newlyEarnedBadges.push(award);
    }
  }

  return {
    summary: {
      progressMap: nextProgressMap,
      badges: nextBadges,
      activeDays: nextActiveDays,
      totalCompletedCount: completedItems.length,
      updatedAt: nowIso,
    },
    newlyCompleted,
    newlyEarnedBadges,
  };
}
