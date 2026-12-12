import { useQuery } from '@tanstack/react-query'
import { Info, TriangleAlert } from 'lucide-react-native'
import React from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'

import { layDanhSachGoiAdmin } from '@/src/api/admin'
import { EmptyState } from '@/src/components/EmptyState'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import { soGon, soNguyen, tienVnd } from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'

/**
 * Danh mục gói dịch vụ — đối chiếu `AdminPlansPage` của web-dashboard.
 *
 * Chỉ xem, không sửa: `V111__grants_cho_crm_app.sql` đã thu hồi quyền ghi trên
 * `platform.subscription_plans` của vai trò `crm_app`, nên mọi lời gọi sửa gói đều trả 409.
 * Mở khoá được chỗ đó thì mới thêm chức năng sửa.
 */
export default function AdminPlansScreen() {
  const { data, isLoading, isRefetching, refetch, error } = useQuery({
    queryKey: ['admin', 'plans'],
    queryFn: layDanhSachGoiAdmin,
  })

  if (isLoading) return <LoadingScreen />

  if (error) {
    return (
      <EmptyState
        icon={<TriangleAlert size={40} color={COLORS.danger} />}
        title="Không lấy được danh mục gói"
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

  return (
    <ScrollView
      style={styles.man}
      contentContainerStyle={styles.noiDung}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} />}
    >
      <View style={styles.luuY}>
        <Info size={16} color={COLORS.info} />
        <Text style={styles.luuYChu}>
          Chỉ xem. Danh mục gói do quản trị nền tảng định nghĩa ở tầng cơ sở dữ liệu, ứng dụng
          không có quyền ghi.
        </Text>
      </View>

      {danhSach.length === 0 ? (
        <Text style={styles.trong}>Chưa có gói dịch vụ nào.</Text>
      ) : (
        danhSach.map((g) => (
          <View key={g.code} style={styles.the}>
            <View style={styles.dauThe}>
              <View style={styles.dauTraii}>
                <Text style={styles.ten}>{g.name}</Text>
                <Text style={styles.ma}>{g.code}</Text>
              </View>
              <StatusChip
                label={`${g.soDoanhNghiepDangDung} doanh nghiệp`}
                tone={g.soDoanhNghiepDangDung > 0 ? 'success' : 'neutral'}
                small
              />
            </View>

            <Text style={styles.gia}>
              {g.monthlyPriceVnd > 0 ? `${tienVnd(g.monthlyPriceVnd)} / tháng` : 'Miễn phí'}
            </Text>

            <View style={styles.bang}>
              {[
                ['Người dùng tối đa', soNguyen(g.maxUsers)],
                ['Hội thoại mỗi chu kỳ', soNguyen(g.conversationQuota)],
                ['Token AI mỗi chu kỳ', soGon(g.aiTokenQuota)],
                ['Tài liệu tối đa', soNguyen(g.maxDocuments)],
                ['Kênh kết nối tối đa', soNguyen(g.maxChannels)],
              ].map(([nhan, giaTri]) => (
                <View key={nhan} style={styles.dong}>
                  <Text style={styles.dongNhan}>{nhan}</Text>
                  <Text style={styles.dongSo}>{giaTri}</Text>
                </View>
              ))}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  man: { flex: 1, backgroundColor: COLORS.background },
  noiDung: { padding: 12, paddingBottom: 32 },
  luuY: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: COLORS.infoSoft,
    borderRadius: 10,
    padding: 11,
    marginBottom: 4,
  },
  luuYChu: { flex: 1, fontSize: 12, color: COLORS.info, marginLeft: 8, lineHeight: 17 },
  the: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginTop: 8,
  },
  dauThe: { flexDirection: 'row', alignItems: 'flex-start' },
  dauTraii: { flex: 1, paddingRight: 8 },
  ten: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  ma: { fontSize: 11, color: COLORS.textLight, marginTop: 2 },
  gia: { fontSize: 14, fontWeight: '700', color: COLORS.success, marginTop: 8 },
  bang: { marginTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 6 },
  dong: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5 },
  dongNhan: { flex: 1, fontSize: 13, color: COLORS.textMuted },
  dongSo: { fontSize: 13, fontWeight: '600', color: COLORS.text },
  trong: { fontSize: 13, color: COLORS.textMuted, fontStyle: 'italic', marginTop: 16 },
})
