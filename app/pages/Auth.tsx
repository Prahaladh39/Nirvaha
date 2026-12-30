import { router, Stack, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, { FadeInRight, FadeInUp, FadeOutLeft } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ParticleOverlay } from '../../components/ParticleOverlay';
import {
  AUTH_COLORS,
  AUTH_FONTS,
  authSharedStyles,
} from '../../components/auth/authDesignTokens';
import AuthHeader from '../../components/auth/AuthHeader';
import CreateAccountForm from '../../components/auth/CreateAccountForm';
import SignInForm from '../../components/auth/SignInForm';
import TrustBar from '../../components/auth/TrustBar';
import { theme } from '../../constants/theme';
import o1 from './images/nirvaha-logo.png';

export default function AuthPage() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [activeTab, setActiveTab] = useState<'signin' | 'create'>(
    params.tab === 'create' ? 'create' : 'signin'
  );

  const handleBackFromSignIn = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/pages/Welcome');
    }
  };

  if (activeTab === 'signin') {
    return (
      <SafeAreaView style={authSharedStyles.safeRoot} edges={['top', 'bottom', 'left', 'right']}>
        <Stack.Screen options={{ headerShown: false }} />
        <StatusBar style="dark" />
        <KeyboardAvoidingView
          style={authSharedStyles.keyboardView}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={authSharedStyles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            <View style={authSharedStyles.pageContainer}>
              <AuthHeader
                onBack={handleBackFromSignIn}
                rightLabel="Nirvaha"
                rightVariant="wordmark"
                backAccessibilityLabel="Go back"
              />

              <View style={authSharedStyles.mainSection}>
                <View style={authSharedStyles.headingBlock}>
                  <Text style={authSharedStyles.heading}>
                    {'Welcome back to\nyour sanctuary.'}
                  </Text>
                  <Text style={authSharedStyles.subtitle}>
                    Sign in to continue your practices, private journal, and upcoming bookings.
                  </Text>
                </View>

                <SignInForm />
              </View>

              <View style={authSharedStyles.footer}>
                <View style={styles.footerRow}>
                  <Text style={styles.footerPrompt}>New to Nirvaha? </Text>
                  <Pressable
                    onPress={() => setActiveTab('create')}
                    hitSlop={8}
                    accessibilityRole="link"
                    accessibilityLabel="Create account"
                  >
                    <Text style={styles.footerLink}>Create account</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // Create Account tab preserves existing untouched CreateAccountForm layout
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        bounces={false}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.container}>
          <Stack.Screen options={{ headerShown: false }} />

          <ParticleOverlay />

          <View
            style={[
              styles.ambientOrb,
              { width: 340, height: 340, top: '10%', left: '5%', backgroundColor: theme.colors.healingGreen },
            ]}
          />
          <View
            style={[
              styles.ambientOrb,
              { width: 280, height: 280, bottom: '5%', right: '8%', backgroundColor: theme.colors.gold },
            ]}
          />
          <View
            style={[
              styles.ambientOrb,
              { width: 180, height: 180, top: '50%', right: '25%', backgroundColor: theme.colors.healingGreenLight, opacity: 0.1 },
            ]}
          />

          <Animated.View entering={FadeInUp.duration(700)} style={styles.contentWrapper}>
            <View style={styles.headerContainer}>
              <Image source={o1} style={styles.logo} resizeMode="contain" />
              <Animated.Text
                key="create"
                entering={FadeInUp.duration(400).delay(100)}
                style={styles.subtitle}
              >
                Begin your journey with clarity and calm
              </Animated.Text>
            </View>

            <View style={styles.glassCard}>
              <View style={styles.tabSwitcher}>
                <Pressable
                  onPress={() => setActiveTab('signin')}
                  style={styles.tabItemContainer}
                >
                  <Text style={styles.tabItemText}>Sign In</Text>
                </Pressable>
                <Pressable
                  onPress={() => setActiveTab('create')}
                  style={[styles.tabItemContainer, styles.tabItemContainerActive]}
                >
                  <Text style={[styles.tabItemText, styles.tabItemTextActive]}>
                    Create Account
                  </Text>
                </Pressable>
              </View>

              <View style={styles.formContainer}>
                <Animated.View key="create" entering={FadeInRight.duration(300)} exiting={FadeOutLeft.duration(300)}>
                  <CreateAccountForm />
                </Animated.View>
              </View>
            </View>

            <TrustBar />
          </Animated.View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
  },
  footerPrompt: {
    fontFamily: AUTH_FONTS.sans,
    fontSize: 14,
    lineHeight: 21,
    color: AUTH_COLORS.textSecondary,
  },
  footerLink: {
    fontFamily: AUTH_FONTS.sansBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.1,
    color: AUTH_COLORS.primary,
  },
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 32,
    minHeight: '100%',
  },
  ambientOrb: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 0.15,
    filter: 'blur(60px)',
  },
  contentWrapper: {
    width: '100%',
    maxWidth: 420,
    zIndex: 10,
    alignItems: 'center',
  },
  headerContainer: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logo: {
    width: 450,
    height: 150,
    marginBottom: 16,
  },
  subtitle: {
    fontFamily: theme.typography.display,
    fontSize: 18,
    color: theme.colors.mutedForeground,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  glassCard: {
    backgroundColor: '#EEF1EB',
    borderRadius: 24,
    padding: 24,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.05,
    shadowRadius: 20,
    elevation: 2,
  },
  tabSwitcher: {
    flexDirection: 'row',
    marginBottom: 24,
    backgroundColor: '#E6EBE4',
    borderRadius: 20,
    padding: 4,
  },
  tabItemContainer: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabItemContainerActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  tabItemText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 15,
    color: theme.colors.mutedForeground,
  },
  tabItemTextActive: {
    color: theme.colors.foreground,
  },
  formContainer: {
    minHeight: 250,
  },
});
