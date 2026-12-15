import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Image, TextInput, ActivityIndicator } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Camera, User as UserIcon, Pencil } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../../constants/theme';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../../contexts/AuthContext';

export default function ProfileHeader() {
  const { user, profileName, updateProfileState } = useAuth();
  const [avatarUri, setAvatarUri] = useState<string | null>(null);
  const avatarStorageKey = `profile_avatar_uri_${user?.uid || 'guest'}`;
  const avatarFileName = `avatar_${user?.uid || 'guest'}.jpg`;

  const [isEditing, setIsEditing] = useState(false);
  const [editedName, setEditedName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadAvatar = async () => {
      try {
        const savedUri = await AsyncStorage.getItem(avatarStorageKey);
        if (savedUri) {
          const fileInfo = await FileSystem.getInfoAsync(savedUri);
          if (fileInfo.exists && active) {
            setAvatarUri(`${savedUri}?t=${Date.now()}`);
            return;
          }
        }
        if (active) setAvatarUri(null);
      } catch (error) {
        console.error('Failed to load avatar:', error);
        if (active) setAvatarUri(null);
      }
    };
    loadAvatar();
    return () => {
      active = false;
    };
  }, [avatarStorageKey]);

  const handlePickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        alert('Sorry, we need camera roll permissions to upload a profile picture.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 1,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const originalUri = result.assets[0].uri;

        // Resize the image to 250x250 and compress it to 70% quality (0.7)
        // This ensures the file size is extremely small (~10-15KB) and doesn't bloat local storage or app size.
        const manipResult = await ImageManipulator.manipulateAsync(
          originalUri,
          [{ resize: { width: 250 } }],
          { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
        );

        const destUri = `${FileSystem.documentDirectory}${avatarFileName}`;
        const fileInfo = await FileSystem.getInfoAsync(destUri);
        if (fileInfo.exists) {
          await FileSystem.deleteAsync(destUri, { idempotent: true });
        }
        await FileSystem.copyAsync({
          from: manipResult.uri,
          to: destUri
        });

        await AsyncStorage.setItem(avatarStorageKey, destUri);
        setAvatarUri(`${destUri}?t=${Date.now()}`);
      }
    } catch (error) {
      console.error('Failed to pick or process image:', error);
      alert('An error occurred while uploading your profile picture.');
    }
  };

  const handleSave = async () => {
    const trimmed = editedName.trim();
    if (!trimmed) {
      setErrorMessage('Name cannot be empty.');
      return;
    }
    if (trimmed.length < 2) {
      setErrorMessage('Name must be at least 2 characters.');
      return;
    }
    if (trimmed.length > 50) {
      setErrorMessage('Name must be 50 characters or less.');
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);
    try {
      await updateProfileState(trimmed);
      setIsEditing(false);
    } catch (err: any) {
      console.error('Error saving profile name:', err);
      setErrorMessage(err.message || 'Failed to save changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Animated.View
      entering={FadeInDown.duration(600)}
      style={styles.container}
    >
      {/* Avatar Area */}
      <Pressable onPress={handlePickImage} style={styles.avatarWrapper}>
        {/* Outer glow ring */}
        <View style={styles.outerGlow} />
        
        {/* Inner gradient ring */}
        <LinearGradient
          colors={[theme.colors.healingGreen, theme.colors.gold]}
          style={styles.gradientRing}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />

        {/* Avatar circle */}
        <View style={styles.avatarCircle}>
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
          ) : (
            <>
              <LinearGradient
                colors={['rgba(50, 140, 140, 0.15)', 'rgba(142, 164, 150, 0.2)']}
                style={StyleSheet.absoluteFill}
              />
              <UserIcon size={48} color={theme.colors.healingGreen} strokeWidth={1} style={{ opacity: 0.7 }} />
            </>
          )}
          
          {/* Camera overlay */}
          <View style={styles.cameraBtn}>
            <Camera size={12} color="#000000" />
          </View>
        </View>
      </Pressable>

      {/* Name & Info */}
      {!isEditing ? (
        <View style={styles.nameRow}>
          <Text style={styles.name}>{profileName || "Seeker"}</Text>
          <Pressable 
            onPress={() => { 
              setEditedName(profileName || ''); 
              setIsEditing(true); 
              setErrorMessage(null); 
            }} 
            style={({ pressed }) => [
              styles.editIconBtn,
              pressed && { opacity: 0.7 }
            ]}
          >
            <Pencil size={14} color="rgba(255,255,255,0.6)" />
          </Pressable>
        </View>
      ) : (
        <View style={styles.editContainer}>
          <TextInput
            style={[styles.input, errorMessage ? styles.inputError : null]}
            value={editedName}
            onChangeText={(text) => {
              setEditedName(text);
              if (errorMessage) setErrorMessage(null);
            }}
            placeholder="Enter display name"
            placeholderTextColor="rgba(255,255,255,0.4)"
            autoFocus
            maxLength={60}
          />
          {errorMessage && <Text style={styles.errorText}>{errorMessage}</Text>}
          
          <View style={styles.editActions}>
            <Pressable 
              onPress={handleSave} 
              disabled={isSaving}
              style={({ pressed }) => [
                styles.actionBtn, 
                styles.saveBtn,
                (isSaving || pressed) && { opacity: 0.8 }
              ]}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Save</Text>
              )}
            </Pressable>
            
            <Pressable 
              onPress={() => { setIsEditing(false); setErrorMessage(null); }} 
              disabled={isSaving}
              style={({ pressed }) => [
                styles.actionBtn, 
                styles.cancelBtn,
                pressed && { opacity: 0.8 }
              ]}
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      )}

      <Text style={styles.subtitle}>On your journey to clarity</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingTop: 40,
    paddingBottom: 24,
  },
  avatarWrapper: {
    position: 'relative',
    marginBottom: 16,
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outerGlow: {
    position: 'absolute',
    top: -8,
    bottom: -8,
    left: -8,
    right: -8,
    borderRadius: 60,
    backgroundColor: 'rgba(50, 140, 140, 0.05)',
  },
  gradientRing: {
    position: 'absolute',
    top: -4,
    bottom: -4,
    left: -4,
    right: -4,
    borderRadius: 52,
    opacity: 0.3,
  },
  avatarCircle: {
    width: 96,
    height: 96,
    borderRadius: 48,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(50, 140, 140, 0.1)',
  },
  avatarImage: {
    width: 96,
    height: 96,
    borderRadius: 48,
  },
  cameraBtn: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: theme.colors.healingGreen,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  editIconBtn: {
    padding: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  editContainer: {
    width: '80%',
    alignItems: 'center',
  },
  input: {
    width: '100%',
    fontFamily: theme.typography.bodyMedium,
    fontSize: 18,
    color: '#FFFFFF',
    borderBottomWidth: 1.5,
    borderBottomColor: theme.colors.healingGreen,
    textAlign: 'center',
    paddingVertical: 6,
  },
  inputError: {
    borderBottomColor: theme.colors.error || '#EF4444',
  },
  errorText: {
    fontFamily: theme.typography.body,
    fontSize: 12,
    color: theme.colors.error || '#EF4444',
    marginTop: 6,
    textAlign: 'center',
  },
  editActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 14,
    justifyContent: 'center',
    width: '100%',
  },
  actionBtn: {
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 20,
    minWidth: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    backgroundColor: theme.colors.primary,
  },
  saveBtnText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 13,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  cancelBtn: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  cancelBtnText: {
    fontFamily: theme.typography.bodyMedium,
    fontSize: 13,
    color: 'rgba(255,255,255,0.8)',
  },
  name: {
    fontFamily: theme.typography.display,
    fontSize: 24,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  subtitle: {
    fontFamily: theme.typography.body,
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 4,
  },
});

