import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { X } from 'lucide-react-native'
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
  capNhatLead,
  chuyenDoiLead,
  layChiTietLead,
  layLichSuDiemLead,
} from '@/src/api/sales'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import {
  NHAN_LY_DO_LOAI_LEAD,
  NHAN_MUC_DO,
  NHAN_TRANG_THAI_LEAD,
  NUT_CHUYEN_LEAD,
  tienVnd,
} from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'
import type { LyDoLoaiLead, MucDo, TrangThaiLead } from '@/src/types/schema'

const DISQUALIFY_REASONS: LyDoLoaiLead[] = [
  'NO_BUDGET',
  'NO_NEED',
  'BOUGHT_ELSEWHERE',
  'UNREACHABLE',
  'SPAM',
  'OTHER',
]

export default function LeadDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()

  const [disqualifyOpen, setDisqualifyOpen] = useState(false)
  const [selectedReason, setSelectedReason] = useState<LyDoLoaiLead>('NO_BUDGET')
  const [convertOpen, setConvertOpen] = useState(false)
  const [dealTitle, setDealTitle] = useState('')
  const [dealAmount, setDealAmount] = useState('')
  const [editOpen, setEditOpen] = useState(false)
  const [editProduct, setEditProduct] = useState('')
  const [editBudgetMax, setEditBudgetMax] = useState('')
  const [editUrgency, setEditUrgency] = useState<MucDo>('MEDIUM')

  const leadQuery = useQuery({
    queryKey: ['leads', 'detail', id],
    queryFn: () => layChiTietLead(id),
    enabled: Boolean(id),
  })

  const scoresQuery = useQuery({
    queryKey: ['leads', 'scores', id],
    queryFn: () => layLichSuDiemLead(id),
    enabled: Boolean(id),
  })

  const updateMutation = useMutation({
    mutationFn: (body: {
      status?: TrangThaiLead
      disqualifyReason?: LyDoLoaiLead | null
      interestedProduct?: string | null
      budgetMax?: number | null
      urgency?: MucDo
    }) => capNhatLead(id, body),
    onSuccess: () => {
      setDisqualifyOpen(false)
      setEditOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['leads'] })
    },
    onError: (err) => {
      Alert.alert(
        'Không cập nhật được Lead',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const convertMutation = useMutation({
    mutationFn: () =>
      chuyenDoiLead(id, {
        title: dealTitle.trim() || undefined,
        amount: dealAmount.trim() ? Number(dealAmount.trim()) : null,
      }),
    onSuccess: (res) => {
      setConvertOpen(false)
      void queryClient.invalidateQueries({ queryKey: ['leads'] })
      void queryClient.invalidateQueries({ queryKey: ['deals'] })
      if (res.warnings && res.warnings.length > 0) {
        Alert.alert('Đã chuyển thành Deal', res.warnings.join('\n'), [
          {
            text: 'Mở Deal',
            onPress: () => router.replace(`/sales/deals/${res.deal.id}`),
          },
        ])
      } else {
        router.replace(`/sales/deals/${res.deal.id}`)
      }
    },
    onError: (err) => {
      Alert.alert(
        'Không chuyển đổi được Lead',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  if (leadQuery.isLoading || !leadQuery.data) {
    return <LoadingScreen message="Đang tải chi tiết Lead..." />
  }

  const lead = leadQuery.data
  const st = NHAN_TRANG_THAI_LEAD[lead.status]
  const latestScore = lead.latestScore ?? scoresQuery.data?.[0] ?? null

  function handleNextStatus(next: TrangThaiLead) {
    if (next === 'CONVERTED') {
      setDealTitle(
        lead.interestedProduct
          ? `${lead.contactName} - ${lead.interestedProduct}`
          : lead.contactName,
      )
      setDealAmount(lead.budgetMax != null ? String(lead.budgetMax) : '')
      setConvertOpen(true)
      return
    }
    if (next === 'DISQUALIFIED') {
      setDisqualifyOpen(true)
      return
    }
    updateMutation.mutate({ status: next })
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <TouchableOpacity
            onPress={() => router.push(`/contacts/${lead.contactId}`)}
          >
            <Text style={styles.contactLink}>{lead.contactName} →</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => {
              setEditProduct(lead.interestedProduct ?? '')
              setEditBudgetMax(lead.budgetMax != null ? String(lead.budgetMax) : '')
              setEditUrgency(lead.urgency ?? 'MEDIUM')
              setEditOpen(true)
            }}
          >
            <Text style={styles.accentLink}>Chỉnh sửa</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.rowGap}>
          <StatusChip label={st.nhan} tone={st.sacThai} />
          {lead.urgency ? (
            <StatusChip
              label={`Ưu tiên: ${NHAN_MUC_DO[lead.urgency]}`}
              tone="neutral"
            />
          ) : null}
        </View>
        <Text style={styles.detailRow}>
          Sản phẩm: {lead.interestedProduct || 'Chưa xác định'}
        </Text>
        <Text style={styles.detailRow}>
          Ngân sách: {tienVnd(lead.budgetMin)} – {tienVnd(lead.budgetMax)}
        </Text>
        {lead.convertedDealId ? (
          <TouchableOpacity
            onPress={() => router.push(`/sales/deals/${lead.convertedDealId}`)}
          >
            <Text style={styles.accentLink}>Xem Deal đã chuyển đổi →</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {latestScore ? (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Chấm điểm tiềm năng</Text>
            <StatusChip
              label={`${Math.round(latestScore.score)} điểm (${latestScore.scoringMode})`}
              tone={latestScore.score >= 70 ? 'success' : 'info'}
              small
            />
          </View>
          {latestScore.topFactors.map((f, idx) => (
            <View key={idx} style={styles.factorRow}>
              <Text style={styles.factorName}>{f.name}</Text>
              <Text
                style={[
                  styles.factorVal,
                  {
                    color:
                      f.contribution >= 0 ? COLORS.success : COLORS.danger,
                  },
                ]}
              >
                {f.contribution >= 0 ? `+${f.contribution}` : f.contribution}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {lead.allowedNextStatuses.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Chuyển trạng thái</Text>
          <View style={styles.actionsWrap}>
            {lead.allowedNextStatuses.map((next) => (
              <TouchableOpacity
                key={next}
                style={[
                  styles.actionBtn,
                  next === 'CONVERTED' && styles.actionBtnSuccess,
                  next === 'DISQUALIFIED' && styles.actionBtnDanger,
                ]}
                onPress={() => handleNextStatus(next)}
              >
                <Text style={styles.actionBtnText}>{NUT_CHUYEN_LEAD[next]}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      ) : null}

      <Modal visible={disqualifyOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Lý do loại Lead</Text>
              <TouchableOpacity onPress={() => setDisqualifyOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={styles.actionsWrap}>
              {DISQUALIFY_REASONS.map((r) => {
                const active = selectedReason === r
                return (
                  <TouchableOpacity
                    key={r}
                    style={[
                      styles.reasonChip,
                      active && styles.reasonChipActive,
                    ]}
                    onPress={() => setSelectedReason(r)}
                  >
                    <Text
                      style={[
                        styles.reasonText,
                        active && styles.reasonTextActive,
                      ]}
                    >
                      {NHAN_LY_DO_LOAI_LEAD[r]}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </View>
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={() =>
                updateMutation.mutate({
                  status: 'DISQUALIFIED',
                  disqualifyReason: selectedReason,
                })
              }
            >
              <Text style={styles.confirmBtnText}>Xác nhận loại Lead</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={convertOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Chuyển Lead thành Deal</Text>
              <TouchableOpacity onPress={() => setConvertOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              value={dealTitle}
              onChangeText={setDealTitle}
              placeholder="Tiêu đề Deal"
              placeholderTextColor={COLORS.textLight}
            />
            <TextInput
              style={styles.input}
              value={dealAmount}
              onChangeText={setDealAmount}
              placeholder="Giá trị dự kiến (VND)"
              placeholderTextColor={COLORS.textLight}
              keyboardType="numeric"
            />
            <TouchableOpacity
              style={styles.confirmBtn}
              disabled={convertMutation.isPending}
              onPress={() => convertMutation.mutate()}
            >
              <Text style={styles.confirmBtnText}>
                {convertMutation.isPending ? 'Đang tạo Deal...' : 'Tạo Deal'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal visible={editOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Cập nhật thông tin Lead</Text>
              <TouchableOpacity onPress={() => setEditOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              value={editProduct}
              onChangeText={setEditProduct}
              placeholder="Sản phẩm quan tâm"
              placeholderTextColor={COLORS.textLight}
            />
            <TextInput
              style={styles.input}
              value={editBudgetMax}
              onChangeText={setEditBudgetMax}
              placeholder="Ngân sách tối đa (VND)"
              placeholderTextColor={COLORS.textLight}
              keyboardType="numeric"
            />
            <View style={styles.actionsWrap}>
              {(['LOW', 'MEDIUM', 'HIGH'] as MucDo[]).map((m) => (
                <TouchableOpacity
                  key={m}
                  style={[
                    styles.reasonChip,
                    editUrgency === m && { backgroundColor: COLORS.primary },
                  ]}
                  onPress={() => setEditUrgency(m)}
                >
                  <Text
                    style={[
                      styles.reasonText,
                      editUrgency === m && { color: COLORS.white },
                    ]}
                  >
                    {NHAN_MUC_DO[m]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={() =>
                updateMutation.mutate({
                  interestedProduct: editProduct.trim() || null,
                  budgetMax: editBudgetMax.trim() ? Number(editBudgetMax.trim()) : null,
                  urgency: editUrgency,
                })
              }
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
  contactLink: { fontSize: 18, fontWeight: '700', color: COLORS.primary },
  accentLink: { fontSize: 14, fontWeight: '700', color: COLORS.accent },
  rowGap: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailRow: { fontSize: 14, color: COLORS.text },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  factorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  factorName: { fontSize: 13, color: COLORS.textMuted },
  factorVal: { fontSize: 13, fontWeight: '700' },
  actionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
  },
  actionBtnSuccess: { backgroundColor: COLORS.success },
  actionBtnDanger: { backgroundColor: COLORS.danger },
  actionBtnText: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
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
  reasonChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
  },
  reasonChipActive: { backgroundColor: COLORS.danger },
  reasonText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  reasonTextActive: { color: COLORS.white },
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
  confirmBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
})
