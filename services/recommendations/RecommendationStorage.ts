import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../../config/firebase';
import {
  MoodLogSignal,
  OnboardingProfileSignal,
  RecommendationHistoryRecord,
  RecommendationUserState,
} from '../../types/recommendations';
import { createEmptyRecommendationUserState } from './RecommendationEngine';
import { normalizeRecommendationUserState } from './RecommendationState';

const STATE_KEY_PREFIX = '@nirvaha_rec_state_v1_';
const PENDING_KEY_PREFIX = '@nirvaha_rec_pending_v1_';
const MAX_PENDING_HISTORY = 50;

export interface PendingSyncPayload {
  stateDirty: boolean;
  historyQueue: RecommendationHistoryRecord[];
}

export interface RecommendationStorageBackend {
  getLocalItem(key: string): Promise<string | null>;
  setLocalItem(key: string, value: string): Promise<void>;
  readRemoteUserState(uid: string): Promise<RecommendationUserState | null>;
  writeRemoteUserState(uid: string, state: RecommendationUserState): Promise<void>;
  appendRemoteHistory(uid: string, record: RecommendationHistoryRecord): Promise<void>;
  readRemoteOnboarding(uid: string): Promise<OnboardingProfileSignal | null>;
  readRemoteMoodLogs(uid: string, sinceIso: string): Promise<MoodLogSignal[]>;
}

const defaultFirestoreBackend: RecommendationStorageBackend = {
  async getLocalItem(key: string) {
    return AsyncStorage.getItem(key);
  },
  async setLocalItem(key: string, value: string) {
    await AsyncStorage.setItem(key, value);
  },
  async readRemoteUserState(uid: string) {
    const ref = doc(db, 'users', uid, 'recommendationState', 'summary');
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    return normalizeRecommendationUserState(snap.data());
  },
  async writeRemoteUserState(uid: string, state: RecommendationUserState) {
    const ref = doc(db, 'users', uid, 'recommendationState', 'summary');
    await setDoc(ref, state, { merge: true });
  },
  async appendRemoteHistory(uid: string, record: RecommendationHistoryRecord) {
    const colRef = collection(db, 'users', uid, 'recommendationHistory');
    await addDoc(colRef, record);
  },
  async readRemoteOnboarding(uid: string) {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      recommendedFocus: typeof data.recommendedFocus === 'string' ? data.recommendedFocus : undefined,
      recommendedTool: typeof data.recommendedTool === 'string' ? data.recommendedTool : undefined,
      onboardingCompleted: Boolean(data.onboardingCompleted),
    };
  },
  async readRemoteMoodLogs(uid: string, sinceIso: string) {
    const colRef = collection(db, `users/${uid}/moodLogs`);
    const q = query(
      colRef,
      where('timestamp', '>=', sinceIso),
      orderBy('timestamp', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    const list: MoodLogSignal[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (typeof data.mood === 'string' && typeof data.timestamp === 'string') {
        list.push({ id: docSnap.id, mood: data.mood, timestamp: data.timestamp });
      }
    });
    return list;
  },
};

function scopeKey(uid: string | null): string {
  return uid && uid.trim() ? uid.trim() : 'guest';
}

export class RecommendationStorage {
  private backend: RecommendationStorageBackend;

  constructor(backend: RecommendationStorageBackend = defaultFirestoreBackend) {
    this.backend = backend;
  }

  private getStateStorageKey(uid: string | null): string {
    return `${STATE_KEY_PREFIX}${scopeKey(uid)}`;
  }

  private getPendingStorageKey(uid: string | null): string {
    return `${PENDING_KEY_PREFIX}${scopeKey(uid)}`;
  }

  async loadCachedState(uid: string | null): Promise<RecommendationUserState> {
    try {
      const raw = await this.backend.getLocalItem(this.getStateStorageKey(uid));
      if (!raw) return createEmptyRecommendationUserState();
      return normalizeRecommendationUserState(JSON.parse(raw));
    } catch (error) {
      console.warn('[RecommendationStorage] Failed to load cached state:', error);
      return createEmptyRecommendationUserState();
    }
  }

  async saveCachedState(uid: string | null, state: RecommendationUserState): Promise<void> {
    try {
      await this.backend.setLocalItem(this.getStateStorageKey(uid), JSON.stringify(state));
    } catch (error) {
      console.warn('[RecommendationStorage] Failed to cache state locally:', error);
    }
  }

  private async loadPendingQueue(uid: string | null): Promise<PendingSyncPayload> {
    try {
      const raw = await this.backend.getLocalItem(this.getPendingStorageKey(uid));
      if (!raw) return { stateDirty: false, historyQueue: [] };
      const parsed = JSON.parse(raw);
      return {
        stateDirty: Boolean(parsed?.stateDirty),
        historyQueue: Array.isArray(parsed?.historyQueue) ? parsed.historyQueue : [],
      };
    } catch {
      return { stateDirty: false, historyQueue: [] };
    }
  }

  private async savePendingQueue(uid: string | null, payload: PendingSyncPayload): Promise<void> {
    try {
      await this.backend.setLocalItem(
        this.getPendingStorageKey(uid),
        JSON.stringify({
          stateDirty: payload.stateDirty,
          historyQueue: payload.historyQueue.slice(-MAX_PENDING_HISTORY),
        })
      );
    } catch (error) {
      console.warn('[RecommendationStorage] Failed to persist pending offline queue:', error);
    }
  }

  /**
   * Loads the user's recommendation state. Reads local cache first, attempts remote sync
   * & flushes any pending offline writes when signed in, and falls back gracefully on error.
   */
  async loadUserState(uid: string | null): Promise<{
    state: RecommendationUserState;
    fromCache: boolean;
    syncFailed: boolean;
  }> {
    const cached = await this.loadCachedState(uid);
    if (!uid) {
      return { state: cached, fromCache: true, syncFailed: false };
    }

    // Attempt to flush offline pending mutations before reading remote
    await this.flushPendingWrites(uid, cached);

    try {
      const remote = await this.backend.readRemoteUserState(uid);
      if (remote) {
        // Choose newer timestamp if local cache has un-synced changes newer than remote
        const remoteMs = new Date(remote.updatedAt).getTime() || 0;
        const cachedMs = new Date(cached.updatedAt).getTime() || 0;
        const pending = await this.loadPendingQueue(uid);
        if (pending.stateDirty && cachedMs > remoteMs) {
          return { state: cached, fromCache: true, syncFailed: true };
        }
        await this.saveCachedState(uid, remote);
        return { state: remote, fromCache: false, syncFailed: false };
      }
      return { state: cached, fromCache: false, syncFailed: false };
    } catch (error) {
      console.warn('[RecommendationStorage] Remote state read failed, using local cache:', error);
      return { state: cached, fromCache: true, syncFailed: true };
    }
  }

  /**
   * Persists updated user state and optional interaction history record.
   * Always caches locally immediately; queues remote writes if Firebase fails / offline.
   */
  async persistInteraction(
    uid: string | null,
    nextState: RecommendationUserState,
    historyRecord?: RecommendationHistoryRecord
  ): Promise<{ synced: boolean }> {
    await this.saveCachedState(uid, nextState);

    if (!uid) {
      return { synced: true };
    }

    let stateOk = false;
    let historyOk = !historyRecord;

    try {
      await this.backend.writeRemoteUserState(uid, nextState);
      stateOk = true;
    } catch (error) {
      console.warn('[RecommendationStorage] Remote state write failed, queuing offline:', error);
    }

    if (historyRecord) {
      try {
        await this.backend.appendRemoteHistory(uid, historyRecord);
        historyOk = true;
      } catch (error) {
        console.warn('[RecommendationStorage] Remote history write failed, queuing offline:', error);
      }
    }

    if (!stateOk || !historyOk) {
      const pending = await this.loadPendingQueue(uid);
      if (!stateOk) pending.stateDirty = true;
      if (!historyOk && historyRecord) pending.historyQueue.push(historyRecord);
      await this.savePendingQueue(uid, pending);
      return { synced: false };
    }

    return { synced: true };
  }

  /**
   * Appends a lightweight history record (e.g. throttled 'shown' impression) without rewriting state.
   */
  async recordHistoryOnly(
    uid: string | null,
    record: RecommendationHistoryRecord
  ): Promise<{ synced: boolean }> {
    if (!uid) return { synced: true };
    try {
      await this.backend.appendRemoteHistory(uid, record);
      return { synced: true };
    } catch {
      const pending = await this.loadPendingQueue(uid);
      pending.historyQueue.push(record);
      await this.savePendingQueue(uid, pending);
      return { synced: false };
    }
  }

  /**
   * Flushes queued offline writes for a signed-in user.
   */
  async flushPendingWrites(
    uid: string | null,
    latestState?: RecommendationUserState
  ): Promise<boolean> {
    if (!uid) return true;
    const pending = await this.loadPendingQueue(uid);
    if (!pending.stateDirty && pending.historyQueue.length === 0) {
      return true;
    }

    let nextDirty = pending.stateDirty;
    if (pending.stateDirty) {
      try {
        const stateToSync = latestState ?? (await this.loadCachedState(uid));
        await this.backend.writeRemoteUserState(uid, stateToSync);
        nextDirty = false;
      } catch {
        nextDirty = true;
      }
    }

    const remainingHistory: RecommendationHistoryRecord[] = [];
    for (const item of pending.historyQueue) {
      if (item.userId !== uid) continue; // Strict account isolation guard
      try {
        await this.backend.appendRemoteHistory(uid, item);
      } catch {
        remainingHistory.push(item);
      }
    }

    await this.savePendingQueue(uid, {
      stateDirty: nextDirty,
      historyQueue: remainingHistory,
    });

    return !nextDirty && remainingHistory.length === 0;
  }

  async loadUserSignals(uid: string | null): Promise<{
    onboarding: OnboardingProfileSignal | null;
    moodLogs: MoodLogSignal[];
    syncFailed: boolean;
  }> {
    if (!uid) {
      return { onboarding: null, moodLogs: [], syncFailed: false };
    }

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    let onboarding: OnboardingProfileSignal | null = null;
    let moodLogs: MoodLogSignal[] = [];
    let syncFailed = false;

    try {
      onboarding = await this.backend.readRemoteOnboarding(uid);
    } catch (error) {
      console.warn('[RecommendationStorage] Onboarding signal read failed:', error);
      syncFailed = true;
    }

    try {
      moodLogs = await this.backend.readRemoteMoodLogs(uid, sevenDaysAgo.toISOString());
    } catch (error) {
      console.warn('[RecommendationStorage] Mood log read failed:', error);
      syncFailed = true;
    }

    return { onboarding, moodLogs, syncFailed };
  }
}

export const recommendationStorage = new RecommendationStorage();
