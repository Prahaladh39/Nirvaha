import { Image } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import arrowLeftSvg from '../../assets/images/auth/arrow-left.svg';
import { AUTH_COLORS, AUTH_FONTS } from './authDesignTokens';

interface AuthHeaderProps {
  onBack: () => void;
  rightLabel: string;
  rightVariant?: 'wordmark' | 'step';
  backAccessibilityLabel?: string;
}

export default function AuthHeader({
  onBack,
  rightLabel,
  rightVariant = 'wordmark',
  backAccessibilityLabel = 'Go back',
}: AuthHeaderProps) {
  return (
    <View style={styles.header}>
      <Pressable
        onPress={onBack}
        style={({ pressed }) => [styles.backButton, pressed && styles.backButtonPressed]}
        accessibilityRole="button"
        accessibilityLabel={backAccessibilityLabel}
        hitSlop={8}
      >
        <Image source={arrowLeftSvg} style={styles.backIcon} contentFit="contain" />
      </Pressable>

      <Text
        style={rightVariant === 'wordmark' ? styles.wordmark : styles.stepText}
        accessibilityRole={rightVariant === 'wordmark' ? 'header' : 'text'}
      >
        {rightLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    width: '100%',
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 9999,
    backgroundColor: AUTH_COLORS.surface,
    borderWidth: 1,
    borderColor: AUTH_COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonPressed: {
    opacity: 0.75,
  },
  backIcon: {
    width: 16,
    height: 16,
  },
  wordmark: {
    fontFamily: AUTH_FONTS.serif,
    fontSize: 20,
    lineHeight: 26,
    color: AUTH_COLORS.primary,
  },
  stepText: {
    fontFamily: AUTH_FONTS.sansBold,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.1,
    color: AUTH_COLORS.textSecondary,
  },
});
