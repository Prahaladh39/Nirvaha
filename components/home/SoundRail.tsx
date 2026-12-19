import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ImageSourcePropType } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { ChevronRight, Play } from 'lucide-react-native';
import { router } from 'expo-router';
import { theme } from '../../constants/theme';
import {
  attachSoundCatalogueAutoRefresh,
  getInitialSoundCatalogue,
  SoundCatalogueSnapshot,
  soundHealingService,
} from '../../services/soundHealingService';

export default function SoundRail() {
  const [snapshot, setSnapshot] = useState<SoundCatalogueSnapshot>(() => getInitialSoundCatalogue());

  useEffect(() => {
    let mounted = true;
    const detach = attachSoundCatalogueAutoRefresh((next) => {
      if (mounted) setSnapshot(next);
    });
    soundHealingService.loadCachedCatalogue().then((cached) => {
      if (mounted) setSnapshot(cached);
      return soundHealingService.refreshCatalogue();
    }).then((fresh) => {
      if (mounted && fresh) setSnapshot(fresh);
    }).catch(() => {});

    return () => {
      mounted = false;
      detach();
    };
  }, []);

  return (
    <Animated.View entering={FadeInDown.duration(500).delay(500)} style={styles.container}>
      {/* Section Header */}
      <View style={styles.header}>
        <View style={styles.headerTextContainer}>
          <Text style={styles.title}>Sound Healing</Text>
          <Text style={styles.subtitle}>Seven curated playlists for calm and focus</Text>
        </View>
        <Pressable style={styles.viewAllBtn} onPress={() => router.push('/(tabs)/sound-healing' as any)}>
          <Text style={styles.viewAllText}>View All</Text>
          <ChevronRight size={12} color={theme.colors.gold} />
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {snapshot.categories.map((cat, i) => {
          const isRecommended = i === 0;
          const trackLabel = cat.trackCount === 1 ? '1 track' : `${cat.trackCount} tracks`;
          return (
            <Pressable
              key={cat.id}
              style={styles.card}
              onPress={() => router.push(`/sound-healing/category/${cat.id}` as any)}
            >
              <View style={[styles.cardContainer, isRecommended && styles.recommendedBorder]}>
                {cat.coverImageUrl ? (
                  <Image
                    source={{ uri: cat.coverImageUrl }}
                    style={styles.coverImage}
                    contentFit="cover"
                    transition={400}
                  />
                ) : cat.coverImage ? (
                  <Image
                    source={cat.coverImage as ImageSourcePropType}
                    style={styles.coverImage}
                    contentFit="cover"
                    transition={400}
                  />
                ) : (
                  <View style={[styles.cardBackground, { backgroundColor: cat.colors[0] }]} />
                )}
                <View style={styles.gradientOverlay} />

                {isRecommended && (
                  <View style={styles.forYouPill}>
                    <Text style={styles.forYouText}>FEATURED</Text>
                  </View>
                )}

                <View style={styles.playButton}>
                  <Play size={14} color="#FFFFFF" fill="#FFFFFF" />
                </View>

                <View style={styles.cardContent}>
                  <Text style={styles.cardTitle} numberOfLines={1}>{cat.sanskritTitle}</Text>
                  <Text style={styles.cardSubtitle} numberOfLines={1}>
                    {cat.subtitle} · {trackLabel}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 32,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  headerTextContainer: {
    flex: 1,
  },
  title: {
    fontFamily: theme.typography.display,
    fontSize: 18,
    color: '#FFFFFF',
    fontWeight: '600',
    marginBottom: 2,
  },
  subtitle: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(235, 185, 80, 0.1)',
    borderColor: 'rgba(235, 185, 80, 0.3)',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 4,
  },
  viewAllText: {
    fontFamily: theme.typography.body,
    fontSize: 10,
    color: theme.colors.gold,
    fontWeight: '500',
  },
  scrollContent: {
    paddingHorizontal: 20,
    gap: 12,
  },
  card: {
    width: 172,
  },
  cardContainer: {
    width: 172,
    height: 118,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    justifyContent: 'flex-end',
    padding: 12,
  },
  cardBackground: {
    ...StyleSheet.absoluteFillObject,
  },
  coverImage: {
    ...StyleSheet.absoluteFillObject,
    resizeMode: 'cover',
  },
  gradientOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.48)',
  },
  recommendedBorder: {
    borderWidth: 1,
    borderColor: 'rgba(235, 185, 80, 0.6)',
  },
  forYouPill: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(235, 185, 80, 0.95)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  forYouText: {
    fontFamily: theme.typography.body,
    fontSize: 8,
    fontWeight: '700',
    color: '#000000',
    letterSpacing: 0.5,
  },
  playButton: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: {
    marginTop: 'auto',
  },
  cardTitle: {
    fontFamily: theme.typography.display,
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  cardSubtitle: {
    fontFamily: theme.typography.body,
    fontSize: 10,
    color: 'rgba(255,255,255,0.85)',
  },
});
