import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { X } from 'lucide-react-native'
import React, { useMemo, useState } from 'react'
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
  capNhatDeal,
  chuyenGiaiDoanDeal,
  layChiTietDeal,
  layDanhSachPheu,
  taoHoatDong,
} from '@/src/api/sales'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import {
  NHAN_LOAI_HOAT_DONG,
  NHAN_LY_DO_THUA_DEAL,
  NHAN_TRANG_THAI_DEAL,
  tienVnd,
} from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'
import type { GiaiDoanPheu, LoaiHoatDong, LyDoThuaDeal } from '@/src/types/schema'

const LOST_REASONS: LyDoThuaDeal[] = [
  'PRICE',
  'COMPETITOR',
  'NO_BUDGET',
  'NO_DECISION',
  'UNREACHABLE',
  'OTHER',
]

export default function DealDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()

  const [lostStageId, setLostStageId] = useState<string | null>(null)
  const [lostReason, setLostReason] = useState<LyDoThuaDeal>('PRICE')
  const [noteSubject, setNoteSubject] = useState('')
  const [actType, setActType] = useState<LoaiHoatDong>('NOTE')
  const [editOpen, setEditOpen] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editAmount, setEditAmount] = useState('')
  const [editCloseDate, setEditCloseDate] = useState('')

  const dealQuery = useQuery({
    queryKey: ['deals', 'detail', id],
    queryFn: () => layChiTietDeal(id),
    enabled: Boolean(id),
  })

  const pipelinesQuery = useQuery({
    queryKey: ['pipelines'],
    queryFn: layDanhSachPheu,
  })

  const stageMutation = useMutation({
    mutationFn: ({
      stageId,
      closeReason,
    }: {
      stageId: string
      closeReason?: LyDoThuaDeal | null
    }) => chuyenGiaiDoanDeal(id, { stageId, closeReason }),
    onSuccess: () => {
      setLostStageId(null)
      void queryClient.invalidateQueries({ queryKey: ['deals'] })
    },
    onError: (err) => {
      Alert.alert(
        'Không chuyển được giai đoạn',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const updateDealMutation = useMutation({
    mutationFn: () =>
      capNhatDeal(id, {
        title: editTitle.trim(),
        amount: editAmount.trim() ? Number(editAmount.trim()) : null,
        expectedCloseDate: editCloseDate.trim() || null,
      }),
    onSuccess: () => {
      setEditOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['deals'] })
    },
    onError: (err) => {
      Alert.alert(
        'Không cập nhật được Deal',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const addActivityMutation = useMutation({
    mutationFn: (subject: string) =>
      taoHoatDong({
        contactId: dealQuery.data!.contactId,
        dealId: id,
        type: actType,
        subject,
      }),
    onSuccess: () => {
      setNoteSubject('')
      void queryClient.invalidateQueries({ queryKey: ['deals', 'detail', id] })
      void queryClient.invalidateQueries({ queryKey: ['activities'] })
    },
    onError: (err) => {
      Alert.alert(
        'Không thêm được hoạt động',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const deal = dealQuery.data

  const stages = useMemo(() => {
    if (!deal || !pipelinesQuery.data) return []
    const pipeline = pipelinesQuery.data.find((p) => p.id === deal.pipelineId)
    return pipeline?.stages ?? []
  }, [deal, pipelinesQuery.data])

  if (dealQuery.isLoading || !deal) {
    return <LoadingScreen message="Đang tải chi tiết Deal..." />
  }

  const st = NHAN_TRANG_THAI_DEAL[deal.status]

  function handleSelectStage(stage: GiaiDoanPheu) {
    if (stage.id === deal?.stageId) return
    if (stage.isLost) {
      setLostStageId(stage.id)
      return
    }
    stageMutation.mutate({ stageId: stage.id })
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={[styles.title, { flex: 1 }]}>{deal.title}</Text>
          <TouchableOpacity
            onPress={() => {
              setEditTitle(deal.title)
              setEditAmount(deal.amount != null ? String(deal.amount) : '')
              setEditCloseDate(deal.expectedCloseDate ?? '')
              setEditOpen(true)
            }}
          >
            <Text style={styles.contactLink}>Chỉnh sửa</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          onPress={() => router.push(`/contacts/${deal.contactId}`)}
        >
          <Text style={styles.contactLink}>{deal.contactName} →</Text>
        </TouchableOpacity>
        <View style={styles.rowGap}>
          <StatusChip label={st.nhan} tone={st.sacThai} />
          {deal.stageName ? (
            <StatusChip label={deal.stageName} tone="neutral" />
          ) : null}
          {deal.isOverdue ? (
            <StatusChip label="Quá hạn" tone="destructive" />
          ) : null}
        </View>
        <Text style={styles.amount}>{tienVnd(deal.amount)}</Text>
        {deal.expectedCloseDate ? (
          <Text style={styles.muted}>
            Dự kiến chốt: {deal.expectedCloseDate}
          </Text>
        ) : null}
      </View>

      {stages.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Chuyển giai đoạn</Text>
          <View style={styles.stagesWrap}>
            {stages.map((stage) => {
              const active = stage.id === deal.stageId
              return (
                <TouchableOpacity
                  key={stage.id}
                  style={[styles.stageChip, active && styles.stageChipActive]}
                  onPress={() => handleSelectStage(stage)}
                >
                  <Text
                    style={[styles.stageText, active && styles.stageTextActive]}
                  >
                    {stage.name}
                  </Text>
                </TouchableOpacity>
              )
            })}
          </View>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Ghi hoạt động nhanh</Text>
        <View style={styles.stagesWrap}>
          {(['CALL', 'MEETING', 'QUOTE', 'EMAIL', 'NOTE'] as LoaiHoatDong[]).map(
            (t) => {
              const active = actType === t
              return (
                <TouchableOpacity
                  key={t}
                  style={[styles.stageChip, active && styles.stageChipActive]}
                  onPress={() => setActType(t)}
                >
                  <Text style={[styles.stageText, active && styles.stageTextActive]}>
                    {NHAN_LOAI_HOAT_DONG[t]}
                  </Text>
                </TouchableOpacity>
              )
            },
          )}
        </View>
        <View style={styles.composerRow}>
          <TextInput
            style={styles.input}
            value={noteSubject}
            onChangeText={setNoteSubject}
            placeholder="Ví dụ: Đã gửi báo giá bản PDF..."
            placeholderTextColor={COLORS.textLight}
          />
          <TouchableOpacity
            style={styles.saveBtn}
            onPress={() => {
              if (noteSubject.trim()) {
                addActivityMutation.mutate(noteSubject.trim())
              }
            }}
          >
            <Text style={styles.saveBtnText}>Lưu</Text>
          </TouchableOpacity>
        </View>

        {(deal.activities ?? []).map((act) => (
          <View key={act.id} style={styles.actItem}>
            <View style={styles.rowBetween}>
              <StatusChip
                label={NHAN_LOAI_HOAT_DONG[act.type]}
                tone="info"
                small
              />
              <Text style={styles.muted}>
                {format(new Date(act.createdAt), 'HH:mm dd/MM')}
              </Text>
            </View>
            <Text style={styles.actTitle}>{act.subject || act.content}</Text>
          </View>
        ))}
      </View>

      {deal.stageHistory && deal.stageHistory.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Lịch sử giai đoạn</Text>
          {deal.stageHistory.map((h, idx) => (
            <View key={idx} style={styles.historyRow}>
              <Text style={styles.historyMain}>
                {h.fromStageName ? `${h.fromStageName} → ` : ''}
                {h.toStageName}
              </Text>
              <Text style={styles.muted}>
                {format(new Date(h.changedAt), 'HH:mm dd/MM')}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <Modal visible={Boolean(lostStageId)} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Lý do thua Deal</Text>
              <TouchableOpacity onPress={() => setLostStageId(null)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={styles.stagesWrap}>
              {LOST_REASONS.map((r) => {
                const active = lostReason === r
                return (
                  <TouchableOpacity
                    key={r}
                    style={[
                      styles.stageChip,
                      active && { backgroundColor: COLORS.danger },
                    ]}
                    onPress={() => setLostReason(r)}
                  >
                    <Text
                      style={[
                        styles.stageText,
                        active && { color: COLORS.white },
                      ]}
                    >
                      {NHAN_LY_DO_THUA_DEAL[r]}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </View>
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={() => {
                if (lostStageId) {
                  stageMutation.mutate({
                    stageId: lostStageId,
                    closeReason: lostReason,
                  })
                }
              }}
            >
              <Text style={styles.confirmBtnText}>Xác nhận</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal visible={editOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Cập nhật Deal</Text>
              <TouchableOpacity onPress={() => setEditOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={[styles.input, { flex: 0, height: 44 }]}
              value={editTitle}
              onChangeText={setEditTitle}
              placeholder="Tiêu đề Deal *"
              placeholderTextColor={COLORS.textLight}
            />
            <TextInput
              style={[styles.input, { flex: 0, height: 44 }]}
              value={editAmount}
              onChangeText={setEditAmount}
              placeholder="Giá trị (VND)"
              placeholderTextColor={COLORS.textLight}
              keyboardType="numeric"
            />
            <TextInput
              style={[styles.input, { flex: 0, height: 44 }]}
              value={editCloseDate}
              onChangeText={setEditCloseDate}
              placeholder="Ngày chốt dự kiến (YYYY-MM-DD)"
              placeholderTextColor={COLORS.textLight}
            />
            <TouchableOpacity
              style={styles.confirmBtn}
              disabled={updateDealMutation.isPending}
              onPress={() => {
                if (editTitle.trim()) updateDealMutation.mutate()
              }}
            >
              <Text style={styles.confirmBtnText}>Lưu thay đổi</Text>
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
  title: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  contactLink: { fontSize: 14, fontWeight: '700', color: COLORS.accent },
  rowGap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  amount: { fontSize: 20, fontWeight: '700', color: COLORS.primary },
  muted: { fontSize: 12, color: COLORS.textMuted },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  stagesWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stageChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
  },
  stageChipActive: { backgroundColor: COLORS.primary },
  stageText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  stageTextActive: { color: COLORS.white },
  composerRow: { flexDirection: 'row', gap: 8 },
  input: {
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
  saveBtn: {
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: COLORS.accent,
    justifyContent: 'center',
  },
  saveBtnText: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
  actItem: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    gap: 4,
  },
  actTitle: { fontSize: 13, color: COLORS.text, fontWeight: '600' },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  historyMain: { fontSize: 13, color: COLORS.text, fontWeight: '600' },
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
  confirmBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
})
