import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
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

const HORIZONTAL_PADDING = 20;
const CARD_GAP = 12;

export default function PersonalizedRecommendationsSection() {
  const {
    recommendations,
    activeMood,
    contextLabel,
    loading,
    isOfflineFallback,
    startRecommendation,
    toggleSaveRecommendation,
    dismissRecommendation,
    markNotRelevant,
    refreshRecommendations,
  } = useRecommendations();

  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = Math.max(260, screenWidth - HORIZONTAL_PADDING * 2);
  const snapInterval = cardWidth + CARD_GAP;

  const scrollRef = useRef<ScrollView>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const visibleRecommendations = recommendations.slice(0, 3);
  const firstId = visibleRecommendations[0]?.experience.id ?? '';

  // Reset sliding window to the first card whenever mood or top recommendation changes
  useEffect(() => {
    setActiveIndex(0);
    scrollRef.current?.scrollTo({ x: 0, animated: true });
  }, [activeMood, firstId]);

  const handleMomentumScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const nextIndex = Math.round(offsetX / snapInterval);
    const clamped = Math.max(0, Math.min(visibleRecommendations.length - 1, nextIndex));
    setActiveIndex(clamped);
  };

  const scrollToIndex = (index: number) => {
    const clamped = Math.max(0, Math.min(visibleRecommendations.length - 1, index));
    setActiveIndex(clamped);
    scrollRef.current?.scrollTo({ x: clamped * snapInterval, animated: true });
  };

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

        <View style={styles.headerRight}>
          {visibleRecommendations.length > 1 ? (
            <View style={styles.slideCounterPill}>
              <Text style={styles.slideCounterText}>
                {activeIndex + 1} / {visibleRecommendations.length}
              </Text>
            </View>
          ) : null}

          {isOfflineFallback ? (
            <View style={styles.offlinePill} accessibilityLabel="Offline mode active">
              <WifiOff size={11} color={theme.colors.healingGreenLight} />
              <Text style={styles.offlinePillText}>Offline</Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Loading State */}
      {loading && visibleRecommendations.length === 0 ? (
        <View style={styles.stateBoxWrapper}>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="small" color={theme.colors.gold} />
            <Text style={styles.loadingText}>Curating suggestions for your moment...</Text>
          </View>
        </View>
      ) : visibleRecommendations.length === 0 ? (
        /* Empty / All-Dismissed Graceful Fallback */
        <View style={styles.stateBoxWrapper}>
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
        </View>
      ) : (
        <>
          {/* Horizontal Sliding Window */}
          <ScrollView
            ref={scrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={snapInterval}
            snapToAlignment="start"
            decelerationRate="fast"
            disableIntervalMomentum
            onMomentumScrollEnd={handleMomentumScrollEnd}
            scrollEventThrottle={16}
            contentContainerStyle={styles.sliderContent}
          >
            {visibleRecommendations.map((rec, index) => (
              <View
                key={rec.experience.id}
                style={[styles.slideItem, { width: cardWidth }]}
              >
                <RecommendationSlideCard
                  recommendation={rec}
                  index={index}
                  onStart={() => startRecommendation(rec)}
                  onToggleSave={() => toggleSaveRecommendation(rec)}
                  onDismiss={() => dismissRecommendation(rec)}
                  onNotRelevant={() => markNotRelevant(rec)}
                />
              </View>
            ))}
          </ScrollView>

          {/* Pagination Controls & Dots */}
          {visibleRecommendations.length > 1 ? (
            <View style={styles.paginationRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.navArrowBtn,
                  activeIndex === 0 && styles.navArrowDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={() => scrollToIndex(activeIndex - 1)}
                disabled={activeIndex === 0}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Previous recommendation"
              >
                <ChevronLeft size={14} color={activeIndex === 0 ? 'rgba(255,255,255,0.28)' : '#FFFFFF'} />
              </Pressable>

              <View style={styles.dotsRow}>
                {visibleRecommendations.map((rec, idx) => (
                  <Pressable
                    key={rec.experience.id}
                    onPress={() => scrollToIndex(idx)}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={`Go to recommendation ${idx + 1}`}
                  >
                    <View
                      style={[
                        styles.dot,
                        activeIndex === idx && styles.activeDot,
                      ]}
                    />
                  </Pressable>
                ))}
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.navArrowBtn,
                  activeIndex === visibleRecommendations.length - 1 && styles.navArrowDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={() => scrollToIndex(activeIndex + 1)}
                disabled={activeIndex === visibleRecommendations.length - 1}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Next recommendation"
              >
                <ChevronRight
                  size={14}
                  color={
                    activeIndex === visibleRecommendations.length - 1
                      ? 'rgba(255,255,255,0.28)'
                      : '#FFFFFF'
                  }
                />
              </Pressable>
            </View>
          ) : null}
        </>
      )}
    </Animated.View>
  );
}

interface CardActionProps {
  recommendation: ScoredRecommendation;
  index: number;
  onStart: () => void;
  onToggleSave: () => void;
  onDismiss: () => void;
  onNotRelevant: () => void;
}

function RecommendationSlideCard({
  recommendation,
  index,
  onStart,
  onToggleSave,
  onDismiss,
  onNotRelevant,
}: CardActionProps) {
  const { experience, reason, isSaved, isContinue } = recommendation;

  return (
    <View style={styles.primaryCardWrapper}>
      <LinearGradient
        colors={index === 0 ? ['#16281E', '#0F1C15', '#0B130F'] : ['#13221A', '#0D1812', '#0A110D']}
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
            ) : index === 0 ? (
              <View style={styles.topPickBadge}>
                <Text style={styles.topPickBadgeText}>TOP PICK</Text>
              </View>
            ) : (
              <View style={styles.pickIndexBadge}>
                <Text style={styles.pickIndexText}>PICK #{index + 1}</Text>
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
            size={76}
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

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  sectionHeader: {
    paddingHorizontal: HORIZONTAL_PADDING,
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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  slideCounterPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  slideCounterText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 10.5,
    color: 'rgba(255,255,255,0.78)',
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
  stateBoxWrapper: {
    paddingHorizontal: HORIZONTAL_PADDING,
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
  sliderContent: {
    paddingHorizontal: HORIZONTAL_PADDING,
    gap: CARD_GAP,
  },
  slideItem: {
    flexShrink: 0,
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
  pickIndexBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
  },
  pickIndexText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 9,
    color: 'rgba(255, 255, 255, 0.78)',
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
  paginationRow: {
    marginTop: 12,
    paddingHorizontal: HORIZONTAL_PADDING,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  navArrowBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navArrowDisabled: {
    opacity: 0.45,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  activeDot: {
    width: 18,
    backgroundColor: theme.colors.healingGreen,
  },
  pressed: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
});
