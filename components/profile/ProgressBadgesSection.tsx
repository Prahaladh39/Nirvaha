import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Award, CheckCircle2, Play, RotateCcw } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import { useEngagement } from '../../contexts/EngagementContext';

function formatEarnedDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export default function ProgressBadgesSection() {
  const {
    inProgressItems,
    completedItems,
    earnedBadges,
    badgeCatalog,
    loading,
    refreshEngagement,
  } = useEngagement();

  const earnedMap = new Map(earnedBadges.map((b) => [b.badgeId, b]));

  return (
    <Animated.View entering={FadeInDown.duration(500).delay(280)} style={styles.container}>
      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>Progress & Milestones</Text>
          <Text style={styles.sectionSubtitle}>
            {completedItems.length} completed · {earnedBadges.length} badge{earnedBadges.length === 1 ? '' : 's'} earned
          </Text>
        </View>
        <Pressable
          onPress={refreshEngagement}
          style={({ pressed }) => [styles.refreshIconBtn, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Refresh progress"
        >
          <RotateCcw size={14} color="rgba(255,255,255,0.7)" />
        </Pressable>
      </View>

      {loading && completedItems.length === 0 && inProgressItems.length === 0 ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="small" color={theme.colors.healingGreenLight} />
          <Text style={styles.loadingText}>Loading your wellbeing progress...</Text>
        </View>
      ) : (
        <>
          {/* Continue Watching / Learning */}
          {inProgressItems.length > 0 ? (
            <View style={styles.block}>
              <Text style={styles.blockLabel}>CONTINUE LEARNING</Text>
              <View style={styles.cardList}>
                {inProgressItems.slice(0, 3).map((item) => (
                  <Pressable
                    key={item.contentId}
                    style={({ pressed }) => [styles.progressCard, pressed && styles.pressed]}
                    onPress={() => {
                      if (item.routeParams && Object.keys(item.routeParams).length > 0) {
                        router.push({
                          pathname: item.routePathname as any,
                          params: item.routeParams,
                        } as any);
                      } else {
                        router.push(item.routePathname as any);
                      }
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Resume ${item.title}`}
                  >
                    <View style={styles.progressTop}>
                      <View style={styles.progressTextCol}>
                        <Text style={styles.itemCategory}>{item.category.toUpperCase()}</Text>
                        <Text style={styles.itemTitle} numberOfLines={1}>
                          {item.title}
                        </Text>
                      </View>
                      <View style={styles.resumeBadge}>
                        <Play size={11} color="#FFFFFF" fill="#FFFFFF" />
                        <Text style={styles.resumeText}>Resume</Text>
                      </View>
                    </View>
                    <View style={styles.progressBarTrack}>
                      <View
                        style={[
                          styles.progressBarFill,
                          { width: `${Math.max(6, item.progressPercent)}%` },
                        ]}
                      />
                    </View>
                    <Text style={styles.progressMeta}>
                      {item.progressPercent}% · {Math.floor(item.positionSeconds / 60)}:
                      {String(item.positionSeconds % 60).padStart(2, '0')} saved
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {/* Recently Completed */}
          <View style={styles.block}>
            <Text style={styles.blockLabel}>COMPLETED CONTENT ({completedItems.length})</Text>
            {completedItems.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  Complete a breathing, meditation, sound, or yoga session to see it here.
                </Text>
              </View>
            ) : (
              <View style={styles.cardList}>
                {completedItems.slice(0, 4).map((item) => (
                  <View key={item.contentId} style={styles.completedRow}>
                    <CheckCircle2 size={16} color={theme.colors.healingGreenLight} />
                    <View style={styles.completedInfo}>
                      <Text style={styles.completedTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.completedMeta}>
                        {item.category} · {item.completedAt ? formatEarnedDate(item.completedAt) : 'Completed'}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Meaningful Badges */}
          <View style={styles.block}>
            <View style={styles.badgeHeaderRow}>
              <Award size={14} color={theme.colors.gold} />
              <Text style={styles.blockLabel}>WELLBEING BADGES</Text>
            </View>
            <View style={styles.badgesGrid}>
              {badgeCatalog.map((badge) => {
                const earned = earnedMap.get(badge.id);
                return (
                  <View
                    key={badge.id}
                    style={[styles.badgeCard, earned ? styles.badgeEarned : styles.badgeLocked]}
                  >
                    <Text style={styles.badgeIcon}>{badge.icon}</Text>
                    <Text style={styles.badgeName} numberOfLines={1}>
                      {badge.name}
                    </Text>
                    <Text style={styles.badgeDesc} numberOfLines={2}>
                      {earned ? badge.description : badge.criteriaLabel}
                    </Text>
                    <Text style={[styles.badgeDate, earned && styles.badgeDateEarned]}>
                      {earned ? `Earned ${formatEarnedDate(earned.earnedAt)}` : 'In progress'}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        </>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 4,
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: {
    fontFamily: theme.typography.display,
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  sectionSubtitle: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.58)',
    marginTop: 2,
  },
  refreshIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 16,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  loadingText: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.65)',
  },
  block: {
    marginBottom: 18,
  },
  blockLabel: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 11,
    letterSpacing: 1,
    color: 'rgba(255,255,255,0.52)',
    marginBottom: 8,
  },
  badgeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  cardList: {
    gap: 10,
  },
  progressCard: {
    backgroundColor: '#121C16',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(111, 191, 138, 0.25)',
  },
  progressTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  progressTextCol: {
    flex: 1,
    minWidth: 0,
  },
  itemCategory: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 9.5,
    color: theme.colors.gold,
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  itemTitle: {
    fontFamily: theme.typography.display,
    fontSize: 15,
    color: '#FFFFFF',
  },
  resumeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.healingGreen,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
  },
  resumeText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 11,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  progressBarTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: theme.colors.healingGreenLight,
  },
  progressMeta: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: 'rgba(255,255,255,0.58)',
  },
  emptyCard: {
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  emptyText: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.58)',
    lineHeight: 17,
  },
  completedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  completedInfo: {
    flex: 1,
    minWidth: 0,
  },
  completedTitle: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 13.5,
    color: '#FFFFFF',
  },
  completedMeta: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: 'rgba(255,255,255,0.52)',
    marginTop: 2,
    textTransform: 'capitalize',
  },
  badgesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  badgeCard: {
    width: '48%',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
  },
  badgeEarned: {
    backgroundColor: '#132219',
    borderColor: 'rgba(212, 175, 55, 0.4)',
  },
  badgeLocked: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderColor: 'rgba(255,255,255,0.08)',
    opacity: 0.72,
  },
  badgeIcon: {
    fontSize: 22,
    marginBottom: 6,
  },
  badgeName: {
    fontFamily: theme.typography.display,
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
    marginBottom: 3,
  },
  badgeDesc: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: 'rgba(255,255,255,0.65)',
    lineHeight: 15,
    marginBottom: 6,
  },
  badgeDate: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 10,
    color: 'rgba(255,255,255,0.45)',
  },
  badgeDateEarned: {
    color: theme.colors.gold,
  },
  pressed: {
    opacity: 0.85,
  },
});
