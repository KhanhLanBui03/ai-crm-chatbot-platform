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

import { layPhanTichNenTang } from '@/src/api/admin'
import { EmptyState } from '@/src/components/EmptyState'
import { KpiCard } from '@/src/components/KpiCard'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import {
  NHAN_KENH,
  NHAN_NHANH_AI,
  phanTram,
  soGon,
  soNguyen,
  tienVnd,
} from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'
import type { LoaiKenh, NhanhXuLyAi } from '@/src/types/schema'

const KHOANG = [7, 30, 90] as const

/**
 * Phân tích toàn nền tảng — đối chiếu với `AdminAnalyticsPage` của web-dashboard.
 *
 * Số gộp từ `analytics.metrics_daily` của mọi doanh nghiệp. Chỉ số nào backend trả `null`
 * thì hiện gạch ngang, nghĩa là chưa đủ dữ liệu để tính — khác hẳn với giá trị 0.
 */
export default function PlatformAnalyticsScreen() {
  const [soNgay, setSoNgay] = useState<(typeof KHOANG)[number]>(30)

  const { data, isLoading, isRefetching, refetch, error } = useQuery({
    queryKey: ['admin', 'analytics', soNgay],
    queryFn: () => layPhanTichNenTang(soNgay),
  })

  const thanhKhoang = (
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
  )

  if (isLoading) return <LoadingScreen />

  if (error) {
    return (
      <EmptyState
        icon={<TriangleAlert size={40} color={COLORS.danger} />}
        title="Không lấy được số liệu phân tích"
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

  if (!data) return null

  const { chiSo } = data
  const tokenLonNhat = Math.max(1, ...data.tokenTheoNgay.map((d) => d.token))
  const nhanhLonNhat = Math.max(1, ...data.phanBoNhanh.map((d) => d.soLuot))
  const moHinhLonNhat = Math.max(1, ...data.phanBoMoHinh.map((d) => d.soLuot))
  const kenhLonNhat = Math.max(1, ...data.phanBoKenh.map((d) => d.soLuot))

  const khongCoSoLieu = chiSo.tongLuotXuLy === 0

  return (
    <ScrollView
      style={styles.man}
      contentContainerStyle={styles.noiDung}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
    >
      {thanhKhoang}

      {khongCoSoLieu ? (
        <View style={styles.the}>
          <Text style={styles.tieuDe}>Chưa có lượt xử lý nào trong khoảng này</Text>
          <Text style={styles.phu}>
            Bảng {'analytics.metrics_daily'} chưa có bản ghi nào từ {data.tuNgay} đến{' '}
            {data.denNgay}. Khi tác tử AI xử lý lượt thật, số sẽ hiện ở đây.
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.luoi}>
            <View style={styles.o}>
              <KpiCard title="Tổng lượt xử lý" value={soNguyen(chiSo.tongLuotXuLy)} />
            </View>
            <View style={styles.o}>
              <KpiCard
                title="Tổng token"
                value={soGon(chiSo.tongToken)}
                subtitle={`${soNguyen(chiSo.tongToken)} token`}
                accentColor={COLORS.info}
              />
            </View>
            <View style={styles.o}>
              <KpiCard
                title="Tổng chi phí"
                value={tienVnd(chiSo.tongChiPhiVnd)}
                accentColor={COLORS.warning}
              />
            </View>
            <View style={styles.o}>
              <KpiCard
                title="Độ trễ trung bình"
                value={chiSo.doTreTrungBinhMs == null ? '—' : `${soNguyen(chiSo.doTreTrungBinhMs)} ms`}
                subtitle={chiSo.doTreTrungBinhMs == null ? 'Chưa đo được' : undefined}
                accentColor={COLORS.accent}
              />
            </View>
            <View style={styles.o}>
              <KpiCard
                title="Tỉ lệ từ chối"
                value={phanTram(chiSo.tiLeTuChoi)}
                subtitle={chiSo.tiLeTuChoi == null ? 'Chưa đủ dữ liệu' : undefined}
                accentColor={COLORS.danger}
              />
            </View>
            <View style={styles.o}>
              <KpiCard
                title="Phản hồi tích cực"
                value={phanTram(chiSo.tiLePhanHoiTichCuc)}
                subtitle={chiSo.tiLePhanHoiTichCuc == null ? 'Chưa ai đánh giá' : undefined}
                accentColor={COLORS.success}
              />
            </View>
          </View>

          <View style={styles.the}>
            <Text style={styles.tieuDe}>Tiêu thụ token theo ngày</Text>
            {data.tokenTheoNgay.map((d) => (
              <View key={d.ngay} style={styles.khoiThanh}>
                <View style={styles.dong}>
                  <Text style={styles.dongNhan}>{d.ngay}</Text>
                  <Text style={styles.dongSo}>
                    {soGon(d.token)} · {tienVnd(d.chiPhiVnd)}
                  </Text>
                </View>
                <View style={styles.rayThanh}>
                  <View
                    style={[styles.thanh, { width: `${Math.round((d.token / tokenLonNhat) * 100)}%` }]}
                  />
                </View>
              </View>
            ))}
          </View>

          <View style={styles.the}>
            <Text style={styles.tieuDe}>Phân bố theo nhánh xử lý</Text>
            {data.phanBoNhanh.length === 0 ? (
              <Text style={styles.trong}>Chưa có dữ liệu nhánh.</Text>
            ) : (
              data.phanBoNhanh.map((d) => (
                <View key={d.ten} style={styles.khoiThanh}>
                  <View style={styles.dong}>
                    <Text style={styles.dongNhan}>
                      {NHAN_NHANH_AI[d.ten as NhanhXuLyAi] ?? d.ten}
                    </Text>
                    <Text style={styles.dongSo}>{soNguyen(d.soLuot)}</Text>
                  </View>
                  <View style={styles.rayThanh}>
                    <View
                      style={[
                        styles.thanh,
                        { width: `${Math.round((d.soLuot / nhanhLonNhat) * 100)}%` },
                      ]}
                    />
                  </View>
                </View>
              ))
            )}
          </View>

          <View style={styles.the}>
            <Text style={styles.tieuDe}>Phân bố theo mô hình ngôn ngữ</Text>
            {data.phanBoMoHinh.length === 0 ? (
              <Text style={styles.trong}>Chưa có dữ liệu mô hình.</Text>
            ) : (
              data.phanBoMoHinh.map((d) => (
                <View key={d.ten} style={styles.khoiThanh}>
                  <View style={styles.dong}>
                    <Text style={styles.dongNhan}>{d.ten}</Text>
                    <Text style={styles.dongSo}>{soNguyen(d.soLuot)}</Text>
                  </View>
                  <View style={styles.rayThanh}>
                    <View
                      style={[
                        styles.thanh,
                        {
                          width: `${Math.round((d.soLuot / moHinhLonNhat) * 100)}%`,
                          backgroundColor: COLORS.info,
                        },
                      ]}
                    />
                  </View>
                </View>
              ))
            )}
          </View>

          <View style={styles.the}>
            <Text style={styles.tieuDe}>Phân bố theo kênh tiếp nhận</Text>
            {data.phanBoKenh.length === 0 ? (
              <Text style={styles.trong}>Chưa có dữ liệu kênh.</Text>
            ) : (
              data.phanBoKenh.map((d) => (
                <View key={d.ten} style={styles.khoiThanh}>
                  <View style={styles.dong}>
                    <Text style={styles.dongNhan}>
                      {NHAN_KENH[d.ten as LoaiKenh] ?? 'Không xác định'}
                    </Text>
                    <Text style={styles.dongSo}>{soNguyen(d.soLuot)}</Text>
                  </View>
                  <View style={styles.rayThanh}>
                    <View
                      style={[
                        styles.thanh,
                        {
                          width: `${Math.round((d.soLuot / kenhLonNhat) * 100)}%`,
                          backgroundColor: COLORS.success,
                        },
                      ]}
                    />
                  </View>
                </View>
              ))
            )}
          </View>

          <View style={styles.the}>
            <Text style={styles.tieuDe}>Doanh nghiệp dùng nhiều token nhất</Text>
            {data.topDoanhNghiep.map((t, i) => (
              <View key={t.tenantId} style={styles.dongTop}>
                <Text style={styles.hang}>{i + 1}</Text>
                <View style={styles.topGiua}>
                  <Text style={styles.topTen} numberOfLines={1}>
                    {t.tenDoanhNghiep}
                  </Text>
                  <Text style={styles.topPhu}>
                    {t.maGoi} · {soNguyen(t.soLuotXuLy)} lượt
                  </Text>
                </View>
                <View style={styles.topPhai}>
                  <Text style={styles.dongSo}>{soGon(t.tokenDaDung)}</Text>
                  <Text style={styles.topPhu}>{tienVnd(t.chiPhiVnd)}</Text>
                </View>
              </View>
            ))}
          </View>
        </>
      )}

      <Text style={styles.chanTrang}>
        {data.tuNgay} → {data.denNgay} · tính lúc{' '}
        {new Date(data.tinhLuc).toLocaleString('vi-VN')}
      </Text>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  man: { flex: 1, backgroundColor: COLORS.background },
  noiDung: { padding: 12, paddingBottom: 32 },
  thanhKhoang: { flexDirection: 'row', marginBottom: 4 },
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
  luoi: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, marginTop: 8 },
  o: { width: '50%', paddingHorizontal: 4, paddingBottom: 8 },
  the: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginTop: 8,
  },
  tieuDe: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 10 },
  phu: { fontSize: 12, color: COLORS.textMuted, lineHeight: 18 },
  dong: { flexDirection: 'row', alignItems: 'center', paddingVertical: 4 },
  dongNhan: { flex: 1, fontSize: 13, color: COLORS.text },
  dongSo: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  khoiThanh: { marginBottom: 6 },
  rayThanh: { height: 6, borderRadius: 3, backgroundColor: COLORS.surfaceMuted, overflow: 'hidden' },
  thanh: { height: 6, borderRadius: 3, backgroundColor: COLORS.accent },
  trong: { fontSize: 13, color: COLORS.textMuted, fontStyle: 'italic' },
  dongTop: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  hang: { width: 24, fontSize: 13, fontWeight: '700', color: COLORS.textLight },
  topGiua: { flex: 1, paddingRight: 8 },
  topPhai: { alignItems: 'flex-end' },
  topTen: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  topPhu: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  chanTrang: { fontSize: 11, color: COLORS.textLight, textAlign: 'center', marginTop: 14 },
})
