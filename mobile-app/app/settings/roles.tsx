import { useQuery } from '@tanstack/react-query'
import React from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'

import { layDanhSachVaiTro } from '@/src/api/platform'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import { COLORS } from '@/src/constants/theme'

export default function RolesSettingsScreen() {
  const rolesQuery = useQuery({
    queryKey: ['roles'],
    queryFn: layDanhSachVaiTro,
  })

  if (rolesQuery.isLoading) return <LoadingScreen />

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {(rolesQuery.data ?? []).map((role) => (
        <View key={role.code} style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.title}>{role.name}</Text>
            <StatusChip label={`${role.userCount ?? 0} người`} tone="info" small />
          </View>
          {role.description ? <Text style={styles.muted}>{role.description}</Text> : null}
          <View style={styles.matrix}>
            {Object.entries(role.permissions ?? {}).map(([key, level]) => (
              <View key={key} style={styles.permRow}>
                <Text style={styles.permKey}>{key}</Text>
                <StatusChip
                  label={level}
                  tone={
                    level === 'FULL'
                      ? 'success'
                      : level === 'NONE'
                        ? 'neutral'
                        : 'info'
                  }
                  small
                />
              </View>
            ))}
          </View>
        </View>
      ))}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 14, gap: 12 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 8,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  muted: { fontSize: 12, color: COLORS.textMuted },
  matrix: { gap: 6, marginTop: 4 },
  permRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  permKey: { fontSize: 12, fontWeight: '600', color: COLORS.text },
})
