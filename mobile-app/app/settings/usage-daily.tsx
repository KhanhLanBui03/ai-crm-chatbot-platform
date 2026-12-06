import { useQuery } from '@tanstack/react-query'
import React, { useState } from 'react'
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native'

import { layMucSuDungTheoNgay } from '@/src/api/platform'
import { EmptyState } from '@/src/components/EmptyState'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { NHAN_NHANH_AI, tienVnd } from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'

export default function UsageDailyScreen() {
  const [groupBy, setGroupBy] = useState<'channel' | 'route'>('channel')

  const usageQuery = useQuery({
    queryKey: ['platform', 'usage-daily', groupBy],
    queryFn: () => layMucSuDungTheoNgay({ groupBy, page: 0, size: 30 }),
  })

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        {(['channel', 'route'] as const).map((g) => (
          <TouchableOpacity
            key={g}
            style={[styles.pill, groupBy === g && styles.pillActive]}
            onPress={() => setGroupBy(g)}
          >
            <Text style={[styles.pillText, groupBy === g && styles.pillTextActive]}>
              {g === 'channel' ? 'Theo Kênh' : 'Theo Nhánh AI'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {usageQuery.isLoading ? (
        <LoadingScreen />
      ) : (
        <FlatList
          data={usageQuery.data?.items ?? []}
          keyExtractor={(item, idx) => `${item.statDate}-${idx}`}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<EmptyState title="Chưa có dữ liệu sử dụng theo ngày" />}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.bold}>{item.statDate}</Text>
                <Text style={styles.bold}>{tienVnd(item.costVnd)}</Text>
              </View>
              <Text style={styles.muted}>
                {item.route ? NHAN_NHANH_AI[item.route] : item.channelType || 'Tổng hợp'} •{' '}
                {item.conversations} hội thoại • {item.turns} lượt AI ({item.cachedHits} cache)
              </Text>
              <Text style={styles.muted}>
                Tokens: {(item.promptTokens + item.completionTokens).toLocaleString('vi-VN')}
              </Text>
            </View>
          )}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  row: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
  },
  pillActive: { backgroundColor: COLORS.primary },
  pillText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  pillTextActive: { color: COLORS.white },
  list: { padding: 12, gap: 10, flexGrow: 1 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 4,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between' },
  bold: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  muted: { fontSize: 12, color: COLORS.textMuted },
})
