import { useQuery } from '@tanstack/react-query'
import { Building2, Coins, MessageSquare, TriangleAlert } from 'lucide-react-native'
import React from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'

import { layTongQuanNenTang } from '@/src/api/admin'
import { EmptyState } from '@/src/components/EmptyState'
import { KpiCard } from '@/src/components/KpiCard'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { soGon, soNguyen, tienVnd } from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'

/**
 * Tổng quan nền tảng — đối chiếu với `AdminOverviewPage` của web-dashboard.
 *
 * Mọi con số lấy thẳng từ `GET /api/v1/admin/overview`. Gọi hụt thì hiện lỗi chứ không
 * thay bằng dữ liệu mẫu.
 */
export default function AdminOverviewScreen() {
  const { data, isLoading, isRefetching, refetch, error } = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: layTongQuanNenTang,
  })

  if (isLoading) return <LoadingScreen />

  if (error) {
    return (
      <EmptyState
        icon={<TriangleAlert size={40} color={COLORS.danger} />}
        title="Không lấy được số liệu nền tảng"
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

  const tongPhanBo = data.phanBoTheoGoi.reduce((t, g) => t + g.soDoanhNghiep, 0)
  const mrrLonNhat = Math.max(1, ...data.tangTruongThang.map((t) => t.mrrVnd))

  return (
    <ScrollView
      style={styles.man}
      contentContainerStyle={styles.noiDung}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
    >
      <View style={styles.luoi}>
        <View style={styles.o}>
          <KpiCard
            title="Tổng doanh nghiệp"
            value={soNguyen(data.tongDoanhNghiep)}
            subtitle={`${data.doanhNghiepHoatDong} đang hoạt động`}
            icon={<Building2 size={18} color={COLORS.textMuted} />}
          />
        </View>
        <View style={styles.o}>
          <KpiCard
            title="Doanh thu định kỳ tháng"
            value={tienVnd(data.mrrVnd)}
            subtitle="Chỉ tính doanh nghiệp đang hoạt động"
            accentColor={COLORS.success}
            icon={<Coins size={18} color={COLORS.textMuted} />}
          />
        </View>
        <View style={styles.o}>
          <KpiCard
            title="Hội thoại chu kỳ này"
            value={soNguyen(data.tongHoiThoaiChuKy)}
            accentColor={COLORS.accent}
            icon={<MessageSquare size={18} color={COLORS.textMuted} />}
          />
        </View>
        <View style={styles.o}>
          <KpiCard
            title="Token AI chu kỳ này"
            value={soGon(data.tongTokenAiChuKy)}
            subtitle={`${soNguyen(data.tongTokenAiChuKy)} token`}
            accentColor={COLORS.info}
          />
        </View>
      </View>

      <View style={styles.the}>
        <Text style={styles.tieuDe}>Trạng thái doanh nghiệp</Text>
        {[
          { nhan: 'Đang hoạt động', so: data.doanhNghiepHoatDong, mau: COLORS.success },
          { nhan: 'Đang dùng thử', so: data.doanhNghiepDungThu, mau: COLORS.info },
          { nhan: 'Bị đình chỉ', so: data.doanhNghiepBiKhoa, mau: COLORS.danger },
          { nhan: 'Hết hạn hoặc đã huỷ', so: data.doanhNghiepHetHan, mau: COLORS.textMuted },
        ].map((d) => (
          <View key={d.nhan} style={styles.dong}>
            <View style={[styles.cham, { backgroundColor: d.mau }]} />
            <Text style={styles.dongNhan}>{d.nhan}</Text>
            <Text style={[styles.dongSo, { color: d.mau }]}>{soNguyen(d.so)}</Text>
          </View>
        ))}
      </View>

      <View style={styles.the}>
        <Text style={styles.tieuDe}>Phân bố theo gói dịch vụ</Text>
        {data.phanBoTheoGoi.length === 0 ? (
          <Text style={styles.trong}>Chưa doanh nghiệp nào đăng ký gói trả phí.</Text>
        ) : (
          data.phanBoTheoGoi.map((g) => (
            <View key={g.maGoi} style={styles.khoiThanh}>
              <View style={styles.dong}>
                <Text style={styles.dongNhan}>{g.tenGoi}</Text>
                <Text style={styles.dongSo}>{soNguyen(g.soDoanhNghiep)}</Text>
              </View>
              <View style={styles.rayThanh}>
                <View
                  style={[
                    styles.thanh,
                    { width: `${Math.round((g.soDoanhNghiep / Math.max(1, tongPhanBo)) * 100)}%` },
                  ]}
                />
              </View>
            </View>
          ))
        )}
      </View>

      <View style={styles.the}>
        <Text style={styles.tieuDe}>Tăng trưởng 6 tháng gần nhất</Text>
        <Text style={styles.phu}>
          Số doanh nghiệp là luỹ kế tới cuối tháng. Doanh thu tính lại từ ngày bắt đầu và ngày
          huỷ của từng thuê bao.
        </Text>
        {data.tangTruongThang.map((t) => (
          <View key={t.thang} style={styles.khoiThanh}>
            <View style={styles.dong}>
              <Text style={styles.dongNhan}>{t.thang}</Text>
              <Text style={styles.dongSo}>
                {soNguyen(t.soDoanhNghiep)} DN · {tienVnd(t.mrrVnd)}
              </Text>
            </View>
            <View style={styles.rayThanh}>
              <View
                style={[
                  styles.thanh,
                  {
                    width: `${Math.round((t.mrrVnd / mrrLonNhat) * 100)}%`,
                    backgroundColor: COLORS.success,
                  },
                ]}
              />
            </View>
          </View>
        ))}
      </View>

      <Text style={styles.chanTrang}>
        Tính lúc {new Date(data.tinhLuc).toLocaleString('vi-VN')}
      </Text>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  man: { flex: 1, backgroundColor: COLORS.background },
  noiDung: { padding: 12, paddingBottom: 32 },
  luoi: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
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
  phu: { fontSize: 12, color: COLORS.textMuted, marginBottom: 10, lineHeight: 17 },
  dong: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5 },
  cham: { width: 9, height: 9, borderRadius: 5, marginRight: 8 },
  dongNhan: { flex: 1, fontSize: 13, color: COLORS.text },
  dongSo: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  khoiThanh: { marginBottom: 6 },
  rayThanh: {
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  thanh: { height: 6, borderRadius: 3, backgroundColor: COLORS.accent },
  trong: { fontSize: 13, color: COLORS.textMuted, fontStyle: 'italic' },
  chanTrang: { fontSize: 11, color: COLORS.textLight, textAlign: 'center', marginTop: 14 },
})
