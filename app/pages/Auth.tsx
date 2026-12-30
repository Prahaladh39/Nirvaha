import { router, Stack, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AUTH_COLORS,
  AUTH_FONTS,
  authSharedStyles,
} from '../../components/auth/authDesignTokens';
import AuthHeader from '../../components/auth/AuthHeader';
import CreateAccountForm from '../../components/auth/CreateAccountForm';
import SignInForm from '../../components/auth/SignInForm';

export default function AuthPage() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const [activeTab, setActiveTab] = useState<'signin' | 'create'>(
    params.tab === 'create' ? 'create' : 'signin'
  );

  const handleBack = () => {
    if (activeTab === 'create') {
      setActiveTab('signin');
      return;
    }
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/pages/Welcome');
    }
  };

  const isSignIn = activeTab === 'signin';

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
              onBack={handleBack}
              rightLabel="Nirvaha"
              rightVariant="wordmark"
              backAccessibilityLabel={isSignIn ? 'Go back' : 'Back to sign in'}
            />

            <View style={[authSharedStyles.mainSection, !isSignIn && styles.createMainSection]}>
              <View style={authSharedStyles.headingBlock}>
                <Text style={authSharedStyles.heading}>
                  {isSignIn
                    ? 'Welcome back to\nyour sanctuary.'
                    : 'Begin your practice\nwith Nirvaha.'}
                </Text>
                <Text style={authSharedStyles.subtitle}>
                  {isSignIn
                    ? 'Sign in to continue your practices, private journal, and upcoming bookings.'
                    : 'Your reflections and preferences remain private and under your control.'}
                </Text>
              </View>

              {isSignIn ? <SignInForm /> : <CreateAccountForm />}
            </View>

            <View style={authSharedStyles.footer}>
              <View style={styles.footerRow}>
                <Text style={styles.footerPrompt}>
                  {isSignIn ? 'New to Nirvaha? ' : 'Already have an account? '}
                </Text>
                <Pressable
                  onPress={() => setActiveTab(isSignIn ? 'create' : 'signin')}
                  hitSlop={8}
                  accessibilityRole="link"
                  accessibilityLabel={isSignIn ? 'Create account' : 'Sign in'}
                >
                  <Text style={styles.footerLink}>
                    {isSignIn ? 'Create account' : 'Sign in'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  createMainSection: {
    paddingVertical: 24,
  },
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
});
