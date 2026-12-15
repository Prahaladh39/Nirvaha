export type RecommendationCategory =
  | 'breathing'
  | 'meditation'
  | 'sound'
  | 'yoga'
  | 'journaling'
  | 'wisdom'
  | 'event';

export type RecommendationInteractionStatus =
  | 'shown'
  | 'started'
  | 'completed'
  | 'saved'
  | 'dismissed'
  | 'not_relevant';

export type MoodBucket =
  | 'stress_anxiety'
  | 'sad_low'
  | 'happy_grateful'
  | 'tired_low_energy'
  | 'calm_balanced'
  | 'focused_clarity'
  | 'neutral_unknown';

export interface RecommendationRouteTarget {
  pathname: string;
  params?: Record<string, string>;
}

export type RecommendationArtworkRef =
  | { type: 'uri'; uri: string }
  | { type: 'local'; key: LocalArtworkKey };

export type LocalArtworkKey =
  | 'healing-vibes'
  | 'ancient-music'
  | 'nature-therapy'
  | 'collection-bg'
  | 'mood-balance'
  | 'mood-bliss'
  | 'mood-calm'
  | 'mood-clarity'
  | 'mood-energy'
  | 'mood-focus'
  | 'mood-gratitude'
  | 'mood-reflection';

export interface CatalogExperience {
  id: string;
  title: string;
  description: string;
  category: RecommendationCategory;
  categoryLabel: string;
  durationLabel?: string;
  durationMinutes?: number;
  moodTags: string[];
  targetMoodBuckets: MoodBucket[];
  beginnerFriendly: boolean;
  route: RecommendationRouteTarget;
  artwork?: RecommendationArtworkRef;
  fallbackIcon: string;
  accentColor: string;
  sourceType: 'core_practice' | 'collection' | 'sound' | 'event';
  isAvailable: boolean;
  /** Optional metadata for event availability checks */
  eventStartDate?: string;
  isFeatured?: boolean;
}

export interface MoodLogSignal {
  id?: string;
  mood: string;
  timestamp: string;
}

export interface UserActivitySignal {
  contentId: string;
  category: RecommendationCategory;
  title?: string;
  timestamp: string;
}

export interface RecommendationUserState {
  savedIds: string[];
  /** contentId -> ISO timestamp until which the item remains suppressed */
  dismissedUntil: Record<string, string>;
  /** contentId -> ISO timestamp when user marked this specific item not relevant */
  notRelevantIds: Record<string, string>;
  /** category -> accumulated negative feedback weight (bounded & decayed) */
  notRelevantCategoryCounts: Record<string, { weight: number; updatedAt: string }>;
  /** tag (lowercase) -> accumulated negative feedback weight (bounded & decayed) */
  notRelevantTagCounts: Record<string, { weight: number; updatedAt: string }>;
  /** category -> positive affinity weight from starts/completions/saves */
  categoryAffinity: Record<string, { weight: number; updatedAt: string }>;
  recentCompletions: UserActivitySignal[];
  recentStarts: UserActivitySignal[];
  updatedAt: string;
}

export interface RecommendationHistoryRecord {
  id?: string;
  userId: string;
  contentId: string;
  category: RecommendationCategory;
  title: string;
  status: RecommendationInteractionStatus;
  moodContext: string | null;
  timestamp: string;
}

export interface OnboardingProfileSignal {
  recommendedFocus?: string;
  recommendedTool?: string;
  onboardingCompleted?: boolean;
}

export interface RecommendationContextInput {
  userId: string | null;
  currentMood?: string | null;
  recentMoods: MoodLogSignal[];
  journalMoods?: MoodLogSignal[];
  onboarding?: OnboardingProfileSignal | null;
  userState: RecommendationUserState;
  /** Session-only ephemeral sets to avoid repeating in the same app session */
  sessionDismissedIds?: string[];
  sessionCompletedIds?: string[];
  sessionNotRelevantIds?: string[];
  sessionStartedIds?: string[];
  now?: Date;
}

export interface ScoredRecommendation {
  experience: CatalogExperience;
  score: number;
  reason: string;
  matchedMoodBucket: MoodBucket;
  isSaved: boolean;
  isContinue: boolean;
}

export interface RecommendationResult {
  items: ScoredRecommendation[];
  primaryMoodBucket: MoodBucket;
  contextLabel: string;
  isFallbackGeneral: boolean;
}
