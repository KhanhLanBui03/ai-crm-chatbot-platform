import React from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { COLORS } from '@/src/constants/theme'

interface LoadingScreenProps {
  message?: string
}

export function LoadingScreen({ message = 'Đang tải...' }: LoadingScreenProps) {
  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={COLORS.primary} />
      <Text style={styles.text}>{message}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
    gap: 12,
    padding: 24,
  },
  text: {
    fontSize: 14,
    color: COLORS.textMuted,
  },
})
