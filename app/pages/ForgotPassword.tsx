import { router, Stack, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ForgotPasswordContent } from '../../components/auth/ForgotPasswordModal';

export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const initialEmail = typeof params.email === 'string' ? params.email : '';

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/pages/Auth');
    }
  };

  const handleCancelToSignIn = () => {
    router.replace('/pages/Auth');
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style="dark" />
      <ForgotPasswordContent
        initialEmail={initialEmail}
        onBack={handleBack}
        onCancelToSignIn={handleCancelToSignIn}
      />
    </>
  );
}
