import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth } from '../../config/firebase';
import { CURRENT_CONSENT_VERSION } from '../../constants/consentData';

const CONSENT_STORAGE_PREFIX = 'nirvaha_user_consent_record';

function getConsentKey(userId?: string): string {
  const uid = userId || auth?.currentUser?.uid || 'guest';
  return `${CONSENT_STORAGE_PREFIX}_${uid}`;
}

export interface ConsentRecord {
  userId?: string;
  acceptedTerms: boolean;
  acceptedPrivacy: boolean;
  acceptedVersion: string;
  acceptedTimestamp: string;
}

export const consentService = {
  /**
   * Checks if the active account has accepted the current version of the consent documents.
   */
  async hasAcceptedCurrentConsent(userId?: string): Promise<boolean> {
    try {
      const stored = await AsyncStorage.getItem(getConsentKey(userId));
      if (!stored) return false;

      const record: ConsentRecord = JSON.parse(stored);
      return (
        record.acceptedTerms === true &&
        record.acceptedPrivacy === true &&
        record.acceptedVersion === CURRENT_CONSENT_VERSION
      );
    } catch (error) {
      console.error('Error reading consent status from AsyncStorage:', error);
      return false;
    }
  },

  /**
   * Stores acceptance of the current consent documents for the active user account.
   */
  async saveConsent(userId?: string): Promise<void> {
    try {
      const uid = userId || auth?.currentUser?.uid || 'guest';
      const record: ConsentRecord = {
        userId: uid,
        acceptedTerms: true,
        acceptedPrivacy: true,
        acceptedVersion: CURRENT_CONSENT_VERSION,
        acceptedTimestamp: new Date().toISOString(),
      };
      await AsyncStorage.setItem(getConsentKey(uid), JSON.stringify(record));
    } catch (error) {
      console.error('Error saving consent status to AsyncStorage:', error);
      throw error;
    }
  },

  /**
   * Retrieves the current consent record for the user if it exists.
   */
  async getConsentRecord(userId?: string): Promise<ConsentRecord | null> {
    try {
      const stored = await AsyncStorage.getItem(getConsentKey(userId));
      if (!stored) return null;
      return JSON.parse(stored);
    } catch (error) {
      console.error('Error retrieving consent record:', error);
      return null;
    }
  },

  /**
   * Clears consent records for a specific account (e.g., consent withdrawal or deletion).
   */
  async clearConsentRecord(userId?: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(getConsentKey(userId));
    } catch (error) {
      console.error('Error clearing consent record:', error);
    }
  },
};
