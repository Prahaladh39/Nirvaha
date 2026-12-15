import {
  CatalogExperience,
  RecommendationUserState,
  UserActivitySignal,
} from '../../types/recommendations';
import { createEmptyRecommendationUserState } from './RecommendationEngine';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const MAX_COMPLETIONS = 25;
const MAX_STARTS = 20;

function decayAndBumpWeight(
  current: { weight: number; updatedAt: string } | undefined,
  delta: number,
  now: Date,
  minWeight: number,
  maxWeight: number,
  halfLifeDays = 7
): { weight: number; updatedAt: string } {
  let base = 0;
  if (current && current.weight) {
    const prevMs = new Date(current.updatedAt).getTime();
    if (!Number.isNaN(prevMs)) {
      const ageDays = Math.max(0, (now.getTime() - prevMs) / ONE_DAY_MS);
      base = current.weight * Math.pow(0.5, ageDays / halfLifeDays);
    }
  }
  const next = Math.max(minWeight, Math.min(maxWeight, Math.round((base + delta) * 10) / 10));
  return {
    weight: next,
    updatedAt: now.toISOString(),
  };
}

/**
 * Pure state reducer applying user recommendation interactions.
 * Keeps weights bounded and decayed so a single interaction never permanently locks preferences.
 */
export function applyRecommendationInteraction(
  prevState: RecommendationUserState,
  action: 'started' | 'completed' | 'saved' | 'unsaved' | 'dismissed' | 'not_relevant',
  experience: Pick<CatalogExperience, 'id' | 'category' | 'title' | 'moodTags'>,
  now = new Date()
): RecommendationUserState {
  const next: RecommendationUserState = {
    savedIds: [...(prevState.savedIds || [])],
    dismissedUntil: { ...(prevState.dismissedUntil || {}) },
    notRelevantIds: { ...(prevState.notRelevantIds || {}) },
    notRelevantCategoryCounts: { ...(prevState.notRelevantCategoryCounts || {}) },
    notRelevantTagCounts: { ...(prevState.notRelevantTagCounts || {}) },
    categoryAffinity: { ...(prevState.categoryAffinity || {}) },
    recentCompletions: [...(prevState.recentCompletions || [])],
    recentStarts: [...(prevState.recentStarts || [])],
    updatedAt: now.toISOString(),
  };

  if (action === 'started') {
    const entry: UserActivitySignal = {
      contentId: experience.id,
      category: experience.category,
      title: experience.title,
      timestamp: now.toISOString(),
    };
    next.recentStarts = [entry, ...next.recentStarts.filter((s) => s.contentId !== experience.id)].slice(
      0,
      MAX_STARTS
    );
    next.categoryAffinity[experience.category] = decayAndBumpWeight(
      next.categoryAffinity[experience.category],
      3,
      now,
      0,
      20,
      10
    );
  } else if (action === 'completed') {
    const entry: UserActivitySignal = {
      contentId: experience.id,
      category: experience.category,
      title: experience.title,
      timestamp: now.toISOString(),
    };
    next.recentCompletions = [entry, ...next.recentCompletions].slice(0, MAX_COMPLETIONS);
    delete next.dismissedUntil[experience.id];
    next.categoryAffinity[experience.category] = decayAndBumpWeight(
      next.categoryAffinity[experience.category],
      6,
      now,
      0,
      20,
      10
    );
  } else if (action === 'saved') {
    if (!next.savedIds.includes(experience.id)) {
      next.savedIds.unshift(experience.id);
      next.categoryAffinity[experience.category] = decayAndBumpWeight(
        next.categoryAffinity[experience.category],
        4,
        now,
        0,
        20,
        10
      );
    }
  } else if (action === 'unsaved') {
    next.savedIds = next.savedIds.filter((id) => id !== experience.id);
  } else if (action === 'dismissed') {
    const tomorrow = new Date(now.getTime() + ONE_DAY_MS);
    next.dismissedUntil[experience.id] = tomorrow.toISOString();
    next.categoryAffinity[experience.category] = decayAndBumpWeight(
      next.categoryAffinity[experience.category],
      -1,
      now,
      0,
      20,
      10
    );
  } else if (action === 'not_relevant') {
    next.notRelevantIds[experience.id] = now.toISOString();
    next.savedIds = next.savedIds.filter((id) => id !== experience.id);
    next.notRelevantCategoryCounts[experience.category] = decayAndBumpWeight(
      next.notRelevantCategoryCounts[experience.category],
      10,
      now,
      0,
      22,
      7
    );
    for (const tag of (experience.moodTags || []).slice(0, 4)) {
      const key = tag.toLowerCase();
      next.notRelevantTagCounts[key] = decayAndBumpWeight(
        next.notRelevantTagCounts[key],
        6,
        now,
        0,
        14,
        7
      );
    }
  }

  return next;
}

/**
 * Sanitizes a raw Firestore/AsyncStorage payload into a safe RecommendationUserState.
 */
export function normalizeRecommendationUserState(raw: any): RecommendationUserState {
  if (!raw || typeof raw !== 'object') {
    return createEmptyRecommendationUserState();
  }
  const empty = createEmptyRecommendationUserState();
  return {
    savedIds: Array.isArray(raw.savedIds) ? raw.savedIds.filter((x: unknown) => typeof x === 'string') : [],
    dismissedUntil:
      raw.dismissedUntil && typeof raw.dismissedUntil === 'object' ? raw.dismissedUntil : {},
    notRelevantIds:
      raw.notRelevantIds && typeof raw.notRelevantIds === 'object' ? raw.notRelevantIds : {},
    notRelevantCategoryCounts:
      raw.notRelevantCategoryCounts && typeof raw.notRelevantCategoryCounts === 'object'
        ? raw.notRelevantCategoryCounts
        : {},
    notRelevantTagCounts:
      raw.notRelevantTagCounts && typeof raw.notRelevantTagCounts === 'object'
        ? raw.notRelevantTagCounts
        : {},
    categoryAffinity:
      raw.categoryAffinity && typeof raw.categoryAffinity === 'object' ? raw.categoryAffinity : {},
    recentCompletions: Array.isArray(raw.recentCompletions) ? raw.recentCompletions : [],
    recentStarts: Array.isArray(raw.recentStarts) ? raw.recentStarts : [],
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : empty.updatedAt,
  };
}
