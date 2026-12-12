import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { useRouter } from 'expo-router'
import { Briefcase, CheckSquare, Plus, Target, X } from 'lucide-react-native'
import React, { useMemo, useState } from 'react'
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

import { layDanhSachKhachHang } from '@/src/api/contacts'
import {
  capNhatHoatDong,
  layDanhSachDeal,
  layDanhSachHoatDong,
  layDanhSachLead,
  layDanhSachPheu,
  taoDeal,
  taoHoatDong,
  taoLead,
} from '@/src/api/sales'
import { EmptyState } from '@/src/components/EmptyState'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import {
  NHAN_KET_QUA_HOAT_DONG,
  NHAN_LOAI_HOAT_DONG,
  NHAN_TRANG_THAI_DEAL,
  NHAN_TRANG_THAI_LEAD,
  tienVnd,
} from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'
import type { Deal, HoatDong, Lead, LoaiHoatDong } from '@/src/types/schema'

type SubTab = 'LEADS' | 'DEALS' | 'ACTIVITIES'
type ActivityBucket = 'OVERDUE' | 'TODAY' | 'UPCOMING'

export default function SalesScreen() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [subTab, setSubTab] = useState<SubTab>('LEADS')
  const [selectedStageId, setSelectedStageId] = useState<string | null>(null)
  const [bucket, setBucket] = useState<ActivityBucket>('TODAY')
  const [createOpen, setCreateOpen] = useState(false)
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null)
  const [formTitle, setFormTitle] = useState('')
  const [formAmount, setFormAmount] = useState('')
  const [actType, setActType] = useState<LoaiHoatDong>('CALL')

  const contactsPickerQuery = useQuery({
    queryKey: ['contacts', 'picker'],
    queryFn: () => layDanhSachKhachHang({ page: 0, size: 30 }),
    enabled: createOpen,
  })

  const leadsQuery = useQuery({
    queryKey: ['leads'],
    queryFn: () => layDanhSachLead({ page: 0, size: 50 }),
    enabled: subTab === 'LEADS',
  })

  const pipelinesQuery = useQuery({
    queryKey: ['pipelines'],
    queryFn: layDanhSachPheu,
    enabled: subTab === 'DEALS',
  })

  const defaultPipeline = useMemo(() => {
    const list = pipelinesQuery.data ?? []
    return list.find((p) => p.isDefault) ?? list[0] ?? null
  }, [pipelinesQuery.data])

  const dealsQuery = useQuery({
    queryKey: ['deals', defaultPipeline?.id ?? 'all', selectedStageId ?? 'all'],
    queryFn: () =>
      layDanhSachDeal({
        pipelineId: defaultPipeline?.id,
        stageId: selectedStageId ?? undefined,
        page: 0,
        size: 100,
      }),
    enabled: subTab === 'DEALS',
  })

  const activitiesQuery = useQuery({
    queryKey: ['activities', bucket],
    queryFn: () =>
      layDanhSachHoatDong({
        mine: true,
        bucket,
        page: 0,
        size: 50,
      }),
    enabled: subTab === 'ACTIVITIES',
  })

  const completeActivityMutation = useMutation({
    mutationFn: (id: string) =>
      capNhatHoatDong(id, { outcome: 'DONE', remindStatus: 'DONE' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['activities'] })
    },
    onError: (err) => {
      Alert.alert(
        'Lỗi cập nhật',
        err instanceof ApiError ? err.message : 'Không thể hoàn thành nhắc việc.',
      )
    },
  })

  const createItemMutation = useMutation({
    mutationFn: async () => {
      if (!selectedContactId) throw new Error('Vui lòng chọn khách hàng.')
      if (subTab === 'LEADS') {
        return taoLead({
          contactId: selectedContactId,
          interestedProduct: formTitle.trim() || null,
          budgetMax: formAmount.trim() ? Number(formAmount.trim()) : null,
          urgency: 'MEDIUM',
        })
      }
      if (subTab === 'DEALS') {
        return taoDeal({
          contactId: selectedContactId,
          pipelineId: defaultPipeline?.id,
          title: formTitle.trim(),
          amount: formAmount.trim() ? Number(formAmount.trim()) : null,
        })
      }
      return taoHoatDong({
        contactId: selectedContactId,
        type: actType,
        subject: formTitle.trim(),
      })
    },
    onSuccess: () => {
      setCreateOpen(false)
      setFormTitle('')
      setFormAmount('')
      void queryClient.invalidateQueries({ queryKey: ['leads'] })
      void queryClient.invalidateQueries({ queryKey: ['deals'] })
      void queryClient.invalidateQueries({ queryKey: ['activities'] })
    },
    onError: (err) => {
      Alert.alert(
        'Không tạo được',
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Vui lòng thử lại.',
      )
    },
  })

  function renderLead({ item }: { item: Lead }) {
    const st = NHAN_TRANG_THAI_LEAD[item.status]
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => router.push(`/sales/leads/${item.id}`)}
      >
        <View style={styles.cardRow}>
          <Text style={styles.title} numberOfLines={1}>
            {item.contactName}
          </Text>
          {item.currentScore != null ? (
            <StatusChip
              label={`${Math.round(item.currentScore)} điểm`}
              tone={item.currentScore >= 70 ? 'success' : 'info'}
              small
            />
          ) : null}
        </View>
        <Text style={styles.subtitle} numberOfLines={1}>
          {item.interestedProduct || 'Chưa ghi sản phẩm quan tâm'}
        </Text>
        <View style={styles.cardRow}>
          <StatusChip label={st.nhan} tone={st.sacThai} small />
          <Text style={styles.meta}>
            {item.budgetMax != null ? `~${tienVnd(item.budgetMax)}` : item.contactPhone ?? ''}
          </Text>
        </View>
      </TouchableOpacity>
    )
  }

  function renderDeal({ item }: { item: Deal }) {
    const st = NHAN_TRANG_THAI_DEAL[item.status]
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => router.push(`/sales/deals/${item.id}`)}
      >
        <View style={styles.cardRow}>
          <Text style={styles.title} numberOfLines={1}>
            {item.title}
          </Text>
          {item.isOverdue ? (
            <StatusChip label="Quá hạn" tone="destructive" small />
          ) : null}
        </View>
        <Text style={styles.subtitle}>{item.contactName}</Text>
        <View style={styles.cardRow}>
          <View style={styles.chipsRow}>
            <StatusChip label={st.nhan} tone={st.sacThai} small />
            {item.stageName ? (
              <StatusChip label={item.stageName} tone="neutral" small />
            ) : null}
          </View>
          <Text style={styles.amount}>{tienVnd(item.amount)}</Text>
        </View>
      </TouchableOpacity>
    )
  }

  function renderActivity({ item }: { item: HoatDong }) {
    const outcomeInfo = item.outcome
      ? NHAN_KET_QUA_HOAT_DONG[item.outcome]
      : null

    return (
      <View style={styles.card}>
        <View style={styles.cardRow}>
          <StatusChip
            label={NHAN_LOAI_HOAT_DONG[item.type]}
            tone="info"
            small
          />
          {outcomeInfo ? (
            <StatusChip
              label={outcomeInfo.nhan}
              tone={outcomeInfo.sacThai}
              small
            />
          ) : null}
          {item.remindAt ? (
            <Text style={styles.meta}>
              {format(new Date(item.remindAt), 'HH:mm dd/MM')}
            </Text>
          ) : null}
        </View>
        <Text style={styles.title} numberOfLines={1}>
          {item.subject || item.contactName || 'Hoạt động'}
        </Text>
        {item.content ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {item.content}
          </Text>
        ) : null}
        {item.remindStatus === 'PENDING' ? (
          <TouchableOpacity
            style={styles.doneBtn}
            onPress={() => completeActivityMutation.mutate(item.id)}
          >
            <Text style={styles.doneBtnText}>Đánh dấu đã xong</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <View style={styles.segmentWrap}>
        {(
          [
            { key: 'LEADS', label: 'Lead' },
            { key: 'DEALS', label: 'Phễu Deal' },
            { key: 'ACTIVITIES', label: 'Nhắc việc' },
          ] as { key: SubTab; label: string }[]
        ).map((tab) => {
          const active = subTab === tab.key
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.segmentBtn, active && styles.segmentBtnActive]}
              onPress={() => setSubTab(tab.key)}
            >
              <Text
                style={[styles.segmentText, active && styles.segmentTextActive]}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>

      {subTab === 'DEALS' && defaultPipeline ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.stageScroll}
          contentContainerStyle={styles.stageRow}
        >
          <TouchableOpacity
            style={[
              styles.stageChip,
              selectedStageId === null && styles.stageChipActive,
            ]}
            onPress={() => setSelectedStageId(null)}
          >
            <Text
              style={[
                styles.stageText,
                selectedStageId === null && styles.stageTextActive,
              ]}
            >
              Tất cả giai đoạn
            </Text>
          </TouchableOpacity>
          {defaultPipeline.stages.map((st) => {
            const active = selectedStageId === st.id
            return (
              <TouchableOpacity
                key={st.id}
                style={[styles.stageChip, active && styles.stageChipActive]}
                onPress={() => setSelectedStageId(st.id)}
              >
                <Text
                  style={[styles.stageText, active && styles.stageTextActive]}
                >
                  {st.name}
                </Text>
              </TouchableOpacity>
            )
          })}
        </ScrollView>
      ) : null}

      {subTab === 'ACTIVITIES' ? (
        <View style={styles.bucketRow}>
          {(
            [
              { key: 'OVERDUE', label: 'Quá hạn' },
              { key: 'TODAY', label: 'Hôm nay' },
              { key: 'UPCOMING', label: 'Sắp tới' },
            ] as { key: ActivityBucket; label: string }[]
          ).map((b) => {
            const active = bucket === b.key
            return (
              <TouchableOpacity
                key={b.key}
                style={[styles.stageChip, active && styles.stageChipActive]}
                onPress={() => setBucket(b.key)}
              >
                <Text
                  style={[styles.stageText, active && styles.stageTextActive]}
                >
                  {b.label}
                </Text>
              </TouchableOpacity>
            )
          })}
        </View>
      ) : null}

      {subTab === 'LEADS' ? (
        leadsQuery.isLoading ? (
          <LoadingScreen message="Đang tải danh sách Lead..." />
        ) : (
          <FlatList
            data={leadsQuery.data?.items ?? []}
            keyExtractor={(item) => item.id}
            renderItem={renderLead}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl
                refreshing={leadsQuery.isRefetching}
                onRefresh={() => void leadsQuery.refetch()}
              />
            }
            ListEmptyComponent={
              <EmptyState
                title="Chưa có Lead"
                icon={<Target size={32} color={COLORS.textLight} />}
              />
            }
          />
        )
      ) : null}

      {subTab === 'DEALS' ? (
        dealsQuery.isLoading ? (
          <LoadingScreen message="Đang tải danh sách Deal..." />
        ) : (
          <FlatList
            data={dealsQuery.data?.items ?? []}
            keyExtractor={(item) => item.id}
            renderItem={renderDeal}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl
                refreshing={dealsQuery.isRefetching}
                onRefresh={() => void dealsQuery.refetch()}
              />
            }
            ListEmptyComponent={
              <EmptyState
                title="Chưa có Deal"
                icon={<Briefcase size={32} color={COLORS.textLight} />}
              />
            }
          />
        )
      ) : null}

      {subTab === 'ACTIVITIES' ? (
        activitiesQuery.isLoading ? (
          <LoadingScreen message="Đang tải nhắc việc..." />
        ) : (
          <FlatList
            data={activitiesQuery.data?.items ?? []}
            keyExtractor={(item) => item.id}
            renderItem={renderActivity}
            contentContainerStyle={styles.list}
            refreshControl={
              <RefreshControl
                refreshing={activitiesQuery.isRefetching}
                onRefresh={() => void activitiesQuery.refetch()}
              />
            }
            ListEmptyComponent={
              <EmptyState
                title="Không có nhắc việc"
                icon={<CheckSquare size={32} color={COLORS.textLight} />}
              />
            }
          />
        )
      ) : null}

      <TouchableOpacity
        style={styles.fab}
        onPress={() => setCreateOpen(true)}
        activeOpacity={0.85}
      >
        <Plus size={24} color={COLORS.white} />
      </TouchableOpacity>

      <Modal visible={createOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.cardRow}>
              <Text style={styles.modalTitle}>
                {subTab === 'LEADS'
                  ? 'Tạo Lead mới'
                  : subTab === 'DEALS'
                    ? 'Tạo Deal mới'
                    : 'Ghi hoạt động mới'}
              </Text>
              <TouchableOpacity onPress={() => setCreateOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={styles.meta}>Chọn khách hàng *</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 44 }}>
              <View style={styles.chipsRow}>
                {(contactsPickerQuery.data?.items ?? []).map((c) => {
                  const active = selectedContactId === c.id
                  return (
                    <TouchableOpacity
                      key={c.id}
                      style={[styles.stageChip, active && styles.stageChipActive]}
                      onPress={() => setSelectedContactId(c.id)}
                    >
                      <Text style={[styles.stageText, active && styles.stageTextActive]}>
                        {c.fullName || c.phone || c.email || 'Khách'}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            </ScrollView>

            {subTab === 'ACTIVITIES' ? (
              <View style={styles.chipsRow}>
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
            ) : null}

            <TextInput
              style={styles.modalInput}
              value={formTitle}
              onChangeText={setFormTitle}
              placeholder={
                subTab === 'LEADS'
                  ? 'Sản phẩm quan tâm'
                  : subTab === 'DEALS'
                    ? 'Tiêu đề Deal *'
                    : 'Nội dung hoạt động *'
              }
              placeholderTextColor={COLORS.textLight}
            />

            {subTab !== 'ACTIVITIES' ? (
              <TextInput
                style={styles.modalInput}
                value={formAmount}
                onChangeText={setFormAmount}
                placeholder="Ngân sách / Giá trị dự kiến (VND)"
                placeholderTextColor={COLORS.textLight}
                keyboardType="numeric"
              />
            ) : null}

            <TouchableOpacity
              style={styles.saveModalBtn}
              disabled={createItemMutation.isPending}
              onPress={() => createItemMutation.mutate()}
            >
              <Text style={styles.saveModalBtnText}>
                {createItemMutation.isPending ? 'Đang lưu...' : 'Xác nhận tạo'}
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
  stageScroll: { maxHeight: 50, backgroundColor: COLORS.surface },
  stageRow: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
    alignItems: 'center',
  },
  bucketRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  stageChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
  },
  stageChipActive: { backgroundColor: COLORS.accent },
  stageText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  stageTextActive: { color: COLORS.white },
  list: { padding: 12, gap: 10, flexGrow: 1 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 8,
  },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  chipsRow: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', flex: 1 },
  title: { flex: 1, fontSize: 15, fontWeight: '700', color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.textMuted },
  meta: { fontSize: 12, color: COLORS.textMuted },
  amount: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  doneBtn: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.successSoft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  doneBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.success },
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
  saveModalBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveModalBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
})
