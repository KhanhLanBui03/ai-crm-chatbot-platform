import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { ThumbsDown, ThumbsUp, X } from 'lucide-react-native'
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

import { danhGiaLuotXuLy, layDanhSachLuotXuLy } from '@/src/api/ai-agent'
import { EmptyState } from '@/src/components/EmptyState'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import {
  NHAN_LY_DO_DANH_GIA,
  NHAN_LY_DO_TU_CHOI,
  NHAN_NHANH_AI,
  tienVnd,
} from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'
import type { LuotXuLyAi, LyDoDanhGia } from '@/src/types/schema'

type FilterMode = 'ALL' | 'REFUSED' | 'NEGATIVE'

export default function AiInteractionsScreen() {
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState<FilterMode>('ALL')
  const [selected, setSelected] = useState<LuotXuLyAi | null>(null)
  const [reasonCode, setReasonCode] = useState<LyDoDanhGia>('WRONG_INFO')
  const [correctedAnswer, setCorrectedAnswer] = useState('')
  const [comment, setComment] = useState('')

  const listQuery = useQuery({
    queryKey: ['ai-interactions', filter],
    queryFn: () =>
      layDanhSachLuotXuLy({
        refused: filter === 'REFUSED' ? true : undefined,
        rating: filter === 'NEGATIVE' ? 'NEGATIVE' : undefined,
        page: 0,
        size: 30,
      }),
  })

  const feedbackMutation = useMutation({
    mutationFn: ({
      id,
      rating,
      reason,
      answer,
      note,
    }: {
      id: string
      rating: 'POSITIVE' | 'NEGATIVE'
      reason?: LyDoDanhGia
      answer?: string
      note?: string
    }) =>
      danhGiaLuotXuLy(id, {
        rating,
        reasonCode: reason ?? null,
        correctedAnswer: answer?.trim() || null,
        comment: note?.trim() || null,
      }),
    onSuccess: () => {
      setSelected(null)
      setCorrectedAnswer('')
      setComment('')
      void queryClient.invalidateQueries({ queryKey: ['ai-interactions'] })
    },
    onError: (err) => {
      Alert.alert(
        'Lỗi đánh giá',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  return (
    <View style={styles.container}>
      <View style={styles.filterRow}>
        {(
          [
            { key: 'ALL', label: 'Tất cả' },
            { key: 'REFUSED', label: 'Bot từ chối' },
            { key: 'NEGATIVE', label: 'Bị chê' },
          ] as { key: FilterMode; label: string }[]
        ).map((f) => (
          <TouchableOpacity
            key={f.key}
            style={[styles.pill, filter === f.key && styles.pillActive]}
            onPress={() => setFilter(f.key)}
          >
            <Text style={[styles.pillText, filter === f.key && styles.pillTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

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
          ListEmptyComponent={<EmptyState title="Chưa có lượt xử lý AI nào" />}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={styles.rowGap}>
                  <StatusChip label={NHAN_NHANH_AI[item.route]} tone="info" small />
                  {item.refused ? (
                    <StatusChip
                      label={
                        item.refusalReason
                          ? NHAN_LY_DO_TU_CHOI[item.refusalReason]
                          : 'Từ chối'
                      }
                      tone="warning"
                      small
                    />
                  ) : null}
                  {item.cached ? <StatusChip label="Cache" tone="success" small /> : null}
                </View>
                <Text style={styles.muted}>
                  {format(new Date(item.createdAt), 'HH:mm dd/MM')}
                </Text>
              </View>

              <Text style={styles.bold} numberOfLines={2}>
                Khách: {item.userQuery || '(Đã ẩn / trống)'}
              </Text>
              <Text style={styles.body} numberOfLines={3}>
                AI: {item.answerText || item.discardedAnswer || '(Không có câu trả lời)'}
              </Text>

              <View style={styles.rowBetween}>
                <Text style={styles.muted}>
                  {item.latencyMs != null ? `${item.latencyMs}ms • ` : ''}
                  {tienVnd(item.costVnd)}
                </Text>
                <View style={styles.rowGap}>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() =>
                      feedbackMutation.mutate({ id: item.id, rating: 'POSITIVE' })
                    }
                  >
                    <ThumbsUp size={14} color={COLORS.success} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.iconBtn}
                    onPress={() => setSelected(item)}
                  >
                    <ThumbsDown size={14} color={COLORS.danger} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
        />
      )}

      <Modal visible={Boolean(selected)} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Góp ý & Sửa câu trả lời AI</Text>
              <TouchableOpacity onPress={() => setSelected(null)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={styles.rowGap}>
              {(['WRONG_INFO', 'IRRELEVANT', 'INCOMPLETE', 'BAD_TONE'] as LyDoDanhGia[]).map(
                (r) => (
                  <TouchableOpacity
                    key={r}
                    style={[
                      styles.pill,
                      reasonCode === r && { backgroundColor: COLORS.danger },
                    ]}
                    onPress={() => setReasonCode(r)}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        reasonCode === r && { color: COLORS.white },
                      ]}
                    >
                      {NHAN_LY_DO_DANH_GIA[r]}
                    </Text>
                  </TouchableOpacity>
                ),
              )}
            </View>
            <TextInput
              style={styles.textarea}
              value={correctedAnswer}
              onChangeText={setCorrectedAnswer}
              placeholder="Câu trả lời đúng do nhân viên đề xuất..."
              placeholderTextColor={COLORS.textLight}
              multiline
            />
            <TextInput
              style={styles.input}
              value={comment}
              onChangeText={setComment}
              placeholder="Ghi chú thêm"
              placeholderTextColor={COLORS.textLight}
            />
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={() => {
                if (selected) {
                  feedbackMutation.mutate({
                    id: selected.id,
                    rating: 'NEGATIVE',
                    reason: reasonCode,
                    answer: correctedAnswer,
                    note: comment,
                  })
                }
              }}
            >
              <Text style={styles.confirmText}>Lưu đánh giá</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  rowGap: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' },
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
  bold: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  body: { fontSize: 13, color: COLORS.textMuted, lineHeight: 18 },
  muted: { fontSize: 11, color: COLORS.textMuted },
  iconBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceMuted,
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
  textarea: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    padding: 12,
    minHeight: 80,
    fontSize: 14,
    color: COLORS.text,
  },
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
