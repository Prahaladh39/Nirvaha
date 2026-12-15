import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, where, limit } from 'firebase/firestore';
import { db } from '../config/firebase';
import { useAuth } from '../contexts/AuthContext';

export interface MoodEntry {
  id: string;
  mood: string;
  timestamp: string; // ISO string
}

export function useMoodLog() {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const [moodLog, setMoodLog] = useState<MoodEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!uid) {
      setMoodLog([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    // Get date for 7 days ago to only pull recent logs
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    const q = query(
      collection(db, `users/${uid}/moodLogs`),
      where("timestamp", ">=", sevenDaysAgo.toISOString()),
      orderBy("timestamp", "asc"),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const logs: MoodEntry[] = [];
        snapshot.forEach((doc) => {
          logs.push({ id: doc.id, ...doc.data() } as MoodEntry);
        });
        setMoodLog(logs);
        setLoading(false);
      },
      (error) => {
        console.warn('useMoodLog snapshot error:', error);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [uid]);

  return { moodLog, loading };
}
