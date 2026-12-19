import { collectionItems } from '../../constants/collectionData';
import { categoryTracks } from '../../constants/soundHealingData';
import { fetchEvents } from '../eventsService';
import { soundHealingService } from '../soundHealingService';
import { EventDocument } from '../../types/events';
import { CatalogExperience } from '../../types/recommendations';
import { buildRecommendationCatalog } from './RecommendationCatalog';

/**
 * Loads the live Nirvaha catalog combining bundled wisdom/practice items,
 * dynamically fetched (or cached) Sound Healing tracks, and published/featured events.
 */
export async function loadAvailableCatalog(options?: {
  includeEvents?: boolean;
}): Promise<{ catalog: CatalogExperience[]; eventsLoaded: boolean }> {
  let events: EventDocument[] = [];
  let eventsLoaded = false;
  let dynamicSoundTracks = categoryTracks;

  try {
    const soundSnap = await soundHealingService.loadCachedCatalogue();
    dynamicSoundTracks = soundSnap.tracksByPlaylist;
  } catch (error) {
    console.warn('[RecommendationCatalog] Could not load cached sound catalogue:', error);
  }

  if (options?.includeEvents !== false) {
    try {
      events = await fetchEvents({ status: 'published', limit: 12 });
      eventsLoaded = true;
    } catch (error) {
      console.warn('[RecommendationCatalog] Could not load remote events; continuing with local catalog:', error);
      events = [];
    }
  }

  const catalog = buildRecommendationCatalog({
    collectionItemsByCategory: collectionItems,
    soundTracksByCategory: dynamicSoundTracks,
    events,
  });

  return { catalog, eventsLoaded };
}

/**
 * Synchronous local-only catalog builder for immediate initial render or offline fallback.
 */
export function getOfflineCatalog(): CatalogExperience[] {
  return buildRecommendationCatalog({
    collectionItemsByCategory: collectionItems,
    soundTracksByCategory: categoryTracks,
    events: [],
  });
}
