export type SoundPlaylistId =
  | 'chittodvega'
  | 'vishada'
  | 'anavasthitatva'
  | 'ati_jagaran'
  | 'krodha_prakopa'
  | 'samskara_udbodhana'
  | 'indriya_pratighata';

export type SoundPublicationStatus = 'published' | 'draft' | 'archived';

export type SoundArtworkKey = 'healing-vibes' | 'ancient-music' | 'nature-therapy';

export interface SoundPlaylistMetadata {
  id: SoundPlaylistId;
  sanskritTitle: string;
  subtitle: string;
  description: string;
  themeNote: string;
  icon: string;
  colors: [string, string];
  artworkKey: SoundArtworkKey;
  coverImageUrl?: string | null;
  order: number;
  trackIds: string[];
  publicationStatus: SoundPublicationStatus;
  updatedAt?: string;
}

export interface SoundTrackRecord {
  id: string;
  title: string;
  artist: string;
  description: string;
  playlistId: SoundPlaylistId;
  storagePath: string;
  audioUrl: string;
  durationSeconds: number;
  durationLabel: string;
  format: string;
  fileSizeBytes: number;
  trackOrder: number;
  moodTag: string;
  icon: string;
  sourceUrl: string;
  licenseType: string;
  attribution: string;
  commercialRedistributionVerified: boolean;
  publicationStatus: SoundPublicationStatus;
  updatedAt?: string;
}

export interface SoundCatalogueCache {
  version: number;
  syncedAt: string;
  playlists: SoundPlaylistMetadata[];
  tracks: SoundTrackRecord[];
}
