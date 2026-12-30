import { StyleSheet } from 'react-native';
import { theme } from '../../constants/theme';

/**
 * Exact design tokens extracted from Figma file ME6ZmekwX9Qte3jPjBeMcf (Page 2):
 * - 04. Sign In (441:140)
 * - 06. Forgot & Reset Password (441:238)
 *
 * Scoped strictly to the three updated authentication screens so unrelated
 * screens using constants/theme.ts are completely unaffected.
 *
 * Font mapping (existing loaded fonts in app/_layout.tsx):
 * - Cormorant Garamond Medium -> PlayfairDisplay_400Regular
 * - Lato Regular               -> Inter_400Regular
 * - Lato Bold                  -> Inter_500Medium
 */
export const AUTH_COLORS = {
  background: '#FAF7F2',
  surface: '#FFFCF8',
  border: '#DEDCD3',
  borderFocused: '#0C3006',
  borderError: '#B3261E',
  errorBackground: '#FBEAE8',
  errorText: '#9B1C1C',
  borderSuccess: '#1D5E2A',
  successBackground: '#ECF4ED',
  successText: '#1D5E2A',
  primary: '#0C3006',
  primaryPressed: '#082204',
  primaryDisabled: 'rgba(12, 48, 6, 0.45)',
  onPrimary: '#FAF7F2',
  textPrimary: '#192D19',
  textSecondary: '#667064',
} as const;

export const AUTH_FONTS = {
  serif: theme.typography.display, // PlayfairDisplay_400Regular
  sans: theme.typography.body, // Inter_400Regular
  sansBold: theme.typography.bodyMedium, // Inter_500Medium
} as const;

export const AUTH_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidAuthEmail(email: string): boolean {
  return AUTH_EMAIL_REGEX.test(email.trim());
}

export interface PasswordRuleState {
  isMinLength: boolean;
  hasUppercase: boolean;
  hasLowercase: boolean;
  hasDigit: boolean;
  hasSpecialChar: boolean;
  isValid: boolean;
}

/**
 * Matches the existing password strength rules enforced in CreateAccountForm.tsx.
 */
export function evaluatePasswordRules(password: string): PasswordRuleState {
  const isMinLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasDigit = /[0-9]/.test(password);
  const hasSpecialChar = /[^A-Za-z0-9]/.test(password);
  return {
    isMinLength,
    hasUppercase,
    hasLowercase,
    hasDigit,
    hasSpecialChar,
    isValid: isMinLength && hasUppercase && hasLowercase && hasDigit && hasSpecialChar,
  };
}

export function mapAuthSignInError(code?: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection and try again.';
    default:
      return 'Unable to sign in right now. Please try again.';
  }
}

export function mapPasswordResetRequestError(code?: string): string {
  switch (code) {
    case 'auth/invalid-email':
      return 'The email address is formatted incorrectly.';
    case 'auth/too-many-requests':
      return 'Too many requests. Please try again later.';
    case 'auth/network-request-failed':
      return 'Network error. Please check your internet connection.';
    default:
      return 'Could not send recovery link. Please try again.';
  }
}

export function mapPasswordResetConfirmError(code?: string): {
  title: string;
  message: string;
  isTokenError: boolean;
} {
  switch (code) {
    case 'auth/expired-action-code':
      return {
        title: 'Link expired',
        message: 'This password reset link has expired. Please request a new recovery link.',
        isTokenError: true,
      };
    case 'auth/invalid-action-code':
      return {
        title: 'Invalid link',
        message: 'This password reset link is invalid or has already been used. Please request a new one.',
        isTokenError: true,
      };
    case 'auth/user-disabled':
      return {
        title: 'Account unavailable',
        message: 'This account has been disabled. Please contact Nirvaha support.',
        isTokenError: true,
      };
    case 'auth/user-not-found':
      return {
        title: 'Link unavailable',
        message: 'This password reset link is no longer valid. Please request a new one.',
        isTokenError: true,
      };
    case 'auth/weak-password':
      return {
        title: 'Weak password',
        message: 'Your new password does not meet the security requirements.',
        isTokenError: false,
      };
    case 'auth/network-request-failed':
      return {
        title: 'Connection error',
        message: 'Network error. Please check your internet connection and try again.',
        isTokenError: false,
      };
    default:
      return {
        title: 'Reset failed',
        message: 'Could not update your password. Please try again or request a new link.',
        isTokenError: false,
      };
  }
}

export const authSharedStyles = StyleSheet.create({
  safeRoot: {
    flex: 1,
    backgroundColor: AUTH_COLORS.background,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
  },
  pageContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 448,
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 24,
    justifyContent: 'space-between',
  },
  mainSection: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 32,
  },
  headingBlock: {
    gap: 8,
    marginBottom: 24,
  },
  heading: {
    fontFamily: AUTH_FONTS.serif,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -0.25,
    color: AUTH_COLORS.textPrimary,
  },
  subtitle: {
    fontFamily: AUTH_FONTS.sans,
    fontSize: 14,
    lineHeight: 21,
    color: AUTH_COLORS.textSecondary,
  },
  label: {
    fontFamily: AUTH_FONTS.sansBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.1,
    color: AUTH_COLORS.textPrimary,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: AUTH_COLORS.surface,
    borderWidth: 1,
    borderColor: AUTH_COLORS.border,
    borderRadius: 0,
    minHeight: 47,
    paddingLeft: 14,
    paddingRight: 14,
  },
  inputWrapperFocused: {
    borderColor: AUTH_COLORS.borderFocused,
  },
  inputWrapperError: {
    borderColor: AUTH_COLORS.borderError,
  },
  inputWrapperSuccess: {
    borderColor: AUTH_COLORS.borderSuccess,
  },
  inputIcon: {
    width: 16,
    height: 16,
    marginRight: 15,
  },
  input: {
    flex: 1,
    fontFamily: AUTH_FONTS.sans,
    fontSize: 14,
    color: AUTH_COLORS.textPrimary,
    paddingVertical: 13,
    paddingHorizontal: 0,
  },
  eyeButton: {
    paddingLeft: 10,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldError: {
    fontFamily: AUTH_FONTS.sans,
    fontSize: 12,
    lineHeight: 16,
    color: AUTH_COLORS.errorText,
    marginTop: 6,
  },
  fieldSuccess: {
    fontFamily: AUTH_FONTS.sans,
    fontSize: 12,
    lineHeight: 16,
    color: AUTH_COLORS.successText,
    marginTop: 6,
  },
  bannerError: {
    backgroundColor: AUTH_COLORS.errorBackground,
    borderWidth: 1,
    borderColor: 'rgba(179, 38, 30, 0.25)',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bannerErrorText: {
    fontFamily: AUTH_FONTS.sans,
    fontSize: 13,
    lineHeight: 18,
    color: AUTH_COLORS.errorText,
  },
  primaryButton: {
    backgroundColor: AUTH_COLORS.primary,
    borderRadius: 9999,
    minHeight: 48,
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  primaryButtonPressed: {
    backgroundColor: AUTH_COLORS.primaryPressed,
  },
  primaryButtonDisabled: {
    backgroundColor: AUTH_COLORS.primaryDisabled,
  },
  primaryButtonText: {
    fontFamily: AUTH_FONTS.sansBold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.1,
    color: AUTH_COLORS.onPrimary,
    textAlign: 'center',
  },
  secondaryButton: {
    backgroundColor: AUTH_COLORS.surface,
    borderWidth: 1,
    borderColor: AUTH_COLORS.border,
    borderRadius: 9999,
    minHeight: 48,
    paddingVertical: 14,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  secondaryButtonText: {
    fontFamily: AUTH_FONTS.sansBold,
    fontSize: 15,
    lineHeight: 20,
    letterSpacing: 0.1,
    color: AUTH_COLORS.primary,
    textAlign: 'center',
  },
  textLinkButton: {
    alignSelf: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  textLinkText: {
    fontFamily: AUTH_FONTS.sansBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.1,
    color: AUTH_COLORS.primary,
    textAlign: 'center',
  },
  textLinkDisabled: {
    opacity: 0.5,
  },
  footer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 4,
    paddingBottom: 8,
  },
});
