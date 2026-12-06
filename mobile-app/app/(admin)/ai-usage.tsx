import { useQuery } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react-native'
import React, { useState } from 'react'
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'

import { layTaiNguyenAiNenTang } from '@/src/api/admin'
import { EmptyState } from '@/src/components/EmptyState'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import { soGon, soNguyen, tienVnd } from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'

const KHOANG = [7, 30, 90] as const

/** Ngưỡng cảnh báo khi doanh nghiệp sắp chạm hạn mức token của gói. */
const NGUONG_CANH_BAO = 0.8

/**
 * Tiêu thụ tài nguyên AI theo doanh nghiệp — đối chiếu `AdminAiUsagePage` của web-dashboard.
 *
 * Token đã dùng và hạn mức lấy từ `platform.usage_records` và gói đang hiệu lực. Chi phí,
 * số lượt và độ trễ gộp từ `analytics.metrics_daily` trong khoảng đã chọn.
 */
export default function AdminAiUsageScreen() {
  const [soNgay, setSoNgay] = useState<(typeof KHOANG)[number]>(30)

  const { data, isLoading, isRefetching, refetch, error } = useQuery({
    queryKey: ['admin', 'ai-usage', soNgay],
    queryFn: () => layTaiNguyenAiNenTang(soNgay),
  })

  if (isLoading) return <LoadingScreen />

  if (error) {
    return (
      <EmptyState
        icon={<TriangleAlert size={40} color={COLORS.danger} />}
        title="Không lấy được số liệu tài nguyên AI"
        description={
          error instanceof ApiError
            ? `${error.message}${error.status ? ` (HTTP ${error.status})` : ''}`
            : 'Máy chủ không phản hồi.'
        }
        actionLabel="Thử lại"
        onAction={() => void refetch()}
      />
    )
  }

  const danhSach = data ?? []
  const tongToken = danhSach.reduce((t, d) => t + d.tokenDaDung, 0)
  const tongChiPhi = danhSach.reduce((t, d) => t + d.chiPhiVnd, 0)

  return (
    <ScrollView
      style={styles.man}
      contentContainerStyle={styles.noiDung}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
    >
      <View style={styles.thanhKhoang}>
        {KHOANG.map((n) => (
          <TouchableOpacity
            key={n}
            style={[styles.nut, soNgay === n && styles.nutChon]}
            onPress={() => setSoNgay(n)}
          >
            <Text style={[styles.nutChu, soNgay === n && styles.nutChuChon]}>{n} ngày</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.tomTat}>
        <Text style={styles.tomTatChu}>
          {danhSach.length} doanh nghiệp · {soGon(tongToken)} token · {tienVnd(tongChiPhi)}
        </Text>
      </View>

      {danhSach.length === 0 ? (
        <Text style={styles.trong}>Chưa có doanh nghiệp nào.</Text>
      ) : (
        danhSach.map((d) => {
          const tiLe = d.tokenHanMuc > 0 ? d.tokenDaDung / d.tokenHanMuc : null
          const canhBao = tiLe != null && tiLe >= NGUONG_CANH_BAO
          return (
            <View key={d.tenantId} style={styles.the}>
              <View style={styles.dauThe}>
                <Text style={styles.ten} numberOfLines={1}>
                  {d.tenDoanhNghiep}
                </Text>
                <StatusChip label={d.maGoi} tone="neutral" />
              </View>

              <View style={styles.rayThanh}>
                <View
                  style={[
                    styles.thanh,
                    {
                      width: `${Math.min(100, Math.round((tiLe ?? 0) * 100))}%`,
                      backgroundColor: canhBao ? COLORS.danger : COLORS.accent,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.hanMuc, canhBao && { color: COLORS.danger }]}>
                {d.tokenHanMuc > 0
                  ? `${soNguyen(d.tokenDaDung)} / ${soNguyen(d.tokenHanMuc)} token` +
                    (tiLe != null ? ` (${Math.round(tiLe * 100)}%)` : '')
                  : `${soNguyen(d.tokenDaDung)} token · gói chưa đặt hạn mức`}
              </Text>

              <View style={styles.hangSo}>
                <View style={styles.oSo}>
                  <Text style={styles.nhanSo}>Số lượt</Text>
                  <Text style={styles.giaTriSo}>{soNguyen(d.soLuotXuLy)}</Text>
                </View>
                <View style={styles.oSo}>
                  <Text style={styles.nhanSo}>Chi phí</Text>
                  <Text style={styles.giaTriSo}>{tienVnd(d.chiPhiVnd)}</Text>
                </View>
                <View style={styles.oSo}>
                  <Text style={styles.nhanSo}>Độ trễ TB</Text>
                  <Text style={styles.giaTriSo}>
                    {d.doTreTrungBinhMs == null ? '—' : `${soNguyen(d.doTreTrungBinhMs)} ms`}
                  </Text>
                </View>
              </View>
            </View>
          )
        })
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  man: { flex: 1, backgroundColor: COLORS.background },
  noiDung: { padding: 12, paddingBottom: 32 },
  thanhKhoang: { flexDirection: 'row', marginBottom: 10 },
  nut: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    marginRight: 8,
  },
  nutChon: { backgroundColor: COLORS.accentSoft, borderColor: COLORS.accent },
  nutChu: { fontSize: 13, color: COLORS.textMuted, fontWeight: '600' },
  nutChuChon: { color: COLORS.accent },
  tomTat: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginBottom: 4,
  },
  tomTatChu: { fontSize: 12, color: COLORS.textMuted, fontWeight: '600' },
  the: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginTop: 8,
  },
  dauThe: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  ten: { flex: 1, fontSize: 14, fontWeight: '700', color: COLORS.text, paddingRight: 8 },
  rayThanh: { height: 8, borderRadius: 4, backgroundColor: COLORS.surfaceMuted, overflow: 'hidden' },
  thanh: { height: 8, borderRadius: 4 },
  hanMuc: { fontSize: 12, color: COLORS.textMuted, marginTop: 6 },
  hangSo: {
    flexDirection: 'row',
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 10,
  },
  oSo: { flex: 1 },
  nhanSo: { fontSize: 11, color: COLORS.textLight },
  giaTriSo: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginTop: 2 },
  trong: { fontSize: 13, color: COLORS.textMuted, fontStyle: 'italic', marginTop: 16 },
})
