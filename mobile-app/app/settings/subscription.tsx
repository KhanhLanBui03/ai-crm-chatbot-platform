import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as Clipboard from 'expo-clipboard'
import React, { useEffect, useState } from 'react'
import {
  Alert,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'

import {
  doiGoiDichVu,
  type DonThanhToan,
  giaLapThanhToan,
  huyDonThanhToan,
  layChiTietThanhToan,
  layDanhSachGoi,
  layLichSuThanhToan,
  layThueBao,
  taoDonThanhToan,
} from '@/src/api/platform'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import { tienVnd } from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'

const PAYMENT_STATUS_TONE: Record<DonThanhToan['status'], { label: string; tone: 'success' | 'warning' | 'destructive' | 'neutral' }> = {
  PENDING: { label: 'Chờ chuyển khoản', tone: 'warning' },
  PAID: { label: 'Đã thanh toán', tone: 'success' },
  EXPIRED: { label: 'Hết hạn', tone: 'neutral' },
  CANCELED: { label: 'Đã huỷ', tone: 'destructive' },
}

export default function SubscriptionScreen() {
  const queryClient = useQueryClient()
  const [activeOrder, setActiveOrder] = useState<DonThanhToan | null>(null)

  const subQuery = useQuery({ queryKey: ['platform', 'subscription'], queryFn: layThueBao })
  const plansQuery = useQuery({ queryKey: ['platform', 'plans'], queryFn: layDanhSachGoi })
  const ordersQuery = useQuery({ queryKey: ['platform', 'payment-orders'], queryFn: layLichSuThanhToan })

  const pollQuery = useQuery({
    queryKey: ['platform', 'payment-order', activeOrder?.id],
    queryFn: () => layChiTietThanhToan(activeOrder!.id),
    enabled: Boolean(activeOrder && activeOrder.status === 'PENDING'),
    refetchInterval: 3000,
  })

  const currentOrder =
    pollQuery.data && activeOrder && pollQuery.data.id === activeOrder.id
      ? pollQuery.data
      : activeOrder

  useEffect(() => {
    if (activeOrder?.status === 'PENDING' && pollQuery.data?.status === 'PAID') {
      setActiveOrder(pollQuery.data)
      void queryClient.invalidateQueries({ queryKey: ['platform'] })
      Alert.alert('Thanh toán thành công', 'Gói dịch vụ mới đã được kích hoạt.')
    }
  }, [activeOrder?.status, pollQuery.data, queryClient])

  const changeMutation = useMutation({
    mutationFn: doiGoiDichVu,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['platform'] })
      Alert.alert('Đã đổi gói dịch vụ')
    },
    onError: (err) => {
      Alert.alert(
        'Không đổi được gói',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const createOrderMutation = useMutation({
    mutationFn: taoDonThanhToan,
    onSuccess: (order) => {
      setActiveOrder(order)
      void queryClient.invalidateQueries({ queryKey: ['platform', 'payment-orders'] })
    },
    onError: (err) => {
      Alert.alert(
        'Không tạo được đơn thanh toán',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const simulateMutation = useMutation({
    mutationFn: giaLapThanhToan,
    onSuccess: (order) => {
      setActiveOrder(order)
      void queryClient.invalidateQueries({ queryKey: ['platform'] })
      Alert.alert('Thanh toán thành công', 'Đã kích hoạt gói dịch vụ mới.')
    },
    onError: (err) => {
      Alert.alert(
        'Không thể xác nhận thanh toán',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const cancelMutation = useMutation({
    mutationFn: huyDonThanhToan,
    onSuccess: () => {
      setActiveOrder(null)
      void queryClient.invalidateQueries({ queryKey: ['platform', 'payment-orders'] })
    },
  })

  if (subQuery.isLoading || plansQuery.isLoading) return <LoadingScreen />

  const currentCode = subQuery.data?.plan.code
  const currentSort = subQuery.data?.plan.sortOrder ?? 0
  const subStatus = subQuery.data?.status

  const copyField = async (label: string, value: string) => {
    await Clipboard.setStringAsync(value)
    Alert.alert('Đã sao chép', label)
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {subQuery.data ? (
        <View style={styles.card}>
          <Text style={styles.title}>Gói hiện tại: {subQuery.data.plan.name}</Text>
          <Text style={styles.muted}>
            Trạng thái: {subQuery.data.status} • {tienVnd(subQuery.data.plan.monthlyPriceVnd)}/tháng
          </Text>
        </View>
      ) : null}

      {(plansQuery.data ?? []).map((plan) => {
        const isCurrent = plan.code === currentCode || plan.isCurrent
        const isUpgrade = (plan.sortOrder ?? 0) > currentSort
        const needsPayment =
          plan.monthlyPriceVnd > 0 &&
          (isUpgrade || subStatus === 'TRIALING' || subStatus === 'EXPIRED' || subStatus === 'PAST_DUE')

        return (
          <View key={plan.code} style={[styles.card, isCurrent && { borderColor: COLORS.primary }]}>
            <View style={styles.rowBetween}>
              <Text style={styles.title}>{plan.name}</Text>
              {isCurrent ? <StatusChip label="Đang dùng" tone="success" small /> : null}
            </View>
            <Text style={styles.price}>
              {plan.monthlyPriceVnd === 0 ? 'Miễn phí' : `${tienVnd(plan.monthlyPriceVnd)} / tháng`}
            </Text>
            <Text style={styles.muted}>
              • {plan.conversationQuota.toLocaleString('vi-VN')} hội thoại / kỳ
            </Text>
            {plan.tokenQuota ? (
              <Text style={styles.muted}>
                • {plan.tokenQuota.toLocaleString('vi-VN')} tokens AI / kỳ
              </Text>
            ) : null}
            {!isCurrent ? (
              <TouchableOpacity
                style={styles.btn}
                disabled={changeMutation.isPending || createOrderMutation.isPending}
                onPress={() => {
                  if (needsPayment) {
                    createOrderMutation.mutate(plan.code)
                    return
                  }
                  Alert.alert('Đổi gói dịch vụ', `Chuyển sang gói ${plan.name}?`, [
                    { text: 'Huỷ', style: 'cancel' },
                    { text: 'Xác nhận', onPress: () => changeMutation.mutate(plan.code) },
                  ])
                }}
              >
                <Text style={styles.btnText}>
                  {needsPayment ? `Thanh toán gói ${plan.name}` : `Chọn gói ${plan.name}`}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )
      })}

      <View style={styles.card}>
        <Text style={styles.title}>Lịch sử thanh toán</Text>
        {(ordersQuery.data ?? []).length === 0 ? (
          <Text style={styles.muted}>Chưa có giao dịch nào.</Text>
        ) : (
          (ordersQuery.data ?? []).map((order) => {
            const st = PAYMENT_STATUS_TONE[order.status]
            return (
              <View key={order.id} style={styles.orderRow}>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.rowGap}>
                    <Text style={styles.orderCode}>{order.orderCode}</Text>
                    <StatusChip label={st.label} tone={st.tone} small />
                  </View>
                  <Text style={styles.muted}>
                    Gói {order.planName} • {tienVnd(order.amountVnd)}
                  </Text>
                </View>
                {order.status === 'PENDING' ? (
                  <TouchableOpacity style={styles.qrBtn} onPress={() => setActiveOrder(order)}>
                    <Text style={styles.qrBtnText}>Xem QR</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            )
          })
        )}
      </View>

      <Modal
        visible={Boolean(currentOrder)}
        transparent
        animationType="slide"
        onRequestClose={() => setActiveOrder(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.title}>
              {currentOrder?.status === 'PAID'
                ? 'Thanh toán thành công'
                : `Thanh toán gói ${currentOrder?.planName ?? ''}`}
            </Text>

            {currentOrder?.status === 'PAID' ? (
              <View style={{ gap: 10 }}>
                <Text style={styles.muted}>
                  Đơn {currentOrder.orderCode} ({tienVnd(currentOrder.amountVnd)}) đã được xác nhận.
                </Text>
                <TouchableOpacity style={styles.btn} onPress={() => setActiveOrder(null)}>
                  <Text style={styles.btnText}>Đóng</Text>
                </TouchableOpacity>
              </View>
            ) : currentOrder ? (
              <View style={{ gap: 10 }}>
                <View style={styles.qrBox}>
                  <Image source={{ uri: currentOrder.qrUrl }} style={styles.qrImage} resizeMode="contain" />
                </View>

                <TouchableOpacity
                  style={styles.copyRow}
                  onPress={() => void copyField('Số tài khoản', currentOrder.accountNumber)}
                >
                  <Text style={styles.muted}>STK ({currentOrder.bankCode})</Text>
                  <Text style={styles.copyVal}>{currentOrder.accountNumber} (Chạm để chép)</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.copyRow}
                  onPress={() => void copyField('Số tiền', String(currentOrder.amountVnd))}
                >
                  <Text style={styles.muted}>Số tiền</Text>
                  <Text style={styles.copyVal}>{tienVnd(currentOrder.amountVnd)}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.copyRow}
                  onPress={() => void copyField('Nội dung chuyển khoản', currentOrder.transferContent)}
                >
                  <Text style={styles.muted}>Nội dung CK</Text>
                  <Text style={styles.copyVal}>{currentOrder.transferContent} (Chạm để chép)</Text>
                </TouchableOpacity>

                {currentOrder.devSimulateEnabled ? (
                  <TouchableOpacity
                    style={styles.btn}
                    disabled={simulateMutation.isPending}
                    onPress={() => simulateMutation.mutate(currentOrder.id)}
                  >
                    <Text style={styles.btnText}>Mô phỏng đã thanh toán (Dev)</Text>
                  </TouchableOpacity>
                ) : null}

                <View style={styles.rowBetween}>
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    disabled={cancelMutation.isPending}
                    onPress={() => cancelMutation.mutate(currentOrder.id)}
                  >
                    <Text style={styles.cancelBtnText}>Huỷ đơn</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.closeBtn} onPress={() => setActiveOrder(null)}>
                    <Text style={styles.closeBtnText}>Đóng</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 14, gap: 12 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 6,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  price: { fontSize: 18, fontWeight: '700', color: COLORS.primary },
  muted: { fontSize: 13, color: COLORS.textMuted },
  btn: {
    height: 42,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  btnText: { color: COLORS.white, fontSize: 13, fontWeight: '700' },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    gap: 10,
  },
  orderCode: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  qrBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  qrBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 16,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 18,
    gap: 12,
  },
  qrBox: {
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  qrImage: { width: 220, height: 220 },
  copyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  copyVal: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  cancelBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { color: COLORS.danger, fontSize: 13, fontWeight: '700' },
  closeBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: { color: COLORS.text, fontSize: 13, fontWeight: '700' },
})
