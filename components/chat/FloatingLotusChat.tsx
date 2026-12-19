import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { useAuth } from '../../contexts/AuthContext';
import { LAYOUT_TOKENS } from '../ui/ScreenContainer';
import { theme } from '../../constants/theme';

const POPUP_DISMISSED_KEY = '@nirvaha_chat_intro_dismissed_v1';

export default function FloatingLotusChat() {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [showPopup, setShowPopup] = useState(false);

  // Hide on screens where floating chat would interfere with primary tasks or auth
  const isHiddenRoute =
    !user ||
    !pathname ||
    pathname === '/' ||
    pathname.includes('chat') ||
    pathname.startsWith('/pages') ||
    pathname.includes('/play') ||
    pathname === '/breathe' ||
    (pathname.startsWith('/collection/') && pathname.split('/').length >= 4);

  useEffect(() => {
    if (isHiddenRoute) return;
    let mounted = true;
    AsyncStorage.getItem(POPUP_DISMISSED_KEY)
      .then((val) => {
        if (mounted && !val) {
          setShowPopup(true);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [isHiddenRoute]);

  if (isHiddenRoute) {
    return null;
  }

  const dismissPopup = () => {
    setShowPopup(false);
    AsyncStorage.setItem(POPUP_DISMISSED_KEY, '1').catch(() => {});
  };

  const openChat = () => {
    if (showPopup) dismissPopup();
    router.push('/(tabs)/chat' as any);
  };

  // Position cleanly above the floating BottomNav bar
  const bottomOffset =
    Math.max(LAYOUT_TOKENS.BOTTOM_NAV_MARGIN, insets.bottom + 6) +
    LAYOUT_TOKENS.BOTTOM_NAV_HEIGHT +
    12;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.container, { bottom: bottomOffset }]}
    >
      {showPopup && (
        <View style={styles.popupCard}>
          <View style={styles.popupTextCol}>
            <Text style={styles.popupTitle}>Need a gentle guide?</Text>
            <Text style={styles.popupSubtitle}>
              Ask Nirvaha Chat about yoga, meditation, or events.
            </Text>
          </View>
          <Pressable
            onPress={dismissPopup}
            hitSlop={8}
            style={styles.popupCloseBtn}
            accessibilityRole="button"
            accessibilityLabel="Dismiss chat intro"
          >
            <X size={13} color="rgba(255,255,255,0.65)" />
          </Pressable>
        </View>
      )}

      <Pressable
        onPress={openChat}
        style={({ pressed }) => [styles.lotusButton, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel="Open Nirvaha Chat"
      >
        <Image
          source={require('../../app/pages/images/nirvaha-logo.png')}
          style={styles.lotusImage}
          resizeMode="contain"
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    right: 18,
    zIndex: 90,
    alignItems: 'flex-end',
    gap: 8,
  },
  popupCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    maxWidth: 230,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: '#132219',
    borderWidth: 1,
    borderColor: 'rgba(111, 191, 138, 0.35)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  popupTextCol: {
    flex: 1,
  },
  popupTitle: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  popupSubtitle: {
    fontFamily: theme.typography.body,
    fontSize: 11,
    color: 'rgba(255,255,255,0.68)',
    marginTop: 2,
    lineHeight: 15,
  },
  popupCloseBtn: {
    padding: 2,
  },
  lotusButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#14241B',
    borderWidth: 1.5,
    borderColor: 'rgba(111, 191, 138, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 8,
  },
  lotusImage: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  pressed: {
    transform: [{ scale: 0.95 }],
    opacity: 0.9,
  },
});
