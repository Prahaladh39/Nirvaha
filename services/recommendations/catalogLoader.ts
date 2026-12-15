import { collectionItems } from '../../constants/collectionData';
import { categoryTracks } from '../../constants/soundHealingData';
import { fetchEvents } from '../eventsService';
import { EventDocument } from '../../types/events';
import { CatalogExperience } from '../../types/recommendations';
import { buildRecommendationCatalog } from './RecommendationCatalog';

/**
 * Loads the live Nirvaha catalog combining bundled audio/wisdom/practice items
 * with currently available published/featured events (gracefully handling offline failures).
 */
export async function loadAvailableCatalog(options?: {
  includeEvents?: boolean;
}): Promise<{ catalog: CatalogExperience[]; eventsLoaded: boolean }> {
  let events: EventDocument[] = [];
  let eventsLoaded = false;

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
    soundTracksByCategory: categoryTracks,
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
