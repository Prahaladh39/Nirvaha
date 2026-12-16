import React, { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { CheckCircle2, Gift, Sparkles, Target } from 'lucide-react-native';
import { theme } from '../../constants/theme';
import {
  ChallengeWithParticipation,
  CouponWithStatus,
  useEngagement,
} from '../../contexts/EngagementContext';

function getChallengeStatus(ch: ChallengeWithParticipation): 'upcoming' | 'active' | 'expired' {
  const now = Date.now();
  if (ch.startDate && new Date(ch.startDate).getTime() > now) return 'upcoming';
  if (ch.endDate && new Date(ch.endDate).getTime() < now) return 'expired';
  return 'active';
}

function getCouponStatus(cp: CouponWithStatus): 'active' | 'expired' | 'redeemed' {
  if (cp.isRedeemed) return 'redeemed';
  if (cp.expiresAt && new Date(cp.expiresAt).getTime() < Date.now()) return 'expired';
  return 'active';
}

export default function ChallengesCouponsSection() {
  const { challenges, coupons, badgeCatalog, joinChallenge, redeemCoupon } = useEngagement();
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [unlockedCodes, setUnlockedCodes] = useState<Record<string, string>>({});

  const badgeMap = new Map(badgeCatalog.map((b) => [b.id, b]));
  const visibleCoupons = coupons.filter((c) => c.isActive);

  if (challenges.length === 0 && visibleCoupons.length === 0) {
    return null;
  }

  return (
    <Animated.View entering={FadeInDown.duration(500).delay(310)} style={styles.container}>
      {/* Optional Challenges */}
      {challenges.length > 0 ? (
        <View style={styles.block}>
          <View style={styles.headerRow}>
            <Target size={15} color={theme.colors.healingGreenLight} />
            <Text style={styles.sectionTitle}>Wellbeing Challenges</Text>
          </View>
          <Text style={styles.sectionSubtitle}>
            Optional, gentle commitments at your own pace.
          </Text>

          <View style={styles.list}>
            {challenges.map((ch) => {
              const status = getChallengeStatus(ch);
              const part = ch.participation;
              const isCompleted = part?.status === 'completed';
              const progressCount = part?.progressCount ?? 0;
              const goalCount = ch.goalCount || 1;
              const remaining = Math.max(0, goalCount - progressCount);
              const pct = Math.min(100, Math.round((progressCount / goalCount) * 100));
              const assocBadge = ch.badgeId ? badgeMap.get(ch.badgeId) : null;

              return (
                <View key={ch.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.cardTitle}>{ch.title}</Text>
                    <View
                      style={[
                        styles.statusPill,
                        status === 'active' && styles.statusActive,
                        status === 'expired' && styles.statusExpired,
                      ]}
                    >
                      <Text style={styles.statusPillText}>
                        {isCompleted ? 'COMPLETED' : status.toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.cardDesc}>{ch.description}</Text>
                  <Text style={styles.cardMeta}>
                    {ch.durationDays} days · {ch.instructions}
                  </Text>

                  {assocBadge ? (
                    <View style={styles.assocBadgeRow}>
                      <Sparkles size={12} color={theme.colors.gold} />
                      <Text style={styles.assocBadgeText}>
                        Badge: {assocBadge.icon} {assocBadge.name}
                      </Text>
                    </View>
                  ) : null}

                  {part ? (
                    <View style={styles.progressWrap}>
                      <View style={styles.progressTrack}>
                        <View style={[styles.progressFill, { width: `${Math.max(4, pct)}%` }]} />
                      </View>
                      <View style={styles.progressFooter}>
                        <Text style={styles.progressLabel}>
                          {progressCount} / {goalCount} completed
                        </Text>
                        <Text style={styles.progressLabel}>
                          {isCompleted ? 'Goal reached' : `${remaining} remaining`}
                        </Text>
                      </View>
                    </View>
                  ) : status === 'active' ? (
                    <Pressable
                      style={({ pressed }) => [styles.joinBtn, pressed && styles.pressed]}
                      disabled={joiningId === ch.id}
                      onPress={async () => {
                        setJoiningId(ch.id);
                        await joinChallenge(ch.id);
                        setJoiningId(null);
                      }}
                    >
                      {joiningId === ch.id ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.joinBtnText}>Join Challenge</Text>
                      )}
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Approved Coupons (Hidden when none exist) */}
      {visibleCoupons.length > 0 ? (
        <View style={styles.block}>
          <View style={styles.headerRow}>
            <Gift size={15} color={theme.colors.gold} />
            <Text style={styles.sectionTitle}>Sanctuary Offers</Text>
          </View>
          <View style={styles.list}>
            {visibleCoupons.map((cp) => {
              const cStatus = getCouponStatus(cp);
              const revealedCode = unlockedCodes[cp.id] || (cp.isRedeemed ? cp.code : null);

              return (
                <View key={cp.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <Text style={styles.cardTitle}>{cp.title}</Text>
                    <View
                      style={[
                        styles.statusPill,
                        cStatus === 'active' && styles.statusActive,
                        cStatus === 'expired' && styles.statusExpired,
                      ]}
                    >
                      <Text style={styles.statusPillText}>{cStatus.toUpperCase()}</Text>
                    </View>
                  </View>

                  <Text style={styles.cardDesc}>{cp.description}</Text>
                  <Text style={styles.cardMeta}>
                    Valid until {cp.expiresAt?.slice(0, 10)} · {cp.instructions}
                  </Text>

                  {revealedCode ? (
                    <View style={styles.codeBox}>
                      <CheckCircle2 size={14} color={theme.colors.healingGreenLight} />
                      <Text style={styles.codeText}>Code: {revealedCode}</Text>
                    </View>
                  ) : cStatus === 'active' ? (
                    <Pressable
                      style={({ pressed }) => [styles.joinBtn, pressed && styles.pressed]}
                      disabled={redeemingId === cp.id}
                      onPress={async () => {
                        setRedeemingId(cp.id);
                        const res = await redeemCoupon(cp.id);
                        if (res.success && res.code) {
                          setUnlockedCodes((prev) => ({ ...prev, [cp.id]: res.code! }));
                        }
                        setRedeemingId(null);
                      }}
                    >
                      {redeemingId === cp.id ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.joinBtnText}>Redeem Offer</Text>
                      )}
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 4,
    marginBottom: 20,
  },
  block: {
    marginBottom: 18,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 3,
  },
  sectionTitle: {
    fontFamily: theme.typography.display,
    fontSize: 19,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  sectionSubtitle: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.58)',
    marginBottom: 12,
  },
  list: {
    gap: 10,
  },
  card: {
    backgroundColor: '#111A15',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(45, 90, 76, 0.35)',
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 6,
  },
  cardTitle: {
    flex: 1,
    fontFamily: theme.typography.display,
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  statusActive: {
    backgroundColor: 'rgba(111, 191, 138, 0.16)',
  },
  statusExpired: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
  },
  statusPillText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 9.5,
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  cardDesc: {
    fontFamily: theme.typography.body,
    fontSize: 12.5,
    color: 'rgba(255,255,255,0.78)',
    lineHeight: 17,
    marginBottom: 5,
  },
  cardMeta: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: 'rgba(255,255,255,0.52)',
    marginBottom: 8,
  },
  assocBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 10,
  },
  assocBadgeText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 11.5,
    color: theme.colors.gold,
  },
  progressWrap: {
    marginTop: 4,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
    marginBottom: 5,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: theme.colors.healingGreenLight,
  },
  progressFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: 'rgba(255,255,255,0.65)',
  },
  joinBtn: {
    marginTop: 4,
    backgroundColor: theme.colors.healingGreen,
    borderRadius: 16,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  joinBtnText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12.5,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  codeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(111, 191, 138, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(111, 191, 138, 0.3)',
  },
  codeText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 13,
    color: theme.colors.healingGreenLight,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.82,
  },
});
