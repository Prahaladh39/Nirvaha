import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Toast from 'react-native-toast-message';
import { useAuth } from './AuthContext';
import { authenticatedRequest } from '../services/apiClient';
import {
  applyProgressUpdate,
  createEmptyEngagementSummary,
  DEFAULT_BADGE_CATALOG,
} from '../services/engagement/ProgressBadgeEngine';
import { engagementStorage } from '../services/engagement/EngagementStorage';
import type {
  BadgeDefinition,
  ChallengeDefinition,
  ContentProgressRecord,
  CouponDefinition,
  EngagementContentType,
  EngagementSummary,
  UserBadgeAward,
  UserChallengeParticipation,
} from '../types/engagement';

interface ProgressReportInput {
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
  forceSync?: boolean;
}

export interface ChallengeWithParticipation extends ChallengeDefinition {
  participation?: UserChallengeParticipation | null;
}

export interface CouponWithStatus extends CouponDefinition {
  isRedeemed?: boolean;
}

interface EngagementContextValue {
  summary: EngagementSummary;
  inProgressItems: ContentProgressRecord[];
  completedItems: ContentProgressRecord[];
  earnedBadges: UserBadgeAward[];
  badgeCatalog: BadgeDefinition[];
  challenges: ChallengeWithParticipation[];
  coupons: CouponWithStatus[];
  loading: boolean;
  isOffline: boolean;
  getSavedPosition: (contentId: string) => number;
  reportProgress: (input: ProgressReportInput) => Promise<void>;
  refreshEngagement: () => Promise<void>;
  joinChallenge: (challengeId: string) => Promise<boolean>;
  redeemCoupon: (couponId: string) => Promise<{ success: boolean; code?: string; error?: string }>;
}

const EngagementContext = createContext<EngagementContextValue>({
  summary: createEmptyEngagementSummary(),
  inProgressItems: [],
  completedItems: [],
  earnedBadges: [],
  badgeCatalog: DEFAULT_BADGE_CATALOG,
  challenges: [],
  coupons: [],
  loading: true,
  isOffline: false,
  getSavedPosition: () => 0,
  reportProgress: async () => {},
  refreshEngagement: async () => {},
  joinChallenge: async () => false,
  redeemCoupon: async () => ({ success: false }),
});

const SYNC_THROTTLE_MS = 10000;

export function EngagementProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const uid = user?.uid ?? null;

  const [summary, setSummary] = useState<EngagementSummary>(() => createEmptyEngagementSummary());
  const [badgeCatalog, setBadgeCatalog] = useState<BadgeDefinition[]>(DEFAULT_BADGE_CATALOG);
  const [challenges, setChallenges] = useState<ChallengeWithParticipation[]>([]);
  const [coupons, setCoupons] = useState<CouponWithStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(false);

  const activeUidRef = useRef<string | null>(uid);
  const summaryRef = useRef<EngagementSummary>(summary);
  const lastRemoteSyncAtRef = useRef<Record<string, number>>({});

  useEffect(() => {
    activeUidRef.current = uid;
    const empty = createEmptyEngagementSummary();
    summaryRef.current = empty;
    setSummary(empty);
    setChallenges([]);
    setCoupons([]);
    lastRemoteSyncAtRef.current = {};
  }, [uid]);

  const refreshEngagement = useCallback(async () => {
    if (authLoading) return;
    const targetUid = uid;
    setLoading(true);

    try {
      const cached = await engagementStorage.loadCachedSummary(targetUid);
      if (activeUidRef.current !== targetUid) return;
      summaryRef.current = cached;
      setSummary(cached);

      if (targetUid) {
        const { snapshot, syncFailed } = await engagementStorage.fetchRemoteSnapshot(targetUid);
        if (activeUidRef.current !== targetUid) return;
        setIsOffline(syncFailed);
        if (snapshot) {
          summaryRef.current = snapshot.summary;
          setSummary(snapshot.summary);
          if (snapshot.badgeCatalog.length > 0) setBadgeCatalog(snapshot.badgeCatalog);
          setChallenges(snapshot.challenges);
          setCoupons(snapshot.coupons);
        }
      } else {
        setIsOffline(false);
      }
    } finally {
      if (activeUidRef.current === targetUid) {
        setLoading(false);
      }
    }
  }, [uid, authLoading]);

  useEffect(() => {
    refreshEngagement();
  }, [refreshEngagement]);

  const getSavedPosition = useCallback((contentId: string): number => {
    const rec = summaryRef.current.progressMap[contentId];
    if (!rec || rec.status === 'completed') return 0;
    return Math.max(0, Number(rec.positionSeconds || 0));
  }, []);

  const reportProgress = useCallback(
    async (input: ProgressReportInput) => {
      const targetUid = activeUidRef.current;
      const { summary: nextSummary, newlyEarnedBadges } = applyProgressUpdate(summaryRef.current, {
        ...input,
        badgeCatalog,
      });

      summaryRef.current = nextSummary;
      setSummary(nextSummary);
      await engagementStorage.saveCachedSummary(targetUid, nextSummary);

      const isTerminalOrForced =
        Boolean(input.explicitComplete) || Boolean(input.didJustFinish) || Boolean(input.forceSync);

      const nowMs = Date.now();
      const lastSync = lastRemoteSyncAtRef.current[input.contentId] || 0;

      if (!isTerminalOrForced && nowMs - lastSync < SYNC_THROTTLE_MS) {
        return;
      }

      lastRemoteSyncAtRef.current[input.contentId] = nowMs;

      if (targetUid) {
        const res = await engagementStorage.syncProgressEvent(targetUid, {
          contentId: input.contentId,
          contentType: input.contentType,
          title: input.title,
          category: input.category,
          routePathname: input.routePathname,
          routeParams: input.routeParams,
          positionSeconds: input.positionSeconds,
          durationSeconds: input.durationSeconds,
          explicitComplete: input.explicitComplete,
          didJustFinish: input.didJustFinish,
          timestamp: new Date().toISOString(),
        });

        if (activeUidRef.current !== targetUid) return;
        setIsOffline(!res.synced);

        if (res.remoteSummary) {
          summaryRef.current = res.remoteSummary;
          setSummary(res.remoteSummary);
        }

        const earnedToShow = res.synced ? res.newlyEarnedBadges || [] : newlyEarnedBadges;
        if (earnedToShow.length > 0) {
          const first = earnedToShow[0];
          Toast.show({
            type: 'success',
            text1: `${first.icon || '✨'} Badge Earned: ${first.name}`,
            text2: first.description,
            visibilityTime: 3000,
          });
        }
      }
    },
    [badgeCatalog]
  );

  const joinChallenge = useCallback(
    async (challengeId: string): Promise<boolean> => {
      if (!uid) return false;
      try {
        const json = await authenticatedRequest<any>(`/api/challenges/${challengeId}/join`, {
          method: 'POST',
        });
        if (!json?.success) {
          Toast.show({
            type: 'error',
            text1: 'Unable to join challenge',
            text2: json?.error || 'Please try again.',
          });
          return false;
        }
        Toast.show({
          type: 'success',
          text1: 'Challenge joined',
          text2: 'Your qualifying activities will count automatically.',
        });
        await refreshEngagement();
        return true;
      } catch (err: any) {
        Toast.show({
          type: 'error',
          text1: 'Network error',
          text2: err?.message || 'Could not join challenge.',
        });
        return false;
      }
    },
    [uid, refreshEngagement]
  );

  const redeemCoupon = useCallback(
    async (couponId: string): Promise<{ success: boolean; code?: string; error?: string }> => {
      if (!uid) return { success: false, error: 'Sign in required' };
      try {
        const json = await authenticatedRequest<any>(`/api/coupons/${couponId}/redeem`, {
          method: 'POST',
        });
        if (!json?.success) {
          const msg = json?.error || 'Could not redeem offer.';
          Toast.show({ type: 'error', text1: 'Redemption unavailable', text2: msg });
          return { success: false, error: msg };
        }
        Toast.show({
          type: 'success',
          text1: 'Offer redeemed',
          text2: `Code: ${json.data?.code || 'Unlocked'}`,
        });
        await refreshEngagement();
        return { success: true, code: json.data?.code };
      } catch (err: any) {
        const msg = err?.message || 'Network error';
        Toast.show({ type: 'error', text1: 'Network error', text2: msg });
        return { success: false, error: msg };
      }
    },
    [uid, refreshEngagement]
  );

  const inProgressItems = useMemo(
    () =>
      Object.values(summary.progressMap)
        .filter((item) => item.status === 'in_progress' && item.positionSeconds > 0)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [summary.progressMap]
  );

  const completedItems = useMemo(
    () =>
      Object.values(summary.progressMap)
        .filter((item) => item.status === 'completed')
        .sort(
          (a, b) =>
            new Date(b.completedAt || b.updatedAt).getTime() -
            new Date(a.completedAt || a.updatedAt).getTime()
        ),
    [summary.progressMap]
  );

  const earnedBadges = useMemo(
    () =>
      Object.values(summary.badges).sort(
        (a, b) => new Date(b.earnedAt).getTime() - new Date(a.earnedAt).getTime()
      ),
    [summary.badges]
  );

  const value = useMemo<EngagementContextValue>(
    () => ({
      summary,
      inProgressItems,
      completedItems,
      earnedBadges,
      badgeCatalog,
      challenges,
      coupons,
      loading,
      isOffline,
      getSavedPosition,
      reportProgress,
      refreshEngagement,
      joinChallenge,
      redeemCoupon,
    }),
    [
      summary,
      inProgressItems,
      completedItems,
      earnedBadges,
      badgeCatalog,
      challenges,
      coupons,
      loading,
      isOffline,
      getSavedPosition,
      reportProgress,
      refreshEngagement,
      joinChallenge,
      redeemCoupon,
    ]
  );

  return <EngagementContext.Provider value={value}>{children}</EngagementContext.Provider>;
}

export function useEngagement() {
  return useContext(EngagementContext);
}
