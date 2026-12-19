import { SoundArtworkKey, SoundPlaylistId, SoundPlaylistMetadata, SoundTrackRecord } from '../types/soundHealing';

/**
 * Runtime SoundTrack shape consumed by Sound Healing screens & SoundPlayer.
 * Audio is always streamed remotely from Firebase Storage (`audioUrl`);
 * no bundled Sound Healing MP3 assets are referenced here.
 */
export interface SoundTrack {
  id: string;
  title: string;
  description: string;
  moodTag: string;
  icon: string;
  duration: string;
  durationSeconds?: number;
  category?: SoundPlaylistId | string;
  playlistId?: SoundPlaylistId;
  audioUrl?: string;
  storagePath?: string;
  format?: string;
  fileSizeBytes?: number;
  trackOrder?: number;
  loop?: boolean;
  coverImage?: string;
  artist?: string;
  sourceUrl?: string;
  licenseType?: string;
  attribution?: string;
  publicationStatus?: 'published' | 'draft' | 'archived';
}

export interface SoundCategory {
  id: SoundPlaylistId;
  title: string;
  sanskritTitle: string;
  subtitle: string;
  description: string;
  themeNote: string;
  moodTag: string;
  icon: string;
  trackCount: number;
  colors: [string, string];
  artworkKey: SoundArtworkKey;
  coverImage?: number;
  coverImageUrl?: string | null;
}

export interface SoundRecommendation {
  id: string;
  label: string;
  mood: string;
  duration: string;
  icon: string;
}

export interface WellnessPackage {
  id: string;
  title: string;
  purpose: string;
  duration: string;
  trackCount: number;
  icon: string;
  colors: [string, string];
  coverImage?: string;
}

export interface JourneySession extends SoundTrack {
  day: number;
}

/**
 * Preserved artwork PNG references already used across Nirvaha Home & Sound Healing.
 * No bundled audio files are referenced here.
 */
export const SOUND_ARTWORK_ASSETS: Record<SoundArtworkKey, number> = {
  'healing-vibes': require('../assets/images/sound-healing/healing-vibes.png'),
  'ancient-music': require('../assets/images/sound-healing/ancient-music.png'),
  'nature-therapy': require('../assets/images/sound-healing/nature-therapy.png'),
};

export const VALID_SOUND_PLAYLIST_IDS: SoundPlaylistId[] = [
  'chittodvega',
  'vishada',
  'anavasthitatva',
  'ati_jagaran',
  'krodha_prakopa',
  'samskara_udbodhana',
  'indriya_pratighata',
];

/**
 * Canonical seven Sound Healing playlists with neutral, non-medical relaxation copy.
 * These metadata entries ensure all seven playlist names, subtitles, and descriptions
 * remain visible offline even before the first Firestore sync.
 */
export const DEFAULT_SOUND_PLAYLISTS: SoundPlaylistMetadata[] = [
  {
    id: 'chittodvega',
    sanskritTitle: 'Chittodvega',
    subtitle: 'Calm & Stillness',
    description: 'Gentle ambient textures, soft rain, and flowing water curated for a calmer listening experience during busy moments.',
    themeNote: 'For restlessness, racing thoughts, and overstimulation',
    icon: '🌊',
    colors: ['#183A33', '#0D1E1A'],
    artworkKey: 'nature-therapy',
    coverImageUrl: null,
    order: 1,
    trackIds: [],
    publicationStatus: 'published',
  },
  {
    id: 'vishada',
    sanskritTitle: 'Vishada',
    subtitle: 'Warmth & Renewal',
    description: 'Warm acoustic melodies, gentle flute, and morning sounds designed for quiet reflection and gentle renewal.',
    themeNote: 'For emotional heaviness and low-energy periods',
    icon: '🌅',
    colors: ['#4A3520', '#1E150C'],
    artworkKey: 'ancient-music',
    coverImageUrl: null,
    order: 2,
    trackIds: [],
    publicationStatus: 'published',
  },
  {
    id: 'anavasthitatva',
    sanskritTitle: 'Anavasthitatva',
    subtitle: 'Grounding & Stability',
    description: 'Earthy percussion, deep ambient drones, and steady rhythms intended to support a grounded, present mood.',
    themeNote: 'For feeling distracted, disconnected, or unsettled',
    icon: '🌿',
    colors: ['#2E3B25', '#151B11'],
    artworkKey: 'ancient-music',
    coverImageUrl: null,
    order: 3,
    trackIds: [],
    publicationStatus: 'published',
  },
  {
    id: 'ati_jagaran',
    sanskritTitle: 'Ati-Jagaran',
    subtitle: 'Deep Rest',
    description: 'Soft ocean waves, brown noise, and gentle nighttime ambience curated for winding down and evening relaxation.',
    themeNote: 'For evening wind-down and nighttime relaxation',
    icon: '🌙',
    colors: ['#1A233A', '#0C101C'],
    artworkKey: 'healing-vibes',
    coverImageUrl: null,
    order: 4,
    trackIds: [],
    publicationStatus: 'published',
  },
  {
    id: 'krodha_prakopa',
    sanskritTitle: 'Krodha Prakopa',
    subtitle: 'Cooling & Release',
    description: 'Soft streams, acoustic santoor, and gentle cooling soundscapes designed for slowing down and releasing tension.',
    themeNote: 'For frustration, irritability, and intense moments',
    icon: '🍃',
    colors: ['#1C3B3D', '#0D1C1E'],
    artworkKey: 'nature-therapy',
    coverImageUrl: null,
    order: 5,
    trackIds: [],
    publicationStatus: 'published',
  },
  {
    id: 'samskara_udbodhana',
    sanskritTitle: 'Samskara Udbodhana',
    subtitle: 'Comfort & Compassion',
    description: 'Soft singing bowls, warm ambient pads, and slow comforting instrumentals crafted for quiet moments of care.',
    themeNote: 'For emotional overwhelm and seeking gentle comfort',
    icon: '🪷',
    colors: ['#3F263A', '#1B1019'],
    artworkKey: 'healing-vibes',
    coverImageUrl: null,
    order: 6,
    trackIds: [],
    publicationStatus: 'published',
  },
  {
    id: 'indriya_pratighata',
    sanskritTitle: 'Indriya Pratighata',
    subtitle: 'Clarity & Focus',
    description: 'Spacious chimes, pink noise, and minimalist instrumentals intended to support mindfulness and clear focus.',
    themeNote: 'For sensory overload, mental fatigue, and quiet focus',
    icon: '🔔',
    colors: ['#263A42', '#101A1F'],
    artworkKey: 'healing-vibes',
    coverImageUrl: null,
    order: 7,
    trackIds: [],
    publicationStatus: 'published',
  },
];

export function formatTrackDuration(durationSeconds?: number): string {
  if (!durationSeconds || !Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    return '0:00';
  }
  const rounded = Math.round(durationSeconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function playlistMetadataToCategory(
  playlist: SoundPlaylistMetadata,
  trackCount: number
): SoundCategory {
  const artworkKey: SoundArtworkKey =
    playlist.artworkKey && SOUND_ARTWORK_ASSETS[playlist.artworkKey]
      ? playlist.artworkKey
      : 'healing-vibes';
  return {
    id: playlist.id,
    title: playlist.sanskritTitle,
    sanskritTitle: playlist.sanskritTitle,
    subtitle: playlist.subtitle,
    description: playlist.description,
    themeNote: playlist.themeNote,
    moodTag: playlist.subtitle,
    icon: playlist.icon,
    trackCount,
    colors: playlist.colors,
    artworkKey,
    coverImage: SOUND_ARTWORK_ASSETS[artworkKey],
    coverImageUrl: playlist.coverImageUrl ?? null,
  };
}

export function trackRecordToSoundTrack(record: SoundTrackRecord): SoundTrack {
  return {
    id: record.id,
    title: record.title,
    description: record.description,
    moodTag: record.moodTag,
    icon: record.icon || '🎵',
    duration: record.durationLabel || formatTrackDuration(record.durationSeconds),
    durationSeconds: record.durationSeconds,
    category: record.playlistId,
    playlistId: record.playlistId,
    audioUrl: record.audioUrl,
    storagePath: record.storagePath,
    format: record.format,
    fileSizeBytes: record.fileSizeBytes,
    trackOrder: record.trackOrder,
    loop: true,
    artist: record.artist,
    sourceUrl: record.sourceUrl,
    licenseType: record.licenseType,
    attribution: record.attribution,
    publicationStatus: record.publicationStatus,
  };
}

/**
 * Default synchronous exports (metadata only, zero bundled MP3 references).
 * Live track lists are loaded dynamically from Firestore and cached locally via soundHealingService.
 */
export const soundHealingCategories: SoundCategory[] = DEFAULT_SOUND_PLAYLISTS.map((p) =>
  playlistMetadataToCategory(p, p.trackIds.length)
);

export const categoryTracks: Record<string, SoundTrack[]> = Object.fromEntries(
  VALID_SOUND_PLAYLIST_IDS.map((id) => [id, []])
);

export const localSoundTracks: SoundTrack[] = [];

export const recommendations: SoundRecommendation[] = [
  { id: 'calm-reset', label: 'Calm Reset', mood: 'Calm & Stillness', duration: '5 min', icon: '🌊' },
  { id: 'deep-focus', label: 'Clear Focus', mood: 'Clarity & Focus', duration: '6 min', icon: '🔔' },
  { id: 'sleep-ease', label: 'Evening Rest', mood: 'Deep Rest', duration: '5 min', icon: '🌙' },
];

export const wellnessPackages: WellnessPackage[] = [];
export const journeySessions: Record<string, JourneySession[]> = {};
export const sampleTracks: SoundTrack[] = [];
