import { useQuery } from '@tanstack/react-query'
import { format, subDays } from 'date-fns'
import { useRouter } from 'expo-router'
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Clock,
  MessageSquare,
  TrendingUp,
} from 'lucide-react-native'
import React, { useMemo } from 'react'
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'

import { layTongQuan } from '@/src/api/analytics'
import { layTinhTrangHangCho } from '@/src/api/conversations'
import { laySoViecCanLam } from '@/src/api/sales'
import { useAuth } from '@/src/auth/AuthContext'
import { KpiCard } from '@/src/components/KpiCard'
import { tienVnd } from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'

export default function OverviewScreen() {
  const router = useRouter()
  const { nguoiDung } = useAuth()

  const range = useMemo(() => {
    const to = new Date()
    const from = subDays(to, 6)
    return {
      from: format(from, 'yyyy-MM-dd'),
      to: format(to, 'yyyy-MM-dd'),
    }
  }, [])

  const overviewQuery = useQuery({
    queryKey: ['analytics', 'overview', range.from, range.to],
    queryFn: () => layTongQuan(range),
  })

  const queueQuery = useQuery({
    queryKey: ['conversations', 'queue-status'],
    queryFn: layTinhTrangHangCho,
    refetchInterval: 15_000,
  })

  const todoQuery = useQuery({
    queryKey: ['activities', 'todo-count'],
    queryFn: laySoViecCanLam,
  })

  const refreshing =
    overviewQuery.isRefetching || queueQuery.isRefetching || todoQuery.isRefetching

  function handleRefresh() {
    void overviewQuery.refetch()
    void queueQuery.refetch()
    void todoQuery.refetch()
  }

  const tongQuan = overviewQuery.data
  const hangCho = queueQuery.data
  const todo = todoQuery.data

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
      }
    >
      <View style={styles.welcomeCard}>
        <Text style={styles.greeting}>Xin chào, {nguoiDung?.fullName ?? 'bạn'}</Text>
        <Text style={styles.tenantText}>
          {nguoiDung?.tenantName} • Gói {nguoiDung?.planName}
        </Text>
      </View>

      <TouchableOpacity
        style={styles.queueBanner}
        onPress={() => router.push('/(tabs)/inbox')}
        activeOpacity={0.85}
      >
        <View style={styles.queueLeft}>
          <View style={styles.queueIcon}>
            <AlertCircle size={20} color={COLORS.warning} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.queueTitle}>
              {hangCho?.waitingTotal ?? tongQuan?.pendingConversations ?? 0} hội
              thoại đang chờ tiếp nhận
            </Text>
            <Text style={styles.queueSub}>
              {hangCho?.waitingOverdue ?? 0} chờ quá 5 phút •{' '}
              {hangCho?.onlineAgents ?? 0} nhân viên trực
            </Text>
          </View>
        </View>
        <Text style={styles.queueAction}>Mở hộp thư →</Text>
      </TouchableOpacity>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Chỉ số 7 ngày gần nhất</Text>
        {tongQuan?.updatedAt ? (
          <Text style={styles.updatedAt}>
            Cập nhật: {format(new Date(tongQuan.updatedAt), 'HH:mm dd/MM')}
          </Text>
        ) : null}
      </View>

      <View style={styles.grid}>
        <KpiCard
          title="Hội thoại mới"
          value={tongQuan?.conversationsStarted ?? '—'}
          subtitle={`${tongQuan?.conversationsResolved ?? 0} đã xử lý`}
          icon={<MessageSquare size={16} color={COLORS.accent} />}
        />
        <KpiCard
          title="Tỉ lệ Bot tự xử lý"
          value={
            tongQuan != null
              ? `${Math.round(tongQuan.botResolvedRate * 100)}%`
              : '—'
          }
          subtitle={`${tongQuan?.handoffs ?? 0} lần chuyển người`}
          accentColor={COLORS.info}
          icon={<Bot size={16} color={COLORS.info} />}
        />
        <KpiCard
          title="Lead tạo mới"
          value={tongQuan?.leadsCreated ?? '—'}
          subtitle={`${tongQuan?.dealsWon ?? 0} deal thắng`}
          accentColor={COLORS.success}
          icon={<TrendingUp size={16} color={COLORS.success} />}
        />
        <KpiCard
          title="Doanh thu chốt"
          value={tienVnd(tongQuan?.dealValueTotal)}
          subtitle={`Chi phí AI: ${tienVnd(tongQuan?.costVnd)}`}
          accentColor={COLORS.primary}
          icon={<CheckCircle2 size={16} color={COLORS.primary} />}
        />
      </View>

      <TouchableOpacity
        style={styles.todoCard}
        onPress={() => router.push('/(tabs)/sales')}
        activeOpacity={0.85}
      >
        <Clock size={18} color={COLORS.primary} />
        <View style={styles.flex}>
          <Text style={styles.todoTitle}>Việc cần làm hôm nay</Text>
          <Text style={styles.todoSub}>
            {todo?.overdue ?? 0} quá hạn • {todo?.today ?? 0} đến hạn hôm nay
          </Text>
        </View>
        <Text style={styles.todoLink}>Xem →</Text>
      </TouchableOpacity>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, gap: 16 },
  flex: { flex: 1 },
  welcomeCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 16,
    padding: 18,
    gap: 4,
  },
  greeting: { fontSize: 20, fontWeight: '700', color: COLORS.white },
  tenantText: { fontSize: 13, color: '#CBD5E1' },
  queueBanner: {
    backgroundColor: COLORS.warningSoft,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 14,
    gap: 8,
  },
  queueLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  queueIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  queueTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  queueSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  queueAction: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.warning,
    alignSelf: 'flex-end',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  updatedAt: { fontSize: 11, color: COLORS.textMuted },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  todoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
  },
  todoTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  todoSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  todoLink: { fontSize: 13, fontWeight: '700', color: COLORS.accent },
})
