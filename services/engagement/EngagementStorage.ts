import AsyncStorage from '@react-native-async-storage/async-storage';
import { authenticatedRequest } from '../apiClient';
import { createEmptyEngagementSummary, applyProgressUpdate } from './ProgressBadgeEngine';
import type {
  BadgeDefinition,
  ChallengeDefinition,
  CouponDefinition,
  EngagementContentType,
  EngagementSummary,
  UserChallengeParticipation,
} from '../../types/engagement';

const SUMMARY_KEY_PREFIX = '@nirvaha_engagement_summary_v1_';
const PENDING_KEY_PREFIX = '@nirvaha_engagement_pending_v1_';
const MAX_PENDING = 40;

export interface PendingProgressEvent {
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
  timestamp: string;
}

export interface EngagementRemoteSnapshot {
  summary: EngagementSummary;
  badgeCatalog: BadgeDefinition[];
  challenges: (ChallengeDefinition & { participation?: UserChallengeParticipation | null })[];
  coupons: (CouponDefinition & { isRedeemed?: boolean })[];
}

function scopeKey(uid: string | null): string {
  return uid && uid.trim() ? uid.trim() : 'guest';
}

export class EngagementStorage {
  async loadCachedSummary(uid: string | null): Promise<EngagementSummary> {
    try {
      const raw = await AsyncStorage.getItem(`${SUMMARY_KEY_PREFIX}${scopeKey(uid)}`);
      if (!raw) return createEmptyEngagementSummary();
      const parsed = JSON.parse(raw);
      return {
        progressMap: parsed?.progressMap && typeof parsed.progressMap === 'object' ? parsed.progressMap : {},
        badges: parsed?.badges && typeof parsed.badges === 'object' ? parsed.badges : {},
        activeDays: Array.isArray(parsed?.activeDays) ? parsed.activeDays : [],
        totalCompletedCount: Number(parsed?.totalCompletedCount || 0),
        updatedAt: typeof parsed?.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
    } catch {
      return createEmptyEngagementSummary();
    }
  }

  async saveCachedSummary(uid: string | null, summary: EngagementSummary): Promise<void> {
    try {
      await AsyncStorage.setItem(`${SUMMARY_KEY_PREFIX}${scopeKey(uid)}`, JSON.stringify(summary));
    } catch (error) {
      console.warn('[EngagementStorage] Failed to cache summary:', error);
    }
  }

  async loadPendingQueue(uid: string | null): Promise<PendingProgressEvent[]> {
    try {
      const raw = await AsyncStorage.getItem(`${PENDING_KEY_PREFIX}${scopeKey(uid)}`);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  async savePendingQueue(uid: string | null, queue: PendingProgressEvent[]): Promise<void> {
    try {
      await AsyncStorage.setItem(
        `${PENDING_KEY_PREFIX}${scopeKey(uid)}`,
        JSON.stringify(queue.slice(-MAX_PENDING))
      );
    } catch {}
  }

  async enqueuePending(uid: string | null, event: PendingProgressEvent): Promise<void> {
    const queue = await this.loadPendingQueue(uid);
    // Replace older non-complete checkpoint for the same contentId to keep queue compact
    const filtered = queue.filter(
      (item) => !(item.contentId === event.contentId && !item.explicitComplete && !item.didJustFinish)
    );
    filtered.push(event);
    await this.savePendingQueue(uid, filtered);
  }

  async fetchRemoteSnapshot(uid: string | null): Promise<{
    snapshot: EngagementRemoteSnapshot | null;
    syncFailed: boolean;
  }> {
    if (!uid) {
      return { snapshot: null, syncFailed: false };
    }

    try {
      await this.flushPendingQueue(uid);
      const json = await authenticatedRequest<any>('/api/engagement/summary', {
        method: 'GET',
      });
      if (!json?.success || !json?.data) {
        return { snapshot: null, syncFailed: true };
      }

      const remoteSummary: EngagementSummary = {
        progressMap: json.data.summary?.progressMap || {},
        badges: json.data.summary?.badges || {},
        activeDays: json.data.summary?.activeDays || [],
        totalCompletedCount: Number(json.data.summary?.totalCompletedCount || 0),
        updatedAt: json.data.summary?.updatedAt || new Date().toISOString(),
      };
      await this.saveCachedSummary(uid, remoteSummary);

      return {
        snapshot: {
          summary: remoteSummary,
          badgeCatalog: Array.isArray(json.data.badgeCatalog) ? json.data.badgeCatalog : [],
          challenges: Array.isArray(json.data.challenges) ? json.data.challenges : [],
          coupons: Array.isArray(json.data.coupons) ? json.data.coupons : [],
        },
        syncFailed: false,
      };
    } catch (error) {
      console.warn('[EngagementStorage] Remote summary fetch failed, using cache:', error);
      return { snapshot: null, syncFailed: true };
    }
  }

  async syncProgressEvent(
    uid: string | null,
    event: PendingProgressEvent
  ): Promise<{ synced: boolean; remoteSummary?: EngagementSummary; newlyEarnedBadges?: any[] }> {
    if (!uid) {
      return { synced: false };
    }

    try {
      const json = await authenticatedRequest<any>('/api/engagement/progress', {
        method: 'POST',
        body: JSON.stringify(event),
      });
      if (!json?.success) {
        await this.enqueuePending(uid, event);
        return { synced: false };
      }

      if (json.data?.summary) {
        await this.saveCachedSummary(uid, json.data.summary);
      }

      return {
        synced: true,
        remoteSummary: json.data?.summary,
        newlyEarnedBadges: json.data?.newlyEarnedBadges || [],
      };
    } catch {
      await this.enqueuePending(uid, event);
      return { synced: false };
    }
  }

  async flushPendingQueue(uid: string | null): Promise<void> {
    if (!uid) return;
    const queue = await this.loadPendingQueue(uid);
    if (queue.length === 0) return;

    const remaining: PendingProgressEvent[] = [];

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      try {
        const json = await authenticatedRequest<any>('/api/engagement/progress', {
          method: 'POST',
          body: JSON.stringify(item),
        });
        if (!json?.success) {
          remaining.push(...queue.slice(i));
          break;
        }
      } catch {
        remaining.push(...queue.slice(i));
        break;
      }
    }

    await this.savePendingQueue(uid, remaining);
  }
}

export const engagementStorage = new EngagementStorage();
export { applyProgressUpdate };
