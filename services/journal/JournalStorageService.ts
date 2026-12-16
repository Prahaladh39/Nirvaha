import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth } from '../../config/firebase';
import { JournalEntry } from '../../components/journal/JournalEditor';

const STORAGE_KEY_PREFIX = '@nirvaha_journals';

function getStorageKey(): string {
  const uid = auth?.currentUser?.uid || 'guest';
  return `${STORAGE_KEY_PREFIX}_${uid}`;
}

/**
 * Service handling raw read and write operations to the device's local storage (AsyncStorage),
 * isolated per authenticated user ID so account switching never exposes another user's journals.
 */
export class JournalStorageService {
  /**
   * Loads all saved journals for the active account from local storage.
   */
  static async loadJournals(): Promise<JournalEntry[]> {
    try {
      const data = await AsyncStorage.getItem(getStorageKey());
      return data ? JSON.parse(data) : [];
    } catch (e) {
      console.error('Failed to load journals from local storage:', e);
      return [];
    }
  }

  /**
   * Saves the list of journals for the active account to local storage.
   */
  static async saveJournals(journals: JournalEntry[]): Promise<void> {
    try {
      await AsyncStorage.setItem(getStorageKey(), JSON.stringify(journals));
    } catch (e) {
      console.error('Failed to save journals to local storage:', e);
      throw e;
    }
  }
}
