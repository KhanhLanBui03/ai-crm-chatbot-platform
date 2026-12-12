import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { ShieldAlert } from 'lucide-react-native'
import React, { useState } from 'react'
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'

import { layDanhSachSuKienAnToan } from '@/src/api/ai-agent'
import { EmptyState } from '@/src/components/EmptyState'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import {
  NHAN_MUC_NGHIEM_TRONG,
  NHAN_SU_KIEN_AN_TOAN,
} from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import type { MucNghiemTrong } from '@/src/types/schema'

const SEVERITIES: (MucNghiemTrong | 'ALL')[] = ['ALL', 'HIGH', 'CRITICAL', 'MEDIUM']

export default function SafetyEventsScreen() {
  const [severity, setSeverity] = useState<MucNghiemTrong | 'ALL'>('ALL')

  const listQuery = useQuery({
    queryKey: ['safety-events', severity],
    queryFn: () =>
      layDanhSachSuKienAnToan({
        severity: severity === 'ALL' ? undefined : severity,
        page: 0,
        size: 30,
      }),
  })

  return (
    <View style={styles.container}>
      <View style={styles.filterRow}>
        {SEVERITIES.map((s) => (
          <TouchableOpacity
            key={s}
            style={[styles.pill, severity === s && styles.pillActive]}
            onPress={() => setSeverity(s)}
          >
            <Text style={[styles.pillText, severity === s && styles.pillTextActive]}>
              {s === 'ALL' ? 'Tất cả' : NHAN_MUC_NGHIEM_TRONG[s].nhan}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {listQuery.isLoading ? (
        <LoadingScreen />
      ) : (
        <FlatList
          data={listQuery.data?.items ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={listQuery.isRefetching}
              onRefresh={() => void listQuery.refetch()}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="Không có cảnh báo an toàn"
              icon={<ShieldAlert size={32} color={COLORS.textLight} />}
            />
          }
          renderItem={({ item }) => {
            const sev = NHAN_MUC_NGHIEM_TRONG[item.severity]
            return (
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <StatusChip label={sev.nhan} tone={sev.sacThai} small />
                  <Text style={styles.muted}>
                    {format(new Date(item.occurredAt), 'HH:mm dd/MM')}
                  </Text>
                </View>
                <Text style={styles.bold}>{NHAN_SU_KIEN_AN_TOAN[item.eventType]}</Text>
                <Text style={styles.muted}>
                  Hành động: {item.actionTaken}
                  {item.detector ? ` • Lớp bảo vệ: ${item.detector}` : ''}
                </Text>
              </View>
            )
          }}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  filterRow: {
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
    gap: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bold: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  muted: { fontSize: 12, color: COLORS.textMuted },
})
