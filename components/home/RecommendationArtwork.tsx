import React, { useState } from 'react';
import { StyleSheet, Text, View, ImageSourcePropType } from 'react-native';
import { Image } from 'expo-image';
import { LocalArtworkKey, RecommendationArtworkRef } from '../../types/recommendations';

const LOCAL_ARTWORK_MAP: Record<LocalArtworkKey, ImageSourcePropType> = {
  'healing-vibes': require('../../assets/images/sound-healing/healing-vibes.png'),
  'ancient-music': require('../../assets/images/sound-healing/ancient-music.png'),
  'nature-therapy': require('../../assets/images/sound-healing/nature-therapy.png'),
  'collection-bg': require('../../assets/images/collection-bg.png'),
  'mood-balance': require('../../assets/images/moods/balance.jpg'),
  'mood-bliss': require('../../assets/images/moods/bliss.jpg'),
  'mood-calm': require('../../assets/images/moods/calm.jpg'),
  'mood-clarity': require('../../assets/images/moods/clarity.jpg'),
  'mood-energy': require('../../assets/images/moods/energy.jpg'),
  'mood-focus': require('../../assets/images/moods/focus.jpg'),
  'mood-gratitude': require('../../assets/images/moods/gratitude.jpg'),
  'mood-reflection': require('../../assets/images/moods/refelection.jpg'),
};

interface RecommendationArtworkProps {
  artwork?: RecommendationArtworkRef;
  fallbackIcon: string;
  accentColor: string;
  size: number;
  borderRadius?: number;
}

export default function RecommendationArtwork({
  artwork,
  fallbackIcon,
  accentColor,
  size,
  borderRadius = 16,
}: RecommendationArtworkProps) {
  const [imageError, setImageError] = useState(false);

  const resolvedSource: ImageSourcePropType | { uri: string } | null = (() => {
    if (!artwork || imageError) return null;
    if (artwork.type === 'local') {
      return LOCAL_ARTWORK_MAP[artwork.key] ?? null;
    }
    if (artwork.type === 'uri' && artwork.uri) {
      return { uri: artwork.uri };
    }
    return null;
  })();

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius,
          backgroundColor: `${accentColor}26`,
          borderColor: `${accentColor}4D`,
        },
      ]}
    >
      {resolvedSource ? (
        <Image
          source={resolvedSource}
          style={styles.image}
          contentFit="cover"
          transition={250}
          onError={() => setImageError(true)}
        />
      ) : (
        <Text style={[styles.fallbackEmoji, { fontSize: Math.round(size * 0.42) }]}>
          {fallbackIcon || '🌿'}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    flexShrink: 0,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  fallbackEmoji: {
    textAlign: 'center',
  },
});
