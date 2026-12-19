import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { ArrowLeft, ChevronRight, Headphones, Sparkles, WifiOff } from 'lucide-react-native';
import ScreenContainer from '../../components/ui/ScreenContainer';
import { theme } from '../../constants/theme';
import {
  attachSoundCatalogueAutoRefresh,
  getInitialSoundCatalogue,
  SoundCatalogueSnapshot,
  soundHealingService,
} from '../../services/soundHealingService';

export default function SoundHealingScreen() {
  const [snapshot, setSnapshot] = useState<SoundCatalogueSnapshot>(() => getInitialSoundCatalogue());
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async (force = false) => {
    try {
      const fresh = await soundHealingService.refreshCatalogue({ force });
      setSnapshot(fresh);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const detach = attachSoundCatalogueAutoRefresh((next) => {
      if (mounted) setSnapshot(next);
    });

    soundHealingService
      .loadCachedCatalogue()
      .then((cached) => {
        if (mounted) setSnapshot(cached);
        return soundHealingService.refreshCatalogue();
      })
      .then((fresh) => {
        if (mounted && fresh) setSnapshot(fresh);
      })
      .catch(() => {});

    return () => {
      mounted = false;
      detach();
    };
  }, []);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    loadData(true).catch(() => setRefreshing(false));
  }, [loadData]);

  const totalTracks = snapshot.allTracks.length;

  return (
    <ScreenContainer statusBarStyle="light" hasBottomTab style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.gold}
            colors={[theme.colors.gold]}
          />
        }
      >
        <View style={styles.hero}>
          <LinearGradient colors={['#1F362B', '#0E1914', '#0A0A0A']} style={StyleSheet.absoluteFill} />
          <View style={styles.heroGlow} />

          <View style={styles.heroHeader}>
            <Pressable style={styles.backButton} onPress={() => router.replace('/(tabs)' as any)}>
              <ArrowLeft size={18} color="#FFFFFF" />
            </Pressable>
            <Sparkles size={16} color={theme.colors.gold} />
          </View>

          <View style={styles.heroText}>
            <Text style={styles.heroTitle}>Sound Healing</Text>
            <Text style={styles.heroSubtitle}>
              Seven curated playlists designed for relaxation, quiet reflection, and mindful focus.
            </Text>
          </View>
        </View>

        <View style={styles.content}>
          {snapshot.isOffline && (
            <View style={styles.offlineBanner}>
              <WifiOff size={16} color={theme.colors.gold} />
              <Text style={styles.offlineText}>
                Offline browsing enabled. You can explore saved playlists now; an internet connection is required to play audio.
              </Text>
            </View>
          )}

          <Animated.View entering={FadeInDown.duration(400).delay(80)} style={styles.section}>
            <View style={styles.libraryHeader}>
              <View>
                <Text style={styles.sectionTitle}>Curated Playlists</Text>
                <Text style={styles.sectionSubtitle}>
                  {snapshot.categories.length} playlists · {totalTracks} available {totalTracks === 1 ? 'track' : 'tracks'}
                </Text>
              </View>
              <View style={styles.countBadge}>
                <Headphones size={13} color={theme.colors.gold} />
                <Text style={styles.countBadgeText}>{snapshot.categories.length}</Text>
              </View>
            </View>

            <View style={styles.playlistList}>
              {snapshot.categories.map((cat) => {
                const trackLabel =
                  cat.trackCount === 0
                    ? 'No tracks published yet'
                    : cat.trackCount === 1
                    ? '1 track'
                    : `${cat.trackCount} tracks`;
                return (
                  <Pressable
                    key={cat.id}
                    style={styles.playlistCard}
                    onPress={() => router.push(`/sound-healing/category/${cat.id}` as any)}
                  >
                    {cat.coverImageUrl ? (
                      <Image
                        source={{ uri: cat.coverImageUrl }}
                        style={styles.playlistBg}
                        contentFit="cover"
                        transition={350}
                      />
                    ) : cat.coverImage ? (
                      <Image
                        source={cat.coverImage}
                        style={styles.playlistBg}
                        contentFit="cover"
                        transition={350}
                      />
                    ) : (
                      <LinearGradient colors={cat.colors} style={styles.playlistBg} />
                    )}
                    <LinearGradient
                      colors={['rgba(10,16,13,0.72)', 'rgba(10,16,13,0.92)']}
                      style={StyleSheet.absoluteFill}
                    />
                    <View style={styles.playlistInner}>
                      <View style={styles.playlistIcon}>
                        <Text style={styles.playlistEmoji}>{cat.icon}</Text>
                      </View>
                      <View style={styles.playlistCopy}>
                        <Text style={styles.playlistTitle}>{cat.sanskritTitle}</Text>
                        <Text style={styles.playlistSubtitle}>{cat.subtitle}</Text>
                        <Text style={styles.playlistDescription} numberOfLines={2}>
                          {cat.description}
                        </Text>
                        <View style={styles.playlistMetaRow}>
                          <View style={styles.trackCountPill}>
                            <Text style={styles.trackCountText}>{trackLabel}</Text>
                          </View>
                        </View>
                      </View>
                      <View style={styles.arrowCircle}>
                        <ChevronRight size={18} color={theme.colors.gold} />
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </Animated.View>

          <View style={styles.safetyCard}>
            <Text style={styles.safetyText}>
              These playlists are intended for general relaxation, unwinding, and mindfulness. They are not medical treatments or substitutes for professional care.
            </Text>
          </View>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  scrollContent: {},
  hero: {
    height: 245,
    overflow: 'hidden',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 24,
  },
  heroGlow: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    right: -40,
    top: 30,
    backgroundColor: 'rgba(212,175,55,0.12)',
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroText: {
    maxWidth: 330,
  },
  heroTitle: {
    fontFamily: theme.typography.display,
    fontSize: 30,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  heroSubtitle: {
    fontFamily: theme.typography.body,
    fontSize: 13.5,
    color: 'rgba(255,255,255,0.72)',
    marginTop: 6,
    lineHeight: 20,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
  },
  offlineBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(212,175,55,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(212,175,55,0.28)',
    marginBottom: 18,
  },
  offlineText: {
    flex: 1,
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.86)',
    lineHeight: 17,
  },
  section: {
    marginBottom: 22,
  },
  libraryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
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
    marginTop: 2,
  },
  countBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(212,175,55,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(212,175,55,0.22)',
  },
  countBadgeText: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.gold,
  },
  playlistList: {
    gap: 12,
  },
  playlistCard: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: '#121C16',
  },
  playlistBg: {
    ...StyleSheet.absoluteFillObject,
  },
  playlistInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    gap: 13,
  },
  playlistIcon: {
    width: 50,
    height: 50,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playlistEmoji: {
    fontSize: 24,
  },
  playlistCopy: {
    flex: 1,
  },
  playlistTitle: {
    fontFamily: theme.typography.display,
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  playlistSubtitle: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    fontWeight: '600',
    color: theme.colors.gold,
    marginTop: 1,
  },
  playlistDescription: {
    fontFamily: theme.typography.body,
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.7)',
    lineHeight: 16,
    marginTop: 5,
  },
  playlistMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  trackCountPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: 'rgba(45,90,76,0.3)',
    borderWidth: 1,
    borderColor: 'rgba(130,190,165,0.22)',
  },
  trackCountText: {
    fontFamily: theme.typography.body,
    fontSize: 10,
    color: '#CFE8DC',
  },
  arrowCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(212,175,55,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  safetyCard: {
    borderRadius: 16,
    padding: 14,
    backgroundColor: 'rgba(45,90,76,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(45,90,76,0.24)',
  },
  safetyText: {
    fontFamily: theme.typography.body,
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.62)',
    lineHeight: 17,
    textAlign: 'center',
  },
});
