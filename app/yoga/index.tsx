import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import {
  ChevronLeft,
  Clock,
  Film,
  Flower2,
  History,
  Layers,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react-native';
import { useAuth } from '../../contexts/AuthContext';
import {
  fetchPublishedPracticeSets,
  fetchPublishedYogaPoses,
  invalidateYogaCache,
} from '../../services/yogaService';
import { fetchActiveResumableSession } from '../../services/yogaSessionService';
import {
  DEFAULT_YOGA_SAFETY_NOTICE,
  YOGA_CATEGORY_LABELS,
  YOGA_DIFFICULTIES,
  YOGA_DIFFICULTY_LABELS,
  YOGA_POSE_CATEGORIES,
  formatYogaDuration,
  type YogaDifficulty,
  type YogaPose,
  type YogaPoseCategory,
  type YogaPracticeSession,
  type YogaPracticeSet,
} from '../../types/yoga';
import { theme } from '../../constants/theme';

const PAGE_STEP = 10;

export default function YogaCatalogueScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [activeTab, setActiveTab] = useState<'sets' | 'poses'>('sets');
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState<YogaDifficulty | 'all'>('all');
  const [category, setCategory] = useState<YogaPoseCategory | 'all'>('all');
  const [setsLimit, setSetsLimit] = useState(PAGE_STEP);
  const [posesLimit, setPosesLimit] = useState(PAGE_STEP);

  const [sets, setSets] = useState<YogaPracticeSet[]>([]);
  const [poses, setPoses] = useState<YogaPose[]>([]);
  const [activeSession, setActiveSession] = useState<YogaPracticeSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadCatalogue = useCallback(async () => {
    try {
      setIsLoading(true);
      const [fetchedSets, fetchedPoses, resumable] = await Promise.all([
        fetchPublishedPracticeSets({
          limitCount: setsLimit,
          difficulty,
          search,
        }),
        fetchPublishedYogaPoses({
          limitCount: posesLimit,
          category,
          difficulty,
          search,
        }),
        fetchActiveResumableSession(user?.uid),
      ]);
      setSets(fetchedSets);
      setPoses(fetchedPoses);
      setActiveSession(resumable);
    } catch (err) {
      console.warn('Yoga catalogue load issue:', err);
    } finally {
      setIsLoading(false);
    }
  }, [setsLimit, posesLimit, difficulty, category, search, user?.uid]);

  useEffect(() => {
    loadCatalogue();
  }, [loadCatalogue]);

  const onRefresh = async () => {
    setIsRefreshing(true);
    invalidateYogaCache();
    await loadCatalogue();
    setIsRefreshing(false);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
          accessibilityLabel="Go back"
        >
          <ChevronLeft size={20} color="#FFFFFF" />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Yoga Studio</Text>
          <Text style={styles.headerSubtitle}>Mindful Movement & Guided Flows</Text>
        </View>
        <Pressable
          onPress={() => router.push('/yoga/history' as any)}
          style={({ pressed }) => [styles.iconBtn, pressed && styles.pressed]}
          accessibilityLabel="Session History"
        >
          <History size={18} color={theme.colors.gold} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + 36 }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.gold}
          />
        }
      >
        {/* Resume banner */}
        {activeSession && (
          <Pressable
            style={({ pressed }) => [styles.resumeCard, pressed && styles.pressed]}
            onPress={() =>
              router.push({
                pathname: '/yoga/sets/[id]/play',
                params: {
                  id: activeSession.setId,
                  sessionId: activeSession.id,
                },
              } as any)
            }
          >
            <View style={styles.resumeBadge}>
              <RotateCcw size={16} color={theme.colors.gold} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.resumeLabel}>INTERRUPTED SESSION</Text>
              <Text style={styles.resumeTitle} numberOfLines={1}>
                Continue {activeSession.setName}
              </Text>
              <Text style={styles.resumeMeta}>
                Pose {activeSession.currentPoseIndex + 1} of {Math.max(1, activeSession.totalPoses)}
              </Text>
            </View>
            <View style={styles.playPill}>
              <Play size={14} color="#FFFFFF" fill="#FFFFFF" />
            </View>
          </Pressable>
        )}

        {/* Segment Tabs */}
        <View style={styles.tabRow}>
          <Pressable
            style={[styles.tabButton, activeTab === 'sets' && styles.tabButtonActive]}
            onPress={() => setActiveTab('sets')}
          >
            <Layers
              size={15}
              color={activeTab === 'sets' ? '#0A0A0A' : 'rgba(255,255,255,0.72)'}
            />
            <Text
              style={[
                styles.tabText,
                activeTab === 'sets' && styles.tabTextActive,
              ]}
            >
              Practice Sets
            </Text>
          </Pressable>

          <Pressable
            style={[styles.tabButton, activeTab === 'poses' && styles.tabButtonActive]}
            onPress={() => setActiveTab('poses')}
          >
            <Flower2
              size={15}
              color={activeTab === 'poses' ? '#0A0A0A' : 'rgba(255,255,255,0.72)'}
            />
            <Text
              style={[
                styles.tabText,
                activeTab === 'poses' && styles.tabTextActive,
              ]}
            >
              Individual Poses
            </Text>
          </Pressable>
        </View>

        {/* Search */}
        <View style={styles.searchWrap}>
          <Search size={16} color="rgba(255,255,255,0.5)" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={
              activeTab === 'sets'
                ? 'Search practice sets or purpose...'
                : 'Search English or Sanskrit pose name...'
            }
            placeholderTextColor="rgba(255,255,255,0.42)"
            style={styles.searchInput}
          />
        </View>

        {/* Difficulty Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          <Pressable
            onPress={() => setDifficulty('all')}
            style={[styles.chip, difficulty === 'all' && styles.chipActive]}
          >
            <Text style={[styles.chipText, difficulty === 'all' && styles.chipTextActive]}>
              All Levels
            </Text>
          </Pressable>
          {YOGA_DIFFICULTIES.map((diff) => (
            <Pressable
              key={diff}
              onPress={() => setDifficulty(diff)}
              style={[styles.chip, difficulty === diff && styles.chipActive]}
            >
              <Text style={[styles.chipText, difficulty === diff && styles.chipTextActive]}>
                {YOGA_DIFFICULTY_LABELS[diff]}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* Category Chips (Poses Tab) */}
        {activeTab === 'poses' && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsScroll}
          >
            <Pressable
              onPress={() => setCategory('all')}
              style={[styles.chip, category === 'all' && styles.chipSecondaryActive]}
            >
              <Text
                style={[
                  styles.chipText,
                  category === 'all' && styles.chipSecondaryTextActive,
                ]}
              >
                All Categories
              </Text>
            </Pressable>
            {YOGA_POSE_CATEGORIES.map((cat) => (
              <Pressable
                key={cat}
                onPress={() => setCategory(cat)}
                style={[styles.chip, category === cat && styles.chipSecondaryActive]}
              >
                <Text
                  style={[
                    styles.chipText,
                    category === cat && styles.chipSecondaryTextActive,
                  ]}
                >
                  {YOGA_CATEGORY_LABELS[cat]}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {/* List Content */}
        {isLoading ? (
          <View style={styles.loaderBox}>
            <ActivityIndicator size="small" color={theme.colors.gold} />
            <Text style={styles.loaderText}>Loading published practices...</Text>
          </View>
        ) : activeTab === 'sets' ? (
          <View style={styles.listSection}>
            {sets.length === 0 ? (
              <View style={styles.emptyBox}>
                <Flower2 size={26} color={theme.colors.healingGreenLight} />
                <Text style={styles.emptyTitle}>No Practice Sets Available</Text>
                <Text style={styles.emptySubtitle}>
                  Try adjusting your filter or check back when new guided sets are published.
                </Text>
              </View>
            ) : (
              sets.map((set) => (
                <Pressable
                  key={set.id}
                  style={({ pressed }) => [styles.setCard, pressed && styles.pressed]}
                  onPress={() =>
                    router.push({
                      pathname: '/yoga/sets/[id]',
                      params: { id: set.id },
                    } as any)
                  }
                >
                  <View style={styles.setThumb}>
                    {set.coverMedia?.imageUrl ? (
                      <Image
                        source={{ uri: set.coverMedia.imageUrl }}
                        style={styles.fullImg}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                        recyclingKey={set.id}
                      />
                    ) : (
                      <Flower2 size={26} color={theme.colors.healingGreenLight} />
                    )}
                  </View>
                  <View style={styles.cardInfo}>
                    <View style={styles.pillRow}>
                      <Text style={styles.levelTag}>
                        {YOGA_DIFFICULTY_LABELS[set.difficulty]}
                      </Text>
                      <Text style={styles.poseCountTag}>{set.poseCount} poses</Text>
                    </View>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {set.name}
                    </Text>
                    <Text style={styles.cardDesc} numberOfLines={2}>
                      {set.purpose}
                    </Text>
                    <View style={styles.cardFooter}>
                      <View style={styles.durationItem}>
                        <Clock size={12} color={theme.colors.gold} />
                        <Text style={styles.durationText}>
                          {formatYogaDuration(set.totalDurationSeconds)}
                        </Text>
                      </View>
                      <Text style={styles.startText}>View & Start →</Text>
                    </View>
                  </View>
                </Pressable>
              ))
            )}

            {sets.length >= setsLimit && (
              <Pressable
                style={styles.loadMoreBtn}
                onPress={() => setSetsLimit((l) => l + PAGE_STEP)}
              >
                <Text style={styles.loadMoreText}>Load More Practice Sets</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={styles.listSection}>
            {poses.length === 0 ? (
              <View style={styles.emptyBox}>
                <Flower2 size={26} color={theme.colors.healingGreenLight} />
                <Text style={styles.emptyTitle}>No Poses Found</Text>
                <Text style={styles.emptySubtitle}>
                  Only published poses appear here. Clear filters or pull to refresh.
                </Text>
              </View>
            ) : (
              poses.map((pose) => (
                <Pressable
                  key={pose.id}
                  style={({ pressed }) => [styles.setCard, pressed && styles.pressed]}
                  onPress={() =>
                    router.push({
                      pathname: '/yoga/poses/[id]',
                      params: { id: pose.id },
                    } as any)
                  }
                >
                  <View style={styles.setThumb}>
                    {pose.media?.imageUrl ? (
                      <Image
                        source={{ uri: pose.media.imageUrl }}
                        style={styles.fullImg}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                        recyclingKey={pose.id}
                      />
                    ) : (
                      <Flower2 size={24} color={theme.colors.healingGreenLight} />
                    )}
                    {pose.media?.mediaType === 'gif' && (
                      <View style={styles.gifBadge}>
                        <Film size={10} color={theme.colors.gold} />
                      </View>
                    )}
                  </View>

                  <View style={styles.cardInfo}>
                    <Text style={styles.levelTag}>
                      {YOGA_CATEGORY_LABELS[pose.category]} · {YOGA_DIFFICULTY_LABELS[pose.difficulty]}
                    </Text>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {pose.englishName}
                    </Text>
                    {Boolean(pose.sanskritName) && (
                      <Text style={styles.sanskritText} numberOfLines={1}>
                        {pose.sanskritName}
                      </Text>
                    )}
                    <Text style={styles.cardDesc} numberOfLines={2}>
                      {pose.shortDescription}
                    </Text>
                    <View style={styles.cardFooter}>
                      <View style={styles.durationItem}>
                        <Clock size={12} color={theme.colors.gold} />
                        <Text style={styles.durationText}>{pose.durationSeconds} sec hold</Text>
                      </View>
                      <Text style={styles.startText}>Guide →</Text>
                    </View>
                  </View>
                </Pressable>
              ))
            )}

            {poses.length >= posesLimit && (
              <Pressable
                style={styles.loadMoreBtn}
                onPress={() => setPosesLimit((l) => l + PAGE_STEP)}
              >
                <Text style={styles.loadMoreText}>Load More Poses</Text>
              </Pressable>
            )}
          </View>
        )}

        {/* Respectful Safety Notice */}
        <View style={styles.safetyFooter}>
          <ShieldCheck size={16} color={theme.colors.healingGreenLight} />
          <Text style={styles.safetyFooterText}>{DEFAULT_YOGA_SAFETY_NOTICE}</Text>
        </View>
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
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontFamily: theme.typography.display,
    fontSize: 19,
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: 'rgba(255,255,255,0.58)',
  },
  scroll: {
    flex: 1,
  },
  resumeCard: {
    margin: 16,
    marginBottom: 4,
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#16281E',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  resumeBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(212, 175, 55, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumeLabel: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 10,
    letterSpacing: 1,
    color: theme.colors.gold,
  },
  resumeTitle: {
    fontFamily: theme.typography.display,
    fontSize: 15,
    color: '#FFFFFF',
  },
  resumeMeta: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.68)',
  },
  playPill: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.healingGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabRow: {
    flexDirection: 'row',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 14,
    padding: 4,
    borderRadius: 14,
    backgroundColor: '#121C16',
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 11,
  },
  tabButtonActive: {
    backgroundColor: theme.colors.gold,
  },
  tabText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 13,
    color: 'rgba(255,255,255,0.75)',
  },
  tabTextActive: {
    color: '#0A0A0A',
  },
  searchWrap: {
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#121C16',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontFamily: theme.typography.body,
    fontSize: 14,
  },
  chipsScroll: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#121C16',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  chipActive: {
    backgroundColor: theme.colors.healingGreen,
    borderColor: theme.colors.healingGreenLight,
  },
  chipSecondaryActive: {
    backgroundColor: 'rgba(212, 175, 55, 0.2)',
    borderColor: theme.colors.gold,
  },
  chipText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    color: 'rgba(255,255,255,0.76)',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  chipSecondaryTextActive: {
    color: theme.colors.gold,
  },
  loaderBox: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 10,
  },
  loaderText: {
    fontFamily: theme.typography.body,
    fontSize: 13,
    color: 'rgba(255,255,255,0.65)',
  },
  listSection: {
    paddingHorizontal: 16,
    paddingTop: 14,
    gap: 12,
  },
  emptyBox: {
    borderRadius: 18,
    backgroundColor: '#121C16',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontFamily: theme.typography.display,
    fontSize: 17,
    color: '#FFFFFF',
  },
  emptySubtitle: {
    fontFamily: theme.typography.body,
    fontSize: 13,
    color: 'rgba(255,255,255,0.64)',
    textAlign: 'center',
  },
  setCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    borderRadius: 18,
    backgroundColor: '#121C16',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.16)',
  },
  setThumb: {
    width: 92,
    height: 102,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#16281E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullImg: {
    width: '100%',
    height: '100%',
  },
  gifBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: 'rgba(0,0,0,0.75)',
    borderRadius: 6,
    padding: 4,
  },
  cardInfo: {
    flex: 1,
    justifyContent: 'space-between',
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  levelTag: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 11,
    color: theme.colors.healingGreenLight,
  },
  poseCountTag: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: 'rgba(255,255,255,0.55)',
  },
  cardTitle: {
    fontFamily: theme.typography.display,
    fontSize: 16,
    color: '#FFFFFF',
    marginTop: 2,
  },
  sanskritText: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    fontStyle: 'italic',
    color: 'rgba(255,255,255,0.62)',
  },
  cardDesc: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.68)',
    marginTop: 3,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  durationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  durationText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 11,
    color: theme.colors.gold,
  },
  startText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    color: '#FFFFFF',
  },
  loadMoreBtn: {
    alignSelf: 'center',
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#16281E',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.25)',
  },
  loadMoreText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 13,
    color: theme.colors.healingGreenLight,
  },
  safetyFooter: {
    margin: 16,
    padding: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(45, 90, 76, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.15)',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  safetyFooterText: {
    flex: 1,
    fontFamily: theme.typography.body,
    fontSize: 11,
    lineHeight: 16,
    color: 'rgba(255,255,255,0.65)',
  },
  pressed: {
    opacity: 0.8,
  },
});
