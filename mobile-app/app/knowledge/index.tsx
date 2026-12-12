import * as DocumentPicker from 'expo-document-picker'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { BookOpen, Search, Upload, X } from 'lucide-react-native'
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
  layDanhSachCongViecNap,
  layDanhSachKhoangTrong,
  layDanhSachTaiLieu,
  taiLenTaiLieu,
} from '@/src/api/knowledge'
import { EmptyState } from '@/src/components/EmptyState'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import {
  NHAN_KHOANG_TRONG,
  NHAN_TRANG_THAI_NAP,
  NHAN_TRANG_THAI_TAI_LIEU,
} from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'

type SubTab = 'DOCS' | 'JOBS' | 'GAPS'

export default function KnowledgeScreen() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [subTab, setSubTab] = useState<SubTab>('DOCS')
  const [search, setSearch] = useState('')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [pickedFile, setPickedFile] = useState<{
    uri: string
    name: string
    mimeType: string
  } | null>(null)
  const [docTitle, setDocTitle] = useState('')
  const [docDesc, setDocDesc] = useState('')

  const docsQuery = useQuery({
    queryKey: ['documents', search.trim()],
    queryFn: () =>
      layDanhSachTaiLieu({ q: search.trim() || undefined, page: 0, size: 40 }),
    enabled: subTab === 'DOCS',
  })

  const jobsQuery = useQuery({
    queryKey: ['ingestion-jobs'],
    queryFn: () => layDanhSachCongViecNap({ page: 0, size: 30 }),
    enabled: subTab === 'JOBS',
    refetchInterval: subTab === 'JOBS' ? 5_000 : false,
  })

  const gapsQuery = useQuery({
    queryKey: ['knowledge-gaps'],
    queryFn: () => layDanhSachKhoangTrong({ page: 0, size: 30 }),
    enabled: subTab === 'GAPS',
  })

  const uploadMutation = useMutation({
    mutationFn: () =>
      taiLenTaiLieu({
        uri: pickedFile!.uri,
        name: pickedFile!.name,
        mimeType: pickedFile!.mimeType,
        title: docTitle.trim() || pickedFile!.name,
        description: docDesc.trim() || null,
      }),
    onSuccess: () => {
      setUploadOpen(false)
      setPickedFile(null)
      setDocTitle('')
      setDocDesc('')
      void queryClient.invalidateQueries({ queryKey: ['documents'] })
      void queryClient.invalidateQueries({ queryKey: ['ingestion-jobs'] })
      Alert.alert('Đã tải lên', 'Tài liệu đang được xếp hàng nạp vào kho tri thức.')
    },
    onError: (err) => {
      Alert.alert(
        'Tải lên thất bại',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  async function handlePickFile() {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'text/plain', 'text/markdown', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      copyToCacheDirectory: true,
    })
    if (res.canceled || res.assets.length === 0) return
    const asset = res.assets[0]
    setPickedFile({
      uri: asset.uri,
      name: asset.name,
      mimeType: asset.mimeType ?? 'application/octet-stream',
    })
    if (!docTitle.trim()) {
      setDocTitle(asset.name.replace(/\.[^.]+$/, ''))
    }
    setUploadOpen(true)
  }

  return (
    <View style={styles.container}>
      <View style={styles.segmentWrap}>
        {(
          [
            { key: 'DOCS', label: 'Tài liệu' },
            { key: 'JOBS', label: 'Tiến độ nạp' },
            { key: 'GAPS', label: 'Khoảng trống' },
          ] as { key: SubTab; label: string }[]
        ).map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.segmentBtn, subTab === t.key && styles.segmentBtnActive]}
            onPress={() => setSubTab(t.key)}
          >
            <Text
              style={[
                styles.segmentText,
                subTab === t.key && styles.segmentTextActive,
              ]}
            >
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {subTab === 'DOCS' ? (
        <View style={styles.searchBar}>
          <View style={styles.searchBox}>
            <Search size={16} color={COLORS.textMuted} />
            <TextInput
              style={styles.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder="Tìm tài liệu..."
              placeholderTextColor={COLORS.textLight}
            />
          </View>
          <TouchableOpacity style={styles.uploadBtn} onPress={() => void handlePickFile()}>
            <Upload size={18} color={COLORS.white} />
          </TouchableOpacity>
        </View>
      ) : null}

      {subTab === 'DOCS' ? (
        docsQuery.isLoading ? (
          <LoadingScreen />
        ) : (
          <FlatList
            data={docsQuery.data?.items ?? []}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl
                refreshing={docsQuery.isRefetching}
                onRefresh={() => void docsQuery.refetch()}
              />
            }
            ListEmptyComponent={
              <EmptyState
                title="Chưa có tài liệu"
                description="Bấm biểu tượng tải lên ở góc trên để thêm PDF, DOCX, TXT hoặc MD."
                icon={<BookOpen size={32} color={COLORS.textLight} />}
              />
            }
            renderItem={({ item }) => {
              const st = NHAN_TRANG_THAI_TAI_LIEU[item.status]
              return (
                <TouchableOpacity
                  style={styles.card}
                  onPress={() => router.push({ pathname: '/knowledge/[id]', params: { id: item.id } })}
                >
                  <View style={styles.rowBetween}>
                    <Text style={styles.bold} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <StatusChip label={st.nhan} tone={st.sacThai} small />
                  </View>
                  <Text style={styles.muted} numberOfLines={1}>
                    {item.fileName} • {item.chunkCount} đoạn • v{item.version ?? 1}
                  </Text>
                </TouchableOpacity>
              )
            }}
          />
        )
      ) : null}

      {subTab === 'JOBS' ? (
        jobsQuery.isLoading ? (
          <LoadingScreen />
        ) : (
          <FlatList
            data={jobsQuery.data?.items ?? []}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl
                refreshing={jobsQuery.isRefetching}
                onRefresh={() => void jobsQuery.refetch()}
              />
            }
            ListEmptyComponent={<EmptyState title="Không có công việc nạp nào" />}
            renderItem={({ item }) => {
              const st = NHAN_TRANG_THAI_NAP[item.state]
              return (
                <View style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.bold} numberOfLines={1}>
                      {item.documentTitle || item.documentId}
                    </Text>
                    <StatusChip label={st.nhan} tone={st.sacThai} small />
                  </View>
                  <Text style={styles.muted}>
                    {item.trigger} • {item.chunksCreated ?? 0} đoạn •{' '}
                    {item.tokensUsed ?? 0} tokens
                  </Text>
                  {item.errorMessage ? (
                    <Text style={{ fontSize: 12, color: COLORS.danger }}>
                      {item.errorMessage}
                    </Text>
                  ) : null}
                </View>
              )
            }}
          />
        )
      ) : null}

      {subTab === 'GAPS' ? (
        gapsQuery.isLoading ? (
          <LoadingScreen />
        ) : (
          <FlatList
            data={gapsQuery.data?.items ?? []}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl
                refreshing={gapsQuery.isRefetching}
                onRefresh={() => void gapsQuery.refetch()}
              />
            }
            ListEmptyComponent={<EmptyState title="Chưa ghi nhận khoảng trống tri thức" />}
            renderItem={({ item }) => (
              <View style={styles.card}>
                <Text style={styles.bold}>{item.questionText}</Text>
                <View style={styles.rowBetween}>
                  <StatusChip
                    label={NHAN_KHOANG_TRONG[item.gapType]}
                    tone="warning"
                    small
                  />
                  <Text style={styles.muted}>
                    {item.occurrenceCount} lần • {item.distinctContactCount} khách
                  </Text>
                </View>
              </View>
            )}
          />
        )
      ) : null}

      <Modal visible={uploadOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Tải tài liệu lên kho tri thức</Text>
              <TouchableOpacity onPress={() => setUploadOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.muted}>Tệp: {pickedFile?.name}</Text>
            <TextInput
              style={styles.input}
              value={docTitle}
              onChangeText={setDocTitle}
              placeholder="Tiêu đề tài liệu *"
              placeholderTextColor={COLORS.textLight}
            />
            <TextInput
              style={styles.input}
              value={docDesc}
              onChangeText={setDocDesc}
              placeholder="Mô tả ngắn (không bắt buộc)"
              placeholderTextColor={COLORS.textLight}
            />
            <TouchableOpacity
              style={styles.confirmBtn}
              disabled={uploadMutation.isPending || !pickedFile}
              onPress={() => uploadMutation.mutate()}
            >
              <Text style={styles.confirmText}>
                {uploadMutation.isPending ? 'Đang tải lên...' : 'Tải lên & Nạp'}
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
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    padding: 8,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: COLORS.surfaceMuted,
  },
  segmentBtnActive: { backgroundColor: COLORS.primary },
  segmentText: { fontSize: 13, fontWeight: '600', color: COLORS.textMuted },
  segmentTextActive: { color: COLORS.white },
  searchBar: {
    flexDirection: 'row',
    gap: 10,
    padding: 12,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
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
  uploadBtn: {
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
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  bold: { flex: 1, fontSize: 14, fontWeight: '700', color: COLORS.text },
  muted: { fontSize: 12, color: COLORS.textMuted },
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
