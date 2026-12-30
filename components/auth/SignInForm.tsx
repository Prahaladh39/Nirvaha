import { Image } from 'expo-image';
import { router } from 'expo-router';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { EyeOff } from 'lucide-react-native';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Toast from 'react-native-toast-message';
import eyeSvg from '../../assets/images/auth/eye.svg';
import lockSvg from '../../assets/images/auth/lock.svg';
import mailSvg from '../../assets/images/auth/mail.svg';
import { auth, db } from '../../config/firebase';
import { consentService } from '../../services/consent/consentService';
import {
  AUTH_COLORS,
  AUTH_FONTS,
  authSharedStyles,
  isValidAuthEmail,
  mapAuthSignInError,
} from './authDesignTokens';

interface SignInFormProps {
  onForgotPassword?: (prefillEmail: string) => void;
}

export default function SignInForm({ onForgotPassword }: SignInFormProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submittingRef = useRef(false);
  const passwordInputRef = useRef<TextInput>(null);

  const validateFields = (): { valid: boolean; trimmedEmail: string } => {
    const trimmedEmail = email.trim();
    let valid = true;

    if (!trimmedEmail) {
      setEmailError('Please enter your email address.');
      valid = false;
    } else if (!isValidAuthEmail(trimmedEmail)) {
      setEmailError('Please enter a valid email address.');
      valid = false;
    } else {
      setEmailError(null);
    }

    if (!password) {
      setPasswordError('Please enter your password.');
      valid = false;
    } else {
      setPasswordError(null);
    }

    return { valid, trimmedEmail };
  };

  const handleSignIn = async () => {
    if (submittingRef.current || loading) return;

    setFormError(null);
    const { valid, trimmedEmail } = validateFields();
    if (!valid) {
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      const userCredential = await signInWithEmailAndPassword(auth, trimmedEmail, password);
      const uid = userCredential.user.uid;

      // Clear password from component memory immediately after authentication succeeds
      setPassword('');

      Toast.show({
        type: 'success',
        text1: 'Signed in',
        text2: 'Welcome back to your sanctuary.',
      });

      // Preserve existing consent requirement: if the account has not accepted the
      // current Terms & Privacy version, ConsentGate in _layout.tsx takes over and
      // requires explicit acceptance before navigating to the app.
      const hasConsent = await consentService.hasAcceptedCurrentConsent(uid);
      if (!hasConsent) {
        return;
      }

      const userDocRef = doc(db, 'users', uid);
      const userDoc = await getDoc(userDocRef);

      if (userDoc.exists() && userDoc.data().onboardingCompleted) {
        router.replace('/(tabs)');
      } else {
        router.replace('/pages/NewUserQuestions');
      }
    } catch (error: any) {
      const message = mapAuthSignInError(error?.code);
      setFormError(message);
      Toast.show({
        type: 'error',
        text1: 'Sign in failed',
        text2: message,
      });
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const handleForgotPasswordPress = () => {
    if (loading) return;
    const trimmedEmail = email.trim();
    if (onForgotPassword) {
      onForgotPassword(trimmedEmail);
      return;
    }
    router.push({
      pathname: '/pages/ForgotPassword' as any,
      params: trimmedEmail ? { email: trimmedEmail } : {},
    });
  };

  return (
    <View style={styles.form}>
      {/* Email address */}
      <View style={styles.fieldGroup}>
        <Text style={authSharedStyles.label}>Email address</Text>
        <View
          style={[
            authSharedStyles.inputWrapper,
            focusedField === 'email' && authSharedStyles.inputWrapperFocused,
            !!emailError && authSharedStyles.inputWrapperError,
          ]}
        >
          <Image source={mailSvg} style={authSharedStyles.inputIcon} contentFit="contain" />
          <TextInput
            style={authSharedStyles.input}
            value={email}
            onChangeText={(text) => {
              setEmail(text);
              if (emailError) setEmailError(null);
              if (formError) setFormError(null);
            }}
            onFocus={() => setFocusedField('email')}
            onBlur={() => setFocusedField(null)}
            placeholder="ananya@prana.in"
            placeholderTextColor={AUTH_COLORS.textSecondary}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={() => passwordInputRef.current?.focus()}
            editable={!loading}
            accessibilityLabel="Email address"
          />
        </View>
        {emailError ? <Text style={authSharedStyles.fieldError}>{emailError}</Text> : null}
      </View>

      {/* Password */}
      <View style={styles.fieldGroup}>
        <Text style={authSharedStyles.label}>Password</Text>
        <View
          style={[
            authSharedStyles.inputWrapper,
            focusedField === 'password' && authSharedStyles.inputWrapperFocused,
            !!passwordError && authSharedStyles.inputWrapperError,
          ]}
        >
          <Image source={lockSvg} style={authSharedStyles.inputIcon} contentFit="contain" />
          <TextInput
            ref={passwordInputRef}
            style={authSharedStyles.input}
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (passwordError) setPasswordError(null);
              if (formError) setFormError(null);
            }}
            onFocus={() => setFocusedField('password')}
            onBlur={() => setFocusedField(null)}
            placeholder="Enter your password"
            placeholderTextColor={AUTH_COLORS.textSecondary}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={handleSignIn}
            editable={!loading}
            accessibilityLabel="Password"
          />
          <Pressable
            onPress={() => setShowPassword((prev) => !prev)}
            style={authSharedStyles.eyeButton}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? (
              <EyeOff size={16} color={AUTH_COLORS.textSecondary} />
            ) : (
              <Image source={eyeSvg} style={styles.eyeIcon} contentFit="contain" />
            )}
          </Pressable>
        </View>
        {passwordError ? <Text style={authSharedStyles.fieldError}>{passwordError}</Text> : null}
      </View>

      {/* Forgot password link */}
      <View style={styles.forgotRow}>
        <Pressable
          onPress={handleForgotPasswordPress}
          disabled={loading}
          hitSlop={8}
          accessibilityRole="link"
          accessibilityLabel="Forgot password"
        >
          <Text style={[styles.forgotText, loading && authSharedStyles.textLinkDisabled]}>
            Forgot password?
          </Text>
        </Pressable>
      </View>

      {/* Inline error banner */}
      {formError ? (
        <View style={authSharedStyles.bannerError} accessibilityRole="alert">
          <Text style={authSharedStyles.bannerErrorText}>{formError}</Text>
        </View>
      ) : null}

      {/* Sign in button */}
      <View style={styles.buttonMargin}>
        <Pressable
          style={({ pressed }) => [
            authSharedStyles.primaryButton,
            pressed && !loading && authSharedStyles.primaryButtonPressed,
            loading && authSharedStyles.primaryButtonDisabled,
          ]}
          onPress={handleSignIn}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel="Sign in"
          accessibilityState={{ disabled: loading, busy: loading }}
        >
          {loading ? (
            <ActivityIndicator color={AUTH_COLORS.onPrimary} />
          ) : (
            <Text style={authSharedStyles.primaryButtonText}>Sign in</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    width: '100%',
    gap: 16,
  },
  fieldGroup: {
    width: '100%',
  },
  eyeIcon: {
    width: 16,
    height: 16,
  },
  forgotRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  forgotText: {
    fontFamily: AUTH_FONTS.sansBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.1,
    color: AUTH_COLORS.primary,
  },
  buttonMargin: {
    paddingTop: 8,
    width: '100%',
  },
});
