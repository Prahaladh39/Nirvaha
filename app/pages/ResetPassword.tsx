import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth';
import { AlertCircle, Check, CheckCircle, EyeOff } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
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
import eyeSvg from '../../assets/images/auth/eye.svg';
import lockSvg from '../../assets/images/auth/lock.svg';
import {
  AUTH_COLORS,
  AUTH_FONTS,
  authSharedStyles,
  evaluatePasswordRules,
  mapPasswordResetConfirmError,
} from '../../components/auth/authDesignTokens';
import AuthHeader from '../../components/auth/AuthHeader';
import { auth } from '../../config/firebase';

type ResetScreenState = 'verifying' | 'ready' | 'invalid' | 'success';

function extractResetCodeFromUrl(url: string | null): string {
  if (!url) return '';
  try {
    const parsed = Linking.parse(url);
    const paramCode = parsed.queryParams?.oobCode ?? parsed.queryParams?.code;
    if (typeof paramCode === 'string') return paramCode.trim();
    if (Array.isArray(paramCode) && typeof paramCode[0] === 'string') {
      return paramCode[0].trim();
    }
  } catch {
    // Malformed deep link URL — handled safely as missing token
  }
  return '';
}

/**
 * Reset Password screen (Step 3 of 3).
 * Uses the exact same visual system as Figma frame "06. Forgot & Reset Password" (441:238)
 * because Page 2 only includes Step 1 of 3.
 *
 * Security:
 * - Verifies Firebase action code via verifyPasswordResetCode before showing the form.
 * - Enforces the same password strength rules as CreateAccountForm.tsx.
 * - Submits via confirmPasswordReset and clears passwords from memory immediately.
 * - Never logs reset tokens or passwords.
 */
export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{
    oobCode?: string | string[];
    code?: string | string[];
  }>();
  const linkedUrl = Linking.useURL();

  const rawParamCode = Array.isArray(params.oobCode)
    ? params.oobCode[0]
    : params.oobCode ?? (Array.isArray(params.code) ? params.code[0] : params.code);
  const resetCode = (rawParamCode?.trim() || extractResetCodeFromUrl(linkedUrl)).trim();

  const [screenState, setScreenState] = useState<ResetScreenState>('verifying');
  const [verifiedEmail, setVerifiedEmail] = useState<string>('');
  const [tokenErrorTitle, setTokenErrorTitle] = useState('Invalid reset link');
  const [tokenErrorMessage, setTokenErrorMessage] = useState(
    'This password reset link is missing or invalid. Please request a new recovery link.'
  );
  const [canRetryVerify, setCanRetryVerify] = useState(false);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [confirmTouched, setConfirmTouched] = useState(false);
  const [focusedField, setFocusedField] = useState<'password' | 'confirm' | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submittingRef = useRef(false);
  const confirmInputRef = useRef<TextInput>(null);

  const verifyCode = useCallback(async () => {
    if (!resetCode) {
      setTokenErrorTitle('Reset link missing');
      setTokenErrorMessage(
        'Open this screen from the password reset link sent to your email, or request a new recovery link.'
      );
      setCanRetryVerify(false);
      setScreenState('invalid');
      return;
    }

    setScreenState('verifying');
    setCanRetryVerify(false);
    try {
      const email = await verifyPasswordResetCode(auth, resetCode);
      setVerifiedEmail(email || '');
      setScreenState('ready');
    } catch (error: any) {
      const mapped = mapPasswordResetConfirmError(error?.code);
      setTokenErrorTitle(mapped.title);
      setTokenErrorMessage(mapped.message);
      setCanRetryVerify(error?.code === 'auth/network-request-failed');
      setScreenState('invalid');
    }
  }, [resetCode]);

  useEffect(() => {
    verifyCode();
  }, [verifyCode]);

  const rules = evaluatePasswordRules(password);
  const passwordsMatch = password.length > 0 && password === confirmPassword;
  const showMismatchError = confirmTouched && confirmPassword.length > 0 && !passwordsMatch;
  const showMatchSuccess = confirmTouched && passwordsMatch;

  const handleConfirmReset = async () => {
    if (submittingRef.current || submitting) return;

    setPasswordTouched(true);
    setConfirmTouched(true);
    setFormError(null);

    if (!password || !confirmPassword) {
      setFormError('Please fill in both password fields.');
      return;
    }

    if (!rules.isValid) {
      setFormError('Please ensure your new password meets all security requirements.');
      return;
    }

    if (password !== confirmPassword) {
      setFormError('Passwords do not match.');
      return;
    }

    if (!resetCode) {
      setScreenState('invalid');
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      await confirmPasswordReset(auth, resetCode, password);

      // Clear sensitive inputs from component state immediately
      setPassword('');
      setConfirmPassword('');
      setPasswordTouched(false);
      setConfirmTouched(false);

      setScreenState('success');
      Toast.show({
        type: 'success',
        text1: 'Password updated',
        text2: 'You can now sign in with your new password.',
      });
    } catch (error: any) {
      const mapped = mapPasswordResetConfirmError(error?.code);
      if (mapped.isTokenError) {
        setPassword('');
        setConfirmPassword('');
        setTokenErrorTitle(mapped.title);
        setTokenErrorMessage(mapped.message);
        setCanRetryVerify(false);
        setScreenState('invalid');
      } else {
        setFormError(mapped.message);
      }
      Toast.show({
        type: 'error',
        text1: mapped.title,
        text2: mapped.message,
      });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/pages/Auth');
    }
  };

  const handleGoToForgotPassword = () => {
    router.replace('/pages/ForgotPassword' as any);
  };

  const handleGoToSignIn = () => {
    router.replace('/pages/Auth');
  };

  const ruleItems = [
    { label: 'Minimum 8 characters', met: rules.isMinLength },
    { label: 'At least one uppercase letter (A-Z)', met: rules.hasUppercase },
    { label: 'At least one lowercase letter (a-z)', met: rules.hasLowercase },
    { label: 'At least one number (0-9)', met: rules.hasDigit },
    { label: 'At least one special character (e.g. @, #, $, !)', met: rules.hasSpecialChar },
  ];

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
              rightLabel="Step 3 of 3"
              rightVariant="step"
              backAccessibilityLabel="Go back"
            />

            <View style={authSharedStyles.mainSection}>
              {screenState === 'verifying' && (
                <View style={styles.stateBlock}>
                  <ActivityIndicator size="large" color={AUTH_COLORS.primary} />
                  <Text style={authSharedStyles.heading}>Verifying your link.</Text>
                  <Text style={styles.centeredSubtitle}>
                    Please wait a moment while we validate your secure password reset link.
                  </Text>
                </View>
              )}

              {screenState === 'invalid' && (
                <View style={styles.statusContent}>
                  <View style={[styles.iconCircle, styles.iconCircleError]}>
                    <AlertCircle size={26} color={AUTH_COLORS.errorText} strokeWidth={1.75} />
                  </View>

                  <View style={styles.statusHeadingBlock}>
                    <Text style={authSharedStyles.heading}>{tokenErrorTitle}.</Text>
                    <Text style={authSharedStyles.subtitle}>{tokenErrorMessage}</Text>
                  </View>

                  <View style={styles.actionsStack}>
                    {canRetryVerify ? (
                      <Pressable
                        style={({ pressed }) => [
                          authSharedStyles.primaryButton,
                          pressed && authSharedStyles.primaryButtonPressed,
                        ]}
                        onPress={verifyCode}
                        accessibilityRole="button"
                        accessibilityLabel="Retry verification"
                      >
                        <Text style={authSharedStyles.primaryButtonText}>Try again</Text>
                      </Pressable>
                    ) : null}

                    <Pressable
                      style={({ pressed }) => [
                        canRetryVerify
                          ? authSharedStyles.secondaryButton
                          : authSharedStyles.primaryButton,
                        pressed &&
                          (canRetryVerify
                            ? styles.secondaryPressed
                            : authSharedStyles.primaryButtonPressed),
                      ]}
                      onPress={handleGoToForgotPassword}
                      accessibilityRole="button"
                      accessibilityLabel="Request a new link"
                    >
                      <Text
                        style={
                          canRetryVerify
                            ? authSharedStyles.secondaryButtonText
                            : authSharedStyles.primaryButtonText
                        }
                      >
                        Request a new link
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {screenState === 'ready' && (
                <View style={styles.formBlock}>
                  <View style={authSharedStyles.headingBlock}>
                    <Text style={authSharedStyles.heading}>Create a new password.</Text>
                    <Text style={authSharedStyles.subtitle}>
                      {verifiedEmail ? (
                        <>
                          Choose a strong new password for{' '}
                          <Text style={styles.emailHighlight}>{verifiedEmail}</Text>.
                        </>
                      ) : (
                        'Choose a strong new password to secure your Nirvaha account.'
                      )}
                    </Text>
                  </View>

                  <View style={styles.formFields}>
                    {/* New password */}
                    <View>
                      <Text style={authSharedStyles.label}>New password</Text>
                      <View
                        style={[
                          authSharedStyles.inputWrapper,
                          focusedField === 'password' && authSharedStyles.inputWrapperFocused,
                          passwordTouched &&
                            !rules.isValid &&
                            authSharedStyles.inputWrapperError,
                        ]}
                      >
                        <Image
                          source={lockSvg}
                          style={authSharedStyles.inputIcon}
                          contentFit="contain"
                        />
                        <TextInput
                          style={authSharedStyles.input}
                          value={password}
                          onChangeText={(text) => {
                            setPassword(text);
                            if (!passwordTouched) setPasswordTouched(true);
                            if (formError) setFormError(null);
                          }}
                          onFocus={() => setFocusedField('password')}
                          onBlur={() => {
                            setFocusedField(null);
                            if (password.length > 0) setPasswordTouched(true);
                          }}
                          placeholder="Enter new password"
                          placeholderTextColor={AUTH_COLORS.textSecondary}
                          secureTextEntry={!showPassword}
                          autoCapitalize="none"
                          autoCorrect={false}
                          autoComplete="new-password"
                          textContentType="newPassword"
                          returnKeyType="next"
                          onSubmitEditing={() => confirmInputRef.current?.focus()}
                          editable={!submitting}
                          accessibilityLabel="New password"
                        />
                        <Pressable
                          onPress={() => setShowPassword((prev) => !prev)}
                          style={authSharedStyles.eyeButton}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={showPassword ? 'Hide new password' : 'Show new password'}
                        >
                          {showPassword ? (
                            <EyeOff size={16} color={AUTH_COLORS.textSecondary} />
                          ) : (
                            <Image source={eyeSvg} style={styles.eyeIcon} contentFit="contain" />
                          )}
                        </Pressable>
                      </View>

                      {passwordTouched ? (
                        <View style={styles.checklist}>
                          {ruleItems.map((item) => (
                            <View key={item.label} style={styles.checklistRow}>
                              <View
                                style={[
                                  styles.checkBadge,
                                  item.met ? styles.checkBadgeMet : styles.checkBadgePending,
                                ]}
                              >
                                <Check size={9} color="#FAF7F2" strokeWidth={3} />
                              </View>
                              <Text
                                style={[
                                  styles.checklistText,
                                  item.met && styles.checklistTextMet,
                                ]}
                              >
                                {item.label}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : null}
                    </View>

                    {/* Confirm new password */}
                    <View>
                      <Text style={authSharedStyles.label}>Confirm new password</Text>
                      <View
                        style={[
                          authSharedStyles.inputWrapper,
                          focusedField === 'confirm' && authSharedStyles.inputWrapperFocused,
                          showMismatchError && authSharedStyles.inputWrapperError,
                          showMatchSuccess && authSharedStyles.inputWrapperSuccess,
                        ]}
                      >
                        <Image
                          source={lockSvg}
                          style={authSharedStyles.inputIcon}
                          contentFit="contain"
                        />
                        <TextInput
                          ref={confirmInputRef}
                          style={authSharedStyles.input}
                          value={confirmPassword}
                          onChangeText={(text) => {
                            setConfirmPassword(text);
                            if (!confirmTouched) setConfirmTouched(true);
                            if (formError) setFormError(null);
                          }}
                          onFocus={() => setFocusedField('confirm')}
                          onBlur={() => {
                            setFocusedField(null);
                            if (confirmPassword.length > 0) setConfirmTouched(true);
                          }}
                          placeholder="Re-enter new password"
                          placeholderTextColor={AUTH_COLORS.textSecondary}
                          secureTextEntry={!showConfirmPassword}
                          autoCapitalize="none"
                          autoCorrect={false}
                          autoComplete="new-password"
                          textContentType="newPassword"
                          returnKeyType="done"
                          onSubmitEditing={handleConfirmReset}
                          editable={!submitting}
                          accessibilityLabel="Confirm new password"
                        />
                        <Pressable
                          onPress={() => setShowConfirmPassword((prev) => !prev)}
                          style={authSharedStyles.eyeButton}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={
                            showConfirmPassword
                              ? 'Hide confirm password'
                              : 'Show confirm password'
                          }
                        >
                          {showConfirmPassword ? (
                            <EyeOff size={16} color={AUTH_COLORS.textSecondary} />
                          ) : (
                            <Image source={eyeSvg} style={styles.eyeIcon} contentFit="contain" />
                          )}
                        </Pressable>
                      </View>
                      {showMismatchError ? (
                        <Text style={authSharedStyles.fieldError}>Passwords do not match.</Text>
                      ) : null}
                      {showMatchSuccess ? (
                        <Text style={authSharedStyles.fieldSuccess}>Passwords match.</Text>
                      ) : null}
                    </View>

                    {formError ? (
                      <View style={authSharedStyles.bannerError} accessibilityRole="alert">
                        <Text style={authSharedStyles.bannerErrorText}>{formError}</Text>
                      </View>
                    ) : null}

                    <View style={styles.submitWrapper}>
                      <Pressable
                        style={({ pressed }) => [
                          authSharedStyles.primaryButton,
                          pressed && !submitting && authSharedStyles.primaryButtonPressed,
                          submitting && authSharedStyles.primaryButtonDisabled,
                        ]}
                        onPress={handleConfirmReset}
                        disabled={submitting}
                        accessibilityRole="button"
                        accessibilityLabel="Update password"
                        accessibilityState={{ disabled: submitting, busy: submitting }}
                      >
                        {submitting ? (
                          <ActivityIndicator color={AUTH_COLORS.onPrimary} />
                        ) : (
                          <Text style={authSharedStyles.primaryButtonText}>Update password</Text>
                        )}
                      </Pressable>
                    </View>
                  </View>
                </View>
              )}

              {screenState === 'success' && (
                <View style={styles.statusContent}>
                  <View style={styles.iconCircle}>
                    <CheckCircle size={28} color={AUTH_COLORS.primary} strokeWidth={1.75} />
                  </View>

                  <View style={styles.statusHeadingBlock}>
                    <Text style={authSharedStyles.heading}>Password updated.</Text>
                    <Text style={authSharedStyles.subtitle}>
                      Your password has been reset securely. Sign in with your new password to
                      continue to your sanctuary.
                    </Text>
                  </View>

                  <Pressable
                    style={({ pressed }) => [
                      authSharedStyles.primaryButton,
                      pressed && authSharedStyles.primaryButtonPressed,
                    ]}
                    onPress={handleGoToSignIn}
                    accessibilityRole="button"
                    accessibilityLabel="Sign in"
                  >
                    <Text style={authSharedStyles.primaryButtonText}>Sign in</Text>
                  </Pressable>
                </View>
              )}
            </View>

            <View style={authSharedStyles.footer}>
              {screenState !== 'success' ? (
                <Pressable
                  onPress={handleGoToSignIn}
                  style={authSharedStyles.textLinkButton}
                  hitSlop={8}
                  accessibilityRole="link"
                  accessibilityLabel="Cancel and return to sign in"
                >
                  <Text style={authSharedStyles.textLinkText}>
                    Cancel and return to sign in
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  formBlock: {
    width: '100%',
  },
  formFields: {
    gap: 16,
    width: '100%',
  },
  eyeIcon: {
    width: 16,
    height: 16,
  },
  stateBlock: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  centeredSubtitle: {
    fontFamily: AUTH_FONTS.sans,
    fontSize: 14,
    lineHeight: 21,
    color: AUTH_COLORS.textSecondary,
    textAlign: 'center',
  },
  statusContent: {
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
  iconCircleError: {
    backgroundColor: AUTH_COLORS.errorBackground,
    borderColor: 'rgba(179, 38, 30, 0.25)',
  },
  statusHeadingBlock: {
    gap: 8,
  },
  emailHighlight: {
    fontFamily: AUTH_FONTS.sansBold,
    color: AUTH_COLORS.textPrimary,
  },
  checklist: {
    marginTop: 10,
    gap: 6,
    paddingLeft: 2,
  },
  checklistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkBadge: {
    width: 14,
    height: 14,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBadgeMet: {
    backgroundColor: AUTH_COLORS.primary,
  },
  checkBadgePending: {
    backgroundColor: '#C8C6BC',
  },
  checklistText: {
    fontFamily: AUTH_FONTS.sans,
    fontSize: 12,
    lineHeight: 16,
    color: AUTH_COLORS.textSecondary,
  },
  checklistTextMet: {
    color: AUTH_COLORS.primary,
  },
  submitWrapper: {
    paddingTop: 8,
  },
  actionsStack: {
    gap: 12,
    width: '100%',
  },
  secondaryPressed: {
    opacity: 0.8,
  },
});
