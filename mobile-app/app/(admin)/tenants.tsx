import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search, X } from 'lucide-react-native'
import React, { useState } from 'react'
import {
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'

import {
  dinhChiDoanhNghiep,
  kichHoatDoanhNghiep,
  layDanhSachDoanhNghiepAdmin,
} from '@/src/api/admin'
import { EmptyState } from '@/src/components/EmptyState'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'
import type { TenantAdmin } from '@/src/types/schema'

export default function AdminTenantsScreen() {
  const queryClient = useQueryClient()
  const [q, setQ] = useState('')
  const [suspendTarget, setSuspendTarget] = useState<TenantAdmin | null>(null)
  const [reason, setReason] = useState('')

  const listQuery = useQuery({
    queryKey: ['admin', 'tenants', q.trim()],
    queryFn: () =>
      layDanhSachDoanhNghiepAdmin({
        q: q.trim() || undefined,
        page: 0,
        size: 40,
      }),
  })

  const suspendMutation = useMutation({
    mutationFn: ({ id, r }: { id: string; r: string }) => dinhChiDoanhNghiep(id, r),
    onSuccess: () => {
      setSuspendTarget(null)
      setReason('')
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] })
    },
    onError: (err) => {
      Alert.alert(
        'Không đình chỉ được',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const activateMutation = useMutation({
    mutationFn: kichHoatDoanhNghiep,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] })
    },
    onError: (err) => {
      Alert.alert(
        'Không kích hoạt được',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  return (
    <View style={styles.container}>
      <View style={styles.searchWrap}>
        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={q}
            onChangeText={setQ}
            placeholder="Tìm tên doanh nghiệp, slug, email..."
            placeholderTextColor={COLORS.textLight}
          />
        </View>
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
          ListEmptyComponent={<EmptyState title="Không tìm thấy doanh nghiệp" />}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.bold}>{item.companyName}</Text>
                <StatusChip
                  label={item.status}
                  tone={item.status === 'ACTIVE' ? 'success' : 'destructive'}
                  small
                />
              </View>
              <Text style={styles.muted}>
                {item.slug} • Gói {item.planName || item.planCode || '—'}
              </Text>
              <Text style={styles.muted}>
                {item.userCount} nhân sự • {item.conversationCount} hội thoại •{' '}
                {item.tokenUsed.toLocaleString('vi-VN')} tokens
              </Text>
              {item.status === 'ACTIVE' ? (
                <TouchableOpacity
                  style={styles.dangerBtn}
                  onPress={() => setSuspendTarget(item)}
                >
                  <Text style={styles.dangerText}>Đình chỉ</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.successBtn}
                  onPress={() => activateMutation.mutate(item.id)}
                >
                  <Text style={styles.successText}>Kích hoạt lại</Text>
                </TouchableOpacity>
              )}
            </View>
          )}
        />
      )}

      <Modal visible={Boolean(suspendTarget)} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>
                Đình chỉ {suspendTarget?.companyName}
              </Text>
              <TouchableOpacity onPress={() => setSuspendTarget(null)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              value={reason}
              onChangeText={setReason}
              placeholder="Lý do đình chỉ *"
              placeholderTextColor={COLORS.textLight}
            />
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={() => {
                if (!reason.trim() || !suspendTarget) {
                  Alert.alert('Thiếu lý do', 'Nhập lý do đình chỉ.')
                  return
                }
                suspendMutation.mutate({
                  id: suspendTarget.id,
                  r: reason.trim(),
                })
              }}
            >
              <Text style={styles.confirmText}>Xác nhận đình chỉ</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  searchWrap: {
    padding: 12,
    backgroundColor: COLORS.surface,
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
  list: { padding: 12, gap: 10, flexGrow: 1 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 6,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bold: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  muted: { fontSize: 12, color: COLORS.textMuted },
  dangerBtn: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.dangerSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 4,
  },
  dangerText: { fontSize: 12, fontWeight: '700', color: COLORS.danger },
  successBtn: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.successSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginTop: 4,
  },
  successText: { fontSize: 12, fontWeight: '700', color: COLORS.success },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' },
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
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
})
