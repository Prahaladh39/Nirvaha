import { db } from '../config/firebase';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type {
  YogaPracticeSession,
  YogaPracticeSet,
  YogaSessionPhase,
} from '../types/yoga';

function mapSessionDoc(id: string, raw: any): YogaPracticeSession {
  return {
    id,
    userId: String(raw?.userId || ''),
    setId: String(raw?.setId || ''),
    setName: String(raw?.setName || 'Yoga Practice'),
    setCoverImageUrl: String(raw?.setCoverImageUrl || ''),
    totalPoses: Number(raw?.totalPoses || 0),
    currentPoseIndex: Number(raw?.currentPoseIndex || 0),
    completedStepIndices: Array.isArray(raw?.completedStepIndices)
      ? raw.completedStepIndices.map((n: any) => Number(n))
      : [],
    completedPoses: Array.isArray(raw?.completedPoses)
      ? raw.completedPoses.map((p: any) => String(p))
      : [],
    status: raw?.status || 'in_progress',
    startedAt: String(raw?.startedAt || new Date(0).toISOString()),
    lastUpdatedAt: String(raw?.lastUpdatedAt || new Date(0).toISOString()),
    completedAt: raw?.completedAt ? String(raw.completedAt) : null,
    elapsedActiveSeconds: Number(raw?.elapsedActiveSeconds || 0),
    currentPhase: raw?.currentPhase || 'pose',
    remainingPhaseSeconds: Number(raw?.remainingPhaseSeconds || 0),
  };
}

/**
 * Creates a new guided practice session checkpoint in `yoga_sessions`.
 */
export async function startYogaSession(
  userId: string,
  practiceSet: YogaPracticeSet
): Promise<YogaPracticeSession> {
  if (!userId) {
    throw new Error('Authenticated userId required to persist yoga session');
  }

  const sessionRef = doc(collection(db, 'yoga_sessions'));
  const nowIso = new Date().toISOString();

  const initialSession: YogaPracticeSession = {
    id: sessionRef.id,
    userId,
    setId: practiceSet.id,
    setName: practiceSet.name,
    setCoverImageUrl: practiceSet.coverMedia?.imageUrl || '',
    totalPoses: practiceSet.poses.length,
    currentPoseIndex: 0,
    completedStepIndices: [],
    completedPoses: [],
    status: 'in_progress',
    startedAt: nowIso,
    lastUpdatedAt: nowIso,
    completedAt: null,
    elapsedActiveSeconds: 0,
    currentPhase: practiceSet.preparationCountdownSeconds > 0 ? 'prep' : 'pose',
    remainingPhaseSeconds:
      practiceSet.preparationCountdownSeconds > 0
        ? practiceSet.preparationCountdownSeconds
        : practiceSet.poses[0]?.durationSeconds || 30,
  };

  await setDoc(sessionRef, initialSession);
  return initialSession;
}

/**
 * Synchronizes progress when a pose finishes without continuous per-second writes.
 */
export async function checkpointPoseCompleted(params: {
  userId: string;
  sessionId: string;
  currentPoseIndex: number;
  completedStepIndices: number[];
  completedPoses: string[];
  elapsedActiveSeconds: number;
  currentPhase: YogaSessionPhase;
  remainingPhaseSeconds: number;
}): Promise<void> {
  if (!params.userId || !params.sessionId) return;

  await updateDoc(doc(db, 'yoga_sessions', params.sessionId), {
    currentPoseIndex: params.currentPoseIndex,
    completedStepIndices: params.completedStepIndices,
    completedPoses: params.completedPoses,
    elapsedActiveSeconds: params.elapsedActiveSeconds,
    currentPhase: params.currentPhase,
    remainingPhaseSeconds: params.remainingPhaseSeconds,
    status: 'in_progress',
    lastUpdatedAt: new Date().toISOString(),
  });
}

/**
 * Persists paused state on explicit Pause or interrupted Exit so the user can resume accurately.
 */
export async function checkpointSessionPaused(params: {
  userId: string;
  sessionId: string;
  currentPoseIndex: number;
  completedStepIndices: number[];
  completedPoses: string[];
  elapsedActiveSeconds: number;
  currentPhase: YogaSessionPhase;
  remainingPhaseSeconds: number;
}): Promise<void> {
  if (!params.userId || !params.sessionId) return;

  await updateDoc(doc(db, 'yoga_sessions', params.sessionId), {
    status: 'paused',
    currentPoseIndex: params.currentPoseIndex,
    completedStepIndices: params.completedStepIndices,
    completedPoses: params.completedPoses,
    elapsedActiveSeconds: params.elapsedActiveSeconds,
    currentPhase: params.currentPhase,
    remainingPhaseSeconds: params.remainingPhaseSeconds,
    lastUpdatedAt: new Date().toISOString(),
  });
}

/**
 * Resumes an interrupted session checkpoint (`in_progress`).
 */
export async function checkpointSessionResumed(
  userId: string,
  sessionId: string
): Promise<void> {
  if (!userId || !sessionId) return;

  await updateDoc(doc(db, 'yoga_sessions', sessionId), {
    status: 'in_progress',
    lastUpdatedAt: new Date().toISOString(),
  });
}

/**
 * Marks a session genuinely completed once when all steps conclude.
 */
export async function completeYogaSession(params: {
  userId: string;
  sessionId: string;
  totalPoses: number;
  completedStepIndices: number[];
  completedPoses: string[];
  elapsedActiveSeconds: number;
}): Promise<void> {
  if (!params.userId || !params.sessionId) return;

  const nowIso = new Date().toISOString();
  const resolvedStatus = params.completedStepIndices.length > 0 ? 'completed' : 'abandoned';
  await updateDoc(doc(db, 'yoga_sessions', params.sessionId), {
    status: resolvedStatus,
    currentPoseIndex: Math.max(0, params.totalPoses - 1),
    completedStepIndices: params.completedStepIndices,
    completedPoses: params.completedPoses,
    elapsedActiveSeconds: params.elapsedActiveSeconds,
    currentPhase: 'pose',
    remainingPhaseSeconds: 0,
    completedAt: resolvedStatus === 'completed' ? nowIso : null,
    lastUpdatedAt: nowIso,
  });
}

/**
 * Queries ONLY sessions belonging to the authenticated `userId` cleanly.
 * Account isolation guaranteed: empty result if signed out.
 */
export async function fetchUserYogaSessions(
  userId: string | undefined | null,
  limitCount = 25
): Promise<YogaPracticeSession[]> {
  if (!userId) return [];

  const q = query(
    collection(db, 'yoga_sessions'),
    where('userId', '==', userId),
    limit(Math.min(50, Math.max(1, limitCount)))
  );

  const snap = await getDocs(q);
  const sessions = snap.docs
    .map((d) => mapSessionDoc(d.id, d.data()))
    .filter((s) => s.userId === userId);

  sessions.sort((a, b) => b.lastUpdatedAt.localeCompare(a.lastUpdatedAt));
  return sessions;
}

export async function fetchActiveResumableSession(
  userId: string | undefined | null,
  setId?: string
): Promise<YogaPracticeSession | null> {
  if (!userId) return null;
  const sessions = await fetchUserYogaSessions(userId, 20);
  const match = sessions.find(
    (s) =>
      (s.status === 'paused' || s.status === 'in_progress') &&
      (!setId || s.setId === setId)
  );
  return match || null;
}
