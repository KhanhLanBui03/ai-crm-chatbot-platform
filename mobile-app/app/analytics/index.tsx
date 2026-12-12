import { useMutation, useQuery } from '@tanstack/react-query'
import { format, subDays } from 'date-fns'
import { Download } from 'lucide-react-native'
import React, { useMemo, useState } from 'react'
import {
  Alert,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'

import {
  layHieuQuaAi,
  layHoiThoaiTheoNgay,
  layKyPhanCum,
  layPheuChuyenDoi,
  layThongKeChuDe,
  xuatBaoCaoCsv,
} from '@/src/api/analytics'
import { EmptyState } from '@/src/components/EmptyState'
import { KpiCard } from '@/src/components/KpiCard'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import {
  NHAN_LY_DO_CHUYEN_GIAO,
  NHAN_NHANH_AI,
  tienVnd,
} from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'
import type { LoaiBaoCao } from '@/src/types/schema'

type AnalyticsTab = 'CONVS' | 'FUNNEL' | 'TOPICS' | 'AI'

export default function AnalyticsScreen() {
  const [tab, setTab] = useState<AnalyticsTab>('CONVS')
  const [days, setDays] = useState<7 | 30>(7)
  const [dimension, setDimension] = useState<'INTENT' | 'CLUSTER'>('INTENT')

  const range = useMemo(() => {
    const to = new Date()
    const from = subDays(to, days - 1)
    return { from: format(from, 'yyyy-MM-dd'), to: format(to, 'yyyy-MM-dd') }
  }, [days])

  const convsQuery = useQuery({
    queryKey: ['analytics', 'convs', range.from, range.to],
    queryFn: () => layHoiThoaiTheoNgay({ ...range, groupBy: 'day' }),
    enabled: tab === 'CONVS',
  })

  const funnelQuery = useQuery({
    queryKey: ['analytics', 'funnel', range.from, range.to],
    queryFn: () => layPheuChuyenDoi(range),
    enabled: tab === 'FUNNEL',
  })

  const topicsQuery = useQuery({
    queryKey: ['analytics', 'topics', dimension, range.from, range.to],
    queryFn: () => layThongKeChuDe({ dimension, ...range }),
    enabled: tab === 'TOPICS',
  })

  const clusterRunQuery = useQuery({
    queryKey: ['analytics', 'cluster-run'],
    queryFn: layKyPhanCum,
    enabled: tab === 'TOPICS',
  })

  const aiPerfQuery = useQuery({
    queryKey: ['analytics', 'ai-perf', range.from, range.to],
    queryFn: () => layHieuQuaAi(range),
    enabled: tab === 'AI',
  })

  const exportMutation = useMutation({
    mutationFn: (reportType: LoaiBaoCao) =>
      xuatBaoCaoCsv({
        reportType,
        format: 'CSV',
        params: { from: range.from, to: range.to },
        confirmPersonalData: true,
      }),
    onSuccess: async (csv, reportType) => {
      await Share.share({
        title: `bao-cao-${reportType.toLowerCase()}.csv`,
        message: csv,
      })
    },
    onError: (err) => {
      Alert.alert(
        'Xuất báo cáo thất bại',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  const funnelTotals = useMemo(() => {
    const items = funnelQuery.data ?? []
    return items.reduce(
      (acc, it) => ({
        conversations: acc.conversations + it.conversationsTotal,
        signal: acc.signal + it.conversationsWithSignal,
        leads: acc.leads + it.leadsCreated,
        deals: acc.deals + it.dealsCreated,
        won: acc.won + it.dealsWon,
        value: acc.value + (it.dealValueTotal ?? 0),
      }),
      { conversations: 0, signal: 0, leads: 0, deals: 0, won: 0, value: 0 },
    )
  }, [funnelQuery.data])

  const currentReportType: LoaiBaoCao =
    tab === 'CONVS'
      ? 'OVERVIEW'
      : tab === 'FUNNEL'
        ? 'FUNNEL'
        : tab === 'TOPICS'
          ? 'TOPICS'
          : 'AI_PERFORMANCE'

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <View style={styles.rowGap}>
          {([7, 30] as const).map((d) => (
            <TouchableOpacity
              key={d}
              style={[styles.pill, days === d && styles.pillActive]}
              onPress={() => setDays(d)}
            >
              <Text style={[styles.pillText, days === d && styles.pillTextActive]}>
                {d} ngày
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity
          style={styles.exportBtn}
          disabled={exportMutation.isPending}
          onPress={() => exportMutation.mutate(currentReportType)}
        >
          <Download size={14} color={COLORS.white} />
          <Text style={styles.exportText}>Xuất CSV</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabScroll}
        contentContainerStyle={styles.tabRow}
      >
        {(
          [
            { key: 'CONVS', label: 'Hội thoại' },
            { key: 'FUNNEL', label: 'Phễu chuyển đổi' },
            { key: 'TOPICS', label: 'Chủ đề' },
            { key: 'AI', label: 'Hiệu quả AI' },
          ] as { key: AnalyticsTab; label: string }[]
        ).map((t) => (
          <TouchableOpacity
            key={t.key}
            style={[styles.tabBtn, tab === t.key && styles.tabBtnActive]}
            onPress={() => setTab(t.key)}
          >
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={false}
            onRefresh={() => {
              void convsQuery.refetch()
              void funnelQuery.refetch()
              void topicsQuery.refetch()
              void aiPerfQuery.refetch()
            }}
          />
        }
      >
        {tab === 'CONVS' ? (
          convsQuery.isLoading ? (
            <LoadingScreen />
          ) : (convsQuery.data ?? []).length === 0 ? (
            <EmptyState title="Chưa có thống kê hội thoại" />
          ) : (
            (convsQuery.data ?? []).map((row, idx) => (
              <View key={idx} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.bold}>{row.statDate}</Text>
                  <StatusChip
                    label={`Bot tự xử lý: ${row.botResolved}/${row.conversationsStarted}`}
                    tone="info"
                    small
                  />
                </View>
                <Text style={styles.muted}>
                  Mở mới: {row.conversationsStarted} • Đã xong: {row.conversationsResolved} • Chuyển người: {row.handoffs}
                </Text>
              </View>
            ))
          )
        ) : null}

        {tab === 'FUNNEL' ? (
          funnelQuery.isLoading ? (
            <LoadingScreen />
          ) : (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>5 bậc chuyển đổi</Text>
              {[
                { label: '1. Hội thoại', value: funnelTotals.conversations },
                { label: '2. Có tín hiệu quan tâm', value: funnelTotals.signal },
                { label: '3. Tạo Lead', value: funnelTotals.leads },
                { label: '4. Tạo Deal', value: funnelTotals.deals },
                { label: '5. Thắng Deal', value: funnelTotals.won },
              ].map((step) => {
                const pct =
                  funnelTotals.conversations > 0
                    ? Math.round((step.value / funnelTotals.conversations) * 100)
                    : 0
                return (
                  <View key={step.label} style={{ gap: 4 }}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.muted}>{step.label}</Text>
                      <Text style={styles.bold}>
                        {step.value} ({pct}%)
                      </Text>
                    </View>
                    <View style={styles.track}>
                      <View style={[styles.fill, { width: `${pct}%` }]} />
                    </View>
                  </View>
                )
              })}
              <Text style={styles.bold}>
                Tổng doanh thu thắng: {tienVnd(funnelTotals.value)}
              </Text>
            </View>
          )
        ) : null}

        {tab === 'TOPICS' ? (
          <>
            <View style={styles.rowGap}>
              {(['INTENT', 'CLUSTER'] as const).map((dim) => (
                <TouchableOpacity
                  key={dim}
                  style={[styles.pill, dimension === dim && styles.pillActive]}
                  onPress={() => setDimension(dim)}
                >
                  <Text
                    style={[
                      styles.pillText,
                      dimension === dim && styles.pillTextActive,
                    ]}
                  >
                    {dim === 'INTENT' ? 'Theo Ý định' : 'Theo Cụm chủ đề'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {clusterRunQuery.data ? (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Kỳ phân cụm gần nhất</Text>
                <Text style={styles.muted}>
                  Trạng thái: {clusterRunQuery.data.status} •{' '}
                  {clusterRunQuery.data.conversationCount} hội thoại
                  {clusterRunQuery.data.k ? ` • ${clusterRunQuery.data.k} cụm` : ''}
                </Text>
              </View>
            ) : null}

            {topicsQuery.isLoading ? (
              <LoadingScreen />
            ) : (topicsQuery.data ?? []).length === 0 ? (
              <EmptyState title="Chưa có dữ liệu chủ đề" />
            ) : (
              (topicsQuery.data ?? []).map((t, idx) => (
                <View key={idx} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.bold}>{t.topicLabel}</Text>
                    <StatusChip label={`${t.conversationCount} hội thoại`} tone="info" small />
                  </View>
                  <Text style={styles.muted}>
                    Bot xử lý: {t.botResolvedCount} • Từ chối: {t.refusalCount}
                  </Text>
                </View>
              ))
            )}
          </>
        ) : null}

        {tab === 'AI' ? (
          aiPerfQuery.isLoading ? (
            <LoadingScreen />
          ) : !aiPerfQuery.data ? (
            <EmptyState title="Chưa có dữ liệu hiệu quả AI" />
          ) : (
            <>
              <View style={styles.grid}>
                <KpiCard
                  title="Không gọi LLM"
                  value={`${Math.round((aiPerfQuery.data.llmFreeRate ?? 0) * 100)}%`}
                  subtitle={`${aiPerfQuery.data.totalInteractions ?? 0} lượt`}
                  accentColor={COLORS.success}
                />
                <KpiCard
                  title="Phản hồi tích cực"
                  value={`${Math.round((aiPerfQuery.data.positiveFeedbackRate ?? 0) * 100)}%`}
                  subtitle={`${aiPerfQuery.data.feedbackCount ?? 0} đánh giá`}
                  accentColor={COLORS.accent}
                />
                <KpiCard
                  title="Tỉ lệ từ chối"
                  value={`${Math.round((aiPerfQuery.data.refusalRate ?? 0) * 100)}%`}
                  subtitle={`Cache hit: ${Math.round((aiPerfQuery.data.cachedRate ?? 0) * 100)}%`}
                  accentColor={COLORS.warning}
                />
                <KpiCard
                  title="Chi phí AI"
                  value={tienVnd(aiPerfQuery.data.costVnd)}
                  subtitle={
                    aiPerfQuery.data.avgLatencyMs != null
                      ? `TB ${Math.round(aiPerfQuery.data.avgLatencyMs)} ms`
                      : undefined
                  }
                />
              </View>

              <View style={styles.card}>
                <Text style={styles.sectionTitle}>Phân bổ nhánh xử lý</Text>
                {aiPerfQuery.data.routeDistribution.map((r) => (
                  <View key={r.route} style={styles.rowBetween}>
                    <Text style={styles.muted}>{NHAN_NHANH_AI[r.route]}</Text>
                    <Text style={styles.bold}>
                      {r.count} lượt • {tienVnd(r.costVnd)}
                    </Text>
                  </View>
                ))}
              </View>

              {aiPerfQuery.data.handoffReasons.length > 0 ? (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>Lý do chuyển người</Text>
                  {aiPerfQuery.data.handoffReasons.map((h) => (
                    <View key={h.reason} style={styles.rowBetween}>
                      <Text style={styles.muted}>{NHAN_LY_DO_CHUYEN_GIAO[h.reason]}</Text>
                      <Text style={styles.bold}>{h.count}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          )
        ) : null}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
  },
  pillActive: { backgroundColor: COLORS.primary },
  pillText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  pillTextActive: { color: COLORS.white },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  exportText: { color: COLORS.white, fontSize: 12, fontWeight: '700' },
  tabScroll: { maxHeight: 48, backgroundColor: COLORS.surface },
  tabRow: { paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  tabBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
  },
  tabBtnActive: { backgroundColor: COLORS.primary },
  tabText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  tabTextActive: { color: COLORS.white },
  content: { padding: 12, gap: 12 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  bold: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  muted: { fontSize: 12, color: COLORS.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  track: {
    height: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: COLORS.accent },
})
