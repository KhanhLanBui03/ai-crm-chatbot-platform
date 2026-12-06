import { useMutation, useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Eye, Search, X } from 'lucide-react-native'
import React, { useState } from 'react'
import {
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'

import { layDanhSachKiemToan, xemDayDuBanGhi } from '@/src/api/audit'
import { EmptyState } from '@/src/components/EmptyState'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import { NHAN_MUC_NGHIEM_TRONG } from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'
import type { BanGhiKiemToan, MucNghiemTrongKiemToan } from '@/src/types/schema'

const SEVS: (MucNghiemTrongKiemToan | 'ALL')[] = ['ALL', 'INFO', 'WARNING', 'CRITICAL']

export default function AuditLogScreen() {
  const [q, setQ] = useState('')
  const [severity, setSeverity] = useState<MucNghiemTrongKiemToan | 'ALL'>('ALL')
  const [revealTarget, setRevealTarget] = useState<BanGhiKiemToan | null>(null)
  const [reason, setReason] = useState('')
  const [revealedRecord, setRevealedRecord] = useState<BanGhiKiemToan | null>(null)

  const listQuery = useQuery({
    queryKey: ['audit-logs', q.trim(), severity],
    queryFn: () =>
      layDanhSachKiemToan({
        q: q.trim() || undefined,
        severity: severity === 'ALL' ? undefined : severity,
        sort: '-occurredAt',
        page: 0,
        size: 30,
      }),
  })

  const revealMutation = useMutation({
    mutationFn: ({ id, r }: { id: number; r: string }) => xemDayDuBanGhi(id, r),
    onSuccess: (record) => {
      setRevealTarget(null)
      setReason('')
      setRevealedRecord(record)
    },
    onError: (err) => {
      Alert.alert(
        'Không bỏ che được',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  return (
    <View style={styles.container}>
      <View style={styles.controls}>
        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={q}
            onChangeText={setQ}
            placeholder="Tìm action, actor, entity..."
            placeholderTextColor={COLORS.textLight}
          />
        </View>
        <View style={styles.rowGap}>
          {SEVS.map((s) => (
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
      </View>

      {listQuery.isLoading ? (
        <LoadingScreen />
      ) : (
        <FlatList
          data={listQuery.data?.items ?? []}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={listQuery.isRefetching}
              onRefresh={() => void listQuery.refetch()}
            />
          }
          ListEmptyComponent={<EmptyState title="Chưa có bản ghi kiểm toán" />}
          renderItem={({ item }) => {
            const sev = NHAN_MUC_NGHIEM_TRONG[item.severity]
            return (
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <StatusChip label={sev.nhan} tone={sev.sacThai} small />
                  <Text style={styles.muted}>
                    {format(new Date(item.occurredAt), 'HH:mm:ss dd/MM')}
                  </Text>
                </View>
                <Text style={styles.bold}>{item.action}</Text>
                <Text style={styles.muted}>
                  {item.actorEmail || item.actorType} •{' '}
                  {item.entityType || 'SYSTEM'}
                </Text>
                {item.masked ? (
                  <TouchableOpacity
                    style={styles.revealBtn}
                    onPress={() => setRevealTarget(item)}
                  >
                    <Eye size={14} color={COLORS.primary} />
                    <Text style={styles.revealText}>Bỏ che dữ liệu gốc</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            )
          }}
        />
      )}

      <Modal visible={Boolean(revealTarget)} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Lý do xem dữ liệu cá nhân</Text>
              <TouchableOpacity onPress={() => setRevealTarget(null)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.muted}>
              Lần xem này sẽ được ghi thành một dòng nhật ký kiểm toán mới.
            </Text>
            <TextInput
              style={styles.input}
              value={reason}
              onChangeText={setReason}
              placeholder="Nhập lý do kiểm tra..."
              placeholderTextColor={COLORS.textLight}
            />
            <TouchableOpacity
              style={styles.confirmBtn}
              disabled={revealMutation.isPending}
              onPress={() => {
                if (!reason.trim() || !revealTarget) {
                  Alert.alert('Thiếu lý do', 'Bắt buộc nhập lý do bỏ che.')
                  return
                }
                revealMutation.mutate({ id: revealTarget.id, r: reason.trim() })
              }}
            >
              <Text style={styles.confirmText}>Xem chi tiết</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(revealedRecord)} animationType="fade" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Chi tiết bản ghi #{revealedRecord?.id}</Text>
              <TouchableOpacity
                onPress={() => {
                  setRevealedRecord(null)
                  void listQuery.refetch()
                }}
              >
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 320 }}>
              <Text style={styles.bold}>Trước thay đổi:</Text>
              <Text style={styles.mono}>
                {JSON.stringify(revealedRecord?.before ?? {}, null, 2)}
              </Text>
              <Text style={[styles.bold, { marginTop: 10 }]}>Sau thay đổi:</Text>
              <Text style={styles.mono}>
                {JSON.stringify(revealedRecord?.after ?? {}, null, 2)}
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  controls: {
    backgroundColor: COLORS.surface,
    padding: 12,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    height: 40,
  },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.text },
  rowGap: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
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
    gap: 8,
  },
  bold: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  muted: { fontSize: 12, color: COLORS.textMuted },
  revealBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 4,
  },
  revealText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    gap: 12,
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    paddingHorizontal: 14,
    height: 44,
    fontSize: 14,
    color: COLORS.text,
  },
  confirmBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  mono: { fontSize: 12, color: COLORS.text, fontFamily: 'monospace' },
})
