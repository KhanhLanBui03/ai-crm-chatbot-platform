import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { CHIP_COLORS, type SacThai } from '@/src/constants/theme'

interface StatusChipProps {
  label: string
  tone?: SacThai
  small?: boolean
}

export function StatusChip({
  label,
  tone = 'neutral',
  small = false,
}: StatusChipProps) {
  const palette = CHIP_COLORS[tone] ?? CHIP_COLORS.neutral
  return (
    <View
      style={[
        styles.chip,
        small && styles.chipSmall,
        { backgroundColor: palette.bg },
      ]}
    >
      <Text
        numberOfLines={1}
        style={[
          styles.text,
          small && styles.textSmall,
          { color: palette.fg },
        ]}
      >
        {label}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipSmall: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
  textSmall: {
    fontSize: 11,
  },
})
