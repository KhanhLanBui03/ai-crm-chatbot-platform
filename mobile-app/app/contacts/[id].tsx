import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  Mail,
  Phone,
  Pin,
  Plus,
  Tag,
  Trash2,
  X,
} from 'lucide-react-native'
import React, { useState } from 'react'
import {
  Alert,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'

import {
  capNhatGhiChu,
  ganTheKhachHang,
  goTheKhachHang,
  hopNhatKhachHang,
  layChiTietKhachHang,
  layDanhSachThe,
  layGhiChuKhachHang,
  taoGhiChuKhachHang,
  xoaGhiChu,
} from '@/src/api/contacts'
import {
  layDanhSachHoatDong,
  layDanhSachLead,
  taoDeal,
  taoHoatDong,
  taoLead,
} from '@/src/api/sales'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import {
  NHAN_KENH,
  NHAN_KENH_CHINH,
  NHAN_LOAI_HOAT_DONG,
  NHAN_TRANG_THAI_LEAD,
  tienVnd,
} from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'
import type { LoaiHoatDong } from '@/src/types/schema'

export default function ContactDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()

  const [noteText, setNoteText] = useState('')
  const [tagModalOpen, setTagModalOpen] = useState(false)
  const [leadModalOpen, setLeadModalOpen] = useState(false)
  const [productName, setProductName] = useState('')
  const [dealModalOpen, setDealModalOpen] = useState(false)
  const [dealTitle, setDealTitle] = useState('')
  const [dealAmount, setDealAmount] = useState('')
  const [actModalOpen, setActModalOpen] = useState(false)
  const [actType, setActType] = useState<LoaiHoatDong>('CALL')
  const [actSubject, setActSubject] = useState('')

  const contactQuery = useQuery({
    queryKey: ['contacts', 'detail', id],
    queryFn: () => layChiTietKhachHang(id),
    enabled: Boolean(id),
  })

  const notesQuery = useQuery({
    queryKey: ['contacts', 'notes', id],
    queryFn: () => layGhiChuKhachHang(id),
    enabled: Boolean(id),
  })

  const tagsQuery = useQuery({
    queryKey: ['tags'],
    queryFn: layDanhSachThe,
  })

  const leadsQuery = useQuery({
    queryKey: ['leads', 'contact', id],
    queryFn: () => layDanhSachLead({ contactId: id, page: 0, size: 10 }),
    enabled: Boolean(id),
  })

  const activitiesQuery = useQuery({
    queryKey: ['activities', 'contact', id],
    queryFn: () => layDanhSachHoatDong({ contactId: id, page: 0, size: 15 }),
    enabled: Boolean(id),
  })

  const mergeMutation = useMutation({
    mutationFn: (secondaryContactId: string) =>
      hopNhatKhachHang(id, { secondaryContactId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contacts'] })
      Alert.alert('Đã hợp nhất', 'Hồ sơ trùng đã được gộp vào khách hàng này.')
    },
    onError: (err) => {
      Alert.alert(
        'Lỗi hợp nhất',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const createDealMutation = useMutation({
    mutationFn: () =>
      taoDeal({
        contactId: id,
        title: dealTitle.trim(),
        amount: dealAmount.trim() ? Number(dealAmount.trim()) : null,
      }),
    onSuccess: (deal) => {
      setDealModalOpen(false)
      setDealTitle('')
      setDealAmount('')
      void queryClient.invalidateQueries({ queryKey: ['deals'] })
      router.push(`/sales/deals/${deal.id}`)
    },
    onError: (err) => {
      Alert.alert(
        'Không tạo được Deal',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const createActivityMutation = useMutation({
    mutationFn: () =>
      taoHoatDong({
        contactId: id,
        type: actType,
        subject: actSubject.trim(),
      }),
    onSuccess: () => {
      setActModalOpen(false)
      setActSubject('')
      void queryClient.invalidateQueries({ queryKey: ['activities'] })
    },
    onError: (err) => {
      Alert.alert(
        'Không ghi được hoạt động',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const addNoteMutation = useMutation({
    mutationFn: (content: string) => taoGhiChuKhachHang(id, { content }),
    onSuccess: () => {
      setNoteText('')
      void queryClient.invalidateQueries({ queryKey: ['contacts', 'notes', id] })
    },
    onError: (err) => {
      Alert.alert(
        'Lỗi tạo ghi chú',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const pinNoteMutation = useMutation({
    mutationFn: ({ noteId, isPinned }: { noteId: string; isPinned: boolean }) =>
      capNhatGhiChu(id, noteId, { isPinned }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contacts', 'notes', id] })
    },
  })

  const deleteNoteMutation = useMutation({
    mutationFn: (noteId: string) => xoaGhiChu(id, noteId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contacts', 'notes', id] })
    },
  })

  const attachTagMutation = useMutation({
    mutationFn: (tagId: string) => ganTheKhachHang(id, tagId),
    onSuccess: () => {
      setTagModalOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['contacts', 'detail', id] })
    },
  })

  const detachTagMutation = useMutation({
    mutationFn: (tagId: string) => goTheKhachHang(id, tagId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contacts', 'detail', id] })
    },
  })

  const createLeadMutation = useMutation({
    mutationFn: () =>
      taoLead({
        contactId: id,
        interestedProduct: productName.trim() || null,
        urgency: 'MEDIUM',
      }),
    onSuccess: (lead) => {
      setLeadModalOpen(false)
      setProductName('')
      void queryClient.invalidateQueries({ queryKey: ['leads'] })
      router.push(`/sales/leads/${lead.id}`)
    },
    onError: (err) => {
      Alert.alert(
        'Không tạo được Lead',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  if (contactQuery.isLoading || !contactQuery.data) {
    return <LoadingScreen message="Đang tải hồ sơ khách hàng..." />
  }

  const contact = contactQuery.data
  const assignedTagIds = new Set((contact.tags ?? []).map((t) => t.id))
  const availableTags = (tagsQuery.data ?? []).filter(
    (t) => !assignedTagIds.has(t.id),
  )

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.name}>{contact.fullName || '(Chưa có tên)'}</Text>
        <View style={styles.rowGap}>
          {contact.primaryChannel ? (
            <StatusChip
              label={NHAN_KENH_CHINH[contact.primaryChannel]}
              tone="info"
              small
            />
          ) : null}
          <StatusChip
            label={contact.consentGranted ? 'Đã đồng ý dữ liệu' : 'Chưa đồng ý'}
            tone={contact.consentGranted ? 'success' : 'warning'}
            small
          />
        </View>

        <View style={styles.infoList}>
          {contact.phone ? (
            <TouchableOpacity
              style={styles.infoRow}
              onPress={() => void Linking.openURL(`tel:${contact.phone}`)}
            >
              <Phone size={15} color={COLORS.accent} />
              <Text style={styles.linkValue}>{contact.phone}</Text>
            </TouchableOpacity>
          ) : null}
          {contact.email ? (
            <TouchableOpacity
              style={styles.infoRow}
              onPress={() => void Linking.openURL(`mailto:${contact.email}`)}
            >
              <Mail size={15} color={COLORS.accent} />
              <Text style={styles.linkValue}>{contact.email}</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.statsRow}>
          <Text style={styles.statItem}>
            Hội thoại: {contact.conversationCount ?? 0}
          </Text>
          <Text style={styles.statItem}>
            Lead mở: {contact.openLeadCount ?? 0}
          </Text>
          <Text style={styles.statItem}>
            Doanh thu: {tienVnd(contact.totalDealValue)}
          </Text>
        </View>

        <View style={styles.rowGap}>
          <TouchableOpacity
            style={[styles.primaryBtn, { flex: 1 }]}
            onPress={() => setLeadModalOpen(true)}
          >
            <Plus size={15} color={COLORS.white} />
            <Text style={styles.primaryBtnText}>Tạo Lead</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.primaryBtn, { flex: 1, backgroundColor: COLORS.accent }]}
            onPress={() => setDealModalOpen(true)}
          >
            <Plus size={15} color={COLORS.white} />
            <Text style={styles.primaryBtnText}>Tạo Deal</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.primaryBtn, { flex: 1, backgroundColor: COLORS.info }]}
            onPress={() => setActModalOpen(true)}
          >
            <Plus size={15} color={COLORS.white} />
            <Text style={styles.primaryBtnText}>Hoạt động</Text>
          </TouchableOpacity>
        </View>
      </View>

      {contact.duplicateCandidates && contact.duplicateCandidates.length > 0 ? (
        <View style={[styles.card, { borderColor: COLORS.warning, backgroundColor: COLORS.warningSoft }]}>
          <Text style={styles.sectionTitle}>Phát hiện hồ sơ trùng SĐT / Email</Text>
          {contact.duplicateCandidates.map((dup) => (
            <View key={dup.id} style={styles.subCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.subTitle}>{dup.fullName || '(Chưa có tên)'}</Text>
                <Text style={styles.muted}>{dup.phone || dup.email}</Text>
              </View>
              <TouchableOpacity
                style={styles.noteSaveBtn}
                onPress={() =>
                  Alert.alert(
                    'Xác nhận hợp nhất',
                    `Gộp toàn bộ dữ liệu của ${dup.fullName || dup.id} vào hồ sơ hiện tại?`,
                    [
                      { text: 'Huỷ', style: 'cancel' },
                      {
                        text: 'Hợp nhất',
                        onPress: () => mergeMutation.mutate(dup.id),
                      },
                    ],
                  )
                }
              >
                <Text style={styles.noteSaveText}>Hợp nhất</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      ) : null}

      {contact.channelIdentities && contact.channelIdentities.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Kênh định danh</Text>
          {contact.channelIdentities.map((ci) => (
            <View key={ci.id} style={styles.subCard}>
              <Text style={styles.subTitle}>{ci.displayName || ci.externalUserId}</Text>
              <StatusChip label={NHAN_KENH[ci.channelType]} tone="neutral" small />
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Thẻ phân loại</Text>
          <TouchableOpacity onPress={() => setTagModalOpen(true)}>
            <Text style={styles.actionText}>+ Gắn thẻ</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.tagsWrap}>
          {(contact.tags ?? []).length === 0 ? (
            <Text style={styles.muted}>Chưa gắn thẻ nào.</Text>
          ) : (
            (contact.tags ?? []).map((t) => (
              <TouchableOpacity
                key={t.id}
                style={styles.tagItem}
                onPress={() => detachTagMutation.mutate(t.id)}
              >
                <Tag size={12} color={COLORS.primary} />
                <Text style={styles.tagName}>{t.name}</Text>
                <X size={12} color={COLORS.textMuted} />
              </TouchableOpacity>
            ))
          )}
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Lead của khách</Text>
        {(leadsQuery.data?.items ?? []).length === 0 ? (
          <Text style={styles.muted}>Chưa có Lead nào.</Text>
        ) : (
          (leadsQuery.data?.items ?? []).map((lead) => {
            const st = NHAN_TRANG_THAI_LEAD[lead.status]
            return (
              <TouchableOpacity
                key={lead.id}
                style={styles.subCard}
                onPress={() => router.push(`/sales/leads/${lead.id}`)}
              >
                <Text style={styles.subTitle}>
                  {lead.interestedProduct || 'Cơ hội tiềm năng'}
                </Text>
                <StatusChip label={st.nhan} tone={st.sacThai} small />
              </TouchableOpacity>
            )
          })
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Ghi chú nội bộ</Text>
        <View style={styles.noteComposer}>
          <TextInput
            style={styles.noteInput}
            value={noteText}
            onChangeText={setNoteText}
            placeholder="Thêm ghi chú chăm sóc khách..."
            placeholderTextColor={COLORS.textLight}
          />
          <TouchableOpacity
            style={styles.noteSaveBtn}
            onPress={() => {
              if (noteText.trim()) addNoteMutation.mutate(noteText.trim())
            }}
          >
            <Text style={styles.noteSaveText}>Lưu</Text>
          </TouchableOpacity>
        </View>

        {(notesQuery.data ?? []).map((note) => (
          <View key={note.id} style={styles.noteItem}>
            <View style={styles.noteTop}>
              <Text style={styles.noteAuthor}>
                {note.authorName} •{' '}
                {format(new Date(note.createdAt), 'HH:mm dd/MM')}
              </Text>
              <View style={styles.rowGap}>
                <TouchableOpacity
                  onPress={() =>
                    pinNoteMutation.mutate({
                      noteId: note.id,
                      isPinned: !note.isPinned,
                    })
                  }
                >
                  <Pin
                    size={15}
                    color={note.isPinned ? COLORS.warning : COLORS.textLight}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => deleteNoteMutation.mutate(note.id)}
                >
                  <Trash2 size={15} color={COLORS.danger} />
                </TouchableOpacity>
              </View>
            </View>
            <Text style={styles.noteBody}>{note.content}</Text>
            {note.flaggedSensitive ? (
              <StatusChip
                label="Cảnh báo: có thể chứa dữ liệu nhạy cảm"
                tone="warning"
                small
              />
            ) : null}
          </View>
        ))}
      </View>

      {(activitiesQuery.data?.items ?? []).length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Lịch sử hoạt động gần đây</Text>
          {(activitiesQuery.data?.items ?? []).slice(0, 5).map((a) => (
            <View key={a.id} style={styles.subCard}>
              <StatusChip label={NHAN_LOAI_HOAT_DONG[a.type]} tone="info" small />
              <Text style={[styles.subTitle, { marginLeft: 8 }]} numberOfLines={1}>
                {a.subject || a.content || '—'}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <Modal visible={tagModalOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.sectionHeader}>
              <Text style={styles.modalTitle}>Chọn thẻ để gắn</Text>
              <TouchableOpacity onPress={() => setTagModalOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            {availableTags.length === 0 ? (
              <Text style={styles.muted}>Không còn thẻ khả dụng.</Text>
            ) : (
              <View style={styles.tagsWrap}>
                {availableTags.map((t) => (
                  <TouchableOpacity
                    key={t.id}
                    style={styles.tagItem}
                    onPress={() => attachTagMutation.mutate(t.id)}
                  >
                    <Text style={styles.tagName}>+ {t.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>
      </Modal>

      <Modal visible={leadModalOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.sectionHeader}>
              <Text style={styles.modalTitle}>Tạo Lead mới</Text>
              <TouchableOpacity onPress={() => setLeadModalOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.modalInput}
              value={productName}
              onChangeText={setProductName}
              placeholder="Sản phẩm / dịch vụ quan tâm..."
              placeholderTextColor={COLORS.textLight}
            />
            <TouchableOpacity
              style={styles.primaryBtn}
              disabled={createLeadMutation.isPending}
              onPress={() => createLeadMutation.mutate()}
            >
              <Text style={styles.primaryBtnText}>
                {createLeadMutation.isPending ? 'Đang tạo...' : 'Xác nhận tạo Lead'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={dealModalOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.sectionHeader}>
              <Text style={styles.modalTitle}>Tạo Deal mới</Text>
              <TouchableOpacity onPress={() => setDealModalOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.modalInput}
              value={dealTitle}
              onChangeText={setDealTitle}
              placeholder="Tên cơ hội bán hàng *"
              placeholderTextColor={COLORS.textLight}
            />
            <TextInput
              style={styles.modalInput}
              value={dealAmount}
              onChangeText={setDealAmount}
              placeholder="Giá trị dự kiến (VND)"
              placeholderTextColor={COLORS.textLight}
              keyboardType="numeric"
            />
            <TouchableOpacity
              style={styles.primaryBtn}
              disabled={createDealMutation.isPending}
              onPress={() => {
                if (dealTitle.trim()) createDealMutation.mutate()
              }}
            >
              <Text style={styles.primaryBtnText}>
                {createDealMutation.isPending ? 'Đang tạo...' : 'Tạo Deal'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={actModalOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.sectionHeader}>
              <Text style={styles.modalTitle}>Ghi hoạt động</Text>
              <TouchableOpacity onPress={() => setActModalOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={styles.rowGap}>
              {(['CALL', 'MEETING', 'QUOTE', 'EMAIL', 'NOTE'] as LoaiHoatDong[]).map(
                (t) => (
                  <TouchableOpacity
                    key={t}
                    style={[
                      styles.tagItem,
                      actType === t && { backgroundColor: COLORS.primary },
                    ]}
                    onPress={() => setActType(t)}
                  >
                    <Text
                      style={[
                        styles.tagName,
                        actType === t && { color: COLORS.white },
                      ]}
                    >
                      {NHAN_LOAI_HOAT_DONG[t]}
                    </Text>
                  </TouchableOpacity>
                ),
              )}
            </View>
            <TextInput
              style={styles.modalInput}
              value={actSubject}
              onChangeText={setActSubject}
              placeholder="Nội dung / tóm tắt hoạt động *"
              placeholderTextColor={COLORS.textLight}
            />
            <TouchableOpacity
              style={styles.primaryBtn}
              disabled={createActivityMutation.isPending}
              onPress={() => {
                if (actSubject.trim()) createActivityMutation.mutate()
              }}
            >
              <Text style={styles.primaryBtnText}>
                {createActivityMutation.isPending ? 'Đang lưu...' : 'Lưu hoạt động'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 14, gap: 14 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  name: { fontSize: 19, fontWeight: '700', color: COLORS.text },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  infoList: { gap: 6 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  linkValue: { fontSize: 14, color: COLORS.accent, fontWeight: '600' },
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  statItem: { fontSize: 12, color: COLORS.textMuted, fontWeight: '600' },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
  },
  primaryBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  actionText: { fontSize: 13, fontWeight: '700', color: COLORS.accent },
  tagsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tagItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  tagName: { fontSize: 12, fontWeight: '600', color: COLORS.primary },
  muted: { fontSize: 13, color: COLORS.textMuted },
  subCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.background,
  },
  subTitle: { fontSize: 13, fontWeight: '600', color: COLORS.text, flex: 1 },
  noteComposer: { flexDirection: 'row', gap: 8 },
  noteInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    paddingHorizontal: 12,
    height: 40,
    fontSize: 13,
    color: COLORS.text,
  },
  noteSaveBtn: {
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
  },
  noteSaveText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
  noteItem: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    gap: 6,
  },
  noteTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  noteAuthor: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  noteBody: { fontSize: 13, color: COLORS.text, lineHeight: 19 },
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
})
