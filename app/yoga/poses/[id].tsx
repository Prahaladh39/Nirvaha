import React, { useEffect, useState } from 'react';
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
  AlertCircle,
  ChevronLeft,
  Clock,
  ShieldAlert,
  Wind,
} from 'lucide-react-native';
import { fetchPublishedPoseById } from '../../../services/yogaService';
import {
  DEFAULT_YOGA_SAFETY_NOTICE,
  YOGA_CATEGORY_LABELS,
  YOGA_DIFFICULTY_LABELS,
  type YogaPose,
} from '../../../types/yoga';
import { theme } from '../../../constants/theme';

export default function YogaPoseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [pose, setPose] = useState<YogaPose | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadPose = async () => {
      try {
        setLoading(true);
        const fetched = id ? await fetchPublishedPoseById(String(id)) : null;
        if (active) setPose(fetched);
      } catch {
        if (active) setPose(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadPose();
    return () => {
      active = false;
    };
  }, [id]);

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
          {pose?.englishName || 'Yoga Pose Guide'}
        </Text>
        <View style={{ width: 38 }} />
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="small" color={theme.colors.gold} />
        </View>
      ) : !pose ? (
        <View style={styles.centerBox}>
          <AlertCircle size={32} color={theme.colors.gold} />
          <Text style={styles.unavailableTitle}>Pose Unavailable</Text>
          <Text style={styles.unavailableText}>
            This yoga pose is unpublished, archived, or no longer available.
          </Text>
          <Pressable style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backBtnText}>Return to Yoga Studio</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={{ paddingBottom: insets.bottom + 36 }}
        >
          <View style={styles.mediaHero}>
            <Image
              source={{ uri: pose.media.imageUrl }}
              style={styles.heroImg}
              contentFit="contain"
              cachePolicy="memory-disk"
              recyclingKey={pose.id}
            />
          </View>

          <View style={styles.content}>
            <View style={styles.badges}>
              <Text style={styles.badgeText}>
                {YOGA_CATEGORY_LABELS[pose.category]} · {YOGA_DIFFICULTY_LABELS[pose.difficulty]}
              </Text>
              <View style={styles.durationPill}>
                <Clock size={12} color={theme.colors.gold} />
                <Text style={styles.durationText}>{pose.durationSeconds} sec</Text>
              </View>
            </View>

            <Text style={styles.title}>{pose.englishName}</Text>
            {Boolean(pose.sanskritName) && (
              <Text style={styles.sanskrit}>{pose.sanskritName}</Text>
            )}
            <Text style={styles.shortDesc}>{pose.shortDescription}</Text>

            <View style={styles.sectionCard}>
              <Text style={styles.sectionHeading}>Step-by-Step Guidance</Text>
              <Text style={styles.bodyText}>{pose.detailedInstructions}</Text>
            </View>

            {Boolean(pose.breathingInstructions) && (
              <View style={styles.sectionCard}>
                <View style={styles.headingIconRow}>
                  <Wind size={16} color={theme.colors.healingGreenLight} />
                  <Text style={styles.sectionHeading}>Breathing Focus</Text>
                </View>
                <Text style={styles.bodyText}>{pose.breathingInstructions}</Text>
              </View>
            )}

            <View style={styles.safetyCard}>
              <View style={styles.headingIconRow}>
                <ShieldAlert size={16} color={theme.colors.gold} />
                <Text style={styles.safetyHeading}>Safety & Mindful Practice Notes</Text>
              </View>
              {Boolean(pose.safetyNotes) && (
                <Text style={styles.safetyBody}>{pose.safetyNotes}</Text>
              )}
              <Text style={styles.safetyDisclaimer}>{DEFAULT_YOGA_SAFETY_NOTICE}</Text>
            </View>
          </View>
        </ScrollView>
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
  backBtn: {
    marginTop: 8,
    backgroundColor: theme.colors.healingGreen,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
  },
  backBtnText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 13,
    color: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  mediaHero: {
    height: 270,
    backgroundColor: '#121C16',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  heroImg: {
    width: '100%',
    height: '100%',
  },
  content: {
    padding: 20,
    gap: 14,
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badgeText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    color: theme.colors.healingGreenLight,
  },
  durationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(212, 175, 55, 0.14)',
  },
  durationText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    color: theme.colors.gold,
  },
  title: {
    fontFamily: theme.typography.display,
    fontSize: 25,
    color: '#FFFFFF',
  },
  sanskrit: {
    fontFamily: theme.typography.body,
    fontSize: 15,
    fontStyle: 'italic',
    color: 'rgba(255,255,255,0.66)',
    marginTop: -6,
  },
  shortDesc: {
    fontFamily: theme.typography.body,
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.82)',
  },
  sectionCard: {
    borderRadius: 16,
    backgroundColor: '#121C16',
    borderWidth: 1,
    borderColor: 'rgba(163, 189, 177, 0.16)',
    padding: 16,
    gap: 8,
  },
  headingIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionHeading: {
    fontFamily: theme.typography.display,
    fontSize: 16,
    color: '#FFFFFF',
  },
  bodyText: {
    fontFamily: theme.typography.body,
    fontSize: 14,
    lineHeight: 22,
    color: 'rgba(255,255,255,0.82)',
  },
  safetyCard: {
    borderRadius: 16,
    backgroundColor: 'rgba(212, 175, 55, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(212, 175, 55, 0.25)',
    padding: 16,
    gap: 8,
  },
  safetyHeading: {
    fontFamily: theme.typography.display,
    fontSize: 15,
    color: theme.colors.gold,
  },
  safetyBody: {
    fontFamily: theme.typography.body,
    fontSize: 13,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.86)',
  },
  safetyDisclaimer: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    lineHeight: 16,
    color: 'rgba(255,255,255,0.62)',
  },
  pressed: {
    opacity: 0.8,
  },
});
