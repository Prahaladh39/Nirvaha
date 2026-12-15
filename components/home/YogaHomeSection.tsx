import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import {
  ChevronRight,
  Clock,
  Flower2,
  Play,
  RotateCcw,
} from 'lucide-react-native';
import { useAuth } from '../../contexts/AuthContext';
import { fetchPublishedPracticeSets } from '../../services/yogaService';
import { fetchActiveResumableSession } from '../../services/yogaSessionService';
import {
  YOGA_DIFFICULTY_LABELS,
  formatYogaDuration,
  type YogaPracticeSession,
  type YogaPracticeSet,
} from '../../types/yoga';
import { theme } from '../../constants/theme';

export default function YogaHomeSection() {
  const { user } = useAuth();
  const [sets, setSets] = useState<YogaPracticeSet[]>([]);
  const [resumableSession, setResumableSession] = useState<YogaPracticeSession | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(true);

  const loadYogaPreview = useCallback(async () => {
    try {
      setIsLoading(true);
      const [fetchedSets, activeSession] = await Promise.all([
        fetchPublishedPracticeSets({ limitCount: 4 }),
        fetchActiveResumableSession(user?.uid),
      ]);
      setSets(fetchedSets);
      setResumableSession(activeSession);
    } catch {
      setSets([]);
    } finally {
      setIsLoading(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    loadYogaPreview();
  }, [loadYogaPreview]);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Flower2 size={16} color={theme.colors.gold} style={styles.headerIcon} />
          <Text style={styles.sectionTitle} numberOfLines={1}>
            Guided Yoga Practices
          </Text>
        </View>

        <Pressable
          onPress={() => router.push('/yoga' as any)}
          style={({ pressed }) => [styles.seeAllButton, pressed && styles.pressed]}
          hitSlop={8}
        >
          <Text style={styles.seeAllText}>Explore All</Text>
          <ChevronRight size={13} color={theme.colors.gold} />
        </Pressable>
      </View>

      {resumableSession && (
        <Pressable
          style={({ pressed }) => [styles.resumeBanner, pressed && styles.pressed]}
          onPress={() =>
            router.push({
              pathname: '/yoga/sets/[id]/play',
              params: {
                id: resumableSession.setId,
                sessionId: resumableSession.id,
              },
            } as any)
          }
        >
          <View style={styles.resumeIcon}>
            <RotateCcw size={16} color={theme.colors.gold} />
          </View>
          <View style={styles.resumeTextCol}>
            <Text style={styles.resumeOverline}>CONTINUE PRACTICE</Text>
            <Text style={styles.resumeTitle} numberOfLines={1}>
              {resumableSession.setName}
            </Text>
            <Text style={styles.resumeSubtitle}>
              Pose {resumableSession.currentPoseIndex + 1} of{' '}
              {Math.max(1, resumableSession.totalPoses)}
            </Text>
          </View>
          <View style={styles.resumeButton}>
            <Play size={14} color="#FFFFFF" fill="#FFFFFF" />
          </View>
        </Pressable>
      )}

      {isLoading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="small" color={theme.colors.gold} />
        </View>
      ) : sets.length === 0 ? (
        <Pressable
          style={({ pressed }) => [styles.emptyCard, pressed && styles.pressed]}
          onPress={() => router.push('/yoga' as any)}
        >
          <View style={styles.emptyIconWrap}>
            <Flower2 size={20} color={theme.colors.gold} />
          </View>
          <View style={styles.emptyTextCol}>
            <Text style={styles.emptyTitle}>Open Yoga Studio</Text>
            <Text style={styles.emptySubtitle}>
              Browse guided postures & calming movement sets when online.
            </Text>
          </View>
          <ChevronRight size={16} color={theme.colors.gold} />
        </Pressable>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.railScroll}
        >
          {sets.map((set) => (
            <Pressable
              key={set.id}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
              onPress={() =>
                router.push({
                  pathname: '/yoga/sets/[id]',
                  params: { id: set.id },
                } as any)
              }
            >
              <View style={styles.mediaBox}>
                {set.coverMedia?.imageUrl ? (
                  <Image
                    source={{ uri: set.coverMedia.imageUrl }}
                    style={styles.coverImage}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    recyclingKey={set.id}
                  />
                ) : (
                  <View style={styles.fallbackCover}>
                    <Flower2 size={28} color={theme.colors.healingGreenLight} />
                  </View>
                )}
                <View style={styles.difficultyBadge}>
                  <Text style={styles.difficultyText}>
                    {YOGA_DIFFICULTY_LABELS[set.difficulty]}
                  </Text>
                </View>
              </View>

              <View style={styles.cardBody}>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {set.name}
                </Text>
                <Text style={styles.cardPurpose} numberOfLines={2}>
                  {set.purpose}
                </Text>
                <View style={styles.metaRow}>
                  <View style={styles.metaItem}>
                    <Clock size={12} color={theme.colors.healingGreenLight} />
                    <Text style={styles.metaText}>
                      {formatYogaDuration(set.totalDurationSeconds)} · {set.poseCount} poses
                    </Text>
                  </View>
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  headerIcon: {
    marginRight: 8,
  },
  sectionTitle: {
    fontFamily: theme.typography.display,
    fontSize: 17,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  seeAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    color: theme.colors.gold,
  },
  loadingWrap: {
    paddingVertical: 22,
    alignItems: 'center',
  },
  resumeBanner: {
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: '#16281E',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  resumeIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(212, 175, 55, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumeTextCol: {
    flex: 1,
  },
  resumeOverline: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 10,
    letterSpacing: 1,
    color: theme.colors.gold,
  },
  resumeTitle: {
    fontFamily: theme.typography.display,
    fontSize: 15,
    color: '#FFFFFF',
    marginTop: 1,
  },
  resumeSubtitle: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.68)',
  },
  resumeButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.colors.healingGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  railScroll: {
    paddingHorizontal: 20,
    gap: 12,
  },
  card: {
    width: 220,
    borderRadius: 18,
    backgroundColor: '#121C16',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.16)',
    overflow: 'hidden',
  },
  mediaBox: {
    height: 118,
    backgroundColor: '#16281E',
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  fallbackCover: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  difficultyBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(10, 10, 10, 0.72)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  difficultyText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 10,
    color: '#FFFFFF',
  },
  cardBody: {
    padding: 12,
  },
  cardTitle: {
    fontFamily: theme.typography.display,
    fontSize: 15,
    color: '#FFFFFF',
  },
  cardPurpose: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.68)',
    marginTop: 4,
    minHeight: 32,
  },
  metaRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 11,
    color: theme.colors.healingGreenLight,
  },
  emptyCard: {
    marginHorizontal: 20,
    padding: 16,
    borderRadius: 18,
    backgroundColor: '#121C16',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.18)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emptyIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(45, 90, 76, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTextCol: {
    flex: 1,
  },
  emptyTitle: {
    fontFamily: theme.typography.display,
    fontSize: 15,
    color: '#FFFFFF',
  },
  emptySubtitle: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.68)',
    marginTop: 2,
  },
  pressed: {
    opacity: 0.84,
  },
});
