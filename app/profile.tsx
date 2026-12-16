import React from 'react';
import { Text, StyleSheet, ScrollView } from 'react-native';
import ScreenContainer, { LAYOUT_TOKENS } from '../components/ui/ScreenContainer';
import { Stack } from 'expo-router';
import Animated, { FadeIn } from 'react-native-reanimated';
import ProfileHeader from '../components/profile/ProfileHeader';
import JourneyCard from '../components/profile/JourneyCard';
import PersonalStats from '../components/profile/PersonalStats';
import ProgressBadgesSection from '../components/profile/ProgressBadgesSection';
import ChallengesCouponsSection from '../components/profile/ChallengesCouponsSection';
import SettingsSection from '../components/profile/SettingsSection';
import BottomNav from '../components/navigation/BottomNav';
import { theme } from '../constants/theme';

export default function ProfileScreen() {
  return (
    <ScreenContainer statusBarStyle="light" style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      
      <Animated.View 
        entering={FadeIn.duration(400)}
        style={styles.content}
      >
        <ScrollView 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <ProfileHeader />
          <JourneyCard />
          <PersonalStats />
          <ProgressBadgesSection />
          <ChallengesCouponsSection />
          <SettingsSection />

          <Text style={styles.footerQuote}>
            {"\"Your space, your pace\""}
          </Text>
        </ScrollView>
      </Animated.View>

      <BottomNav />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    // Clear the floating BottomNav: nav height + nav margin + breathing room
    paddingBottom: LAYOUT_TOKENS.BOTTOM_NAV_HEIGHT + LAYOUT_TOKENS.BOTTOM_NAV_MARGIN + LAYOUT_TOKENS.GAP_PADDING,
  },
  footerQuote: {
    fontFamily: theme.typography.display,
    fontSize: 14,
    fontStyle: 'italic',
    color: 'rgba(255,255,255,0.4)',
    textAlign: 'center',
    marginBottom: 40,
  }
});

