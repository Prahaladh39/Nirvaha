import {
  CatalogExperience,
  MoodBucket,
  MoodLogSignal,
  OnboardingProfileSignal,
  RecommendationCategory,
  RecommendationContextInput,
  RecommendationResult,
  RecommendationUserState,
  ScoredRecommendation,
} from '../../types/recommendations';
import { isExperienceAvailable } from './RecommendationCatalog';

const DEFAULT_MAX_RESULTS = 3;
const ONE_HOUR_MS = 60 * 60 * 1000;
const ONE_DAY_MS = 24 * ONE_HOUR_MS;
const SEVEN_DAYS_MS = 7 * ONE_DAY_MS;
const FOURTEEN_DAYS_MS = 14 * ONE_DAY_MS;

export function createEmptyRecommendationUserState(now = new Date()): RecommendationUserState {
  return {
    savedIds: [],
    dismissedUntil: {},
    notRelevantIds: {},
    notRelevantCategoryCounts: {},
    notRelevantTagCounts: {},
    categoryAffinity: {},
    recentCompletions: [],
    recentStarts: [],
    updatedAt: now.toISOString(),
  };
}

/**
 * Normalizes any mood string from EmotionChips, JournalEditor, or onboarding
 * into a high-level wellbeing mood bucket.
 */
export function normalizeMoodToBucket(rawMood?: string | null): MoodBucket {
  if (!rawMood || !rawMood.trim()) {
    return 'neutral_unknown';
  }

  const m = rawMood.trim().toLowerCase();

  // Stress / Anxiety / Frustration
  if (
    m.includes('anxious') ||
    m.includes('anxiety') ||
    m.includes('stress') ||
    m.includes('frustrat') ||
    m.includes('angry') ||
    m.includes('overwhelm') ||
    m.includes('panic') ||
    m.includes('worry') ||
    m.includes('tense')
  ) {
    return 'stress_anxiety';
  }

  // Sad / Low / Heavy / Reflective
  if (
    m.includes('sad') ||
    m.includes('low') ||
    m.includes('down') ||
    m.includes('lonely') ||
    m.includes('hurt') ||
    m.includes('grief') ||
    m.includes('guilty') ||
    m.includes('insecure') ||
    m.includes('reflect')
  ) {
    return 'sad_low';
  }

  // Happy / Bliss / Gratitude
  if (
    m.includes('happy') ||
    m.includes('bliss') ||
    m.includes('gratitude') ||
    m.includes('grateful') ||
    m.includes('joy') ||
    m.includes('excited') ||
    m.includes('content')
  ) {
    return 'happy_grateful';
  }

  // Tired / Low energy / Sleep
  if (
    m.includes('tired') ||
    m.includes('sleep') ||
    m.includes('exhaust') ||
    m.includes('drain') ||
    m.includes('fatigue') ||
    m.includes('bored') ||
    m.includes('rest')
  ) {
    return 'tired_low_energy';
  }

  // Focused / Clarity / Energy
  if (
    m.includes('focus') ||
    m.includes('clarity') ||
    m.includes('clear') ||
    m.includes('energy') ||
    m.includes('motivat')
  ) {
    return 'focused_clarity';
  }

  // Calm / Balance / Serene
  if (
    m.includes('calm') ||
    m.includes('balance') ||
    m.includes('serene') ||
    m.includes('peace') ||
    m.includes('relax')
  ) {
    return 'calm_balanced';
  }

  return 'neutral_unknown';
}

/**
 * Determines the primary mood bucket and a human-friendly context label from
 * current mood, recent mood logs, journal moods, and onboarding preferences.
 */
export function resolveMoodContext(input: RecommendationContextInput): {
  bucket: MoodBucket;
  rawLabel: string | null;
  contextLabel: string;
  hasMoodHistory: boolean;
} {
  const now = input.now ?? new Date();

  // 1. Explicit current mood from active session check-in
  if (input.currentMood && input.currentMood.trim()) {
    const bucket = normalizeMoodToBucket(input.currentMood);
    if (bucket !== 'neutral_unknown') {
      return {
        bucket,
        rawLabel: input.currentMood.trim(),
        contextLabel: `Tailored for ${input.currentMood.trim()}`,
        hasMoodHistory: true,
      };
    }
  }

  // 2. Most recent mood log (preferring entries within last 48 hours, otherwise most recent in 7d)
  const combinedSignals: MoodLogSignal[] = [
    ...(input.recentMoods || []),
    ...(input.journalMoods || []),
  ]
    .filter((entry) => entry && entry.mood && entry.timestamp)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  if (combinedSignals.length > 0) {
    const latest = combinedSignals[0];
    const ageMs = now.getTime() - new Date(latest.timestamp).getTime();
    const bucket = normalizeMoodToBucket(latest.mood);

    if (bucket !== 'neutral_unknown' && ageMs <= 7 * ONE_DAY_MS) {
      const isRecent = ageMs <= 24 * ONE_HOUR_MS;
      return {
        bucket,
        rawLabel: latest.mood,
        contextLabel: isRecent
          ? `Based on your ${latest.mood} check-in`
          : `Inspired by your recent reflections`,
        hasMoodHistory: true,
      };
    }
  }

  // 3. Fallback to onboarding focus signal if available
  const focus = input.onboarding?.recommendedFocus?.toLowerCase();
  if (focus === 'stress') {
    return {
      bucket: 'stress_anxiety',
      rawLabel: 'Stress relief',
      contextLabel: 'Guided by your calm goals',
      hasMoodHistory: false,
    };
  }
  if (focus === 'sleep') {
    return {
      bucket: 'tired_low_energy',
      rawLabel: 'Restful ease',
      contextLabel: 'Guided by your rest goals',
      hasMoodHistory: false,
    };
  }
  if (focus === 'productivity') {
    return {
      bucket: 'focused_clarity',
      rawLabel: 'Clarity',
      contextLabel: 'Guided by your focus goals',
      hasMoodHistory: false,
    };
  }
  if (focus === 'mood' || focus === 'balance') {
    return {
      bucket: 'calm_balanced',
      rawLabel: 'Balance',
      contextLabel: 'Curated for your daily balance',
      hasMoodHistory: false,
    };
  }

  return {
    bucket: 'neutral_unknown',
    rawLabel: null,
    contextLabel: 'Gentle picks to begin',
    hasMoodHistory: false,
  };
}

const MOOD_CATEGORY_AFFINITY: Record<MoodBucket, Partial<Record<RecommendationCategory, number>>> = {
  stress_anxiety: {
    breathing: 38,
    sound: 34,
    meditation: 32,
    journaling: 16,
    wisdom: 14,
    yoga: 12,
    event: 10,
  },
  sad_low: {
    journaling: 36,
    wisdom: 34,
    sound: 26,
    breathing: 16,
    meditation: 14,
    yoga: 12,
    event: 12,
  },
  happy_grateful: {
    journaling: 34,
    wisdom: 30,
    yoga: 32,
    event: 22,
    meditation: 16,
    sound: 14,
    breathing: 10,
  },
  tired_low_energy: {
    yoga: 34,
    sound: 34,
    breathing: 28,
    meditation: 22,
    wisdom: 14,
    journaling: 12,
    event: 8,
  },
  calm_balanced: {
    yoga: 30,
    wisdom: 28,
    meditation: 26,
    sound: 22,
    journaling: 20,
    event: 18,
    breathing: 16,
  },
  focused_clarity: {
    meditation: 34,
    journaling: 30,
    yoga: 26,
    wisdom: 22,
    breathing: 18,
    sound: 16,
    event: 12,
  },
  neutral_unknown: {
    breathing: 24,
    sound: 24,
    journaling: 24,
    yoga: 24,
    wisdom: 22,
    meditation: 22,
    event: 16,
  },
};

function getOnboardingBoost(
  exp: CatalogExperience,
  onboarding?: OnboardingProfileSignal | null
): number {
  if (!onboarding) return 0;
  let boost = 0;
  const tool = onboarding.recommendedTool?.toLowerCase();
  const focus = onboarding.recommendedFocus?.toLowerCase();

  if (tool === 'journaling' && exp.category === 'journaling') boost += 10;
  if (tool === 'meditation' && (exp.category === 'meditation' || exp.category === 'breathing')) boost += 10;
  if (tool === 'holistic' && (exp.category === 'sound' || exp.category === 'yoga' || exp.category === 'wisdom')) {
    boost += 8;
  }

  if (focus === 'stress' && exp.moodTags.some((t) => t.includes('stress') || t.includes('calm'))) boost += 6;
  if (focus === 'sleep' && exp.moodTags.some((t) => t.includes('sleep') || t.includes('rest'))) boost += 6;
  if (focus === 'productivity' && exp.moodTags.some((t) => t.includes('focus') || t.includes('clarity'))) boost += 6;
  if (focus === 'balance' && exp.moodTags.some((t) => t.includes('balance') || t.includes('yoga'))) boost += 6;

  return boost;
}

/**
 * Computes time-decayed weight so single interactions fade smoothly and never
 * permanently lock out a category or preference.
 */
function computeDecayedWeight(
  entry: { weight: number; updatedAt: string } | undefined,
  now: Date,
  halfLifeDays = 7,
  maxAbs = 24
): number {
  if (!entry || !entry.weight) return 0;
  const updatedMs = new Date(entry.updatedAt).getTime();
  if (Number.isNaN(updatedMs)) return 0;
  const ageDays = Math.max(0, (now.getTime() - updatedMs) / ONE_DAY_MS);
  const decayFactor = Math.pow(0.5, ageDays / halfLifeDays);
  const decayed = entry.weight * decayFactor;
  return Math.max(-maxAbs, Math.min(maxAbs, decayed));
}

function buildRespectfulReason(
  exp: CatalogExperience,
  bucket: MoodBucket,
  hasMoodHistory: boolean,
  frequentCategoryBonus: number,
  isContinue: boolean,
  isSaved: boolean
): string {
  if (isContinue && isSaved) {
    return 'Saved in your space — pick up whenever you feel ready.';
  }
  if (isContinue) {
    return 'Continue from where you left off at your own pace.';
  }

  if (frequentCategoryBonus >= 8 && exp.category === 'yoga') {
    return 'Chosen to complement your recent yoga practice.';
  }

  switch (bucket) {
    case 'stress_anxiety':
      if (exp.category === 'breathing') {
        return 'A short, steady breathing pause to help settle a busy moment.';
      }
      if (exp.category === 'sound') {
        return 'Soothing sound frequencies to help your mind unwind.';
      }
      return 'A calm practice to help you step back and breathe easier.';

    case 'sad_low':
      if (exp.category === 'journaling') {
        return 'A gentle space to put your thoughts into words without pressure.';
      }
      if (exp.category === 'wisdom') {
        return 'Quiet perspective and supportive wisdom for a heavier moment.';
      }
      return 'Soft, comforting listening to keep you company right now.';

    case 'happy_grateful':
      if (exp.category === 'journaling') {
        return 'Capture what feels good today in a short gratitude note.';
      }
      if (exp.category === 'yoga') {
        return 'Channel positive momentum into an intentional mindful practice.';
      }
      return 'Uplifting wisdom to deepen your sense of presence.';

    case 'tired_low_energy':
      if (exp.category === 'yoga') {
        return 'A gentle, unhurried practice suited for low-energy moments.';
      }
      if (exp.category === 'sound') {
        return 'Restorative ambient sound to help your body and mind rest.';
      }
      return 'A brief, low-effort reset that meets you gently.';

    case 'focused_clarity':
      return 'Supports clear attention and grounded presence.';

    case 'calm_balanced':
      return 'Nurtures steadiness and everyday inner balance.';

    case 'neutral_unknown':
    default:
      if (!hasMoodHistory) {
        return 'An approachable, beginner-friendly step into your daily wellbeing.';
      }
      return 'A gentle next step tailored to your wellbeing rhythm.';
  }
}

/**
 * Pure, deterministic rules-based recommendation engine.
 */
export function generateRecommendations(
  catalog: CatalogExperience[],
  context: RecommendationContextInput,
  options?: { maxResults?: number }
): RecommendationResult {
  const maxResults = Math.max(1, Math.min(3, options?.maxResults ?? DEFAULT_MAX_RESULTS));
  const now = context.now ?? new Date();
  const userState = context.userState ?? createEmptyRecommendationUserState(now);
  const { bucket, contextLabel, hasMoodHistory } = resolveMoodContext(context);

  const sessionDismissed = new Set(context.sessionDismissedIds ?? []);
  const sessionCompleted = new Set(context.sessionCompletedIds ?? []);
  const sessionNotRelevant = new Set(context.sessionNotRelevantIds ?? []);
  const sessionStarted = new Set(context.sessionStartedIds ?? []);
  const savedSet = new Set(userState.savedIds ?? []);

  // Build recent completion/start maps
  const recentCompletionsById = new Map<string, number>();
  const categoryCompletionCounts: Record<string, number> = {};
  for (const sig of userState.recentCompletions ?? []) {
    const ts = new Date(sig.timestamp).getTime();
    if (Number.isNaN(ts)) continue;
    const prev = recentCompletionsById.get(sig.contentId) ?? 0;
    if (ts > prev) recentCompletionsById.set(sig.contentId, ts);

    if (now.getTime() - ts <= SEVEN_DAYS_MS) {
      categoryCompletionCounts[sig.category] = (categoryCompletionCounts[sig.category] || 0) + 1;
    }
  }

  const recentStartsById = new Map<string, number>();
  for (const sig of userState.recentStarts ?? []) {
    const ts = new Date(sig.timestamp).getTime();
    if (Number.isNaN(ts)) continue;
    const prev = recentStartsById.get(sig.contentId) ?? 0;
    if (ts > prev) recentStartsById.set(sig.contentId, ts);
  }

  // Filter valid, available, non-suppressed candidates
  const eligible = catalog.filter((exp) => {
    if (!isExperienceAvailable(exp)) return false;
    if (sessionDismissed.has(exp.id)) return false;
    if (sessionCompleted.has(exp.id)) return false;
    if (sessionNotRelevant.has(exp.id)) return false;

    const dismissedUntilIso = userState.dismissedUntil?.[exp.id];
    if (dismissedUntilIso) {
      const untilMs = new Date(dismissedUntilIso).getTime();
      if (!Number.isNaN(untilMs) && untilMs > now.getTime()) {
        return false;
      }
    }

    const notRelIso = userState.notRelevantIds?.[exp.id];
    if (notRelIso) {
      const nrMs = new Date(notRelIso).getTime();
      if (!Number.isNaN(nrMs) && now.getTime() - nrMs < FOURTEEN_DAYS_MS) {
        return false;
      }
    }

    return true;
  });

  // When a specific mood is active, prioritize candidates aligned with that mood
  const moodMatchedPool =
    bucket !== 'neutral_unknown'
      ? eligible.filter((exp) => {
          if (exp.targetMoodBuckets.includes(bucket)) return true;
          if (context.currentMood) {
            const cw = context.currentMood.trim().toLowerCase();
            return (
              exp.moodTags.some((t) => t.toLowerCase().includes(cw) || cw.includes(t.toLowerCase())) ||
              exp.title.toLowerCase().includes(cw)
            );
          }
          return false;
        })
      : eligible;

  const candidatePool = moodMatchedPool.length >= maxResults ? moodMatchedPool : eligible;

  // Score each eligible experience
  const scored: ScoredRecommendation[] = candidatePool.map((exp) => {
    let score = 0;

    // 1. Primary Mood-to-Category matching
    const categoryAff = MOOD_CATEGORY_AFFINITY[bucket][exp.category] ?? 10;
    score += categoryAff;

    // 2. Direct targetMoodBuckets alignment
    if (exp.targetMoodBuckets.includes(bucket)) {
      score += 18;
    }

    // 3. Tag alignment: when explicit currentMood is selected, match strictly against it
    // so switching between moods immediately surfaces distinct, mood-specific picks.
    const activeMoodWords = context.currentMood?.trim()
      ? [context.currentMood.trim().toLowerCase()]
      : (context.recentMoods || [])
          .slice(0, 2)
          .map((m) => String(m.mood || '').trim().toLowerCase())
          .filter(Boolean);

    if (activeMoodWords.length > 0) {
      const matchedTag = exp.moodTags.some((tag) =>
        activeMoodWords.some((mw) => mw.includes(tag.toLowerCase()) || tag.toLowerCase().includes(mw))
      );
      const matchedTitleOrDesc = activeMoodWords.some(
        (mw) =>
          exp.title.toLowerCase().includes(mw) ||
          exp.description.toLowerCase().includes(mw)
      );
      if (matchedTag) {
        score += context.currentMood?.trim() ? 26 : 12;
      }
      if (matchedTitleOrDesc) {
        score += 14;
      }
    }

    // 4. First-time user / no mood history -> prioritize approachable, short, beginner-friendly experiences
    if (!hasMoodHistory) {
      if (exp.beginnerFriendly) score += 16;
      if ((exp.durationMinutes ?? 5) <= 5) score += 6;
    }

    // 5. Tired / low-energy / stress preference for shorter practices
    if (bucket === 'tired_low_energy' || bucket === 'stress_anxiety') {
      const mins = exp.durationMinutes ?? 5;
      if (mins <= 3) score += 10;
      else if (mins <= 6) score += 6;
      else if (mins > 20) score -= 8;
    }

    // 6. Onboarding preferences
    score += getOnboardingBoost(exp, context.onboarding);

    // 7. Behavioral engagement: positive category affinity + frequent activity patterns
    const storedAffinity = computeDecayedWeight(
      userState.categoryAffinity?.[exp.category],
      now,
      10,
      20
    );
    score += Math.max(0, storedAffinity);

    const recentCategoryCount = categoryCompletionCounts[exp.category] || 0;
    const frequentCategoryBonus =
      recentCategoryCount >= 2 ? Math.min(18, 6 + recentCategoryCount * 3) : recentCategoryCount * 3;
    score += frequentCategoryBonus;

    // 8. Saved & Started ("Continue") signals
    const isSaved = savedSet.has(exp.id);
    const lastCompletedMs = recentCompletionsById.get(exp.id) ?? 0;
    const lastStartedMs = recentStartsById.get(exp.id) ?? 0;
    const completedRecently = lastCompletedMs > 0 && now.getTime() - lastCompletedMs < ONE_DAY_MS;
    const startedUnfinished =
      sessionStarted.has(exp.id) ||
      (lastStartedMs > 0 &&
        lastStartedMs > lastCompletedMs &&
        now.getTime() - lastStartedMs < 3 * ONE_DAY_MS);

    const isContinue = startedUnfinished || (isSaved && !completedRecently);

    if (isSaved && !completedRecently) {
      score += 12;
    }
    if (startedUnfinished) {
      score += 10;
    }

    // 9. Avoid immediately repeating recently completed content (especially meditations/sessions)
    if (lastCompletedMs > 0) {
      const hoursSinceCompletion = (now.getTime() - lastCompletedMs) / ONE_HOUR_MS;
      if (hoursSinceCompletion < 12) {
        score -= 48;
      } else if (hoursSinceCompletion < 24) {
        score -= 35;
      } else if (hoursSinceCompletion < 48) {
        score -= 18;
      }
    }

    // 10. Negative feedback from "Not Relevant" (decayed and bounded so 1 click isn't permanent)
    const negCatPenalty = computeDecayedWeight(
      userState.notRelevantCategoryCounts?.[exp.category],
      now,
      7,
      22
    );
    score -= Math.max(0, negCatPenalty);

    let maxTagPenalty = 0;
    for (const tag of exp.moodTags) {
      const tagPenalty = computeDecayedWeight(
        userState.notRelevantTagCounts?.[tag.toLowerCase()],
        now,
        7,
        14
      );
      if (tagPenalty > maxTagPenalty) maxTagPenalty = tagPenalty;
    }
    score -= Math.max(0, maxTagPenalty);

    // 11. Subtle live-event priority when featured & upcoming
    if (exp.sourceType === 'event' && exp.isFeatured) {
      score += 6;
    }

    const reason = buildRespectfulReason(
      exp,
      bucket,
      hasMoodHistory,
      frequentCategoryBonus,
      isContinue,
      isSaved
    );

    return {
      experience: exp,
      score: Math.round(score * 10) / 10,
      reason,
      matchedMoodBucket: bucket,
      isSaved,
      isContinue,
    };
  });

  // Sort descending by score, deterministic tie-breaker by beginnerFriendly then id
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.experience.beginnerFriendly !== b.experience.beginnerFriendly) {
      return a.experience.beginnerFriendly ? -1 : 1;
    }
    return a.experience.id.localeCompare(b.experience.id);
  });

  // Select up to maxResults while promoting category diversity
  const selected: ScoredRecommendation[] = [];
  const usedCategories = new Set<RecommendationCategory>();

  // Pass 1: pick #1 primary recommendation, then prefer distinct categories for slots #2 and #3
  for (const candidate of scored) {
    if (selected.length >= maxResults) break;
    if (selected.length === 0 || !usedCategories.has(candidate.experience.category)) {
      selected.push(candidate);
      usedCategories.add(candidate.experience.category);
    }
  }

  // Pass 2: if fewer than maxResults distinct categories were available, fill with next highest scoring
  if (selected.length < maxResults) {
    const selectedIds = new Set(selected.map((s) => s.experience.id));
    for (const candidate of scored) {
      if (selected.length >= maxResults) break;
      if (!selectedIds.has(candidate.experience.id)) {
        selected.push(candidate);
        selectedIds.add(candidate.experience.id);
      }
    }
  }

  return {
    items: selected,
    primaryMoodBucket: bucket,
    contextLabel,
    isFallbackGeneral: !hasMoodHistory && selected.length > 0,
  };
}
