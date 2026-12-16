import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  CheckCircle2,
  ChevronLeft,
  PauseCircle,
  Play,
  RotateCcw,
} from 'lucide-react-native';
import { useAuth } from '../../contexts/AuthContext';
import { fetchUserYogaSessions } from '../../services/yogaSessionService';
import { formatYogaDuration, type YogaPracticeSession } from '../../types/yoga';
import { theme } from '../../constants/theme';

function formatSessionDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export default function YogaSessionHistoryScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [sessions, setSessions] = useState<YogaPracticeSession[]>([]);
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(async () => {
    try {
      setLoading(true);
      const list = await fetchUserYogaSessions(user?.uid, 30);
      setSessions(list);
    } catch {
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const inProgressSessions = sessions.filter(
    (s) => s.status === 'paused' || s.status === 'in_progress'
  );
  const completedSessions = sessions.filter((s) => s.status === 'completed');

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
        >
          <ChevronLeft size={20} color="#FFFFFF" />
        </Pressable>
        <Text style={styles.headerTitle}>Practice History</Text>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 36, gap: 18 }}
      >
        {!user ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Sign In to Sync History</Text>
            <Text style={styles.emptySub}>
              Sign in with your Nirvaha account to save paused sessions and completed practices across devices.
            </Text>
          </View>
        ) : loading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator size="small" color={theme.colors.gold} />
          </View>
        ) : sessions.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No Practice Sessions Yet</Text>
            <Text style={styles.emptySub}>
              Complete or pause a guided practice set and your progress checkpoints will appear here.
            </Text>
          </View>
        ) : (
          <>
            {inProgressSessions.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Resume Interrupted Sessions</Text>
                {inProgressSessions.map((s) => (
                  <Pressable
                    key={s.id}
                    style={({ pressed }) => [styles.card, styles.pausedCard, pressed && styles.pressed]}
                    onPress={() =>
                      router.push({
                        pathname: '/yoga/sets/[id]/play',
                        params: { id: s.setId, sessionId: s.id },
                      } as any)
                    }
                  >
                    <PauseCircle size={20} color={theme.colors.gold} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{s.setName}</Text>
                      <Text style={styles.cardMeta}>
                        Pose {s.currentPoseIndex + 1} of {Math.max(1, s.totalPoses)} ·{' '}
                        {formatSessionDate(s.lastUpdatedAt)}
                      </Text>
                    </View>
                    <View style={styles.resumeBtn}>
                      <RotateCcw size={13} color="#FFFFFF" />
                      <Text style={styles.resumeBtnText}>Resume</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            )}

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Completed Practices ({completedSessions.length})</Text>
              {completedSessions.length === 0 ? (
                <Text style={styles.emptyInline}>No completed sessions recorded yet.</Text>
              ) : (
                completedSessions.map((s) => (
                  <Pressable
                    key={s.id}
                    style={({ pressed }) => [styles.card, pressed && styles.pressed]}
                    onPress={() =>
                      router.push({
                        pathname: '/yoga/sets/[id]',
                        params: { id: s.setId },
                      } as any)
                    }
                  >
                    <CheckCircle2 size={20} color={theme.colors.healingGreenLight} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{s.setName}</Text>
                      <Text style={styles.cardMeta}>
                        {s.completedStepIndices.length}/{Math.max(1, s.totalPoses)} poses ·{' '}
                        {formatYogaDuration(s.elapsedActiveSeconds)} active ·{' '}
                        {formatSessionDate(s.completedAt || s.lastUpdatedAt)}
                      </Text>
                    </View>
                    <Play size={14} color={theme.colors.gold} />
                  </Pressable>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#121C16',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: theme.typography.display,
    fontSize: 19,
    color: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  loaderBox: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyBox: {
    padding: 28,
    borderRadius: 18,
    backgroundColor: '#121C16',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: theme.typography.display,
    fontSize: 17,
    color: '#FFFFFF',
  },
  emptySub: {
    fontFamily: theme.typography.body,
    fontSize: 13,
    color: 'rgba(255,255,255,0.65)',
    textAlign: 'center',
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontFamily: theme.typography.display,
    fontSize: 16,
    color: '#FFFFFF',
  },
  emptyInline: {
    fontFamily: theme.typography.body,
    fontSize: 13,
    color: 'rgba(255,255,255,0.55)',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#121C16',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.16)',
  },
  pausedCard: {
    borderColor: 'rgba(212, 175, 55, 0.35)',
    backgroundColor: '#16281E',
  },
  cardTitle: {
    fontFamily: theme.typography.display,
    fontSize: 15,
    color: '#FFFFFF',
  },
  cardMeta: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.62)',
    marginTop: 2,
  },
  resumeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.healingGreen,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  resumeBtnText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.82,
  },
});
