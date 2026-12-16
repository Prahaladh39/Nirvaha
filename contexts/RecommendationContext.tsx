import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { router } from 'expo-router';
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import Toast from 'react-native-toast-message';
import { db } from '../config/firebase';
import { useAuth } from './AuthContext';
import {
  CatalogExperience,
  MoodBucket,
  MoodLogSignal,
  OnboardingProfileSignal,
  RecommendationCategory,
  RecommendationHistoryRecord,
  RecommendationUserState,
  ScoredRecommendation,
} from '../types/recommendations';
import {
  createEmptyRecommendationUserState,
  generateRecommendations,
} from '../services/recommendations/RecommendationEngine';
import { applyRecommendationInteraction } from '../services/recommendations/RecommendationState';
import { recommendationStorage } from '../services/recommendations/RecommendationStorage';
import { getOfflineCatalog, loadAvailableCatalog } from '../services/recommendations/catalogLoader';

interface RecommendationContextValue {
  recommendations: ScoredRecommendation[];
  primaryRecommendation: ScoredRecommendation | null;
  savedIds: Set<string>;
  activeMood: string | null;
  primaryMoodBucket: MoodBucket;
  contextLabel: string;
  isFallbackGeneral: boolean;
  loading: boolean;
  isOfflineFallback: boolean;
  syncError: string | null;
  logMoodSelection: (mood: string) => void;
  startRecommendation: (rec: ScoredRecommendation) => Promise<void>;
  toggleSaveRecommendation: (rec: ScoredRecommendation) => Promise<boolean>;
  dismissRecommendation: (rec: ScoredRecommendation) => Promise<void>;
  markNotRelevant: (rec: ScoredRecommendation) => Promise<void>;
  recordActivityCompletion: (
    contentId: string,
    category: RecommendationCategory,
    title?: string
  ) => Promise<void>;
  refreshRecommendations: () => Promise<void>;
}

const RecommendationContext = createContext<RecommendationContextValue>({
  recommendations: [],
  primaryRecommendation: null,
  savedIds: new Set(),
  activeMood: null,
  primaryMoodBucket: 'neutral_unknown',
  contextLabel: 'Gentle picks to begin',
  isFallbackGeneral: true,
  loading: true,
  isOfflineFallback: false,
  syncError: null,
  logMoodSelection: () => {},
  startRecommendation: async () => {},
  toggleSaveRecommendation: async () => false,
  dismissRecommendation: async () => {},
  markNotRelevant: async () => {},
  recordActivityCompletion: async () => {},
  refreshRecommendations: async () => {},
});

export function RecommendationProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const uid = user?.uid ?? null;

  const [catalog, setCatalog] = useState<CatalogExperience[]>(() => getOfflineCatalog());
  const [userState, setUserState] = useState<RecommendationUserState>(() =>
    createEmptyRecommendationUserState()
  );
  const [onboarding, setOnboarding] = useState<OnboardingProfileSignal | null>(null);
  const [recentMoods, setRecentMoods] = useState<MoodLogSignal[]>([]);
  const [activeMood, setActiveMood] = useState<string | null>(null);

  const [sessionDismissedIds, setSessionDismissedIds] = useState<string[]>([]);
  const [sessionCompletedIds, setSessionCompletedIds] = useState<string[]>([]);
  const [sessionNotRelevantIds, setSessionNotRelevantIds] = useState<string[]>([]);
  const [sessionStartedIds, setSessionStartedIds] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [isOfflineFallback, setIsOfflineFallback] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const activeUidRef = useRef<string | null>(uid);
  const shownLoggedRef = useRef<Set<string>>(new Set());
  const userStateRef = useRef<RecommendationUserState>(userState);
  const activeMoodUpdatedAtRef = useRef<number>(0);

  // Reset all user-scoped & session-scoped state immediately when account changes
  useEffect(() => {
    activeUidRef.current = uid;
    shownLoggedRef.current = new Set();
    activeMoodUpdatedAtRef.current = 0;
    const emptyState = createEmptyRecommendationUserState();
    userStateRef.current = emptyState;
    setUserState(emptyState);
    setOnboarding(null);
    setRecentMoods([]);
    setActiveMood(null);
    setSessionDismissedIds([]);
    setSessionCompletedIds([]);
    setSessionNotRelevantIds([]);
    setSessionStartedIds([]);
    setSyncError(null);
  }, [uid]);

  const loadAllData = useCallback(async () => {
    if (authLoading) return;
    const targetUid = uid;
    setLoading(true);

    try {
      const [catalogResult, stateResult, signalResult] = await Promise.all([
        loadAvailableCatalog({ includeEvents: true }),
        recommendationStorage.loadUserState(targetUid),
        recommendationStorage.loadUserSignals(targetUid),
      ]);

      // Guard against stale async completion after account switch
      if (activeUidRef.current !== targetUid) return;

      setCatalog(catalogResult.catalog);
      userStateRef.current = stateResult.state;
      setUserState(stateResult.state);
      setOnboarding(signalResult.onboarding);
      if (signalResult.moodLogs.length > 0) {
        setRecentMoods(signalResult.moodLogs);
      }

      const offlineOrError =
        !catalogResult.eventsLoaded || stateResult.syncFailed || signalResult.syncFailed;
      setIsOfflineFallback(offlineOrError);
      setSyncError(
        stateResult.syncFailed
          ? 'Using locally saved preferences while offline.'
          : null
      );
    } catch (error) {
      if (activeUidRef.current !== targetUid) return;
      console.warn('[RecommendationContext] Falling back to offline catalog:', error);
      setCatalog(getOfflineCatalog());
      setIsOfflineFallback(true);
      setSyncError('Showing general wellbeing picks while offline.');
    } finally {
      if (activeUidRef.current === targetUid) {
        setLoading(false);
      }
    }
  }, [uid, authLoading]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Real-time mood log listener scoped strictly to the active authenticated user
  useEffect(() => {
    if (!uid) {
      setRecentMoods([]);
      return;
    }

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const q = query(
      collection(db, `users/${uid}/moodLogs`),
      where('timestamp', '>=', sevenDaysAgo.toISOString()),
      orderBy('timestamp', 'desc'),
      limit(30)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        if (activeUidRef.current !== uid) return;
        const logs: MoodLogSignal[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data();
          if (typeof data.mood === 'string' && typeof data.timestamp === 'string') {
            logs.push({ id: docSnap.id, mood: data.mood, timestamp: data.timestamp });
          }
        });
        setRecentMoods(logs);
        if (logs.length > 0) {
          const latestTs = new Date(logs[0].timestamp).getTime();
          if (!Number.isNaN(latestTs) && latestTs > activeMoodUpdatedAtRef.current) {
            activeMoodUpdatedAtRef.current = latestTs;
            setActiveMood(logs[0].mood);
          }
        }
      },
      (error) => {
        console.warn('[RecommendationContext] Mood snapshot listener warning:', error);
      }
    );

    return unsubscribe;
  }, [uid]);

  const recommendationResult = useMemo(() => {
    return generateRecommendations(catalog, {
      userId: uid,
      currentMood: activeMood,
      recentMoods,
      onboarding,
      userState,
      sessionDismissedIds,
      sessionCompletedIds,
      sessionNotRelevantIds,
      sessionStartedIds,
    });
  }, [
    catalog,
    uid,
    activeMood,
    recentMoods,
    onboarding,
    userState,
    sessionDismissedIds,
    sessionCompletedIds,
    sessionNotRelevantIds,
    sessionStartedIds,
  ]);

  // Throttled 'shown' impression persistence (once per uid+mood+contentId per session)
  useEffect(() => {
    if (loading || !uid || recommendationResult.items.length === 0) return;

    const moodKey = activeMood || recommendationResult.primaryMoodBucket;
    for (const rec of recommendationResult.items) {
      const dedupeKey = `${uid}:${moodKey}:${rec.experience.id}`;
      if (shownLoggedRef.current.has(dedupeKey)) continue;
      shownLoggedRef.current.add(dedupeKey);

      const record: RecommendationHistoryRecord = {
        userId: uid,
        contentId: rec.experience.id,
        category: rec.experience.category,
        title: rec.experience.title,
        status: 'shown',
        moodContext: activeMood || recommendationResult.primaryMoodBucket,
        timestamp: new Date().toISOString(),
      };

      recommendationStorage.recordHistoryOnly(uid, record).catch(() => {});
    }
  }, [loading, uid, activeMood, recommendationResult]);

  const logMoodSelection = useCallback((mood: string) => {
    const trimmed = mood.trim();
    if (!trimmed) return;
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    activeMoodUpdatedAtRef.current = now;
    setActiveMood(trimmed);
    setRecentMoods((prev) => [{ mood: trimmed, timestamp: nowIso }, ...prev].slice(0, 30));
  }, []);

  const persistAction = useCallback(
    async (
      action: 'started' | 'completed' | 'saved' | 'unsaved' | 'dismissed' | 'not_relevant',
      experience: Pick<CatalogExperience, 'id' | 'category' | 'title' | 'moodTags'>
    ) => {
      const targetUid = activeUidRef.current;
      const now = new Date();
      const updated = applyRecommendationInteraction(
        userStateRef.current,
        action,
        experience,
        now
      );
      userStateRef.current = updated;
      setUserState(updated);

      const historyRecord: RecommendationHistoryRecord | undefined =
        action === 'unsaved' || !targetUid
          ? undefined
          : {
              userId: targetUid,
              contentId: experience.id,
              category: experience.category,
              title: experience.title,
              status: action,
              moodContext: activeMood || recommendationResult.primaryMoodBucket,
              timestamp: now.toISOString(),
            };

      const { synced } = await recommendationStorage.persistInteraction(
        targetUid,
        updated,
        historyRecord
      );

      if (activeUidRef.current === targetUid) {
        setIsOfflineFallback((prev) => prev || !synced);
      }
    },
    [activeMood, recommendationResult.primaryMoodBucket]
  );

  const startRecommendation = useCallback(
    async (rec: ScoredRecommendation) => {
      const { experience } = rec;
      setSessionStartedIds((prev) =>
        prev.includes(experience.id) ? prev : [...prev, experience.id]
      );

      // Navigate immediately to existing verified route
      if (experience.route.params && Object.keys(experience.route.params).length > 0) {
        router.push({
          pathname: experience.route.pathname as any,
          params: experience.route.params,
        } as any);
      } else {
        router.push(experience.route.pathname as any);
      }

      // Persist interaction asynchronously without blocking navigation
      persistAction('started', experience).catch((err) => {
        console.warn('[RecommendationContext] Failed to record start:', err);
      });
    },
    [persistAction]
  );

  const toggleSaveRecommendation = useCallback(
    async (rec: ScoredRecommendation): Promise<boolean> => {
      const currentlySaved = userState.savedIds.includes(rec.experience.id);
      const nextSaved = !currentlySaved;

      await persistAction(nextSaved ? 'saved' : 'unsaved', rec.experience);

      Toast.show({
        type: 'success',
        text1: nextSaved ? 'Saved for later' : 'Removed from saved',
        text2: rec.experience.title,
        visibilityTime: 1800,
      });

      return nextSaved;
    },
    [userState.savedIds, persistAction]
  );

  const dismissRecommendation = useCallback(
    async (rec: ScoredRecommendation) => {
      setSessionDismissedIds((prev) =>
        prev.includes(rec.experience.id) ? prev : [...prev, rec.experience.id]
      );
      await persistAction('dismissed', rec.experience);
      Toast.show({
        type: 'info',
        text1: 'Suggestion dismissed',
        text2: 'Showing another recommendation for you.',
        visibilityTime: 1600,
      });
    },
    [persistAction]
  );

  const markNotRelevant = useCallback(
    async (rec: ScoredRecommendation) => {
      setSessionNotRelevantIds((prev) =>
        prev.includes(rec.experience.id) ? prev : [...prev, rec.experience.id]
      );
      await persistAction('not_relevant', rec.experience);
      Toast.show({
        type: 'info',
        text1: 'Feedback noted',
        text2: "We'll adjust future suggestions.",
        visibilityTime: 1800,
      });
    },
    [persistAction]
  );

  const recordActivityCompletion = useCallback(
    async (contentId: string, category: RecommendationCategory, title?: string) => {
      setSessionCompletedIds((prev) =>
        prev.includes(contentId) ? prev : [...prev, contentId]
      );

      const matched = catalog.find((item) => item.id === contentId);
      const experience = matched ?? {
        id: contentId,
        category,
        title: title || 'Wellbeing Session',
        moodTags: [],
      };

      await persistAction('completed', experience);
    },
    [catalog, persistAction]
  );

  const savedIds = useMemo(() => new Set(userState.savedIds), [userState.savedIds]);

  const value = useMemo<RecommendationContextValue>(
    () => ({
      recommendations: recommendationResult.items,
      primaryRecommendation: recommendationResult.items[0] ?? null,
      savedIds,
      activeMood,
      primaryMoodBucket: recommendationResult.primaryMoodBucket,
      contextLabel: recommendationResult.contextLabel,
      isFallbackGeneral: recommendationResult.isFallbackGeneral,
      loading,
      isOfflineFallback,
      syncError,
      logMoodSelection,
      startRecommendation,
      toggleSaveRecommendation,
      dismissRecommendation,
      markNotRelevant,
      recordActivityCompletion,
      refreshRecommendations: loadAllData,
    }),
    [
      recommendationResult,
      savedIds,
      activeMood,
      loading,
      isOfflineFallback,
      syncError,
      logMoodSelection,
      startRecommendation,
      toggleSaveRecommendation,
      dismissRecommendation,
      markNotRelevant,
      recordActivityCompletion,
      loadAllData,
    ]
  );

  return (
    <RecommendationContext.Provider value={value}>
      {children}
    </RecommendationContext.Provider>
  );
}

export function useRecommendations() {
  return useContext(RecommendationContext);
}
