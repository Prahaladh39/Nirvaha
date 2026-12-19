import { EventDocument, getComputedEventStatus } from '../../types/events';
import {
  CatalogExperience,
  LocalArtworkKey,
  MoodBucket,
  RecommendationArtworkRef,
  RecommendationCategory,
} from '../../types/recommendations';

export interface CollectionSourceItem {
  id: string;
  title: string;
  description: string;
  moodTag: string;
  icon: string;
  duration: string;
  category: string;
  coverImage?: string;
}

export interface SoundSourceTrack {
  id: string;
  title: string;
  description: string;
  moodTag: string;
  icon: string;
  duration: string;
  category?: string;
  coverImage?: string;
}

export interface CatalogBuildInput {
  collectionItemsByCategory: Record<string, CollectionSourceItem[]>;
  soundTracksByCategory: Record<string, SoundSourceTrack[]>;
  events?: EventDocument[];
  now?: Date;
}

export const CATEGORY_LABELS: Record<RecommendationCategory, string> = {
  breathing: 'Breathing',
  meditation: 'Meditation',
  sound: 'Sound Healing',
  yoga: 'Yoga Practice',
  journaling: 'Journaling',
  wisdom: 'Wisdom',
  event: 'Gathering',
};

const VALID_COLLECTION_CATEGORIES = new Set([
  'yogasutras',
  'gita',
  'reset',
  'lifestyle',
  'innerhealing',
]);

const VALID_SOUND_CATEGORIES = new Set([
  'chittodvega',
  'vishada',
  'anavasthitatva',
  'ati_jagaran',
  'krodha_prakopa',
  'samskara_udbodhana',
  'indriya_pratighata',
]);

export function parseDurationMinutes(duration?: string): number {
  if (!duration) return 3;
  const trimmed = duration.trim().toLowerCase();
  const minMatch = trimmed.match(/(\d+)\s*min/);
  if (minMatch) {
    return Math.max(1, Number(minMatch[1]));
  }
  const parts = trimmed.split(':').map((p) => Number(p));
  if (parts.length === 2 && !parts.some(Number.isNaN)) {
    const totalSeconds = parts[0] * 60 + parts[1];
    return Math.max(1, Math.round(totalSeconds / 60));
  }
  return 3;
}

export function formatDurationLabel(duration?: string, fallbackMinutes?: number): string {
  if (duration && /min/i.test(duration)) {
    return duration.trim();
  }
  const mins = duration ? parseDurationMinutes(duration) : fallbackMinutes ?? 3;
  return `${mins} min`;
}

/**
 * Core non-binary experiences that map to guaranteed existing Expo Router destinations.
 */
export const CORE_PRACTICE_EXPERIENCES: CatalogExperience[] = [
  {
    id: 'core:breathe-box-2min',
    title: '2-Min Box Breathing',
    description: 'Slow 4-4-4-4 guided breathing to settle your nervous system.',
    category: 'breathing',
    categoryLabel: CATEGORY_LABELS.breathing,
    durationLabel: '2 min',
    durationMinutes: 2,
    moodTags: ['stress', 'anxious', 'overwhelmed', 'calm', 'reset', 'beginner', 'tired'],
    targetMoodBuckets: ['stress_anxiety', 'tired_low_energy', 'calm_balanced', 'neutral_unknown'],
    beginnerFriendly: true,
    route: { pathname: '/breathe' },
    artwork: { type: 'local', key: 'mood-calm' },
    fallbackIcon: '🌬️',
    accentColor: '#328C8C',
    sourceType: 'core_practice',
    isAvailable: true,
  },
  {
    id: 'core:journal-gentle-release',
    title: 'Gentle Thought Release',
    description: 'A quiet reflection prompt to put heavy feelings into words without judgment.',
    category: 'journaling',
    categoryLabel: CATEGORY_LABELS.journaling,
    durationLabel: '5 min',
    durationMinutes: 5,
    moodTags: ['sad', 'low', 'lonely', 'hurt', 'stressed', 'reflection', 'gentle'],
    targetMoodBuckets: ['sad_low', 'stress_anxiety'],
    beginnerFriendly: true,
    route: {
      pathname: '/(tabs)/journal',
      params: {
        action: 'new',
        mood: 'Sad',
        prompt: 'What feels heaviest right now, and what is one gentle thing you need today?',
      },
    },
    artwork: { type: 'local', key: 'mood-reflection' },
    fallbackIcon: '✍️',
    accentColor: '#B8894A',
    sourceType: 'core_practice',
    isAvailable: true,
  },
  {
    id: 'core:journal-gratitude-pause',
    title: 'Gratitude Reflection',
    description: 'Capture three grounded moments of warmth, joy, or appreciation from today.',
    category: 'journaling',
    categoryLabel: CATEGORY_LABELS.journaling,
    durationLabel: '3 min',
    durationMinutes: 3,
    moodTags: ['happy', 'bliss', 'gratitude', 'joyful', 'positive', 'beginner'],
    targetMoodBuckets: ['happy_grateful', 'calm_balanced', 'neutral_unknown'],
    beginnerFriendly: true,
    route: {
      pathname: '/(tabs)/journal',
      params: {
        action: 'new',
        mood: 'Grateful',
        prompt: 'Note three small moments from today that brought warmth or gratitude.',
      },
    },
    artwork: { type: 'local', key: 'mood-gratitude' },
    fallbackIcon: '🙏',
    accentColor: '#D4AF37',
    sourceType: 'core_practice',
    isAvailable: true,
  },
  {
    id: 'core:journal-clarity-checkin',
    title: 'Clarity & Intention Note',
    description: 'Organize swirling thoughts into one clear intention for your next step.',
    category: 'journaling',
    categoryLabel: CATEGORY_LABELS.journaling,
    durationLabel: '4 min',
    durationMinutes: 4,
    moodTags: ['clarity', 'focus', 'anxious', 'balance', 'beginner'],
    targetMoodBuckets: ['focused_clarity', 'stress_anxiety', 'neutral_unknown'],
    beginnerFriendly: true,
    route: {
      pathname: '/(tabs)/journal',
      params: {
        action: 'new',
        mood: 'Focused',
        prompt: 'What matters most to your peace and clarity right now?',
      },
    },
    artwork: { type: 'local', key: 'mood-clarity' },
    fallbackIcon: '📝',
    accentColor: '#2D5A4C',
    sourceType: 'core_practice',
    isAvailable: true,
  },
  {
    id: 'core:wisdom-temple-balance',
    title: 'Temple of Balance',
    description: 'A mindful 5-minute reflection grid exploring harmony across rest, work, and growth.',
    category: 'wisdom',
    categoryLabel: CATEGORY_LABELS.wisdom,
    durationLabel: '5 min',
    durationMinutes: 5,
    moodTags: ['balance', 'tired', 'energy', 'focus', 'beginner', 'gentle'],
    targetMoodBuckets: ['calm_balanced', 'tired_low_energy', 'focused_clarity', 'neutral_unknown'],
    beginnerFriendly: true,
    route: { pathname: '/temple-of-balance' },
    artwork: { type: 'local', key: 'mood-balance' },
    fallbackIcon: '⚖️',
    accentColor: '#8B5CF6',
    sourceType: 'core_practice',
    isAvailable: true,
  },
  {
    id: 'core:wisdom-ancient-character',
    title: 'Discover Your Archetype',
    description: 'Reflect on your inner strengths through timeless character stories.',
    category: 'wisdom',
    categoryLabel: CATEGORY_LABELS.wisdom,
    durationLabel: '4 min',
    durationMinutes: 4,
    moodTags: ['wisdom', 'purpose', 'happy', 'bliss', 'reflection', 'beginner'],
    targetMoodBuckets: ['happy_grateful', 'sad_low', 'neutral_unknown'],
    beginnerFriendly: true,
    route: { pathname: '/ancient-character-quiz' },
    artwork: { type: 'local', key: 'mood-bliss' },
    fallbackIcon: '🧭',
    accentColor: '#D4AF37',
    sourceType: 'core_practice',
    isAvailable: true,
  },
  {
    id: 'core:wisdom-ancient-places',
    title: 'Sacred Heritage Walk',
    description: 'Unwind with contemplative stories of peaceful historic sites across India.',
    category: 'wisdom',
    categoryLabel: CATEGORY_LABELS.wisdom,
    durationLabel: '5 min',
    durationMinutes: 5,
    moodTags: ['calm', 'wisdom', 'sad', 'reflection', 'gentle'],
    targetMoodBuckets: ['sad_low', 'calm_balanced'],
    beginnerFriendly: true,
    route: { pathname: '/ancient-places' },
    artwork: { type: 'local', key: 'ancient-music' },
    fallbackIcon: '🏛️',
    accentColor: '#C84B1E',
    sourceType: 'core_practice',
    isAvailable: true,
  },
];

function classifyCollectionCategory(
  categoryId: string,
  item: CollectionSourceItem
): {
  category: RecommendationCategory;
  targetMoodBuckets: MoodBucket[];
  moodTags: string[];
  beginnerFriendly: boolean;
  accentColor: string;
} {
  const tagLower = item.moodTag.toLowerCase();
  const titleLower = item.title.toLowerCase();
  const descLower = item.description.toLowerCase();

  if (categoryId === 'yogasutras') {
    const gentleRest =
      titleLower.includes('stillness') ||
      titleLower.includes('mind waves') ||
      titleLower.includes('freedom');
    return {
      category: 'yoga',
      targetMoodBuckets: gentleRest
        ? ['tired_low_energy', 'calm_balanced', 'happy_grateful', 'neutral_unknown']
        : ['calm_balanced', 'focused_clarity', 'happy_grateful', 'neutral_unknown'],
      moodTags: ['yoga', 'mindful', 'sutras', tagLower, gentleRest ? 'gentle' : 'discipline'],
      beginnerFriendly: item.id === 'ys-1' || item.id === 'ys-3' || item.id === 'ys-6',
      accentColor: '#2D5A4C',
    };
  }

  if (categoryId === 'lifestyle') {
    const isSleepOrRest =
      titleLower.includes('sleep') ||
      titleLower.includes('balance') ||
      tagLower.includes('rest');
    return {
      category: isSleepOrRest ? 'yoga' : 'wisdom',
      targetMoodBuckets: isSleepOrRest
        ? ['tired_low_energy', 'stress_anxiety', 'calm_balanced']
        : ['happy_grateful', 'focused_clarity', 'calm_balanced', 'neutral_unknown'],
      moodTags: ['yoga', 'lifestyle', 'balance', tagLower, isSleepOrRest ? 'rest' : 'energy'],
      beginnerFriendly: item.id === 'l-1' || item.id === 'l-4' || item.id === 'l-2',
      accentColor: '#2D5A4C',
    };
  }

  if (categoryId === 'reset') {
    return {
      category: 'meditation',
      targetMoodBuckets: ['stress_anxiety', 'focused_clarity', 'tired_low_energy', 'neutral_unknown'],
      moodTags: ['meditation', 'reset', 'calm', 'stress', 'anxious', tagLower],
      beginnerFriendly: item.id === 'r-1' || item.id === 'r-3' || item.id === 'r-5',
      accentColor: '#328C8C',
    };
  }

  if (categoryId === 'innerhealing') {
    const isAnxiety = titleLower.includes('anxiety') || titleLower.includes('fear');
    const isSad =
      titleLower.includes('heartbreak') ||
      titleLower.includes('loneliness') ||
      titleLower.includes('self-worth') ||
      titleLower.includes('comparison');
    const buckets: MoodBucket[] = [];
    if (isAnxiety) buckets.push('stress_anxiety');
    if (isSad) buckets.push('sad_low');
    if (buckets.length === 0) buckets.push('sad_low', 'calm_balanced');

    return {
      category: 'wisdom',
      targetMoodBuckets: buckets,
      moodTags: ['wisdom', 'reflection', 'gentle', tagLower, ...(isAnxiety ? ['stress', 'anxious'] : ['sad', 'low'])],
      beginnerFriendly: item.id === 'ih-1' || item.id === 'ih-7' || item.id === 'ih-9',
      accentColor: '#A67C3B',
    };
  }

  // Modern Gita
  const isMeditationChapter = titleLower.includes('meditation') || tagLower.includes('focus');
  const isYogaChapter = titleLower.includes('yoga') || descLower.includes('action');
  return {
    category: isMeditationChapter ? 'meditation' : isYogaChapter ? 'yoga' : 'wisdom',
    targetMoodBuckets: isMeditationChapter
      ? ['focused_clarity', 'stress_anxiety', 'calm_balanced']
      : ['happy_grateful', 'sad_low', 'calm_balanced'],
    moodTags: ['wisdom', 'gita', tagLower, isMeditationChapter ? 'meditation' : 'guidance'],
    beginnerFriendly: item.id === 'g-2' || item.id === 'g-5' || item.id === 'g-6',
    accentColor: '#B8894A',
  };
}

function classifySoundTrack(
  categoryId: string,
  track: SoundSourceTrack
): {
  category: RecommendationCategory;
  targetMoodBuckets: MoodBucket[];
  moodTags: string[];
  artwork: RecommendationArtworkRef;
  accentColor: string;
} {
  const tagLower = (track.moodTag || '').toLowerCase();

  switch (categoryId) {
    case 'chittodvega':
      return {
        category: 'sound',
        targetMoodBuckets: ['stress_anxiety', 'calm_balanced', 'neutral_unknown'],
        moodTags: ['sound', 'calm', 'stillness', 'stress', 'anxious', tagLower],
        artwork: { type: 'local', key: 'nature-therapy' },
        accentColor: '#1E4D43',
      };
    case 'vishada':
      return {
        category: 'sound',
        targetMoodBuckets: ['sad_low', 'tired_low_energy', 'happy_grateful'],
        moodTags: ['sound', 'gentle', 'renewal', 'sad', 'low', tagLower],
        artwork: { type: 'local', key: 'ancient-music' },
        accentColor: '#7A562E',
      };
    case 'anavasthitatva':
      return {
        category: 'sound',
        targetMoodBuckets: ['stress_anxiety', 'focused_clarity', 'calm_balanced'],
        moodTags: ['sound', 'grounding', 'stability', 'focus', tagLower],
        artwork: { type: 'local', key: 'ancient-music' },
        accentColor: '#3E5330',
      };
    case 'ati_jagaran':
      return {
        category: 'sound',
        targetMoodBuckets: ['tired_low_energy', 'stress_anxiety', 'calm_balanced'],
        moodTags: ['sound', 'rest', 'sleep', 'tired', 'evening', tagLower],
        artwork: { type: 'local', key: 'healing-vibes' },
        accentColor: '#2B3A63',
      };
    case 'krodha_prakopa':
      return {
        category: 'sound',
        targetMoodBuckets: ['stress_anxiety', 'calm_balanced'],
        moodTags: ['sound', 'cooling', 'release', 'calm', 'stress', tagLower],
        artwork: { type: 'local', key: 'nature-therapy' },
        accentColor: '#1C5659',
      };
    case 'samskara_udbodhana':
      return {
        category: 'sound',
        targetMoodBuckets: ['sad_low', 'calm_balanced', 'neutral_unknown'],
        moodTags: ['sound', 'comfort', 'gentle', 'sad', 'reflection', tagLower],
        artwork: { type: 'local', key: 'healing-vibes' },
        accentColor: '#5A3A54',
      };
    case 'indriya_pratighata':
    default:
      return {
        category: 'meditation',
        targetMoodBuckets: ['focused_clarity', 'stress_anxiety', 'calm_balanced', 'neutral_unknown'],
        moodTags: ['meditation', 'sound', 'clarity', 'focus', 'minimal', tagLower],
        artwork: { type: 'local', key: 'healing-vibes' },
        accentColor: '#326F8C',
      };
  }
}

function mapEventToExperience(event: EventDocument, now: Date): CatalogExperience | null {
  if (!event?.id || !event?.title) return null;

  const computedStatus = getComputedEventStatus(event);
  if (computedStatus !== 'published' && computedStatus !== 'featured') {
    return null;
  }

  // Exclude events that already started well in the past
  if (event.schedule?.startDate) {
    const startMs = new Date(event.schedule.startDate).getTime();
    if (!Number.isNaN(startMs) && startMs < now.getTime() - 60 * 60 * 1000) {
      return null;
    }
  }

  // If paid booking isn't active yet, do not surface as an immediate Start Now event recommendation
  if (
    event.listingType === 'paid_booking' &&
    !(event.paymentConfig?.enabled && event.paymentConfig?.providerStatus === 'active')
  ) {
    return null;
  }

  const eventCategory = event.category;
  const targetMoodBuckets: MoodBucket[] = [];
  if (eventCategory === 'yoga') {
    targetMoodBuckets.push('happy_grateful', 'calm_balanced', 'tired_low_energy', 'focused_clarity');
  } else if (eventCategory === 'sound_healing' || eventCategory === 'meditation') {
    targetMoodBuckets.push('stress_anxiety', 'tired_low_energy', 'calm_balanced');
  } else if (eventCategory === 'community_experiences' || eventCategory === 'retreats') {
    targetMoodBuckets.push('sad_low', 'happy_grateful', 'calm_balanced');
  } else {
    targetMoodBuckets.push('calm_balanced', 'focused_clarity', 'neutral_unknown');
  }

  const durationMinutes = event.schedule?.durationMinutes || 60;
  const localArtworkFallback: LocalArtworkKey =
    eventCategory === 'sound_healing'
      ? 'healing-vibes'
      : eventCategory === 'yoga'
      ? 'mood-balance'
      : 'collection-bg';

  return {
    id: `event:${event.id}`,
    title: event.title,
    description:
      event.shortDescription ||
      'Live guided gathering with the Nirvaha community.',
    category: eventCategory === 'yoga' ? 'yoga' : 'event',
    categoryLabel:
      eventCategory === 'yoga' ? 'Yoga Gathering' : CATEGORY_LABELS.event,
    durationLabel: `${durationMinutes} min`,
    durationMinutes,
    moodTags: [
      eventCategory,
      ...(event.tags || []).map((t) => t.toLowerCase()),
      'gathering',
    ],
    targetMoodBuckets,
    beginnerFriendly: event.listingType === 'free_booking',
    route: { pathname: `/events/${event.id}` },
    artwork: event.media?.coverImageUrl
      ? { type: 'uri', uri: event.media.coverImageUrl }
      : { type: 'local', key: localArtworkFallback },
    fallbackIcon: eventCategory === 'yoga' ? '🧘' : '✨',
    accentColor: '#D4AF37',
    sourceType: 'event',
    isAvailable: true,
    eventStartDate: event.schedule?.startDate,
    isFeatured: Boolean(event.isFeatured || computedStatus === 'featured'),
  };
}

/**
 * Checks whether a CatalogExperience points to a valid, available in-app destination.
 */
export function isExperienceAvailable(exp: CatalogExperience): boolean {
  if (!exp || !exp.isAvailable || !exp.id || !exp.title || !exp.route?.pathname) {
    return false;
  }

  const pathname = exp.route.pathname;

  // Explicitly block placeholder / coming-soon / disabled destinations
  if (
    pathname.includes('coming-soon') ||
    pathname.includes('wisdom-selfie') ||
    pathname.includes('sound-healing/journey') ||
    pathname.includes('/collection/category/')
  ) {
    return false;
  }

  if (exp.sourceType === 'collection') {
    const match = pathname.match(/^\/collection\/([^/]+)\/([^/]+)$/);
    return Boolean(match && VALID_COLLECTION_CATEGORIES.has(match[1]) && match[2]);
  }

  if (exp.sourceType === 'sound') {
    const match = pathname.match(/^\/sound-healing\/category\/([^/]+)$/);
    return Boolean(match && VALID_SOUND_CATEGORIES.has(match[1]));
  }

  if (exp.sourceType === 'event') {
    return /^\/events\/[^/]+$/.test(pathname);
  }

  return true;
}

/**
 * Builds the complete, validated catalog of available experiences from Nirvaha's real data sources.
 */
export function buildRecommendationCatalog(input: CatalogBuildInput): CatalogExperience[] {
  const now = input.now ?? new Date();
  const catalog: CatalogExperience[] = [...CORE_PRACTICE_EXPERIENCES];

  // 1. Sound Healing tracks
  for (const [catId, tracks] of Object.entries(input.soundTracksByCategory || {})) {
    if (!VALID_SOUND_CATEGORIES.has(catId)) continue;
    for (const track of tracks) {
      const meta = classifySoundTrack(catId, track);
      const exp: CatalogExperience = {
        id: `sound:${track.id}`,
        title: track.title,
        description: track.description,
        category: meta.category,
        categoryLabel: CATEGORY_LABELS[meta.category],
        durationLabel: formatDurationLabel(track.duration),
        durationMinutes: parseDurationMinutes(track.duration),
        moodTags: meta.moodTags,
        targetMoodBuckets: meta.targetMoodBuckets,
        beginnerFriendly:
          track.id === 'natures-eye-meditation' ||
          track.id === '30-sec-binaural-drift' ||
          track.id === 'ocean-waves' ||
          track.id === 'healing-waters-flute',
        route: {
          pathname: `/sound-healing/category/${catId}`,
          params: { trackId: track.id },
        },
        artwork: track.coverImage ? { type: 'uri', uri: track.coverImage } : meta.artwork,
        fallbackIcon: track.icon || '🎵',
        accentColor: meta.accentColor,
        sourceType: 'sound',
        isAvailable: true,
      };
      if (isExperienceAvailable(exp)) catalog.push(exp);
    }
  }

  // 2. Collection Wisdom, Yoga Sutras, Modern Reset, Lifestyle OS & Gita items
  for (const [catId, items] of Object.entries(input.collectionItemsByCategory || {})) {
    if (!VALID_COLLECTION_CATEGORIES.has(catId)) continue;
    for (const item of items) {
      const meta = classifyCollectionCategory(catId, item);
      const exp: CatalogExperience = {
        id: `collection:${catId}:${item.id}`,
        title: item.title,
        description: item.description,
        category: meta.category,
        categoryLabel: CATEGORY_LABELS[meta.category],
        durationLabel: formatDurationLabel(item.duration),
        durationMinutes: parseDurationMinutes(item.duration),
        moodTags: meta.moodTags,
        targetMoodBuckets: meta.targetMoodBuckets,
        beginnerFriendly: meta.beginnerFriendly,
        route: { pathname: `/collection/${catId}/${item.id}` },
        artwork: item.coverImage
          ? { type: 'uri', uri: item.coverImage }
          : { type: 'local', key: 'collection-bg' },
        fallbackIcon: item.icon || '🪷',
        accentColor: meta.accentColor,
        sourceType: 'collection',
        isAvailable: true,
      };
      if (isExperienceAvailable(exp)) catalog.push(exp);
    }
  }

  // 3. Live Events (strictly verified available)
  for (const evt of input.events || []) {
    const exp = mapEventToExperience(evt, now);
    if (exp && isExperienceAvailable(exp)) {
      catalog.push(exp);
    }
  }

  return catalog;
}
