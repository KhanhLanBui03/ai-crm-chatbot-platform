import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import {
  BarChart3,
  BookOpen,
  Bot,
  Building2,
  ChevronRight,
  CreditCard,
  FileSearch,
  Globe,
  KeyRound,
  LogOut,
  Server,
  ShieldAlert,
  Trash2,
  User,
  Users,
} from 'lucide-react-native'
import React, { useEffect, useState } from 'react'
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'

import {
  layDoanhNghiep,
  layHanMucSuDung,
  layThueBao,
} from '@/src/api/platform'
import { useAuth } from '@/src/auth/AuthContext'
import {
  getApiBaseUrl,
  getDefaultApiBaseUrl,
  setCustomApiBaseUrl,
} from '@/src/auth/tokenStorage'
import { StatusChip } from '@/src/components/StatusChip'
import { NHAN_VAI_TRO, tienVnd } from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import type { MotHanMuc } from '@/src/types/schema'

function QuotaRow({ label, item }: { label: string; item?: MotHanMuc }) {
  if (!item) return null
  const pct =
    item.percent != null
      ? Math.min(100, Math.round(item.percent))
      : item.quota > 0
        ? Math.min(100, Math.round((item.used / item.quota) * 100))
        : 0

  return (
    <View style={styles.quotaRow}>
      <View style={styles.quotaHeader}>
        <Text style={styles.quotaLabel}>{label}</Text>
        <Text style={styles.quotaValue}>
          {item.used.toLocaleString('vi-VN')} / {item.quota.toLocaleString('vi-VN')} (
          {pct}%)
        </Text>
      </View>
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            {
              width: `${pct}%`,
              backgroundColor:
                pct >= 100
                  ? COLORS.danger
                  : pct >= 80
                    ? COLORS.warning
                    : COLORS.accent,
            },
          ]}
        />
      </View>
    </View>
  )
}

function MenuLink({
  icon,
  label,
  onPress,
}: {
  icon: React.ReactNode
  label: string
  onPress: () => void
}) {
  return (
    <TouchableOpacity style={styles.menuItem} onPress={onPress}>
      <View style={styles.menuLeft}>
        {icon}
        <Text style={styles.menuText}>{label}</Text>
      </View>
      <ChevronRight size={16} color={COLORS.textLight} />
    </TouchableOpacity>
  )
}

export default function MoreScreen() {
  const router = useRouter()
  const { nguoiDung, dangXuat } = useAuth()
  const [serverUrl, setServerUrl] = useState('')

  useEffect(() => {
    void getApiBaseUrl().then(setServerUrl)
  }, [])

  const tenantQuery = useQuery({
    queryKey: ['platform', 'tenant'],
    queryFn: layDoanhNghiep,
  })
  const subQuery = useQuery({
    queryKey: ['platform', 'subscription'],
    queryFn: layThueBao,
  })
  const usageQuery = useQuery({
    queryKey: ['platform', 'usage'],
    queryFn: layHanMucSuDung,
  })

  async function handleSaveServer() {
    await setCustomApiBaseUrl(serverUrl)
    const saved = await getApiBaseUrl()
    setServerUrl(saved)
    Alert.alert('Đã cập nhật máy chủ', saved)
  }

  async function handleResetServer() {
    await setCustomApiBaseUrl(null)
    const def = getDefaultApiBaseUrl()
    setServerUrl(def)
    Alert.alert('Đã khôi phục mặc định', def)
  }

  function handleLogout() {
    Alert.alert('Đăng xuất', 'Bạn có chắc chắn muốn đăng xuất?', [
      { text: 'Huỷ', style: 'cancel' },
      { text: 'Đăng xuất', style: 'destructive', onPress: () => void dangXuat() },
    ])
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.cardTitleRow}>
          <User size={18} color={COLORS.primary} />
          <Text style={styles.cardTitle}>Tài khoản</Text>
        </View>
        <Text style={styles.bold}>{nguoiDung?.fullName}</Text>
        <Text style={styles.muted}>{nguoiDung?.email}</Text>
        <StatusChip
          label={nguoiDung?.roleCode ? NHAN_VAI_TRO[nguoiDung.roleCode] : 'Nhân viên'}
          tone="info"
          small
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>AI, Tri thức & Báo cáo</Text>
        <MenuLink
          icon={<BarChart3 size={18} color={COLORS.accent} />}
          label="Phân tích chuyên sâu & Xuất CSV"
          onPress={() => router.push('/analytics/index')}
        />
        <MenuLink
          icon={<BookOpen size={18} color={COLORS.primary} />}
          label="Kho tri thức (Tài liệu, Nạp, Khoảng trống)"
          onPress={() => router.push('/knowledge/index')}
        />
        <MenuLink
          icon={<Bot size={18} color={COLORS.info} />}
          label="Giám sát lượt xử lý AI"
          onPress={() => router.push('/ai/interactions')}
        />
        <MenuLink
          icon={<ShieldAlert size={18} color={COLORS.warning} />}
          label="Sự kiện an toàn AI"
          onPress={() => router.push('/ai/safety')}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Quản trị & Tuân thủ</Text>
        <MenuLink
          icon={<KeyRound size={18} color={COLORS.success} />}
          label="Bảo mật 2 lớp (Google Authenticator)"
          onPress={() => router.push('/settings/security')}
        />
        <MenuLink
          icon={<Building2 size={18} color={COLORS.primary} />}
          label="Hồ sơ doanh nghiệp & AI"
          onPress={() => router.push('/settings/tenant')}
        />
        <MenuLink
          icon={<Users size={18} color={COLORS.primary} />}
          label="Quản lý nhân sự"
          onPress={() => router.push('/settings/users')}
        />
        <MenuLink
          icon={<KeyRound size={18} color={COLORS.primary} />}
          label="Ma trận phân quyền"
          onPress={() => router.push('/settings/roles')}
        />
        <MenuLink
          icon={<Globe size={18} color={COLORS.accent} />}
          label="Web Widget & Thử Chat AI"
          onPress={() => router.push('/settings/widget')}
        />
        <MenuLink
          icon={<CreditCard size={18} color={COLORS.success} />}
          label="Gói dịch vụ & Mức sử dụng ngày"
          onPress={() => router.push('/settings/subscription')}
        />
        <MenuLink
          icon={<BarChart3 size={18} color={COLORS.info} />}
          label="Chi tiết sử dụng AI theo ngày"
          onPress={() => router.push('/settings/usage-daily')}
        />
        <MenuLink
          icon={<FileSearch size={18} color={COLORS.primary} />}
          label="Nhật ký kiểm toán (Bỏ che PII)"
          onPress={() => router.push('/audit/index')}
        />
        <MenuLink
          icon={<Trash2 size={18} color={COLORS.danger} />}
          label="Yêu cầu xóa dữ liệu (Nghị định 13)"
          onPress={() => router.push('/audit/erasure')}
        />
      </View>

      <View style={styles.card}>
        <View style={styles.cardTitleRow}>
          <Building2 size={18} color={COLORS.primary} />
          <Text style={styles.cardTitle}>Hạn mức chu kỳ hiện tại</Text>
        </View>
        <Text style={styles.bold}>
          {tenantQuery.data?.name ?? nguoiDung?.tenantName}
        </Text>
        <Text style={styles.muted}>
          Gói: {subQuery.data?.plan.name ?? nguoiDung?.planName} •{' '}
          {subQuery.data?.status ?? 'ACTIVE'}
        </Text>
        <View style={styles.quotaList}>
          <QuotaRow label="Hội thoại" item={usageQuery.data?.conversations} />
          <QuotaRow label="Token AI" item={usageQuery.data?.tokens} />
          <QuotaRow label="Nhân sự" item={usageQuery.data?.users} />
          <QuotaRow label="Tài liệu" item={usageQuery.data?.documents} />
          {usageQuery.data?.costVnd != null ? (
            <Text style={styles.muted}>
              Chi phí AI kỳ này: {tienVnd(usageQuery.data.costVnd)}
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.cardTitleRow}>
          <Server size={18} color={COLORS.primary} />
          <Text style={styles.cardTitle}>Địa chỉ máy chủ Gateway</Text>
        </View>
        <TextInput
          style={styles.input}
          value={serverUrl}
          onChangeText={setServerUrl}
          placeholder="http://192.168.1.50:8080"
          placeholderTextColor={COLORS.textLight}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <View style={styles.btnRow}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => void handleResetServer()}
          >
            <Text style={styles.secondaryBtnText}>Mặc định</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.primarySmallBtn}
            onPress={() => void handleSaveServer()}
          >
            <Text style={styles.primarySmallText}>Lưu địa chỉ</Text>
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
        <LogOut size={18} color={COLORS.danger} />
        <Text style={styles.logoutText}>Đăng xuất</Text>
      </TouchableOpacity>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 14 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 8,
  },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  bold: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  muted: { fontSize: 13, color: COLORS.textMuted },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  menuLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  menuText: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  quotaList: { marginTop: 6, gap: 10 },
  quotaRow: { gap: 4 },
  quotaHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  quotaLabel: { fontSize: 12, fontWeight: '600', color: COLORS.text },
  quotaValue: { fontSize: 12, color: COLORS.textMuted },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 999 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13,
    color: COLORS.text,
  },
  btnRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  secondaryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryBtnText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  primarySmallBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
  },
  primarySmallText: { fontSize: 12, fontWeight: '600', color: COLORS.white },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 14,
    padding: 14,
    marginTop: 4,
  },
  logoutText: { fontSize: 15, fontWeight: '700', color: COLORS.danger },
})
