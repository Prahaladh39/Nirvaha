import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Bookmark,
  Clock,
  Play,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  WifiOff,
  X,
} from 'lucide-react-native';
import { theme } from '../../constants/theme';
import { useRecommendations } from '../../contexts/RecommendationContext';
import { ScoredRecommendation } from '../../types/recommendations';
import RecommendationArtwork from './RecommendationArtwork';

export default function PersonalizedRecommendationsSection() {
  const {
    recommendations,
    contextLabel,
    loading,
    isOfflineFallback,
    startRecommendation,
    toggleSaveRecommendation,
    dismissRecommendation,
    markNotRelevant,
    refreshRecommendations,
  } = useRecommendations();

  const primary = recommendations[0] ?? null;
  const secondary = recommendations.slice(1, 3);

  return (
    <Animated.View
      entering={FadeInDown.duration(500).delay(260)}
      style={styles.container}
    >
      {/* Section Header */}
      <View style={styles.sectionHeader}>
        <View style={styles.titleBlock}>
          <View style={styles.titleRow}>
            <Sparkles size={16} color={theme.colors.gold} />
            <Text style={styles.sectionTitle} numberOfLines={1}>
              Personalized For You
            </Text>
          </View>
          <Text style={styles.sectionSubtitle} numberOfLines={1}>
            {contextLabel}
          </Text>
        </View>

        {isOfflineFallback ? (
          <View style={styles.offlinePill} accessibilityLabel="Offline mode active">
            <WifiOff size={11} color={theme.colors.healingGreenLight} />
            <Text style={styles.offlinePillText}>Offline</Text>
          </View>
        ) : null}
      </View>

      {/* Loading State */}
      {loading && recommendations.length === 0 ? (
        <View style={styles.loadingCard}>
          <ActivityIndicator size="small" color={theme.colors.gold} />
          <Text style={styles.loadingText}>Curating suggestions for your moment...</Text>
        </View>
      ) : !primary ? (
        /* Empty / All-Dismissed Graceful Fallback */
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>You{"'"}re all caught up for this session</Text>
          <Text style={styles.emptySubtitle}>
            Explore Sound Healing or the Collection anytime, or refresh for new suggestions.
          </Text>
          <Pressable
            style={({ pressed }) => [styles.refreshBtn, pressed && styles.pressed]}
            onPress={refreshRecommendations}
            accessibilityRole="button"
            accessibilityLabel="Refresh recommendations"
          >
            <RotateCcw size={14} color="#FFFFFF" />
            <Text style={styles.refreshBtnText}>Refresh Picks</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {/* Primary Featured Recommendation Card */}
          <PrimaryRecommendationCard
            recommendation={primary}
            onStart={() => startRecommendation(primary)}
            onToggleSave={() => toggleSaveRecommendation(primary)}
            onDismiss={() => dismissRecommendation(primary)}
            onNotRelevant={() => markNotRelevant(primary)}
          />

          {/* Up to 2 Secondary Suggestions */}
          {secondary.length > 0 ? (
            <View style={styles.secondaryList}>
              {secondary.map((rec) => (
                <SecondaryRecommendationCard
                  key={rec.experience.id}
                  recommendation={rec}
                  onStart={() => startRecommendation(rec)}
                  onToggleSave={() => toggleSaveRecommendation(rec)}
                  onDismiss={() => dismissRecommendation(rec)}
                  onNotRelevant={() => markNotRelevant(rec)}
                />
              ))}
            </View>
          ) : null}
        </>
      )}
    </Animated.View>
  );
}

interface CardActionProps {
  recommendation: ScoredRecommendation;
  onStart: () => void;
  onToggleSave: () => void;
  onDismiss: () => void;
  onNotRelevant: () => void;
}

function PrimaryRecommendationCard({
  recommendation,
  onStart,
  onToggleSave,
  onDismiss,
  onNotRelevant,
}: CardActionProps) {
  const { experience, reason, isSaved, isContinue } = recommendation;

  return (
    <View style={styles.primaryCardWrapper}>
      <LinearGradient
        colors={['#16281E', '#0F1C15', '#0B130F']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.primaryCard}
      >
        {/* Top Metadata + Dismiss */}
        <View style={styles.primaryTopMetaRow}>
          <View style={styles.metaBadgesRow}>
            <View style={styles.categoryPill}>
              <Text style={styles.categoryPillText}>{experience.categoryLabel}</Text>
            </View>

            {experience.durationLabel ? (
              <View style={styles.durationPill}>
                <Clock size={11} color="rgba(255,255,255,0.72)" />
                <Text style={styles.durationText}>{experience.durationLabel}</Text>
              </View>
            ) : null}

            {isContinue ? (
              <View style={styles.continueBadge}>
                <Text style={styles.continueBadgeText}>CONTINUE</Text>
              </View>
            ) : (
              <View style={styles.topPickBadge}>
                <Text style={styles.topPickBadgeText}>TOP PICK</Text>
              </View>
            )}
          </View>

          <Pressable
            style={({ pressed }) => [styles.iconActionBtn, pressed && styles.pressed]}
            onPress={onDismiss}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`Dismiss ${experience.title}`}
          >
            <X size={15} color="rgba(255,255,255,0.6)" />
          </Pressable>
        </View>

        {/* Main Hero Row: Artwork + Title/Reason */}
        <Pressable
          style={({ pressed }) => [styles.primaryBodyRow, pressed && { opacity: 0.92 }]}
          onPress={onStart}
          accessibilityRole="button"
          accessibilityLabel={`${isContinue ? 'Continue' : 'Start Now'} ${experience.title}`}
        >
          <RecommendationArtwork
            artwork={experience.artwork}
            fallbackIcon={experience.fallbackIcon}
            accentColor={experience.accentColor}
            size={80}
            borderRadius={16}
          />

          <View style={styles.primaryTextCol}>
            <Text style={styles.primaryTitle} numberOfLines={2}>
              {experience.title}
            </Text>
            <Text style={styles.primaryDescription} numberOfLines={2}>
              {experience.description}
            </Text>
            <Text style={styles.reasonText} numberOfLines={2}>
              {reason}
            </Text>
          </View>
        </Pressable>

        {/* Primary & Secondary Action Row */}
        <View style={styles.actionsRow}>
          <Pressable
            style={({ pressed }) => [styles.primaryCta, pressed && styles.pressed]}
            onPress={onStart}
            accessibilityRole="button"
            accessibilityLabel={`${isContinue ? 'Continue' : 'Start Now'} ${experience.title}`}
          >
            <Play size={14} color="#FFFFFF" fill="#FFFFFF" />
            <Text style={styles.primaryCtaText} numberOfLines={1}>
              {isContinue ? 'Continue' : 'Start Now'}
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.secondaryBtn,
              isSaved && styles.secondaryBtnSaved,
              pressed && styles.pressed,
            ]}
            onPress={onToggleSave}
            accessibilityRole="button"
            accessibilityLabel={isSaved ? `Saved ${experience.title}` : `Save ${experience.title}`}
          >
            <Bookmark
              size={14}
              color={isSaved ? theme.colors.gold : 'rgba(255,255,255,0.8)'}
              fill={isSaved ? theme.colors.gold : 'transparent'}
            />
            <Text
              style={[
                styles.secondaryBtnText,
                isSaved && { color: theme.colors.gold },
              ]}
              numberOfLines={1}
            >
              {isSaved ? 'Saved' : 'Save'}
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel={`Dismiss ${experience.title}`}
          >
            <Text style={styles.secondaryBtnText} numberOfLines={1}>
              Dismiss
            </Text>
          </Pressable>
        </View>

        {/* Subtle Feedback Footer */}
        <View style={styles.feedbackRow}>
          <Pressable
            style={({ pressed }) => [styles.notRelevantBtn, pressed && styles.pressed]}
            onPress={onNotRelevant}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Mark ${experience.title} as not relevant`}
          >
            <ThumbsDown size={12} color="rgba(255,255,255,0.5)" />
            <Text style={styles.notRelevantText}>Not Relevant</Text>
          </Pressable>
        </View>
      </LinearGradient>
    </View>
  );
}

function SecondaryRecommendationCard({
  recommendation,
  onStart,
  onToggleSave,
  onDismiss,
  onNotRelevant,
}: CardActionProps) {
  const { experience, isSaved, isContinue } = recommendation;

  return (
    <View style={styles.secondaryCard}>
      <Pressable
        style={({ pressed }) => [styles.secondaryTopRow, pressed && { opacity: 0.9 }]}
        onPress={onStart}
        accessibilityRole="button"
        accessibilityLabel={`${isContinue ? 'Continue' : 'Start Now'} ${experience.title}`}
      >
        <RecommendationArtwork
          artwork={experience.artwork}
          fallbackIcon={experience.fallbackIcon}
          accentColor={experience.accentColor}
          size={58}
          borderRadius={14}
        />

        <View style={styles.secondaryTextCol}>
          <View style={styles.secondaryMetaRow}>
            <Text style={styles.secondaryCategory}>{experience.categoryLabel}</Text>
            {experience.durationLabel ? (
              <Text style={styles.secondaryDuration}>· {experience.durationLabel}</Text>
            ) : null}
          </View>
          <Text style={styles.secondaryTitle} numberOfLines={1}>
            {experience.title}
          </Text>
          <Text style={styles.secondaryDesc} numberOfLines={2}>
            {experience.description}
          </Text>
        </View>
      </Pressable>

      <View style={styles.secondaryActionsRow}>
        <Pressable
          style={({ pressed }) => [styles.compactStartBtn, pressed && styles.pressed]}
          onPress={onStart}
          accessibilityRole="button"
          accessibilityLabel={`${isContinue ? 'Continue' : 'Start Now'} ${experience.title}`}
        >
          <Play size={11} color="#FFFFFF" fill="#FFFFFF" />
          <Text style={styles.compactStartText}>
            {isContinue ? 'Continue' : 'Start Now'}
          </Text>
        </Pressable>

        <View style={styles.compactUtilityGroup}>
          <Pressable
            style={({ pressed }) => [
              styles.compactUtilityBtn,
              isSaved && styles.compactUtilitySaved,
              pressed && styles.pressed,
            ]}
            onPress={onToggleSave}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel={isSaved ? 'Saved' : 'Save'}
          >
            <Bookmark
              size={12}
              color={isSaved ? theme.colors.gold : 'rgba(255,255,255,0.7)'}
              fill={isSaved ? theme.colors.gold : 'transparent'}
            />
            <Text
              style={[
                styles.compactUtilityText,
                isSaved && { color: theme.colors.gold },
              ]}
            >
              {isSaved ? 'Saved' : 'Save'}
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.compactUtilityBtn, pressed && styles.pressed]}
            onPress={onDismiss}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel={`Dismiss ${experience.title}`}
          >
            <X size={12} color="rgba(255,255,255,0.65)" />
            <Text style={styles.compactUtilityText}>Dismiss</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [styles.compactUtilityBtn, pressed && styles.pressed]}
            onPress={onNotRelevant}
            hitSlop={4}
            accessibilityRole="button"
            accessibilityLabel={`Mark ${experience.title} not relevant`}
          >
            <ThumbsDown size={11} color="rgba(255,255,255,0.55)" />
            <Text style={styles.compactUtilityTextMuted}>Not Relevant</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 10,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 2,
  },
  sectionTitle: {
    fontFamily: theme.typography.display,
    fontSize: 20,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  sectionSubtitle: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.62)',
  },
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(45, 90, 76, 0.28)',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.3)',
  },
  offlinePillText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 10,
    color: theme.colors.healingGreenLight,
  },
  loadingCard: {
    backgroundColor: '#121C16',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(45, 90, 76, 0.35)',
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.65)',
  },
  emptyCard: {
    backgroundColor: '#121C16',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(45, 90, 76, 0.35)',
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: theme.typography.display,
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.62)',
    textAlign: 'center',
    lineHeight: 17,
  },
  refreshBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.colors.healingGreen,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 16,
  },
  refreshBtnText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  primaryCardWrapper: {
    borderRadius: 22,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.35)',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 5,
  },
  primaryCard: {
    padding: 16,
  },
  primaryTopMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 8,
  },
  metaBadgesRow: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  categoryPill: {
    backgroundColor: 'rgba(45, 90, 76, 0.55)',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.35)',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
  },
  categoryPillText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 10,
    color: theme.colors.healingGreenLight,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  durationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.07)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  durationText: {
    fontFamily: theme.typography.body,
    fontSize: 10,
    color: 'rgba(255,255,255,0.78)',
  },
  topPickBadge: {
    backgroundColor: 'rgba(212, 175, 55, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.4)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
  },
  topPickBadgeText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 9,
    color: theme.colors.gold,
    letterSpacing: 0.6,
  },
  continueBadge: {
    backgroundColor: 'rgba(212, 175, 55, 0.9)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
  },
  continueBadgeText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 9,
    color: '#0A0A0A',
    letterSpacing: 0.6,
  },
  iconActionBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBodyRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    marginBottom: 14,
  },
  primaryTextCol: {
    flex: 1,
    minWidth: 0,
  },
  primaryTitle: {
    fontFamily: theme.typography.display,
    fontSize: 18,
    color: '#FFFFFF',
    lineHeight: 23,
    marginBottom: 4,
  },
  primaryDescription: {
    fontFamily: theme.typography.body,
    fontSize: 12.5,
    color: 'rgba(255,255,255,0.76)',
    lineHeight: 17,
    marginBottom: 5,
  },
  reasonText: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: theme.colors.healingGreenLight,
    lineHeight: 15,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryCta: {
    flex: 1.35,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.healingGreen,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
  },
  primaryCtaText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12.5,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  secondaryBtn: {
    flex: 0.9,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 8,
  },
  secondaryBtnSaved: {
    backgroundColor: 'rgba(212, 175, 55, 0.14)',
    borderColor: 'rgba(212, 175, 55, 0.45)',
  },
  secondaryBtnText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.85)',
  },
  feedbackRow: {
    marginTop: 10,
    paddingTop: 9,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  notRelevantBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 3,
    paddingHorizontal: 6,
  },
  notRelevantText: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: 'rgba(255,255,255,0.52)',
  },
  secondaryList: {
    marginTop: 10,
    gap: 10,
  },
  secondaryCard: {
    backgroundColor: '#111A15',
    borderRadius: 18,
    padding: 13,
    borderWidth: 1,
    borderColor: 'rgba(45, 90, 76, 0.32)',
  },
  secondaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  secondaryTextCol: {
    flex: 1,
    minWidth: 0,
  },
  secondaryMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 2,
  },
  secondaryCategory: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 10,
    color: theme.colors.gold,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  secondaryDuration: {
    fontFamily: theme.typography.body,
    fontSize: 10,
    color: 'rgba(255,255,255,0.55)',
  },
  secondaryTitle: {
    fontFamily: theme.typography.display,
    fontSize: 15,
    color: '#FFFFFF',
    marginBottom: 2,
  },
  secondaryDesc: {
    fontFamily: theme.typography.body,
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.65)',
    lineHeight: 15,
  },
  secondaryActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  compactStartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.healingGreen,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
  },
  compactStartText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 11.5,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  compactUtilityGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  compactUtilityBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  compactUtilitySaved: {
    backgroundColor: 'rgba(212, 175, 55, 0.14)',
    borderColor: 'rgba(212, 175, 55, 0.4)',
  },
  compactUtilityText: {
    fontFamily: theme.typography.body,
    fontSize: 10.5,
    color: 'rgba(255,255,255,0.78)',
  },
  compactUtilityTextMuted: {
    fontFamily: theme.typography.body,
    fontSize: 10.5,
    color: 'rgba(255,255,255,0.58)',
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
});
