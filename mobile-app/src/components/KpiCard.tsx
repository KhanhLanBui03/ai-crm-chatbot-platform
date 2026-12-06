import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { COLORS } from '@/src/constants/theme'

interface KpiCardProps {
  title: string
  value: string | number
  subtitle?: string
  accentColor?: string
  icon?: React.ReactNode
}

export function KpiCard({
  title,
  value,
  subtitle,
  accentColor = COLORS.primary,
  icon,
}: KpiCardProps) {
  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {icon}
      </View>
      <Text style={[styles.value, { color: accentColor }]} numberOfLines={1}>
        {value}
      </Text>
      {subtitle ? (
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: '46%',
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  title: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  value: {
    fontSize: 22,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
})
