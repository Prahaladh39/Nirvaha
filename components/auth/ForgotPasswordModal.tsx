import { Image } from 'expo-image';
import { sendPasswordResetEmail } from 'firebase/auth';
import { CheckCircle } from 'lucide-react-native';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import mailSvg from '../../assets/images/auth/mail.svg';
import { auth } from '../../config/firebase';
import {
  AUTH_COLORS,
  AUTH_FONTS,
  authSharedStyles,
  isValidAuthEmail,
  mapPasswordResetRequestError,
} from './authDesignTokens';
import AuthHeader from './AuthHeader';

const COOLDOWN_SECONDS = 60;

interface ForgotPasswordContentProps {
  initialEmail?: string;
  onBack: () => void;
  onCancelToSignIn: () => void;
}

/**
 * Shared Forgot Password flow (Step 1 of 3 & Step 2 of 3).
 * Step 1 matches Figma frame "06. Forgot & Reset Password" (441:238) directly.
 * Step 2 uses the exact same palette, typography, and spacing tokens.
 */
export function ForgotPasswordContent({
  initialEmail = '',
  onBack,
  onCancelToSignIn,
}: ForgotPasswordContentProps) {
  const [email, setEmail] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [focused, setFocused] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const submittingRef = useRef(false);

  useEffect(() => {
    if (initialEmail && !email) {
      setEmail(initialEmail);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialEmail]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSendReset = async () => {
    if (submittingRef.current || loading) return;

    setFormError(null);
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      const msg = 'Please enter your email address.';
      setEmailError(msg);
      Toast.show({ type: 'error', text1: 'Required field', text2: msg });
      return;
    }

    if (!isValidAuthEmail(trimmedEmail)) {
      const msg = 'Please enter a valid email address.';
      setEmailError(msg);
      Toast.show({ type: 'error', text1: 'Invalid email', text2: msg });
      return;
    }

    setEmailError(null);

    if (cooldown > 0) {
      Toast.show({
        type: 'error',
        text1: 'Please wait',
        text2: `You can request another link in ${cooldown} seconds.`,
      });
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      setIsSent(true);
      setCooldown(COOLDOWN_SECONDS);

      Toast.show({
        type: 'success',
        text1: 'Verification sent',
        text2: 'If an account exists with this email address, a recovery link has been sent.',
      });
    } catch (error: any) {
      // Suppress auth/user-not-found to prevent account enumeration
      if (error?.code === 'auth/user-not-found') {
        setIsSent(true);
        setCooldown(COOLDOWN_SECONDS);
        Toast.show({
          type: 'success',
          text1: 'Verification sent',
          text2: 'If an account exists with this email address, a recovery link has been sent.',
        });
        return;
      }

      const message = mapPasswordResetRequestError(error?.code);
      setFormError(message);
      Toast.show({
        type: 'error',
        text1: 'Reset failed',
        text2: message,
      });
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const handleOpenMailApp = async () => {
    try {
      if (Platform.OS === 'ios') {
        await Linking.openURL('message:');
      } else {
        await Linking.openURL('mailto:');
      }
    } catch {
      Toast.show({
        type: 'error',
        text1: 'Could not open mail app',
        text2: 'Please open your email client manually.',
      });
    }
  };

  const handleHeaderBack = () => {
    if (isSent) {
      setIsSent(false);
      setFormError(null);
      return;
    }
    onBack();
  };

  const isSubmitDisabled = loading || cooldown > 0;

  return (
    <SafeAreaView style={authSharedStyles.safeRoot} edges={['top', 'bottom', 'left', 'right']}>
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
              onBack={handleHeaderBack}
              rightLabel={isSent ? 'Step 2 of 3' : 'Step 1 of 3'}
              rightVariant="step"
              backAccessibilityLabel={isSent ? 'Back to email entry' : 'Go back'}
            />

            <View style={authSharedStyles.mainSection}>
              {!isSent ? (
                <View style={styles.formBlock}>
                  <View style={authSharedStyles.headingBlock}>
                    <Text style={authSharedStyles.heading}>
                      Recover your account access.
                    </Text>
                    <Text style={authSharedStyles.subtitle}>
                      Enter the email linked to your Nirvaha account and we will send a verification link.
                    </Text>
                  </View>

                  <View style={styles.formFields}>
                    <View>
                      <Text style={authSharedStyles.label}>Email address</Text>
                      <View
                        style={[
                          authSharedStyles.inputWrapper,
                          focused && authSharedStyles.inputWrapperFocused,
                          !!emailError && authSharedStyles.inputWrapperError,
                        ]}
                      >
                        <Image
                          source={mailSvg}
                          style={authSharedStyles.inputIcon}
                          contentFit="contain"
                        />
                        <TextInput
                          style={authSharedStyles.input}
                          value={email}
                          onChangeText={(text) => {
                            setEmail(text);
                            if (emailError) setEmailError(null);
                            if (formError) setFormError(null);
                          }}
                          onFocus={() => setFocused(true)}
                          onBlur={() => setFocused(false)}
                          placeholder="ananya@prana.in"
                          placeholderTextColor={AUTH_COLORS.textSecondary}
                          keyboardType="email-address"
                          autoCapitalize="none"
                          autoCorrect={false}
                          autoComplete="email"
                          textContentType="emailAddress"
                          returnKeyType="done"
                          onSubmitEditing={handleSendReset}
                          editable={!loading}
                          accessibilityLabel="Email address"
                        />
                      </View>
                      {emailError ? (
                        <Text style={authSharedStyles.fieldError}>{emailError}</Text>
                      ) : null}
                    </View>

                    {formError ? (
                      <View style={authSharedStyles.bannerError} accessibilityRole="alert">
                        <Text style={authSharedStyles.bannerErrorText}>{formError}</Text>
                      </View>
                    ) : null}

                    <Pressable
                      style={({ pressed }) => [
                        authSharedStyles.primaryButton,
                        pressed && !isSubmitDisabled && authSharedStyles.primaryButtonPressed,
                        isSubmitDisabled && authSharedStyles.primaryButtonDisabled,
                      ]}
                      onPress={handleSendReset}
                      disabled={isSubmitDisabled}
                      accessibilityRole="button"
                      accessibilityLabel="Send recovery link"
                      accessibilityState={{ disabled: isSubmitDisabled, busy: loading }}
                    >
                      {loading ? (
                        <ActivityIndicator color={AUTH_COLORS.onPrimary} />
                      ) : (
                        <Text style={authSharedStyles.primaryButtonText}>
                          {cooldown > 0 ? `Request link in ${cooldown}s` : 'Send recovery link'}
                        </Text>
                      )}
                    </Pressable>
                  </View>
                </View>
              ) : (
                <View style={styles.sentBlock}>
                  <View style={styles.iconCircle}>
                    <CheckCircle size={28} color={AUTH_COLORS.primary} strokeWidth={1.75} />
                  </View>

                  <View style={styles.sentHeadingBlock}>
                    <Text style={authSharedStyles.heading}>Check your email.</Text>
                    <Text style={authSharedStyles.subtitle}>
                      If an account exists for{' '}
                      <Text style={styles.emailHighlight}>{email.trim()}</Text>, we have sent a
                      secure recovery link to reset your password.
                    </Text>
                  </View>

                  <View style={styles.instructionsCard}>
                    <Text style={styles.instructionLine}>
                      • The link may take a few minutes to arrive.
                    </Text>
                    <Text style={styles.instructionLine}>
                      • Check your Spam or Junk folder if you do not see it.
                    </Text>
                    <Text style={styles.instructionLine}>
                      • For your security, the link expires after a short period and can only be used once.
                    </Text>
                  </View>

                  {formError ? (
                    <View style={[authSharedStyles.bannerError, styles.fullWidth]} accessibilityRole="alert">
                      <Text style={authSharedStyles.bannerErrorText}>{formError}</Text>
                    </View>
                  ) : null}

                  <View style={styles.sentActions}>
                    <Pressable
                      style={({ pressed }) => [
                        authSharedStyles.primaryButton,
                        pressed && authSharedStyles.primaryButtonPressed,
                      ]}
                      onPress={handleOpenMailApp}
                      accessibilityRole="button"
                      accessibilityLabel="Open mail app"
                    >
                      <Text style={authSharedStyles.primaryButtonText}>Open mail app</Text>
                    </Pressable>

                    <Pressable
                      style={({ pressed }) => [
                        authSharedStyles.secondaryButton,
                        pressed && !isSubmitDisabled && styles.secondaryPressed,
                        isSubmitDisabled && styles.secondaryDisabled,
                      ]}
                      onPress={handleSendReset}
                      disabled={isSubmitDisabled}
                      accessibilityRole="button"
                      accessibilityLabel={
                        cooldown > 0 ? `Resend link in ${cooldown} seconds` : 'Resend recovery link'
                      }
                      accessibilityState={{ disabled: isSubmitDisabled, busy: loading }}
                    >
                      {loading ? (
                        <ActivityIndicator color={AUTH_COLORS.primary} />
                      ) : (
                        <Text style={authSharedStyles.secondaryButtonText}>
                          {cooldown > 0 ? `Resend link in ${cooldown}s` : 'Resend recovery link'}
                        </Text>
                      )}
                    </Pressable>
                  </View>
                </View>
              )}
            </View>

            <View style={authSharedStyles.footer}>
              <Pressable
                onPress={onCancelToSignIn}
                style={authSharedStyles.textLinkButton}
                hitSlop={8}
                accessibilityRole="link"
                accessibilityLabel="Cancel and return to sign in"
              >
                <Text style={authSharedStyles.textLinkText}>Cancel and return to sign in</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

interface ForgotPasswordModalProps {
  visible: boolean;
  onClose: () => void;
  initialEmail?: string;
}

export default function ForgotPasswordModal({
  visible,
  onClose,
  initialEmail = '',
}: ForgotPasswordModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <ForgotPasswordContent
        initialEmail={initialEmail}
        onBack={onClose}
        onCancelToSignIn={onClose}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  formBlock: {
    width: '100%',
  },
  formFields: {
    gap: 20,
    width: '100%',
  },
  sentBlock: {
    width: '100%',
    gap: 20,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 9999,
    backgroundColor: AUTH_COLORS.surface,
    borderWidth: 1,
    borderColor: AUTH_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sentHeadingBlock: {
    gap: 8,
  },
  emailHighlight: {
    fontFamily: AUTH_FONTS.sansBold,
    color: AUTH_COLORS.textPrimary,
  },
  instructionsCard: {
    backgroundColor: AUTH_COLORS.surface,
    borderWidth: 1,
    borderColor: AUTH_COLORS.border,
    padding: 16,
    gap: 8,
  },
  instructionLine: {
    fontFamily: AUTH_FONTS.sans,
    fontSize: 13,
    lineHeight: 19,
    color: AUTH_COLORS.textSecondary,
  },
  sentActions: {
    gap: 12,
    width: '100%',
  },
  secondaryPressed: {
    opacity: 0.8,
  },
  secondaryDisabled: {
    opacity: 0.55,
  },
  fullWidth: {
    width: '100%',
  },
});
