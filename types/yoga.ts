export type YogaDifficulty = 'beginner' | 'intermediate' | 'advanced';

export const YOGA_DIFFICULTIES: readonly YogaDifficulty[] = [
  'beginner',
  'intermediate',
  'advanced',
] as const;

export const YOGA_DIFFICULTY_LABELS: Record<YogaDifficulty, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export type YogaPoseCategory =
  | 'standing'
  | 'seated'
  | 'balancing'
  | 'backbend'
  | 'forward_fold'
  | 'twist'
  | 'inversion'
  | 'restorative'
  | 'pranayama'
  | 'flow';

export const YOGA_POSE_CATEGORIES: readonly YogaPoseCategory[] = [
  'standing',
  'seated',
  'balancing',
  'backbend',
  'forward_fold',
  'twist',
  'inversion',
  'restorative',
  'pranayama',
  'flow',
] as const;

export const YOGA_CATEGORY_LABELS: Record<YogaPoseCategory, string> = {
  standing: 'Standing',
  seated: 'Seated',
  balancing: 'Balancing',
  backbend: 'Backbend',
  forward_fold: 'Forward Fold',
  twist: 'Spinal Twist',
  inversion: 'Inversion',
  restorative: 'Restorative',
  pranayama: 'Breath & Pranayama',
  flow: 'Vinyasa Flow',
};

export type YogaPublicationStatus = 'draft' | 'published' | 'archived';

export interface YogaMedia {
  imageUrl: string;
  storagePath: string;
  mediaType: 'image' | 'gif';
  mimeType: string;
  fileName: string;
  fileSizeBytes: number;
}

export interface YogaPose {
  id: string;
  englishName: string;
  sanskritName: string;
  slug: string;
  shortDescription: string;
  detailedInstructions: string;
  difficulty: YogaDifficulty;
  category: YogaPoseCategory;
  durationSeconds: number;
  breathingInstructions: string;
  safetyNotes: string;
  media: YogaMedia;
  publicationStatus: YogaPublicationStatus;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface YogaSetPoseItem {
  poseId: string;
  order: number;
  durationSeconds: number;
  restSecondsAfter: number;
}

export interface YogaPracticeSet {
  id: string;
  name: string;
  description: string;
  purpose: string;
  difficulty: YogaDifficulty;
  coverMedia: YogaMedia;
  preparationCountdownSeconds: number;
  defaultRestSeconds: number;
  preparationInstructions: string;
  closingInstructions: string;
  poses: YogaSetPoseItem[];
  poseCount: number;
  totalDurationSeconds: number;
  publicationStatus: YogaPublicationStatus;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ResolvedYogaSetPose {
  stepIndex: number;
  poseId: string;
  durationSeconds: number;
  restSecondsAfter: number;
  pose: YogaPose | null;
  available: boolean;
}

export interface ResolvedYogaPracticeSet {
  set: YogaPracticeSet;
  items: ResolvedYogaSetPose[];
  unavailablePoseIds: string[];
  isPlayable: boolean;
}

export type YogaSessionStatus = 'in_progress' | 'paused' | 'completed' | 'abandoned';
export type YogaSessionPhase = 'prep' | 'pose' | 'rest';

export interface YogaPracticeSession {
  id: string;
  userId: string;
  setId: string;
  setName: string;
  setCoverImageUrl: string;
  totalPoses: number;
  currentPoseIndex: number;
  completedStepIndices: number[];
  completedPoses: string[];
  status: YogaSessionStatus;
  startedAt: string;
  lastUpdatedAt: string;
  completedAt: string | null;
  elapsedActiveSeconds: number;
  currentPhase: YogaSessionPhase;
  remainingPhaseSeconds: number;
}

export const DEFAULT_YOGA_SAFETY_NOTICE =
  'Practice mindfully within your comfortable range. Pause or ease out immediately if you feel sharp pain, dizziness, or strain. Nirvaha yoga guides are educational wellness practices and not medical advice or therapy.';

export function calculateYogaSetTotalDuration(
  poses: { durationSeconds: number; restSecondsAfter?: number }[],
  preparationCountdownSeconds = 0
): number {
  const prep = Math.max(0, Math.round(Number(preparationCountdownSeconds) || 0));
  if (!Array.isArray(poses) || poses.length === 0) {
    return prep;
  }

  let total = prep;
  poses.forEach((item, idx) => {
    const hold = Math.max(0, Math.round(Number(item.durationSeconds) || 0));
    const rest = idx < poses.length - 1 ? Math.max(0, Math.round(Number(item.restSecondsAfter) || 0)) : 0;
    total += hold + rest;
  });
  return total;
}

export function formatYogaDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(Number(totalSeconds) || 0));
  if (safe < 60) {
    return `${safe} sec`;
  }
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  if (secs === 0) {
    return `${mins} min`;
  }
  return `${mins} min ${secs} sec`;
}

export function formatCountdownClock(seconds: number): string {
  const safe = Math.max(0, Math.ceil(Number(seconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
