import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, Headphones, Play, WifiOff } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomNav from '../../../components/navigation/BottomNav';
import SoundPlayer from '../../../components/sound-healing/SoundPlayer';
import { LAYOUT_TOKENS } from '../../../components/ui/ScreenContainer';
import { SoundTrack } from '../../../constants/soundHealingData';
import { theme } from '../../../constants/theme';
import {
  attachSoundCatalogueAutoRefresh,
  getInitialSoundCatalogue,
  SoundCatalogueSnapshot,
  soundHealingService,
} from '../../../services/soundHealingService';

export default function SoundCategoryScreen() {
  const { categoryId, trackId } = useLocalSearchParams<{ categoryId?: string; trackId?: string }>();
  const [snapshot, setSnapshot] = useState<SoundCatalogueSnapshot>(() => getInitialSoundCatalogue());
  const [activeTrack, setActiveTrack] = useState<SoundTrack | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const insets = useSafeAreaInsets();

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
    soundHealingService
      .refreshCatalogue({ force: true })
      .then((fresh) => setSnapshot(fresh))
      .finally(() => setRefreshing(false));
  }, []);

  const category = useMemo(
    () => snapshot.categories.find((item) => item.id === categoryId),
    [snapshot.categories, categoryId]
  );

  const tracks = useMemo(
    () => snapshot.tracksByPlaylist[categoryId || ''] || [],
    [snapshot.tracksByPlaylist, categoryId]
  );

  useEffect(() => {
    if (trackId && tracks.length > 0) {
      const matched = tracks.find((t) => t.id === trackId);
      if (matched) {
        setActiveTrack(matched);
      }
    }
  }, [trackId, tracks]);

  const navBottomOffset = Math.max(LAYOUT_TOKENS.BOTTOM_NAV_MARGIN, insets.bottom + 4);
  const bottomPadding = navBottomOffset + LAYOUT_TOKENS.BOTTOM_NAV_HEIGHT + LAYOUT_TOKENS.GAP_PADDING + 40;

  if (!category) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View style={styles.missingState}>
          <Text style={styles.missingTitle}>Playlist unavailable</Text>
          <Pressable style={styles.primaryButton} onPress={() => router.replace('/(tabs)/sound-healing' as any)}>
            <Text style={styles.primaryButtonText}>Back to sound healing</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <View style={[styles.ambientOrb, styles.ambientOne]} />
      <View style={[styles.ambientOrb, styles.ambientTwo]} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.gold}
            colors={[theme.colors.gold]}
          />
        }
      >
        <Animated.View entering={FadeInDown.duration(400)} style={styles.header}>
          <View style={styles.headerRow}>
            <Pressable style={styles.backButton} onPress={() => router.replace('/(tabs)/sound-healing' as any)}>
              <ArrowLeft size={18} color="#FFFFFF" />
            </Pressable>
            <Headphones size={16} color="rgba(255,255,255,0.5)" />
          </View>

          <View style={styles.heroCard}>
            {category.coverImageUrl ? (
              <Image
                source={{ uri: category.coverImageUrl }}
                style={styles.heroImage}
                contentFit="cover"
                transition={400}
              />
            ) : category.coverImage ? (
              <Image
                source={category.coverImage}
                style={styles.heroImage}
                contentFit="cover"
                transition={400}
              />
            ) : (
              <LinearGradient colors={category.colors} style={StyleSheet.absoluteFill} />
            )}
            <LinearGradient
              colors={['rgba(0,0,0,0.28)', 'rgba(0,0,0,0.82)']}
              style={styles.heroOverlay}
            />
            <View style={styles.heroOrb} />
            <View style={styles.heroContent}>
              <View style={styles.heroIcon}>
                <Text style={styles.heroEmoji}>{category.icon}</Text>
              </View>
              <View style={styles.heroCopy}>
                <Text style={styles.title}>{category.sanskritTitle}</Text>
                <Text style={styles.subtitle}>{category.subtitle}</Text>
                <Text style={styles.description}>{category.description}</Text>
                <View style={styles.metaRow}>
                  <View style={styles.moodPill}>
                    <Text style={styles.moodText}>{tracks.length} {tracks.length === 1 ? 'track' : 'tracks'}</Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </Animated.View>

        {snapshot.isOffline && (
          <View style={styles.offlineBanner}>
            <WifiOff size={15} color={theme.colors.gold} />
            <Text style={styles.offlineText}>
              Offline mode: cached track info is visible. Internet connection required to play audio.
            </Text>
          </View>
        )}

        <Animated.View entering={FadeInDown.duration(400).delay(100)} style={styles.section}>
          <Text style={styles.sectionTitle}>Tracks</Text>
          {tracks.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>No audio tracks published yet</Text>
              <Text style={styles.emptySubtitle}>
                Pull down to refresh once new licensed audio tracks are published to Firebase Storage for {category.sanskritTitle}.
              </Text>
            </View>
          ) : (
            <View style={styles.trackList}>
              {tracks.map((track) => (
                <Pressable
                  key={track.id}
                  style={styles.trackCard}
                  onPress={() => setActiveTrack(track)}
                >
                  <View style={styles.trackIcon}>
                    <Text style={styles.trackEmoji}>{track.icon}</Text>
                  </View>
                  <View style={styles.trackCopy}>
                    <Text style={styles.trackTitle}>{track.title}</Text>
                    <Text style={styles.trackArtist} numberOfLines={1}>
                      {track.artist || 'Unknown artist'}
                    </Text>
                    {!!track.description && (
                      <Text style={styles.trackDescription} numberOfLines={1}>
                        {track.description}
                      </Text>
                    )}
                    <View style={styles.trackMetaRow}>
                      <View style={styles.trackMoodPill}>
                        <Text style={styles.trackMoodText}>{track.moodTag}</Text>
                      </View>
                      <Text style={styles.trackDuration}>{track.duration}</Text>
                      {!!track.licenseType && (
                        <Text style={styles.trackLicense} numberOfLines={1}>
                          · {track.licenseType}
                        </Text>
                      )}
                    </View>
                  </View>
                  <View style={styles.playButton}>
                    <Play size={16} color="#FFFFFF" fill="#FFFFFF" style={styles.playOffset} />
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </Animated.View>

        <Animated.View entering={FadeInDown.duration(400).delay(200)} style={styles.tipCard}>
          <Text style={styles.tipText}>
            Listen at a comfortable volume in a quiet space. Headphones can offer a more immersive experience. Audio streams online and is intended for relaxation and mindfulness.
          </Text>
        </Animated.View>
      </ScrollView>

      <BottomNav />
      <SoundPlayer
        track={activeTrack}
        playlist={tracks}
        onTrackChange={setActiveTrack}
        onClose={() => setActiveTrack(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  ambientOrb: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 0.13,
  },
  ambientOne: {
    width: 200,
    height: 200,
    top: '8%',
    right: -70,
    backgroundColor: theme.colors.healingGreen,
  },
  ambientTwo: {
    width: 150,
    height: 150,
    bottom: '32%',
    left: -55,
    backgroundColor: theme.colors.gold,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 130,
  },
  header: {
    marginBottom: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroCard: {
    borderRadius: 24,
    overflow: 'hidden',
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  heroImage: {
    ...StyleSheet.absoluteFillObject,
    resizeMode: 'cover',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  heroOrb: {
    position: 'absolute',
    top: -34,
    right: -34,
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  heroContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heroIcon: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEmoji: {
    fontSize: 30,
  },
  heroCopy: {
    flex: 1,
  },
  title: {
    fontFamily: theme.typography.display,
    fontSize: 23,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  subtitle: {
    fontFamily: theme.typography.body,
    fontSize: 12.5,
    fontWeight: '600',
    color: theme.colors.gold,
    marginTop: 2,
  },
  description: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.75)',
    lineHeight: 17,
    marginTop: 5,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  moodPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  moodText: {
    fontFamily: theme.typography.body,
    fontSize: 10.5,
    color: '#FFFFFF',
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
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.84)',
    lineHeight: 16,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontFamily: theme.typography.display,
    fontSize: 17,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 14,
  },
  emptyCard: {
    borderRadius: 18,
    padding: 20,
    backgroundColor: '#121C16',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
  },
  emptyTitle: {
    fontFamily: theme.typography.display,
    fontSize: 16,
    color: '#FFFFFF',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.62)',
    textAlign: 'center',
    lineHeight: 18,
  },
  trackList: {
    gap: 12,
  },
  trackCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 18,
    backgroundColor: '#121C16',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  trackIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: 'rgba(45,90,76,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackEmoji: {
    fontSize: 22,
  },
  trackCopy: {
    flex: 1,
  },
  trackTitle: {
    fontFamily: theme.typography.body,
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  trackArtist: {
    fontFamily: theme.typography.body,
    fontSize: 11.5,
    color: theme.colors.gold,
    marginTop: 2,
  },
  trackDescription: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: 'rgba(255,255,255,0.58)',
    marginTop: 2,
  },
  trackMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 7,
  },
  trackMoodPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: 'rgba(45,90,76,0.2)',
  },
  trackMoodText: {
    fontFamily: theme.typography.body,
    fontSize: 9.5,
    color: theme.colors.healingGreenLight,
  },
  trackDuration: {
    fontFamily: theme.typography.body,
    fontSize: 10,
    color: 'rgba(255,255,255,0.5)',
  },
  trackLicense: {
    fontFamily: theme.typography.body,
    fontSize: 10,
    color: 'rgba(255,255,255,0.4)',
  },
  playButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playOffset: {
    marginLeft: 2,
  },
  tipCard: {
    borderRadius: 16,
    padding: 16,
    backgroundColor: 'rgba(45,90,76,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(45,90,76,0.2)',
    alignItems: 'center',
  },
  tipText: {
    fontFamily: theme.typography.body,
    fontSize: 11.5,
    color: 'rgba(255,255,255,0.58)',
    textAlign: 'center',
    lineHeight: 17,
  },
  missingState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  missingTitle: {
    fontFamily: theme.typography.display,
    fontSize: 22,
    color: '#FFFFFF',
    marginBottom: 16,
  },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 14,
  },
  primaryButtonText: {
    fontFamily: theme.typography.body,
    fontSize: 13,
    fontWeight: '600',
    color: theme.colors.primaryForeground,
  },
});
