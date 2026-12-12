import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { RefreshCw, Trash2, X } from 'lucide-react-native'
import React, { useState } from 'react'
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'

import {
  layChiTietTaiLieu,
  layDanhSachDoanTaiLieu,
  luuTruTaiLieu,
  napLaiTaiLieu,
  suaTaiLieu,
} from '@/src/api/knowledge'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import { NHAN_TRANG_THAI_TAI_LIEU } from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'

export default function DocumentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()

  const [editOpen, setEditOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')

  const detailQuery = useQuery({
    queryKey: ['documents', 'detail', id],
    queryFn: () => layChiTietTaiLieu(id),
    enabled: Boolean(id),
  })

  const chunksQuery = useQuery({
    queryKey: ['documents', 'chunks', id],
    queryFn: () => layDanhSachDoanTaiLieu(id, { page: 0, size: 30 }),
    enabled: Boolean(id),
  })

  const editMutation = useMutation({
    mutationFn: () =>
      suaTaiLieu(id, { title: title.trim(), description: desc.trim() || null }),
    onSuccess: () => {
      setEditOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['documents'] })
    },
    onError: (err) => {
      Alert.alert(
        'Lỗi cập nhật',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const reindexMutation = useMutation({
    mutationFn: () => napLaiTaiLieu(id),
    onSuccess: (job) => {
      void queryClient.invalidateQueries({ queryKey: ['documents'] })
      Alert.alert(
        'Đã xếp hàng nạp lại',
        `Tài liệu mới (${job.documentId}) đang xử lý song song.`,
      )
    },
    onError: (err) => {
      Alert.alert(
        'Không nạp lại được',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const archiveMutation = useMutation({
    mutationFn: () => luuTruTaiLieu(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['documents'] })
      router.back()
    },
    onError: (err) => {
      Alert.alert(
        'Không gỡ được tài liệu',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  if (detailQuery.isLoading || !detailQuery.data) {
    return <LoadingScreen message="Đang tải tài liệu..." />
  }

  const doc = detailQuery.data
  const st = NHAN_TRANG_THAI_TAI_LIEU[doc.status]

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[styles.title, { flex: 1 }]}>{doc.title}</Text>
          <StatusChip label={st.nhan} tone={st.sacThai} />
        </View>
        {doc.description ? <Text style={styles.body}>{doc.description}</Text> : null}
        <Text style={styles.muted}>
          {doc.fileName} • {doc.sourceType} • {doc.chunkCount} đoạn • Ngôn ngữ:{' '}
          {doc.language ?? 'vi'}
        </Text>

        <View style={styles.rowGap}>
          <TouchableOpacity
            style={styles.pillBtn}
            onPress={() => {
              setTitle(doc.title)
              setDesc(doc.description ?? '')
              setEditOpen(true)
            }}
          >
            <Text style={styles.pillText}>Sửa tiêu đề</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.pillBtn}
            onPress={() => reindexMutation.mutate()}
          >
            <RefreshCw size={14} color={COLORS.primary} />
            <Text style={styles.pillText}>Nạp lại</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.pillBtn, { backgroundColor: COLORS.dangerSoft }]}
            onPress={() =>
              Alert.alert('Lưu trữ tài liệu', 'Gỡ tài liệu này khỏi chỉ mục tìm kiếm?', [
                { text: 'Huỷ', style: 'cancel' },
                {
                  text: 'Gỡ tài liệu',
                  style: 'destructive',
                  onPress: () => archiveMutation.mutate(),
                },
              ])
            }
          >
            <Trash2 size={14} color={COLORS.danger} />
            <Text style={[styles.pillText, { color: COLORS.danger }]}>Gỡ</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Các đoạn văn bản đã cắt ({chunksQuery.data?.totalItems ?? doc.chunkCount})
        </Text>
        {(chunksQuery.data?.items ?? []).map((chunk) => (
          <View key={chunk.id} style={styles.chunkCard}>
            <Text style={styles.chunkHead}>
              Đoạn #{chunk.ordinal + 1}
              {chunk.sectionPath ? ` • ${chunk.sectionPath}` : ''}
            </Text>
            <Text style={styles.chunkBody}>{chunk.content}</Text>
          </View>
        ))}
      </View>

      <Modal visible={editOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Sửa thông tin tài liệu</Text>
              <TouchableOpacity onPress={() => setEditOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="Tiêu đề *"
              placeholderTextColor={COLORS.textLight}
            />
            <TextInput
              style={styles.input}
              value={desc}
              onChangeText={setDesc}
              placeholder="Mô tả"
              placeholderTextColor={COLORS.textLight}
            />
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={() => {
                if (title.trim()) editMutation.mutate()
              }}
            >
              <Text style={styles.confirmText}>Lưu thay đổi</Text>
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
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  rowGap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  title: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  body: { fontSize: 14, color: COLORS.text },
  muted: { fontSize: 12, color: COLORS.textMuted },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
  },
  pillText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  chunkCard: {
    padding: 12,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    gap: 4,
  },
  chunkHead: { fontSize: 11, fontWeight: '700', color: COLORS.accent },
  chunkBody: { fontSize: 13, color: COLORS.text, lineHeight: 19 },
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
})
