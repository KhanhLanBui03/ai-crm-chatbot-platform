import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Plus, Trash2, X } from 'lucide-react-native'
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

import {
  layChiTietYeuCauXoa,
  layDanhSachYeuCauXoa,
  taoYeuCauXoa,
  thucThiYeuCauXoa,
  xacMinhDanhTinhXoa,
  xemTruocPhamViXoa,
} from '@/src/api/audit'
import { layDanhSachKhachHang } from '@/src/api/contacts'
import { EmptyState } from '@/src/components/EmptyState'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import { NHAN_TRANG_THAI_XOA } from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'

export default function ErasureRequestsScreen() {
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null)
  const [legalBasis, setLegalBasis] = useState('Điều 16 Nghị định 13/2023/NĐ-CP')
  const [detailId, setDetailId] = useState<string | null>(null)

  const listQuery = useQuery({
    queryKey: ['erasure-requests'],
    queryFn: () => layDanhSachYeuCauXoa({ page: 0, size: 30 }),
  })

  const contactsQuery = useQuery({
    queryKey: ['contacts', 'erasure-picker'],
    queryFn: () => layDanhSachKhachHang({ page: 0, size: 30 }),
    enabled: createOpen,
  })

  const previewQuery = useQuery({
    queryKey: ['erasure-preview', selectedContactId],
    queryFn: () => xemTruocPhamViXoa(selectedContactId!),
    enabled: Boolean(selectedContactId),
  })

  const detailQuery = useQuery({
    queryKey: ['erasure-detail', detailId],
    queryFn: () => layChiTietYeuCauXoa(detailId!),
    enabled: Boolean(detailId),
  })

  const createMutation = useMutation({
    mutationFn: () =>
      taoYeuCauXoa({
        contactId: selectedContactId!,
        legalBasis: legalBasis.trim(),
        requestedBy: 'STAFF',
      }),
    onSuccess: (created) => {
      setCreateOpen(false)
      setDetailId(created.id)
      void queryClient.invalidateQueries({ queryKey: ['erasure-requests'] })
    },
    onError: (err) => {
      Alert.alert(
        'Không tạo được yêu cầu',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const verifyMutation = useMutation({
    mutationFn: (id: string) => xacMinhDanhTinhXoa(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['erasure-detail', detailId] })
      void queryClient.invalidateQueries({ queryKey: ['erasure-requests'] })
    },
    onError: (err) => {
      Alert.alert(
        'Không xác minh được',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const executeMutation = useMutation({
    mutationFn: (id: string) => thucThiYeuCauXoa(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['erasure-detail', detailId] })
      void queryClient.invalidateQueries({ queryKey: ['erasure-requests'] })
      void queryClient.invalidateQueries({ queryKey: ['contacts'] })
      Alert.alert('Đã thực thi', 'Dữ liệu cá nhân đã được xử lý theo yêu cầu.')
    },
    onError: (err) => {
      Alert.alert(
        'Thực thi lỗi',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  return (
    <View style={styles.container}>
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
              title="Chưa có yêu cầu xóa dữ liệu"
              description="Tạo yêu cầu xóa dữ liệu cá nhân theo Nghị định 13/2023/NĐ-CP."
              icon={<Trash2 size={32} color={COLORS.textLight} />}
            />
          }
          renderItem={({ item }) => {
            const st = NHAN_TRANG_THAI_XOA[item.status]
            return (
              <TouchableOpacity
                style={styles.card}
                onPress={() => setDetailId(item.id)}
              >
                <View style={styles.rowBetween}>
                  <Text style={styles.bold}>{item.contactName || item.contactId}</Text>
                  <StatusChip label={st.nhan} tone={st.sacThai} small />
                </View>
                <Text style={styles.muted} numberOfLines={2}>
                  {item.legalBasis || '—'}
                </Text>
                <Text style={styles.muted}>
                  Tạo lúc: {format(new Date(item.requestedAt), 'HH:mm dd/MM/yyyy')}
                </Text>
              </TouchableOpacity>
            )
          }}
        />
      )}

      <TouchableOpacity style={styles.fab} onPress={() => setCreateOpen(true)}>
        <Plus size={24} color={COLORS.white} />
      </TouchableOpacity>

      <Modal visible={createOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Tạo yêu cầu xóa (NĐ 13)</Text>
              <TouchableOpacity onPress={() => setCreateOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 42 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(contactsQuery.data?.items ?? []).map((c) => {
                  const active = selectedContactId === c.id
                  return (
                    <TouchableOpacity
                      key={c.id}
                      style={[styles.pill, active && styles.pillActive]}
                      onPress={() => setSelectedContactId(c.id)}
                    >
                      <Text style={[styles.pillText, active && styles.pillTextActive]}>
                        {c.fullName || c.phone || 'Khách'}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            </ScrollView>

            <TextInput
              style={styles.input}
              value={legalBasis}
              onChangeText={setLegalBasis}
              placeholder="Căn cứ pháp lý *"
              placeholderTextColor={COLORS.textLight}
            />

            {previewQuery.data ? (
              <View style={styles.previewBox}>
                <Text style={styles.bold}>Phạm vi ảnh hưởng:</Text>
                {previewQuery.data.map((m, idx) => (
                  <Text key={idx} style={styles.muted}>
                    • {m.targetSchema}.{m.targetTable}: {m.action}
                  </Text>
                ))}
              </View>
            ) : null}

            <TouchableOpacity
              style={styles.confirmBtn}
              disabled={!selectedContactId || createMutation.isPending}
              onPress={() => createMutation.mutate()}
            >
              <Text style={styles.confirmText}>Tạo yêu cầu xóa</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(detailId)} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Chi tiết yêu cầu xóa</Text>
              <TouchableOpacity onPress={() => setDetailId(null)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            {detailQuery.data ? (
              <ScrollView style={{ maxHeight: 360 }}>
                <Text style={styles.bold}>
                  Khách: {detailQuery.data.contactName || detailQuery.data.contactId}
                </Text>
                <Text style={styles.muted}>
                  Trạng thái: {NHAN_TRANG_THAI_XOA[detailQuery.data.status].nhan}
                </Text>
                {detailQuery.data.externalSystemsNote ? (
                  <Text style={{ fontSize: 12, color: COLORS.warning, marginTop: 6 }}>
                    {detailQuery.data.externalSystemsNote}
                  </Text>
                ) : null}
                <View style={{ marginTop: 10, gap: 6 }}>
                  {detailQuery.data.items.map((it, idx) => (
                    <View key={idx} style={styles.rowBetween}>
                      <Text style={styles.muted}>
                        {it.targetSchema}.{it.targetTable} ({it.action})
                      </Text>
                      <StatusChip
                        label={it.status}
                        tone={it.status === 'DONE' ? 'success' : it.status === 'FAILED' ? 'destructive' : 'neutral'}
                        small
                      />
                    </View>
                  ))}
                </View>

                <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
                  {!detailQuery.data.identityVerifiedAt ? (
                    <TouchableOpacity
                      style={[styles.confirmBtn, { flex: 1, backgroundColor: COLORS.accent }]}
                      onPress={() => verifyMutation.mutate(detailQuery.data!.id)}
                    >
                      <Text style={styles.confirmText}>Xác minh danh tính</Text>
                    </TouchableOpacity>
                  ) : null}
                  {detailQuery.data.identityVerifiedAt &&
                  detailQuery.data.status !== 'COMPLETED' ? (
                    <TouchableOpacity
                      style={[styles.confirmBtn, { flex: 1, backgroundColor: COLORS.danger }]}
                      onPress={() =>
                        Alert.alert(
                          'Thực thi xóa vĩnh viễn',
                          'Hành động này không thể đảo ngược. Tiếp tục?',
                          [
                            { text: 'Huỷ', style: 'cancel' },
                            {
                              text: 'Thực thi',
                              style: 'destructive',
                              onPress: () => executeMutation.mutate(detailQuery.data!.id),
                            },
                          ],
                        )
                      }
                    >
                      <Text style={styles.confirmText}>Thực thi xóa</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </ScrollView>
            ) : (
              <LoadingScreen />
            )}
          </View>
        </View>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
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
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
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
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
  },
  pillActive: { backgroundColor: COLORS.primary },
  pillText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  pillTextActive: { color: COLORS.white },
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
  previewBox: {
    backgroundColor: COLORS.background,
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  confirmBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
})
