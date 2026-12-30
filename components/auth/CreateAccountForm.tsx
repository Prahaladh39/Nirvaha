import { Image } from 'expo-image';
import { router } from 'expo-router';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { Check, EyeOff } from 'lucide-react-native';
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
import mailSvg from '../../assets/images/auth/mail.svg';
import { auth, db } from '../../config/firebase';
import {
  DPDP_ACT_COMPLIANCE,
  GLOBAL_PRIVACY_PRINCIPLES,
  PRIVACY_POLICY,
  TERMS_AND_CONDITIONS,
} from '../../constants/consentData';
import { consentService } from '../../services/consent/consentService';
import {
  AUTH_COLORS,
  AUTH_FONTS,
  authSharedStyles,
  evaluatePasswordRules,
  isValidAuthEmail,
} from './authDesignTokens';
import ConsentModal from './ConsentModal';

function mapSignUpError(code?: string): string {
  switch (code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'The password is too weak. Please meet all security requirements.';
    case 'auth/network-request-failed':
      return 'Network connection failed. Please check your internet connection.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    default:
      return 'An error occurred during account creation. Please try again.';
  }
}

export default function CreateAccountForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [focusedField, setFocusedField] = useState<'name' | 'email' | 'password' | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [viewTerms, setViewTerms] = useState(false);
  const [viewPrivacy, setViewPrivacy] = useState(false);
  const [loading, setLoading] = useState(false);

  const submittingRef = useRef(false);
  const emailInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);

  const rules = evaluatePasswordRules(password);

  const ruleItems = [
    { label: 'Minimum 8 characters', met: rules.isMinLength },
    { label: 'At least one uppercase letter (A-Z)', met: rules.hasUppercase },
    { label: 'At least one lowercase letter (a-z)', met: rules.hasLowercase },
    { label: 'At least one number (0-9)', met: rules.hasDigit },
    { label: 'At least one special character (e.g. @, #, $, !)', met: rules.hasSpecialChar },
  ];

  const handleSignUp = async () => {
    if (submittingRef.current || loading) return;

    setFormError(null);
    setPasswordTouched(true);

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    let valid = true;

    if (!trimmedName) {
      setNameError('Please enter your full name.');
      valid = false;
    } else if (trimmedName.length < 2) {
      setNameError('Please enter at least 2 characters.');
      valid = false;
    } else {
      setNameError(null);
    }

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
      setFormError('Please create a password.');
      valid = false;
    } else if (!rules.isValid) {
      setFormError('Password does not meet all security requirements.');
      valid = false;
    }

    if (!consentAccepted) {
      setConsentError('Please accept the Privacy Policy and Terms of Care to continue.');
      valid = false;
    } else {
      setConsentError(null);
    }

    if (!valid) {
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
      const user = userCredential.user;

      // Save user profile to Firestore and record explicit consent
      await setDoc(doc(db, 'users', user.uid), {
        name: trimmedName,
        email: trimmedEmail,
        createdAt: new Date().toISOString(),
      });
      await consentService.saveConsent(user.uid);

      // Clear sensitive inputs from component memory immediately
      setPassword('');
      setEmail('');
      setName('');
      setPasswordTouched(false);

      Toast.show({
        type: 'success',
        text1: 'Account created',
        text2: 'Welcome to Nirvaha!',
      });

      router.replace('/pages/NewUserQuestions');
    } catch (error: any) {
      const message = mapSignUpError(error?.code);
      setFormError(message);
      Toast.show({
        type: 'error',
        text1: 'Sign up failed',
        text2: message,
      });
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <View style={styles.form}>
      {/* Full name */}
      <View style={styles.fieldGroup}>
        <Text style={authSharedStyles.label}>Full name</Text>
        <View
          style={[
            authSharedStyles.inputWrapper,
            styles.inputNoLeftIcon,
            focusedField === 'name' && authSharedStyles.inputWrapperFocused,
            !!nameError && authSharedStyles.inputWrapperError,
          ]}
        >
          <TextInput
            style={authSharedStyles.input}
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (nameError) setNameError(null);
              if (formError) setFormError(null);
            }}
            onFocus={() => setFocusedField('name')}
            onBlur={() => setFocusedField(null)}
            placeholder="Ananya Sharma"
            placeholderTextColor={AUTH_COLORS.textSecondary}
            autoCapitalize="words"
            autoCorrect={false}
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
            onSubmitEditing={() => emailInputRef.current?.focus()}
            editable={!loading}
            accessibilityLabel="Full name"
          />
        </View>
        {nameError ? <Text style={authSharedStyles.fieldError}>{nameError}</Text> : null}
      </View>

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
            ref={emailInputRef}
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
            styles.inputNoLeftIcon,
            focusedField === 'password' && authSharedStyles.inputWrapperFocused,
            passwordTouched && !rules.isValid && authSharedStyles.inputWrapperError,
          ]}
        >
          <TextInput
            ref={passwordInputRef}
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
            placeholder="At least 8 characters"
            placeholderTextColor={AUTH_COLORS.textSecondary}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="done"
            onSubmitEditing={handleSignUp}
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
                  <Check size={9} color={AUTH_COLORS.onPrimary} strokeWidth={3} />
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

      {/* Consent Checkbox (matches Figma 441:225 circular 16x16 input) */}
      <View style={styles.consentBlock}>
        <View style={styles.consentRow}>
          <Pressable
            onPress={() => {
              setConsentAccepted((prev) => !prev);
              if (consentError) setConsentError(null);
            }}
            style={styles.checkboxHitArea}
            hitSlop={8}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: consentAccepted }}
            accessibilityLabel="Agree to Privacy Policy and Terms of Care"
          >
            <View
              style={[
                styles.checkboxCircle,
                consentAccepted && styles.checkboxCircleChecked,
                !!consentError && !consentAccepted && styles.checkboxCircleError,
              ]}
            >
              {consentAccepted ? (
                <Check size={10} color={AUTH_COLORS.onPrimary} strokeWidth={3} />
              ) : null}
            </View>
          </Pressable>

          <Text style={styles.consentText}>
            {"I agree to Nirvaha's "}
            <Text style={styles.consentLink} onPress={() => setViewPrivacy(true)}>
              Privacy Policy
            </Text>
            {' and '}
            <Text style={styles.consentLink} onPress={() => setViewTerms(true)}>
              Terms of Care
            </Text>
            {', and understand Nirvaha is not a substitute for medical or clinical care.'}
          </Text>
        </View>
        {consentError ? <Text style={styles.consentError}>{consentError}</Text> : null}
      </View>

      {/* Inline error banner */}
      {formError ? (
        <View style={authSharedStyles.bannerError} accessibilityRole="alert">
          <Text style={authSharedStyles.bannerErrorText}>{formError}</Text>
        </View>
      ) : null}

      {/* Create account button */}
      <View style={styles.buttonMargin}>
        <Pressable
          style={({ pressed }) => [
            authSharedStyles.primaryButton,
            pressed && !loading && authSharedStyles.primaryButtonPressed,
            loading && authSharedStyles.primaryButtonDisabled,
          ]}
          onPress={handleSignUp}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel="Create account"
          accessibilityState={{ disabled: loading, busy: loading }}
        >
          {loading ? (
            <ActivityIndicator color={AUTH_COLORS.onPrimary} />
          ) : (
            <Text style={authSharedStyles.primaryButtonText}>Create account</Text>
          )}
        </Pressable>
      </View>

      <ConsentModal
        visible={viewTerms}
        onClose={() => setViewTerms(false)}
        title="Terms & Conditions"
        sections={[...TERMS_AND_CONDITIONS, DPDP_ACT_COMPLIANCE]}
      />

      <ConsentModal
        visible={viewPrivacy}
        onClose={() => setViewPrivacy(false)}
        title="Privacy Policy"
        sections={[...PRIVACY_POLICY, DPDP_ACT_COMPLIANCE, GLOBAL_PRIVACY_PRINCIPLES]}
      />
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
  inputNoLeftIcon: {
    paddingLeft: 17,
    paddingRight: 14,
  },
  eyeIcon: {
    width: 16,
    height: 16,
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
  consentBlock: {
    paddingTop: 4,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  checkboxHitArea: {
    paddingTop: 2,
  },
  checkboxCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: AUTH_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxCircleChecked: {
    backgroundColor: AUTH_COLORS.primary,
    borderColor: AUTH_COLORS.primary,
  },
  checkboxCircleError: {
    borderColor: AUTH_COLORS.borderError,
  },
  consentText: {
    flex: 1,
    fontFamily: AUTH_FONTS.sans,
    fontSize: 12,
    lineHeight: 18,
    letterSpacing: 0.1,
    color: AUTH_COLORS.textSecondary,
  },
  consentLink: {
    fontFamily: AUTH_FONTS.sansBold,
    color: AUTH_COLORS.primary,
  },
  consentError: {
    fontFamily: AUTH_FONTS.sans,
    fontSize: 12,
    lineHeight: 16,
    color: AUTH_COLORS.errorText,
    marginTop: 6,
    marginLeft: 28,
  },
  buttonMargin: {
    paddingTop: 8,
    width: '100%',
  },
});
