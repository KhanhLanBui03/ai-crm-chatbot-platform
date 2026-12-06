import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, X } from 'lucide-react-native'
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
  capNhatNguoiDung,
  guiLaiLoiMoi,
  kichHoatNguoiDung,
  layDanhSachNguoiDung,
  moiNguoiDung,
  voHieuHoaNguoiDung,
  xoaNguoiDung,
} from '@/src/api/platform'
import { EmptyState } from '@/src/components/EmptyState'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import { NHAN_VAI_TRO } from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'
import type { MaVaiTro, NguoiDung } from '@/src/types/schema'

const ROLES: MaVaiTro[] = ['TENANT_ADMIN', 'AGENT']

export default function UsersSettingsScreen() {
  const queryClient = useQueryClient()
  const [inviteOpen, setInviteOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [roleCode, setRoleCode] = useState<MaVaiTro>('AGENT')
  const [editUser, setEditUser] = useState<NguoiDung | null>(null)
  const [editRole, setEditRole] = useState<MaVaiTro>('AGENT')

  const listQuery = useQuery({
    queryKey: ['users'],
    queryFn: () => layDanhSachNguoiDung({ page: 0, size: 50 }),
  })

  const inviteMutation = useMutation({
    mutationFn: () =>
      moiNguoiDung({
        email: email.trim(),
        fullName: fullName.trim() || null,
        roleCode,
      }),
    onSuccess: () => {
      setInviteOpen(false)
      setEmail('')
      setFullName('')
      void queryClient.invalidateQueries({ queryKey: ['users'] })
      Alert.alert('Đã gửi lời mời', 'Nhân viên mới đã được thêm vào doanh nghiệp.')
    },
    onError: (err) => {
      Alert.alert(
        'Không mời được',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const patchMutation = useMutation({
    mutationFn: ({ id, role }: { id: string; role: MaVaiTro }) =>
      capNhatNguoiDung(id, { roleCode: role }),
    onSuccess: () => {
      setEditUser(null)
      void queryClient.invalidateQueries({ queryKey: ['users'] })
    },
  })

  const toggleMutation = useMutation({
    mutationFn: (u: NguoiDung) =>
      u.status === 'ACTIVE' ? voHieuHoaNguoiDung(u.id) : kichHoatNguoiDung(u.id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['users'] }),
  })

  const resendMutation = useMutation({
    mutationFn: (id: string) => guiLaiLoiMoi(id),
    onSuccess: () => Alert.alert('Đã gửi lại lời mời'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => xoaNguoiDung(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['users'] }),
  })

  return (
    <View style={styles.container}>
      {listQuery.isLoading ? (
        <LoadingScreen />
      ) : (
        <FlatList
          data={listQuery.data?.items ?? []}
          keyExtractor={(i) => i.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={listQuery.isRefetching}
              onRefresh={() => void listQuery.refetch()}
            />
          }
          ListEmptyComponent={<EmptyState title="Chưa có nhân sự" />}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.bold}>{item.fullName || item.email}</Text>
                <StatusChip
                  label={item.status}
                  tone={item.status === 'ACTIVE' ? 'success' : 'neutral'}
                  small
                />
              </View>
              <Text style={styles.muted}>
                {item.email} • {NHAN_VAI_TRO[item.roleCode]}
              </Text>
              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={styles.pill}
                  onPress={() => {
                    setEditUser(item)
                    setEditRole(item.roleCode)
                  }}
                >
                  <Text style={styles.pillText}>Đổi vai trò</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.pill}
                  onPress={() => toggleMutation.mutate(item)}
                >
                  <Text style={styles.pillText}>
                    {item.status === 'ACTIVE' ? 'Vô hiệu hoá' : 'Kích hoạt'}
                  </Text>
                </TouchableOpacity>
                {item.status === 'PENDING' ? (
                  <TouchableOpacity
                    style={styles.pill}
                    onPress={() => resendMutation.mutate(item.id)}
                  >
                    <Text style={styles.pillText}>Gửi lại mời</Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  style={[styles.pill, { backgroundColor: COLORS.dangerSoft }]}
                  onPress={() =>
                    Alert.alert('Xoá nhân sự', `Xoá ${item.email}?`, [
                      { text: 'Huỷ', style: 'cancel' },
                      {
                        text: 'Xoá',
                        style: 'destructive',
                        onPress: () => deleteMutation.mutate(item.id),
                      },
                    ])
                  }
                >
                  <Text style={[styles.pillText, { color: COLORS.danger }]}>Xoá</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      )}

      <TouchableOpacity style={styles.fab} onPress={() => setInviteOpen(true)}>
        <Plus size={24} color={COLORS.white} />
      </TouchableOpacity>

      <Modal visible={inviteOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Mời nhân sự mới</Text>
              <TouchableOpacity onPress={() => setInviteOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="Email *"
              placeholderTextColor={COLORS.textLight}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <TextInput
              style={styles.input}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Họ tên"
              placeholderTextColor={COLORS.textLight}
            />
            <View style={styles.actionsRow}>
              {ROLES.map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.pill, roleCode === r && styles.pillActive]}
                  onPress={() => setRoleCode(r)}
                >
                  <Text style={[styles.pillText, roleCode === r && styles.pillTextActive]}>
                    {NHAN_VAI_TRO[r]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={() => {
                if (email.trim()) inviteMutation.mutate()
              }}
            >
              <Text style={styles.confirmText}>Gửi lời mời</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={Boolean(editUser)} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Đổi vai trò ({editUser?.email})</Text>
              <TouchableOpacity onPress={() => setEditUser(null)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={styles.actionsRow}>
              {ROLES.map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.pill, editRole === r && styles.pillActive]}
                  onPress={() => setEditRole(r)}
                >
                  <Text style={[styles.pillText, editRole === r && styles.pillTextActive]}>
                    {NHAN_VAI_TRO[r]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={() => {
                if (editUser) patchMutation.mutate({ id: editUser.id, role: editRole })
              }}
            >
              <Text style={styles.confirmText}>Lưu vai trò</Text>
            </TouchableOpacity>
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
    gap: 8,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bold: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  muted: { fontSize: 12, color: COLORS.textMuted },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
  },
  pillActive: { backgroundColor: COLORS.primary },
  pillText: { fontSize: 12, fontWeight: '600', color: COLORS.primary },
  pillTextActive: { color: COLORS.white },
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
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
})
