import { db } from '../config/firebase';
import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import type {
  ResolvedYogaPracticeSet,
  ResolvedYogaSetPose,
  YogaDifficulty,
  YogaPose,
  YogaPoseCategory,
  YogaPracticeSet,
  YogaSetPoseItem,
} from '../types/yoga';
import { calculateYogaSetTotalDuration } from '../types/yoga';

const CACHE_TTL_MS = 3 * 60 * 1000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const poseCache = new Map<string, CacheEntry<YogaPose | null>>();
const setCache = new Map<string, CacheEntry<YogaPracticeSet | null>>();

function getCached<T>(cache: Map<string, CacheEntry<T>>, key: string): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return undefined;
  }
  return entry.value;
}

function setCached<T>(cache: Map<string, CacheEntry<T>>, key: string, value: T): void {
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

export function invalidateYogaCache(): void {
  poseCache.clear();
  setCache.clear();
}

function toIso(val: any): string {
  if (!val) return new Date(0).toISOString();
  if (typeof val === 'string') return val;
  if (typeof val?.toDate === 'function') return val.toDate().toISOString();
  if (typeof val?.seconds === 'number') return new Date(val.seconds * 1000).toISOString();
  return new Date(val).toISOString();
}

export function normalizeYogaPose(id: string, raw: any): YogaPose {
  return {
    id,
    englishName: String(raw?.englishName || ''),
    sanskritName: String(raw?.sanskritName || ''),
    slug: String(raw?.slug || ''),
    shortDescription: String(raw?.shortDescription || ''),
    detailedInstructions: String(raw?.detailedInstructions || ''),
    difficulty: raw?.difficulty || 'beginner',
    category: raw?.category || 'restorative',
    durationSeconds: Number(raw?.durationSeconds || 30),
    breathingInstructions: String(raw?.breathingInstructions || ''),
    safetyNotes: String(raw?.safetyNotes || ''),
    media: {
      imageUrl: String(raw?.media?.imageUrl || ''),
      storagePath: String(raw?.media?.storagePath || ''),
      mediaType: raw?.media?.mediaType === 'gif' ? 'gif' : 'image',
      mimeType: String(raw?.media?.mimeType || 'image/webp'),
      fileName: String(raw?.media?.fileName || ''),
      fileSizeBytes: Number(raw?.media?.fileSizeBytes || 0),
    },
    publicationStatus: raw?.publicationStatus || 'draft',
    createdBy: String(raw?.createdBy || ''),
    updatedBy: String(raw?.updatedBy || ''),
    createdAt: toIso(raw?.createdAt),
    updatedAt: toIso(raw?.updatedAt),
  };
}

export function normalizeYogaPracticeSet(id: string, raw: any): YogaPracticeSet {
  const poses: YogaSetPoseItem[] = Array.isArray(raw?.poses)
    ? raw.poses.map((item: any, idx: number) => ({
        poseId: String(item?.poseId || ''),
        order: Number.isFinite(Number(item?.order)) ? Number(item.order) : idx,
        durationSeconds: Math.max(5, Number(item?.durationSeconds || 30)),
        restSecondsAfter: Math.max(0, Number(item?.restSecondsAfter || 0)),
      }))
    : [];

  const prep = Math.max(0, Number(raw?.preparationCountdownSeconds ?? 10));
  const computedTotal = calculateYogaSetTotalDuration(poses, prep);

  return {
    id,
    name: String(raw?.name || ''),
    description: String(raw?.description || ''),
    purpose: String(raw?.purpose || ''),
    difficulty: raw?.difficulty || 'beginner',
    coverMedia: {
      imageUrl: String(raw?.coverMedia?.imageUrl || ''),
      storagePath: String(raw?.coverMedia?.storagePath || ''),
      mediaType: raw?.coverMedia?.mediaType === 'gif' ? 'gif' : 'image',
      mimeType: String(raw?.coverMedia?.mimeType || 'image/webp'),
      fileName: String(raw?.coverMedia?.fileName || ''),
      fileSizeBytes: Number(raw?.coverMedia?.fileSizeBytes || 0),
    },
    preparationCountdownSeconds: prep,
    defaultRestSeconds: Math.max(0, Number(raw?.defaultRestSeconds ?? 10)),
    preparationInstructions: String(raw?.preparationInstructions || ''),
    closingInstructions: String(raw?.closingInstructions || ''),
    poses,
    poseCount: poses.length,
    totalDurationSeconds: Number(raw?.totalDurationSeconds || computedTotal),
    publicationStatus: raw?.publicationStatus || 'draft',
    createdBy: String(raw?.createdBy || ''),
    updatedBy: String(raw?.updatedBy || ''),
    createdAt: toIso(raw?.createdAt),
    updatedAt: toIso(raw?.updatedAt),
  };
}

/**
 * Resolves a practice set against fetched pose records, strictly ensuring:
 * - Unpublished/archived/deleted poses are marked unavailable and NOT playable
 * - Sets with unavailable poses or empty pose lists cannot be started
 */
export function resolvePracticeSetWithPoses(
  set: YogaPracticeSet,
  poseMap: Record<string, YogaPose | null | undefined>
): ResolvedYogaPracticeSet {
  const sortedItems = [...(set.poses || [])].sort((a, b) => a.order - b.order);
  const unavailablePoseIds: string[] = [];

  const items: ResolvedYogaSetPose[] = sortedItems.map((item, idx) => {
    const pose = poseMap[item.poseId] || null;
    const available = Boolean(pose && pose.publicationStatus === 'published');
    if (!available) {
      unavailablePoseIds.push(item.poseId);
    }
    return {
      stepIndex: idx,
      poseId: item.poseId,
      durationSeconds: item.durationSeconds,
      restSecondsAfter: idx < sortedItems.length - 1 ? item.restSecondsAfter : 0,
      pose: available ? pose : null,
      available,
    };
  });

  const isPlayable =
    set.publicationStatus === 'published' &&
    items.length > 0 &&
    unavailablePoseIds.length === 0;

  return {
    set,
    items,
    unavailablePoseIds: Array.from(new Set(unavailablePoseIds)),
    isPlayable,
  };
}

/**
 * Fetches published Yoga Practice Sets with bounded limit so the app never
 * downloads the entire library unnecessarily.
 */
export async function fetchPublishedPracticeSets(options?: {
  limitCount?: number;
  difficulty?: YogaDifficulty | 'all';
  search?: string;
}): Promise<YogaPracticeSet[]> {
  const limitCount = Math.min(50, Math.max(1, options?.limitCount ?? 12));
  const setsQuery = query(
    collection(db, 'yoga_sets'),
    where('publicationStatus', '==', 'published'),
    limit(limitCount)
  );

  const snapshot = await getDocs(setsQuery);
  let results = snapshot.docs
    .map((d) => {
      const normalized = normalizeYogaPracticeSet(d.id, d.data());
      setCached(setCache, d.id, normalized);
      return normalized;
    })
    .filter((s) => s.publicationStatus === 'published' && s.poses.length > 0);

  if (options?.difficulty && options.difficulty !== 'all') {
    results = results.filter((s) => s.difficulty === options.difficulty);
  }

  const q = (options?.search || '').trim().toLowerCase();
  if (q) {
    results = results.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.purpose.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
    );
  }

  results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return results;
}

/**
 * Fetches published Individual Yoga Poses with bounded pagination limit.
 */
export async function fetchPublishedYogaPoses(options?: {
  limitCount?: number;
  category?: YogaPoseCategory | 'all';
  difficulty?: YogaDifficulty | 'all';
  search?: string;
}): Promise<YogaPose[]> {
  const limitCount = Math.min(50, Math.max(1, options?.limitCount ?? 16));
  const posesQuery = query(
    collection(db, 'yoga_poses'),
    where('publicationStatus', '==', 'published'),
    limit(limitCount)
  );

  const snapshot = await getDocs(posesQuery);
  let results = snapshot.docs
    .map((d) => {
      const normalized = normalizeYogaPose(d.id, d.data());
      setCached(poseCache, d.id, normalized);
      return normalized;
    })
    .filter((p) => p.publicationStatus === 'published');

  if (options?.category && options.category !== 'all') {
    results = results.filter((p) => p.category === options.category);
  }

  if (options?.difficulty && options.difficulty !== 'all') {
    results = results.filter((p) => p.difficulty === options.difficulty);
  }

  const q = (options?.search || '').trim().toLowerCase();
  if (q) {
    results = results.filter(
      (p) =>
        p.englishName.toLowerCase().includes(q) ||
        p.sanskritName.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q)
    );
  }

  results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return results;
}

/**
 * Fetches a single published pose by ID on demand. Returns null if unpublished or deleted.
 */
export async function fetchPublishedPoseById(
  poseId: string,
  options?: { forceRefresh?: boolean }
): Promise<YogaPose | null> {
  if (!poseId) return null;

  if (!options?.forceRefresh) {
    const cached = getCached(poseCache, poseId);
    if (cached !== undefined) {
      return cached && cached.publicationStatus === 'published' ? cached : null;
    }
  }

  const snap = await getDoc(doc(db, 'yoga_poses', poseId));
  if (!snap.exists()) {
    setCached(poseCache, poseId, null);
    return null;
  }

  const pose = normalizeYogaPose(snap.id, snap.data());
  if (pose.publicationStatus !== 'published') {
    setCached(poseCache, poseId, null);
    return null;
  }

  setCached(poseCache, poseId, pose);
  return pose;
}

/**
 * Fetches only the specific pose documents referenced by a set, using batched
 * `documentId() in [...]` queries (chunks of 10) plus local cache.
 */
async function fetchReferencedPoses(
  poseIds: string[],
  forceRefresh = false
): Promise<Record<string, YogaPose | null>> {
  const uniqueIds = Array.from(new Set(poseIds.filter(Boolean)));
  const poseMap: Record<string, YogaPose | null> = {};
  const missingIds: string[] = [];

  uniqueIds.forEach((id) => {
    if (!forceRefresh) {
      const cached = getCached(poseCache, id);
      if (cached !== undefined) {
        poseMap[id] = cached;
        return;
      }
    }
    missingIds.push(id);
  });

  // Fetch missing IDs in Firestore `in` batches of 10 (respects Firestore IN limit & security rule)
  for (let i = 0; i < missingIds.length; i += 10) {
    const chunk = missingIds.slice(i, i + 10);
    const batchQuery = query(
      collection(db, 'yoga_poses'),
      where(documentId(), 'in', chunk),
      where('publicationStatus', '==', 'published')
    );

    try {
      const snap = await getDocs(batchQuery);
      snap.docs.forEach((d) => {
        const pose = normalizeYogaPose(d.id, d.data());
        if (pose.publicationStatus === 'published') {
          poseMap[d.id] = pose;
          setCached(poseCache, d.id, pose);
        }
      });
    } catch {
      // Fallback per-doc lookup handles unpublished/missing docs safely without failing the batch
      await Promise.all(
        chunk.map(async (id) => {
          try {
            const p = await fetchPublishedPoseById(id, { forceRefresh: true });
            poseMap[id] = p;
          } catch {
            poseMap[id] = null;
          }
        })
      );
    }

    chunk.forEach((id) => {
      if (!(id in poseMap)) {
        poseMap[id] = null;
        setCached(poseCache, id, null);
      }
    });
  }

  return poseMap;
}

/**
 * Loads a published practice set and its referenced published poses cleanly.
 * Returns null if the set is missing, unpublished, or archived.
 */
export async function fetchResolvedPracticeSet(
  setId: string,
  options?: { forceRefresh?: boolean }
): Promise<ResolvedYogaPracticeSet | null> {
  if (!setId) return null;

  let practiceSet: YogaPracticeSet | null | undefined = !options?.forceRefresh
    ? getCached(setCache, setId)
    : undefined;

  if (practiceSet === undefined) {
    const snap = await getDoc(doc(db, 'yoga_sets', setId));
    if (!snap.exists()) {
      setCached(setCache, setId, null);
      return null;
    }
    const normalized = normalizeYogaPracticeSet(snap.id, snap.data());
    if (normalized.publicationStatus !== 'published') {
      setCached(setCache, setId, null);
      return null;
    }
    practiceSet = normalized;
    setCached(setCache, setId, practiceSet);
  }

  if (!practiceSet || practiceSet.publicationStatus !== 'published') {
    return null;
  }

  const poseIds = practiceSet.poses.map((p) => p.poseId);
  const poseMap = await fetchReferencedPoses(poseIds, Boolean(options?.forceRefresh));

  return resolvePracticeSetWithPoses(practiceSet, poseMap);
}
