import React from 'react';
import { Stack } from 'expo-router';

export default function YogaLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#0A0A0A' },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="history" options={{ headerShown: false }} />
      <Stack.Screen name="poses/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="sets/[id]/index" options={{ headerShown: false }} />
      <Stack.Screen name="sets/[id]/play" options={{ headerShown: false }} />
    </Stack>
  );
}
