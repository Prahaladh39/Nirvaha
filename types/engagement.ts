export type EngagementContentType =
  | 'audio'
  | 'video'
  | 'yoga'
  | 'meditation'
  | 'breathing'
  | 'wisdom';

export type ProgressStatus = 'in_progress' | 'completed';

export interface ContentProgressRecord {
  contentId: string;
  contentType: EngagementContentType;
  title: string;
  category: string;
  routePathname: string;
  routeParams?: Record<string, string>;
  positionSeconds: number;
  durationSeconds: number;
  progressPercent: number;
  status: ProgressStatus;
  completedAt?: string | null;
  completedDays?: string[]; // YYYY-MM-DD UTC dates of verified completions
  lastPositionSavedAt: string;
  updatedAt: string;
}

export type BadgeCriteriaType =
  | 'first_activity'
  | 'distinct_days'
  | 'distinct_items'
  | 'category_first'
  | 'challenge_completed';

export interface BadgeDefinition {
  id: string;
  name: string;
  description: string;
  criteriaLabel: string;
  criteriaType: BadgeCriteriaType;
  threshold: number;
  targetCategory?: EngagementContentType;
  icon: string;
  isActive: boolean;
}

export interface UserBadgeAward {
  badgeId: string;
  name: string;
  description: string;
  criteriaLabel: string;
  icon: string;
  earnedAt: string;
  sourceActivityId?: string;
}

export interface EngagementSummary {
  progressMap: Record<string, ContentProgressRecord>;
  badges: Record<string, UserBadgeAward>;
  activeDays: string[];
  totalCompletedCount: number;
  updatedAt: string;
}

export interface ChallengeDefinition {
  id: string;
  title: string;
  description: string;
  goalCount: number;
  goalType: 'any_activity' | 'meditation' | 'yoga' | 'breathing' | 'distinct_days';
  durationDays: number;
  startDate?: string | null;
  endDate?: string | null;
  instructions: string;
  completionCriteria: string;
  badgeId?: string | null;
  publicationStatus: 'draft' | 'published' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export type ChallengeComputedStatus = 'upcoming' | 'active' | 'expired' | 'draft' | 'archived';

export interface UserChallengeParticipation {
  challengeId: string;
  userId: string;
  joinedAt: string;
  progressCount: number;
  goalCount: number;
  completedActivityKeys: string[];
  completedDays: string[];
  status: 'in_progress' | 'completed';
  completedAt?: string | null;
  badgeAwarded?: boolean;
  updatedAt: string;
}

export interface CouponDefinition {
  id: string;
  title: string;
  description: string;
  code: string;
  validFrom?: string | null;
  expiresAt: string;
  eligibilityRule: 'none' | 'badge_required' | 'challenge_completed';
  requiredBadgeId?: string | null;
  requiredChallengeId?: string | null;
  instructions: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CouponComputedStatus = 'active' | 'expired' | 'redeemed' | 'ineligible' | 'inactive';

export interface CouponRedemptionRecord {
  id: string;
  couponId: string;
  userId: string;
  code: string;
  redeemedAt: string;
}
