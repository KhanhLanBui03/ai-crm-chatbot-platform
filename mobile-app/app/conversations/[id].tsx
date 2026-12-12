import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router'
import {
  Bot,
  CheckCircle2,
  FileText,
  Send,
  ThumbsDown,
  ThumbsUp,
  UserCheck,
  X,
} from 'lucide-react-native'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  Alert,
  AppState,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'

import {
  chuyenGiaoHoiThoai,
  danhDauDaDoc,
  danhGiaLuotAi,
  doiTrangThaiHoiThoai,
  ganHoiThoai,
  guiTinNhan,
  layChiTietHoiThoai,
  layNguCanhHoiThoai,
  layNguoiNhanHoiThoai,
  taoTomTatHoiThoai,
  traVeHangCho,
} from '@/src/api/conversations'
import { taoLead } from '@/src/api/sales'
import { useAuth } from '@/src/auth/AuthContext'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import {
  NHAN_KENH,
  NHAN_LY_DO_DANH_GIA,
  NHAN_TRANG_THAI_HOI_THOAI,
} from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'
import type { LyDoDanhGia, TinNhan } from '@/src/types/schema'

const LY_DO_KEYS: LyDoDanhGia[] = [
  'WRONG_INFO',
  'IRRELEVANT',
  'INCOMPLETE',
  'BAD_TONE',
]

export default function ConversationDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const queryClient = useQueryClient()
  const { nguoiDung } = useAuth()
  const listRef = useRef<FlatList<TinNhan>>(null)

  const [draft, setDraft] = useState('')
  const [contextOpen, setContextOpen] = useState(false)
  const [assignOpen, setAssignOpen] = useState(false)
  const [releaseOpen, setReleaseOpen] = useState(false)
  const [releaseReason, setReleaseReason] = useState('')
  const [leadModalOpen, setLeadModalOpen] = useState(false)
  const [leadProduct, setLeadProduct] = useState('')
  const [feedbackTargetId, setFeedbackTargetId] = useState<string | null>(null)
  const [feedbackReason, setFeedbackReason] = useState<LyDoDanhGia>('WRONG_INFO')
  const [feedbackComment, setFeedbackComment] = useState('')
  const [isFocused, setIsFocused] = useState(true)
  const [isAppActive, setIsAppActive] = useState(
    AppState.currentState === 'active',
  )

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true)
      const sub = AppState.addEventListener('change', (st) => {
        setIsAppActive(st === 'active')
      })
      return () => {
        setIsFocused(false)
        sub.remove()
      }
    }, []),
  )

  const detailQuery = useQuery({
    queryKey: ['conversations', 'detail', id],
    queryFn: () => layChiTietHoiThoai(id),
    enabled: Boolean(id),
    refetchInterval: isFocused && isAppActive ? 4_000 : false,
  })

  const contextQuery = useQuery({
    queryKey: ['conversations', 'context', id],
    queryFn: () => layNguCanhHoiThoai(id),
    enabled: Boolean(id),
  })

  const conv = detailQuery.data

  useEffect(() => {
    if (conv && conv.unreadCount > 0) {
      void danhDauDaDoc(conv.id).then(() => {
        void queryClient.invalidateQueries({ queryKey: ['conversations'] })
      })
    }
  }, [conv?.id, conv?.unreadCount, queryClient])

  const sendMutation = useMutation({
    mutationFn: (content: string) => guiTinNhan(id, { content }),
    onSuccess: () => {
      setDraft('')
      void queryClient.invalidateQueries({
        queryKey: ['conversations', 'detail', id],
      })
      void queryClient.invalidateQueries({ queryKey: ['conversations'] })
    },
    onError: (err) => {
      Alert.alert(
        'Không gửi được tin nhắn',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const assignMeMutation = useMutation({
    mutationFn: () => ganHoiThoai(id, { assigneeUserId: nguoiDung?.id ?? null }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['conversations', 'detail', id],
      })
      void queryClient.invalidateQueries({ queryKey: ['conversations'] })
    },
    onError: (err) => {
      Alert.alert(
        'Không nhận được hội thoại',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const handoffMutation = useMutation({
    mutationFn: (direction: 'BOT_TO_AGENT' | 'AGENT_TO_BOT') =>
      chuyenGiaoHoiThoai(id, { direction, reason: 'CUSTOMER_REQUEST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['conversations', 'detail', id],
      })
      void queryClient.invalidateQueries({ queryKey: ['conversations'] })
    },
    onError: (err) => {
      Alert.alert(
        'Lỗi chuyển giao',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const resolveMutation = useMutation({
    mutationFn: () => doiTrangThaiHoiThoai(id, { status: 'RESOLVED' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['conversations', 'detail', id],
      })
      void queryClient.invalidateQueries({ queryKey: ['conversations'] })
    },
    onError: (err) => {
      Alert.alert(
        'Lỗi cập nhật trạng thái',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const assigneesQuery = useQuery({
    queryKey: ['conversations', 'assignees'],
    queryFn: layNguoiNhanHoiThoai,
    enabled: assignOpen,
  })

  const assignMutation = useMutation({
    mutationFn: (assigneeUserId: string | null) =>
      ganHoiThoai(id, { assigneeUserId }),
    onSuccess: () => {
      setAssignOpen(false)
      void queryClient.invalidateQueries({
        queryKey: ['conversations', 'detail', id],
      })
      void queryClient.invalidateQueries({ queryKey: ['conversations'] })
    },
    onError: (err) => {
      Alert.alert(
        'Không phân công được',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const releaseMutation = useMutation({
    mutationFn: (reason: string) => traVeHangCho(id, { reason }),
    onSuccess: () => {
      setReleaseOpen(false)
      setReleaseReason('')
      void queryClient.invalidateQueries({
        queryKey: ['conversations', 'detail', id],
      })
      void queryClient.invalidateQueries({ queryKey: ['conversations'] })
    },
    onError: (err) => {
      Alert.alert(
        'Không trả về hàng chờ được',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const createLeadMutation = useMutation({
    mutationFn: () =>
      taoLead({
        contactId: conv!.contactId,
        sourceConversationId: id,
        interestedProduct: leadProduct.trim() || null,
        urgency: 'MEDIUM',
      }),
    onSuccess: (lead) => {
      setLeadModalOpen(false)
      setLeadProduct('')
      void queryClient.invalidateQueries({
        queryKey: ['conversations', 'context', id],
      })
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

  const summaryMutation = useMutation({
    mutationFn: () => taoTomTatHoiThoai(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['conversations', 'context', id],
      })
    },
    onError: (err) => {
      Alert.alert(
        'Không tạo được tóm tắt',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const feedbackMutation = useMutation({
    mutationFn: ({
      aiInteractionId,
      rating,
      reasonCode,
      comment,
    }: {
      aiInteractionId: string
      rating: 'POSITIVE' | 'NEGATIVE'
      reasonCode?: LyDoDanhGia
      comment?: string
    }) =>
      danhGiaLuotAi(aiInteractionId, {
        rating,
        reasonCode,
        comment: comment?.trim() || undefined,
      }),
    onSuccess: () => {
      setFeedbackTargetId(null)
      setFeedbackComment('')
      Alert.alert('Cảm ơn', 'Đã ghi nhận đánh giá câu trả lời AI.')
    },
    onError: (err) => {
      Alert.alert(
        'Lỗi đánh giá',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  if (detailQuery.isLoading || !conv) {
    return <LoadingScreen message="Đang tải hội thoại..." />
  }

  const statusInfo = NHAN_TRANG_THAI_HOI_THOAI[conv.status]
  const canTakeOver =
    conv.status === 'PENDING_AGENT' ||
    conv.status === 'BOT_HANDLING' ||
    conv.assignedUserId !== nguoiDung?.id
  const canSend = conv.status !== 'CLOSED'

  function handleSend() {
    const text = draft.trim()
    if (!text || sendMutation.isPending) return
    sendMutation.mutate(text)
  }

  function renderMessage({ item }: { item: TinNhan }) {
    if (item.senderType === 'SYSTEM') {
      return (
        <View style={styles.systemRow}>
          <Text style={styles.systemText}>{item.content}</Text>
        </View>
      )
    }

    const isCustomer = item.senderType === 'CUSTOMER'
    const isBot = item.senderType === 'BOT'

    return (
      <View
        style={[
          styles.msgWrapper,
          isCustomer ? styles.msgLeft : styles.msgRight,
        ]}
      >
        <View
          style={[
            styles.bubble,
            isCustomer
              ? styles.bubbleCustomer
              : isBot
                ? styles.bubbleBot
                : styles.bubbleAgent,
          ]}
        >
          <Text
            style={[
              styles.senderLabel,
              !isCustomer && !isBot && { color: '#CBD5E1' },
            ]}
          >
            {isCustomer
              ? conv?.contactName
              : isBot
                ? 'AI Agent'
                : item.senderName || 'Nhân viên'}{' '}
            • {format(new Date(item.createdAt), 'HH:mm')}
          </Text>

          <Text
            style={[
              styles.msgText,
              !isCustomer && !isBot && { color: COLORS.white },
            ]}
          >
            {item.content || `[${item.contentType}]`}
          </Text>

          {item.citations && item.citations.length > 0 ? (
            <View style={styles.citationBox}>
              {item.citations.slice(0, 2).map((c) => (
                <Text key={c.chunkId} style={styles.citationText} numberOfLines={1}>
                  📄 {c.documentTitle}
                </Text>
              ))}
            </View>
          ) : null}

          {isBot && item.aiInteractionId ? (
            <View style={styles.feedbackRow}>
              <TouchableOpacity
                style={styles.feedbackBtn}
                onPress={() =>
                  feedbackMutation.mutate({
                    aiInteractionId: item.aiInteractionId!,
                    rating: 'POSITIVE',
                  })
                }
              >
                <ThumbsUp size={13} color={COLORS.success} />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.feedbackBtn}
                onPress={() => setFeedbackTargetId(item.aiInteractionId!)}
              >
                <ThumbsDown size={13} color={COLORS.danger} />
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      </View>
    )
  }

  const ctx = contextQuery.data

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={90}
    >
      <View style={styles.headerCard}>
        <View style={styles.headerTop}>
          <TouchableOpacity
            style={styles.contactLink}
            onPress={() => router.push(`/contacts/${conv.contactId}`)}
          >
            <Text style={styles.contactName} numberOfLines={1}>
              {conv.contactName} →
            </Text>
          </TouchableOpacity>
          <StatusChip
            label={statusInfo.nhan}
            tone={statusInfo.sacThai}
            small
          />
          <StatusChip label={NHAN_KENH[conv.channelType]} tone="neutral" small />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.actionsRow}
        >
          {canTakeOver && conv.status !== 'CLOSED' ? (
            <TouchableOpacity
              style={styles.actionPillPrimary}
              onPress={() => assignMeMutation.mutate()}
            >
              <UserCheck size={14} color={COLORS.white} />
              <Text style={styles.actionPillPrimaryText}>Nhận xử lý</Text>
            </TouchableOpacity>
          ) : null}

          {conv.status === 'BOT_HANDLING' ? (
            <TouchableOpacity
              style={styles.actionPill}
              onPress={() => handoffMutation.mutate('BOT_TO_AGENT')}
            >
              <Text style={styles.actionPillText}>Chuyển cho người</Text>
            </TouchableOpacity>
          ) : conv.status === 'AGENT_HANDLING' ? (
            <TouchableOpacity
              style={styles.actionPill}
              onPress={() => handoffMutation.mutate('AGENT_TO_BOT')}
            >
              <Bot size={14} color={COLORS.primary} />
              <Text style={styles.actionPillText}>Trả lại Bot</Text>
            </TouchableOpacity>
          ) : null}

          {conv.status !== 'RESOLVED' && conv.status !== 'CLOSED' ? (
            <TouchableOpacity
              style={styles.actionPill}
              onPress={() => resolveMutation.mutate()}
            >
              <CheckCircle2 size={14} color={COLORS.success} />
              <Text style={[styles.actionPillText, { color: COLORS.success }]}>
                Đã giải quyết
              </Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={styles.actionPill}
            onPress={() => setContextOpen(true)}
          >
            <FileText size={14} color={COLORS.accent} />
            <Text style={[styles.actionPillText, { color: COLORS.accent }]}>
              Tóm tắt AI
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionPill}
            onPress={() => setAssignOpen(true)}
          >
            <Text style={styles.actionPillText}>Phân công</Text>
          </TouchableOpacity>

          {conv.assignedUserId ? (
            <TouchableOpacity
              style={styles.actionPill}
              onPress={() => setReleaseOpen(true)}
            >
              <Text style={styles.actionPillText}>Trả hàng chờ</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={styles.actionPill}
            onPress={() => setLeadModalOpen(true)}
          >
            <Text style={styles.actionPillText}>+ Tạo Lead</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      <FlatList
        ref={listRef}
        data={conv.messages}
        keyExtractor={(m) => m.id}
        renderItem={renderMessage}
        contentContainerStyle={styles.msgList}
        onContentSizeChange={() =>
          listRef.current?.scrollToEnd({ animated: false })
        }
      />

      {canSend ? (
        <View style={styles.composer}>
          <TextInput
            style={styles.composerInput}
            value={draft}
            onChangeText={setDraft}
            placeholder="Nhập tin nhắn trả lời khách..."
            placeholderTextColor={COLORS.textLight}
            multiline
          />
          <TouchableOpacity
            style={[
              styles.sendBtn,
              (!draft.trim() || sendMutation.isPending) && { opacity: 0.5 },
            ]}
            disabled={!draft.trim() || sendMutation.isPending}
            onPress={handleSend}
          >
            <Send size={18} color={COLORS.white} />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.closedBar}>
          <Text style={styles.closedText}>Hội thoại đã đóng.</Text>
        </View>
      )}

      <Modal visible={contextOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Ngữ cảnh & Tóm tắt AI</Text>
              <TouchableOpacity onPress={() => setContextOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll}>
              {ctx?.summary ? (
                <View style={styles.summaryBox}>
                  {ctx.summary.isStale ? (
                    <StatusChip
                      label="Tóm tắt cũ — cần cập nhật"
                      tone="warning"
                      small
                    />
                  ) : null}
                  <Text style={styles.sumHeading}>Nhu cầu chính</Text>
                  <Text style={styles.sumBody}>
                    {ctx.summary.mainNeed || '—'}
                  </Text>
                  <Text style={styles.sumHeading}>Thông tin đã cung cấp</Text>
                  <Text style={styles.sumBody}>
                    {ctx.summary.providedInfo || '—'}
                  </Text>
                  <Text style={styles.sumHeading}>Vấn đề chưa giải quyết</Text>
                  <Text style={styles.sumBody}>
                    {ctx.summary.unresolvedIssues || '—'}
                  </Text>
                  <Text style={styles.sumHeading}>Bước tiếp theo</Text>
                  <Text style={styles.sumBody}>
                    {ctx.summary.nextSteps || '—'}
                  </Text>
                </View>
              ) : (
                <Text style={styles.mutedText}>Chưa có bản tóm tắt.</Text>
              )}

              {ctx?.leadScore ? (
                <View style={styles.scoreBox}>
                  <Text style={styles.sumHeading}>
                    Điểm Lead: {Math.round(ctx.leadScore.score)} (
                    {ctx.leadScore.scoringMode})
                  </Text>
                  {ctx.openLeadId ? (
                    <TouchableOpacity
                      onPress={() => {
                        setContextOpen(false)
                        router.push(`/sales/leads/${ctx.openLeadId}`)
                      }}
                    >
                      <Text style={styles.linkText}>Mở chi tiết Lead →</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : null}
            </ScrollView>

            <TouchableOpacity
              style={styles.genBtn}
              disabled={summaryMutation.isPending}
              onPress={() => summaryMutation.mutate()}
            >
              <Text style={styles.genBtnText}>
                {summaryMutation.isPending
                  ? 'Đang tóm tắt...'
                  : 'Tạo / Cập nhật tóm tắt AI'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(feedbackTargetId)}
        animationType="fade"
        transparent
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Đánh giá chưa tốt</Text>
              <TouchableOpacity onPress={() => setFeedbackTargetId(null)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.reasonGrid}>
              {LY_DO_KEYS.map((code) => {
                const active = feedbackReason === code
                return (
                  <TouchableOpacity
                    key={code}
                    style={[
                      styles.reasonChip,
                      active && styles.reasonChipActive,
                    ]}
                    onPress={() => setFeedbackReason(code)}
                  >
                    <Text
                      style={[
                        styles.reasonText,
                        active && styles.reasonTextActive,
                      ]}
                    >
                      {NHAN_LY_DO_DANH_GIA[code]}
                    </Text>
                  </TouchableOpacity>
                )
              })}
            </View>

            <TextInput
              style={styles.feedbackInput}
              value={feedbackComment}
              onChangeText={setFeedbackComment}
              placeholder="Ghi chú thêm (không bắt buộc)..."
              placeholderTextColor={COLORS.textLight}
              multiline
            />

            <TouchableOpacity
              style={styles.genBtn}
              onPress={() => {
                if (!feedbackTargetId) return
                feedbackMutation.mutate({
                  aiInteractionId: feedbackTargetId,
                  rating: 'NEGATIVE',
                  reasonCode: feedbackReason,
                  comment: feedbackComment,
                })
              }}
            >
              <Text style={styles.genBtnText}>Gửi đánh giá</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal visible={assignOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Phân công nhân viên</Text>
              <TouchableOpacity onPress={() => setAssignOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.modalScroll}>
              {(assigneesQuery.data ?? []).map((u) => (
                <TouchableOpacity
                  key={u.userId}
                  style={{
                    paddingVertical: 10,
                    borderBottomWidth: 1,
                    borderBottomColor: COLORS.border,
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                  onPress={() => assignMutation.mutate(u.userId)}
                >
                  <Text style={styles.sumHeading}>{u.fullName}</Text>
                  <Text style={styles.mutedText}>
                    {u.online ? 'Trực tuyến' : 'Ngoại tuyến'} • {u.openCount} mở
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={releaseOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Trả hội thoại về hàng chờ</Text>
              <TouchableOpacity onPress={() => setReleaseOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.feedbackInput}
              value={releaseReason}
              onChangeText={setReleaseReason}
              placeholder="Nhập lý do trả lại hàng chờ..."
              placeholderTextColor={COLORS.textLight}
              multiline
            />
            <TouchableOpacity
              style={styles.genBtn}
              disabled={releaseMutation.isPending}
              onPress={() =>
                releaseMutation.mutate(
                  releaseReason.trim() || 'Cần nhân viên khác hỗ trợ',
                )
              }
            >
              <Text style={styles.genBtnText}>Xác nhận trả về hàng chờ</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={leadModalOpen} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Tạo Lead từ hội thoại</Text>
              <TouchableOpacity onPress={() => setLeadModalOpen(false)}>
                <X size={20} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.feedbackInput}
              value={leadProduct}
              onChangeText={setLeadProduct}
              placeholder="Sản phẩm / dịch vụ khách đang quan tâm..."
              placeholderTextColor={COLORS.textLight}
            />
            <TouchableOpacity
              style={styles.genBtn}
              disabled={createLeadMutation.isPending}
              onPress={() => createLeadMutation.mutate()}
            >
              <Text style={styles.genBtnText}>
                {createLeadMutation.isPending ? 'Đang tạo...' : 'Tạo Lead'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  headerCard: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  contactLink: { flex: 1 },
  contactName: { fontSize: 15, fontWeight: '700', color: COLORS.primary },
  actionsRow: { gap: 8, paddingVertical: 2 },
  actionPillPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  actionPillPrimaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.white,
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  actionPillText: { fontSize: 12, fontWeight: '600', color: COLORS.primary },
  msgList: { padding: 12, gap: 10 },
  systemRow: { alignItems: 'center', marginVertical: 4 },
  systemText: {
    fontSize: 11,
    color: COLORS.textMuted,
    backgroundColor: COLORS.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  msgWrapper: { flexDirection: 'row' },
  msgLeft: { justifyContent: 'flex-start' },
  msgRight: { justifyContent: 'flex-end' },
  bubble: {
    maxWidth: '82%',
    borderRadius: 14,
    padding: 12,
    gap: 4,
  },
  bubbleCustomer: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bubbleBot: {
    backgroundColor: COLORS.infoSoft,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  bubbleAgent: { backgroundColor: COLORS.primary },
  senderLabel: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  msgText: { fontSize: 14, color: COLORS.text, lineHeight: 20 },
  citationBox: {
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: '#BAE6FD',
    paddingTop: 4,
    gap: 2,
  },
  citationText: { fontSize: 11, color: COLORS.info },
  feedbackRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 4,
  },
  feedbackBtn: {
    padding: 4,
    borderRadius: 6,
    backgroundColor: COLORS.white,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    padding: 10,
  },
  composerInput: {
    flex: 1,
    minHeight: 40,
    maxHeight: 110,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: COLORS.text,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closedBar: {
    backgroundColor: COLORS.surfaceMuted,
    padding: 12,
    alignItems: 'center',
  },
  closedText: { fontSize: 13, color: COLORS.textMuted },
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
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text },
  modalScroll: { maxHeight: 340 },
  summaryBox: { gap: 8 },
  sumHeading: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  sumBody: { fontSize: 13, color: COLORS.text, lineHeight: 19 },
  mutedText: { fontSize: 13, color: COLORS.textMuted },
  scoreBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.accentSoft,
    gap: 4,
  },
  linkText: { fontSize: 13, fontWeight: '700', color: COLORS.accent },
  genBtn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  genBtnText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  reasonGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  reasonChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
  },
  reasonChipActive: { backgroundColor: COLORS.danger },
  reasonText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  reasonTextActive: { color: COLORS.white },
  feedbackInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    padding: 12,
    minHeight: 72,
    fontSize: 14,
    color: COLORS.text,
  },
})
