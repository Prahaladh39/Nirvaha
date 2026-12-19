import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { AppState, AppStateStatus } from 'react-native';
import { db } from '../config/firebase';
import {
  DEFAULT_SOUND_PLAYLISTS,
  formatTrackDuration,
  playlistMetadataToCategory,
  SoundCategory,
  SoundTrack,
  trackRecordToSoundTrack,
  VALID_SOUND_PLAYLIST_IDS,
} from '../constants/soundHealingData';
import {
  SoundCatalogueCache,
  SoundPlaylistId,
  SoundPlaylistMetadata,
  SoundTrackRecord,
} from '../types/soundHealing';

const SOUND_CATALOGUE_CACHE_KEY = '@nirvaha_sound_healing_catalogue_v1';
const CACHE_SCHEMA_VERSION = 1;
const MIN_REFRESH_INTERVAL_MS = 60 * 1000;

export const OFFLINE_PLAYBACK_ERROR_MESSAGE =
  'Internet connection required to play this track.';

export const PLAYLISTS_COLLECTION = 'sound_healing_playlists';
export const TRACKS_COLLECTION = 'sound_healing_tracks';

export interface SoundCatalogueSnapshot {
  playlists: SoundPlaylistMetadata[];
  categories: SoundCategory[];
  tracksByPlaylist: Record<string, SoundTrack[]>;
  allTracks: SoundTrack[];
  syncedAt: string | null;
  isOffline: boolean;
  fromCache: boolean;
  errorMessage: string | null;
}

export interface SoundCatalogueBackend {
  getCache(): Promise<string | null>;
  setCache(value: string): Promise<void>;
  fetchPublishedPlaylists(): Promise<SoundPlaylistMetadata[]>;
  fetchPublishedTracks(): Promise<SoundTrackRecord[]>;
}

function isValidPlaylistId(value: unknown): value is SoundPlaylistId {
  return (
    typeof value === 'string' &&
    (VALID_SOUND_PLAYLIST_IDS as string[]).includes(value)
  );
}

function isValidRemoteAudioUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    /^https:\/\//i.test(value.trim())
  );
}

/**
 * Merges remote Firestore playlist documents with canonical default playlist definitions
 * so all seven playlist names, subtitles, and descriptions always remain available offline.
 * Explicitly excludes non-published remote playlists from public track assignment.
 */
export function buildSoundCatalogueSnapshot(
  rawPlaylists: SoundPlaylistMetadata[],
  rawTracks: SoundTrackRecord[],
  meta: { syncedAt: string | null; isOffline: boolean; fromCache: boolean; errorMessage?: string | null }
): SoundCatalogueSnapshot {
  const remoteMap = new Map<string, SoundPlaylistMetadata>();
  for (const pl of rawPlaylists) {
    if (pl && isValidPlaylistId(pl.id) && pl.publicationStatus === 'published') {
      remoteMap.set(pl.id, pl);
    }
  }

  // Merge canonical defaults with published remote metadata
  const playlists: SoundPlaylistMetadata[] = DEFAULT_SOUND_PLAYLISTS.map(
    (fallback): SoundPlaylistMetadata => {
      const remote = remoteMap.get(fallback.id);
      if (!remote) return { ...fallback, trackIds: [] };
      return {
        id: fallback.id,
        sanskritTitle: remote.sanskritTitle?.trim() || fallback.sanskritTitle,
        subtitle: remote.subtitle?.trim() || fallback.subtitle,
        description: remote.description?.trim() || fallback.description,
        themeNote: remote.themeNote?.trim() || fallback.themeNote,
        icon: remote.icon || fallback.icon,
        colors:
          Array.isArray(remote.colors) && remote.colors.length === 2
            ? ([remote.colors[0], remote.colors[1]] as [string, string])
            : fallback.colors,
        artworkKey: remote.artworkKey || fallback.artworkKey,
        coverImageUrl: remote.coverImageUrl ?? null,
        order: typeof remote.order === 'number' ? remote.order : fallback.order,
        trackIds: Array.isArray(remote.trackIds) ? remote.trackIds : [],
        publicationStatus: 'published',
        updatedAt: remote.updatedAt,
      };
    }
  ).sort((a, b) => a.order - b.order);

  // Strict filter: only published tracks with valid playlist IDs and valid HTTPS audio URLs
  const validTracks = rawTracks
    .filter(
      (t): t is SoundTrackRecord =>
        Boolean(t) &&
        typeof t.id === 'string' &&
        t.id.trim().length > 0 &&
        typeof t.title === 'string' &&
        t.title.trim().length > 0 &&
        isValidPlaylistId(t.playlistId) &&
        t.publicationStatus === 'published' &&
        isValidRemoteAudioUrl(t.audioUrl)
    )
    .map((t) => ({
      ...t,
      durationLabel: t.durationLabel || formatTrackDuration(t.durationSeconds),
      artist: t.artist?.trim() || 'Unknown artist',
      description: t.description?.trim() || '',
    }));

  const tracksByPlaylist: Record<string, SoundTrack[]> = {};
  for (const pl of playlists) {
    const orderIndex = new Map<string, number>();
    pl.trackIds.forEach((id, idx) => orderIndex.set(id, idx));

    const matched = validTracks
      .filter((t) => t.playlistId === pl.id)
      .sort((a, b) => {
        const aIdx = orderIndex.has(a.id) ? (orderIndex.get(a.id) as number) : Number.MAX_SAFE_INTEGER;
        const bIdx = orderIndex.has(b.id) ? (orderIndex.get(b.id) as number) : Number.MAX_SAFE_INTEGER;
        if (aIdx !== bIdx) return aIdx - bIdx;
        return (a.trackOrder ?? 999) - (b.trackOrder ?? 999);
      })
      .map(trackRecordToSoundTrack);

    tracksByPlaylist[pl.id] = matched;
  }

  const categories = playlists.map((pl) =>
    playlistMetadataToCategory(pl, tracksByPlaylist[pl.id]?.length ?? 0)
  );

  const allTracks = playlists.flatMap((pl) => tracksByPlaylist[pl.id] ?? []);

  return {
    playlists,
    categories,
    tracksByPlaylist,
    allTracks,
    syncedAt: meta.syncedAt,
    isOffline: meta.isOffline,
    fromCache: meta.fromCache,
    errorMessage: meta.errorMessage ?? null,
  };
}

export function getInitialSoundCatalogue(): SoundCatalogueSnapshot {
  return buildSoundCatalogueSnapshot(DEFAULT_SOUND_PLAYLISTS, [], {
    syncedAt: null,
    isOffline: false,
    fromCache: true,
    errorMessage: null,
  });
}

function createFirestoreBackend(): SoundCatalogueBackend {
  return {
    async getCache() {
      return AsyncStorage.getItem(SOUND_CATALOGUE_CACHE_KEY);
    },
    async setCache(value: string) {
      await AsyncStorage.setItem(SOUND_CATALOGUE_CACHE_KEY, value);
    },
    async fetchPublishedPlaylists() {
      const q = query(
        collection(db, PLAYLISTS_COLLECTION),
        where('publicationStatus', '==', 'published')
      );
      const snap = await getDocs(q);
      return snap.docs.map((doc) => ({
        id: doc.id as SoundPlaylistId,
        ...(doc.data() as Omit<SoundPlaylistMetadata, 'id'>),
      }));
    },
    async fetchPublishedTracks() {
      const q = query(
        collection(db, TRACKS_COLLECTION),
        where('publicationStatus', '==', 'published')
      );
      const snap = await getDocs(q);
      return snap.docs.map((doc) => ({
        id: doc.id,
        ...(doc.data() as Omit<SoundTrackRecord, 'id'>),
      }));
    },
  };
}

export class SoundHealingService {
  private backend: SoundCatalogueBackend;
  private memorySnapshot: SoundCatalogueSnapshot | null = null;
  private lastRemoteAttemptMs = 0;
  private inflightPromise: Promise<SoundCatalogueSnapshot> | null = null;
  private listeners = new Set<(snapshot: SoundCatalogueSnapshot) => void>();

  constructor(backend: SoundCatalogueBackend = createFirestoreBackend()) {
    this.backend = backend;
  }

  subscribe(listener: (snapshot: SoundCatalogueSnapshot) => void): () => void {
    this.listeners.add(listener);
    if (this.memorySnapshot) {
      listener(this.memorySnapshot);
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(snapshot: SoundCatalogueSnapshot) {
    this.memorySnapshot = snapshot;
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch {
        // Ignore subscriber exceptions
      }
    }
  }

  async loadCachedCatalogue(): Promise<SoundCatalogueSnapshot> {
    if (this.memorySnapshot) return this.memorySnapshot;
    try {
      const raw = await this.backend.getCache();
      if (raw) {
        const parsed = JSON.parse(raw) as SoundCatalogueCache;
        if (parsed && parsed.version === CACHE_SCHEMA_VERSION && Array.isArray(parsed.playlists)) {
          const snap = buildSoundCatalogueSnapshot(
            parsed.playlists,
            Array.isArray(parsed.tracks) ? parsed.tracks : [],
            {
              syncedAt: parsed.syncedAt || null,
              isOffline: false,
              fromCache: true,
              errorMessage: null,
            }
          );
          this.memorySnapshot = snap;
          return snap;
        }
      }
    } catch (error) {
      console.warn('[SoundHealing] Failed to read local catalogue cache:', error);
    }
    const fallback = getInitialSoundCatalogue();
    this.memorySnapshot = fallback;
    return fallback;
  }

  async refreshCatalogue(options?: { force?: boolean }): Promise<SoundCatalogueSnapshot> {
    const force = Boolean(options?.force);
    const now = Date.now();

    if (
      !force &&
      this.memorySnapshot &&
      !this.memorySnapshot.isOffline &&
      now - this.lastRemoteAttemptMs < MIN_REFRESH_INTERVAL_MS
    ) {
      return this.memorySnapshot;
    }

    if (this.inflightPromise) return this.inflightPromise;

    this.lastRemoteAttemptMs = now;
    this.inflightPromise = (async () => {
      const cached = await this.loadCachedCatalogue();
      try {
        const [playlists, tracks] = await Promise.all([
          this.backend.fetchPublishedPlaylists(),
          this.backend.fetchPublishedTracks(),
        ]);

        const syncedAt = new Date().toISOString();
        const cachePayload: SoundCatalogueCache = {
          version: CACHE_SCHEMA_VERSION,
          syncedAt,
          playlists,
          tracks,
        };
        await this.backend.setCache(JSON.stringify(cachePayload)).catch((cacheErr) => {
          console.warn('[SoundHealing] Failed to persist catalogue cache:', cacheErr);
        });

        const fresh = buildSoundCatalogueSnapshot(playlists, tracks, {
          syncedAt,
          isOffline: false,
          fromCache: false,
          errorMessage: null,
        });
        this.emit(fresh);
        return fresh;
      } catch (error: any) {
        console.warn('[SoundHealing] Remote sync failed; using cached catalogue:', error?.message || error);
        const offlineSnap: SoundCatalogueSnapshot = {
          ...cached,
          isOffline: true,
          fromCache: true,
          errorMessage: 'Offline mode: showing saved playlist info. Connect to the internet to play audio.',
        };
        this.emit(offlineSnap);
        return offlineSnap;
      } finally {
        this.inflightPromise = null;
      }
    })();

    return this.inflightPromise;
  }
}

export const soundHealingService = new SoundHealingService();

/**
 * Lightweight zero-dependency reachability check before initiating remote audio playback.
 * Fails fast with timeout so offline users see an immediate network error instead of infinite loading.
 */
export async function checkAudioStreamReachable(
  audioUrl: string | undefined,
  timeoutMs = 5000
): Promise<{ reachable: boolean; reason?: string }> {
  if (!isValidRemoteAudioUrl(audioUrl)) {
    return { reachable: false, reason: 'This track audio is not currently available.' };
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const response = await fetch(audioUrl, {
      method: 'HEAD',
      signal: controller?.signal,
    });
    if (response.ok || response.status === 206 || response.status === 405) {
      return { reachable: true };
    }
    return { reachable: false, reason: 'Unable to load audio stream right now.' };
  } catch {
    return { reachable: false, reason: OFFLINE_PLAYBACK_ERROR_MESSAGE };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Helper to refresh cached Sound Healing metadata automatically when the app returns to foreground.
 */
export function attachSoundCatalogueAutoRefresh(
  onUpdate: (snapshot: SoundCatalogueSnapshot) => void
): () => void {
  const unsubscribe = soundHealingService.subscribe(onUpdate);
  let lastState: AppStateStatus = AppState.currentState;
  const sub = AppState.addEventListener('change', (nextState) => {
    if (lastState !== 'active' && nextState === 'active') {
      soundHealingService.refreshCatalogue({ force: true }).catch(() => {});
    }
    lastState = nextState;
  });

  return () => {
    unsubscribe();
    sub.remove();
  };
}
