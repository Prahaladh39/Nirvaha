import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Play,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react-native';
import { useAuth } from '../../../../contexts/AuthContext';
import { fetchResolvedPracticeSet } from '../../../../services/yogaService';
import { fetchActiveResumableSession } from '../../../../services/yogaSessionService';
import {
  DEFAULT_YOGA_SAFETY_NOTICE,
  YOGA_DIFFICULTY_LABELS,
  formatYogaDuration,
  type ResolvedYogaPracticeSet,
  type YogaPracticeSession,
} from '../../../../types/yoga';
import { theme } from '../../../../constants/theme';

export default function YogaSetDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [resolved, setResolved] = useState<ResolvedYogaPracticeSet | null>(null);
  const [resumableSession, setResumableSession] = useState<YogaPracticeSession | null>(
    null
  );
  const [loading, setLoading] = useState(true);

  const loadSet = useCallback(async () => {
    if (!id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const [detail, active] = await Promise.all([
        fetchResolvedPracticeSet(String(id)),
        fetchActiveResumableSession(user?.uid, String(id)),
      ]);
      setResolved(detail);
      setResumableSession(active);
    } catch {
      setResolved(null);
    } finally {
      setLoading(false);
    }
  }, [id, user?.uid]);

  useEffect(() => {
    loadSet();
  }, [loadSet]);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
        >
          <ChevronLeft size={20} color="#FFFFFF" />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {resolved?.set.name || 'Practice Set'}
        </Text>
        <View style={{ width: 38 }} />
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="small" color={theme.colors.gold} />
        </View>
      ) : !resolved ? (
        <View style={styles.centerBox}>
          <AlertTriangle size={32} color={theme.colors.gold} />
          <Text style={styles.unavailableTitle}>Practice Set Unavailable</Text>
          <Text style={styles.unavailableText}>
            This practice set is unpublished, archived, or no longer exists.
          </Text>
          <Pressable style={styles.primaryBtn} onPress={() => router.back()}>
            <Text style={styles.primaryBtnText}>Back to Yoga Studio</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={{ paddingBottom: insets.bottom + 110 }}
        >
          {Boolean(resolved.set.coverMedia?.imageUrl) && (
            <View style={styles.coverBox}>
              <Image
                source={{ uri: resolved.set.coverMedia.imageUrl }}
                style={styles.coverImg}
                contentFit="cover"
                cachePolicy="memory-disk"
                recyclingKey={resolved.set.id}
              />
            </View>
          )}

          <View style={styles.content}>
            <View style={styles.metaBar}>
              <Text style={styles.difficultyBadge}>
                {YOGA_DIFFICULTY_LABELS[resolved.set.difficulty]}
              </Text>
              <View style={styles.metaStats}>
                <Layers size={13} color={theme.colors.healingGreenLight} />
                <Text style={styles.metaStatText}>{resolved.items.length} poses</Text>
                <Clock size={13} color={theme.colors.gold} style={{ marginLeft: 8 }} />
                <Text style={styles.metaStatText}>
                  {formatYogaDuration(resolved.set.totalDurationSeconds)}
                </Text>
              </View>
            </View>

            <Text style={styles.title}>{resolved.set.name}</Text>
            <Text style={styles.purpose}>{resolved.set.purpose}</Text>
            <Text style={styles.description}>{resolved.set.description}</Text>

            {!resolved.isPlayable && (
              <View style={styles.errorBanner}>
                <AlertTriangle size={18} color="#F87171" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.errorBannerTitle}>Practice Temporarily Unavailable</Text>
                  <Text style={styles.errorBannerSub}>
                    One or more poses inside this sequence were unpublished or removed. Practice cannot start until an administrator updates this set.
                  </Text>
                </View>
              </View>
            )}

            {Boolean(resolved.set.preparationInstructions) && (
              <View style={styles.noteBox}>
                <Text style={styles.noteHeading}>Before You Begin</Text>
                <Text style={styles.noteText}>{resolved.set.preparationInstructions}</Text>
              </View>
            )}

            {/* Safety Notice */}
            <View style={styles.safetyBox}>
              <View style={styles.safetyHead}>
                <ShieldAlert size={16} color={theme.colors.gold} />
                <Text style={styles.safetyTitle}>Mindful Practice & Safety</Text>
              </View>
              <Text style={styles.safetyDesc}>{DEFAULT_YOGA_SAFETY_NOTICE}</Text>
            </View>

            {/* Ordered Pose Sequence */}
            <View style={styles.sequenceHeader}>
              <Text style={styles.sequenceTitle}>Pose Sequence</Text>
              <Text style={styles.sequenceSub}>
                Prep {resolved.set.preparationCountdownSeconds}s · Default rest{' '}
                {resolved.set.defaultRestSeconds}s
              </Text>
            </View>

            <View style={styles.sequenceList}>
              {resolved.items.map((item, idx) => (
                <Pressable
                  key={`${item.poseId}-${idx}`}
                  disabled={!item.available || !item.pose}
                  onPress={() =>
                    item.pose &&
                    router.push({
                      pathname: '/yoga/poses/[id]',
                      params: { id: item.pose.id },
                    } as any)
                  }
                  style={({ pressed }) => [
                    styles.poseRow,
                    !item.available && styles.poseRowUnavailable,
                    pressed && item.available && styles.pressed,
                  ]}
                >
                  <View style={styles.stepIndex}>
                    <Text style={styles.stepIndexText}>{idx + 1}</Text>
                  </View>

                  {item.available && item.pose ? (
                    <>
                      <Image
                        source={{ uri: item.pose.media.imageUrl }}
                        style={styles.poseThumb}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                        recyclingKey={item.pose.id}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.poseName} numberOfLines={1}>
                          {item.pose.englishName}
                        </Text>
                        <Text style={styles.poseTiming}>
                          Hold {item.durationSeconds}s
                          {item.restSecondsAfter > 0
                            ? ` · Rest ${item.restSecondsAfter}s`
                            : ''}
                        </Text>
                      </View>
                      <ChevronRight size={16} color="rgba(255,255,255,0.45)" />
                    </>
                  ) : (
                    <View style={{ flex: 1 }}>
                      <Text style={styles.unavailablePoseText}>
                        Pose Unavailable
                      </Text>
                      <Text style={styles.poseTiming}>
                        This pose is currently unpublished or removed.
                      </Text>
                    </View>
                  )}
                </Pressable>
              ))}
            </View>
          </View>
        </ScrollView>
      )}

      {/* Sticky Bottom CTA */}
      {resolved && resolved.isPlayable && (
        <View style={[styles.bottomBar, { paddingBottom: Math.max(16, insets.bottom + 8) }]}>
          {resumableSession ? (
            <View style={styles.ctaSplit}>
              <Pressable
                style={({ pressed }) => [styles.resumeActionBtn, pressed && styles.pressed]}
                onPress={() =>
                  router.push({
                    pathname: '/yoga/sets/[id]/play',
                    params: {
                      id: resolved.set.id,
                      sessionId: resumableSession.id,
                    },
                  } as any)
                }
              >
                <RotateCcw size={16} color="#FFFFFF" />
                <Text style={styles.ctaText}>
                  Continue (Pose {resumableSession.currentPoseIndex + 1})
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [styles.startFreshBtn, pressed && styles.pressed]}
                onPress={() =>
                  router.push({
                    pathname: '/yoga/sets/[id]/play',
                    params: { id: resolved.set.id, fresh: '1' },
                  } as any)
                }
              >
                <Text style={styles.startFreshText}>Restart</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable
              style={({ pressed }) => [styles.fullStartBtn, pressed && styles.pressed]}
              onPress={() =>
                router.push({
                  pathname: '/yoga/sets/[id]/play',
                  params: { id: resolved.set.id },
                } as any)
              }
            >
              <Play size={16} color="#FFFFFF" fill="#FFFFFF" />
              <Text style={styles.ctaText}>Start Guided Practice</Text>
            </Pressable>
          )}
        </View>
      )}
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
    flex: 1,
    textAlign: 'center',
    fontFamily: theme.typography.display,
    fontSize: 18,
    color: '#FFFFFF',
    paddingHorizontal: 8,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
  unavailableTitle: {
    fontFamily: theme.typography.display,
    fontSize: 19,
    color: '#FFFFFF',
  },
  unavailableText: {
    fontFamily: theme.typography.body,
    fontSize: 13,
    color: 'rgba(255,255,255,0.65)',
    textAlign: 'center',
  },
  primaryBtn: {
    marginTop: 8,
    backgroundColor: theme.colors.healingGreen,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
  },
  primaryBtnText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 13,
    color: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  coverBox: {
    height: 210,
    backgroundColor: '#16281E',
  },
  coverImg: {
    width: '100%',
    height: '100%',
  },
  content: {
    padding: 20,
    gap: 14,
  },
  metaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  difficultyBadge: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    color: theme.colors.healingGreenLight,
  },
  metaStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaStatText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
  },
  title: {
    fontFamily: theme.typography.display,
    fontSize: 24,
    color: '#FFFFFF',
  },
  purpose: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 14,
    color: theme.colors.gold,
  },
  description: {
    fontFamily: theme.typography.body,
    fontSize: 14,
    lineHeight: 21,
    color: 'rgba(255,255,255,0.8)',
  },
  errorBanner: {
    flexDirection: 'row',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  errorBannerTitle: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 13,
    color: '#FCA5A5',
  },
  errorBannerSub: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.78)',
    marginTop: 2,
  },
  noteBox: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#121C16',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.16)',
    gap: 4,
  },
  noteHeading: {
    fontFamily: theme.typography.display,
    fontSize: 15,
    color: '#FFFFFF',
  },
  noteText: {
    fontFamily: theme.typography.body,
    fontSize: 13,
    lineHeight: 19,
    color: 'rgba(255,255,255,0.78)',
  },
  safetyBox: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(212, 175, 55, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.25)',
    gap: 6,
  },
  safetyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  safetyTitle: {
    fontFamily: theme.typography.display,
    fontSize: 15,
    color: theme.colors.gold,
  },
  safetyDesc: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    lineHeight: 17,
    color: 'rgba(255,255,255,0.72)',
  },
  sequenceHeader: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sequenceTitle: {
    fontFamily: theme.typography.display,
    fontSize: 18,
    color: '#FFFFFF',
  },
  sequenceSub: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: 'rgba(255,255,255,0.55)',
  },
  sequenceList: {
    gap: 10,
  },
  poseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 14,
    backgroundColor: '#121C16',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.15)',
  },
  poseRowUnavailable: {
    borderColor: 'rgba(239, 68, 68, 0.3)',
    opacity: 0.72,
  },
  stepIndex: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: 'rgba(45, 90, 76, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIndexText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    color: theme.colors.healingGreenLight,
  },
  poseThumb: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: '#16281E',
  },
  poseName: {
    fontFamily: theme.typography.display,
    fontSize: 15,
    color: '#FFFFFF',
  },
  poseTiming: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 2,
  },
  unavailablePoseText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 14,
    color: '#FCA5A5',
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 12,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(10, 10, 10, 0.96)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  fullStartBtn: {
    height: 50,
    borderRadius: 15,
    backgroundColor: theme.colors.healingGreen,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaSplit: {
    flexDirection: 'row',
    gap: 10,
  },
  resumeActionBtn: {
    flex: 1,
    height: 50,
    borderRadius: 15,
    backgroundColor: theme.colors.healingGreen,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  startFreshBtn: {
    paddingHorizontal: 18,
    height: 50,
    borderRadius: 15,
    backgroundColor: '#16281E',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 15,
    color: '#FFFFFF',
  },
  startFreshText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 14,
    color: theme.colors.healingGreenLight,
  },
  pressed: {
    opacity: 0.82,
  },
});
