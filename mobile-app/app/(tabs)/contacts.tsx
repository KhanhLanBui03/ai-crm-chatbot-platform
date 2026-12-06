import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { Plus, Search, Users, X } from 'lucide-react-native'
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
  layDanhSachKhachHang,
  taoKhachHang,
} from '@/src/api/contacts'
import { EmptyState } from '@/src/components/EmptyState'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import { NHAN_KENH_CHINH } from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'
import type { KhachHang } from '@/src/types/schema'

export default function ContactsScreen() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [modalVisible, setModalVisible] = useState(false)
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')

  const contactsQuery = useQuery({
    queryKey: ['contacts', search.trim()],
    queryFn: () =>
      layDanhSachKhachHang({
        q: search.trim() || undefined,
        page: 0,
        size: 50,
      }),
  })

  const createMutation = useMutation({
    mutationFn: taoKhachHang,
    onSuccess: (res) => {
      void queryClient.invalidateQueries({ queryKey: ['contacts'] })
      setModalVisible(false)
      setFullName('')
      setPhone('')
      setEmail('')
      if (res.duplicateCandidates.length > 0) {
        Alert.alert(
          'Đã tạo khách hàng (cảnh báo trùng)',
          `Tìm thấy ${res.duplicateCandidates.length} hồ sơ trùng SĐT hoặc email. Bạn có thể kiểm tra trên Web Dashboard nếu cần gộp hồ sơ.`,
          [
            {
              text: 'Xem hồ sơ',
              onPress: () => router.push(`/contacts/${res.contact.id}`),
            },
            { text: 'Đóng' },
          ],
        )
      } else {
        router.push(`/contacts/${res.contact.id}`)
      }
    },
    onError: (err) => {
      Alert.alert(
        'Không tạo được khách hàng',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  function handleCreate() {
    if (!fullName.trim() && !phone.trim() && !email.trim()) {
      Alert.alert('Thiếu thông tin', 'Cần nhập ít nhất tên, SĐT hoặc email.')
      return
    }
    createMutation.mutate({
      fullName: fullName.trim() || null,
      phone: phone.trim() || null,
      email: email.trim() || null,
      primaryChannel: 'PHONE',
      consentGranted: true,
      consentSource: 'AGENT_MANUAL',
    })
  }

  function renderItem({ item }: { item: KhachHang }) {
    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.8}
        onPress={() => router.push(`/contacts/${item.id}`)}
      >
        <View style={styles.cardTop}>
          <Text style={styles.name} numberOfLines={1}>
            {item.fullName || '(Chưa có tên)'}
          </Text>
          {item.primaryChannel ? (
            <StatusChip
              label={NHAN_KENH_CHINH[item.primaryChannel]}
              tone="info"
              small
            />
          ) : null}
        </View>

        <Text style={styles.meta}>
          {[item.phone, item.email].filter(Boolean).join(' • ') ||
            'Chưa có SĐT / Email'}
        </Text>

        {item.tags && item.tags.length > 0 ? (
          <View style={styles.tagsRow}>
            {item.tags.slice(0, 4).map((t) => (
              <StatusChip key={t.id} label={t.name} tone="neutral" small />
            ))}
          </View>
        ) : null}
      </TouchableOpacity>
    )
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerBar}>
        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Tìm tên, SĐT, email khách hàng..."
            placeholderTextColor={COLORS.textLight}
          />
        </View>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setModalVisible(true)}
        >
          <Plus size={20} color={COLORS.white} />
        </TouchableOpacity>
      </View>

      {contactsQuery.isLoading ? (
        <LoadingScreen message="Đang tải danh sách khách hàng..." />
      ) : (
        <FlatList
          data={contactsQuery.data?.items ?? []}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={contactsQuery.isRefetching}
              onRefresh={() => void contactsQuery.refetch()}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="Chưa có khách hàng"
              description="Nhấn nút + ở góc trên để thêm khách hàng mới."
              icon={<Users size={32} color={COLORS.textLight} />}
            />
          }
        />
      )}

      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Thêm khách hàng mới</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.modalInput}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Họ và tên"
              placeholderTextColor={COLORS.textLight}
            />
            <TextInput
              style={styles.modalInput}
              value={phone}
              onChangeText={setPhone}
              placeholder="Số điện thoại"
              placeholderTextColor={COLORS.textLight}
              keyboardType="phone-pad"
            />
            <TextInput
              style={styles.modalInput}
              value={email}
              onChangeText={setEmail}
              placeholder="Email"
              placeholderTextColor={COLORS.textLight}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <TouchableOpacity
              style={styles.saveBtn}
              disabled={createMutation.isPending}
              onPress={handleCreate}
            >
              <Text style={styles.saveBtnText}>
                {createMutation.isPending ? 'Đang lưu...' : 'Tạo khách hàng'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    padding: 12,
  },
  searchBox: {
    flex: 1,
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
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { padding: 12, gap: 10, flexGrow: 1 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 6,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  name: { flex: 1, fontSize: 15, fontWeight: '700', color: COLORS.text },
  meta: { fontSize: 13, color: COLORS.textMuted },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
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
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  modalInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    paddingHorizontal: 14,
    height: 44,
    fontSize: 14,
    color: COLORS.text,
  },
  saveBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  saveBtnText: { color: COLORS.white, fontSize: 15, fontWeight: '700' },
})
