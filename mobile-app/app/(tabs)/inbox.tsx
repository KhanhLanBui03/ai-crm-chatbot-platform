import { useQuery } from '@tanstack/react-query'
import { formatDistanceToNow } from 'date-fns'
import { vi } from 'date-fns/locale'
import { useFocusEffect, useRouter } from 'expo-router'
import { MessageSquare, Search } from 'lucide-react-native'
import React, { useCallback, useState } from 'react'
import {
  AppState,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'

import {
  layDanhSachHoiThoai,
  layTinhTrangHangCho,
} from '@/src/api/conversations'
import { EmptyState } from '@/src/components/EmptyState'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import {
  NHAN_KENH,
  NHAN_TRANG_THAI_HOI_THOAI,
} from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import type { HoiThoaiTomTat } from '@/src/types/schema'

type ScopeFilter = 'all' | 'mine' | 'unassigned'

const SCOPES: { key: ScopeFilter; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'mine', label: 'Của tôi' },
  { key: 'unassigned', label: 'Chờ nhận' },
]

export default function InboxScreen() {
  const router = useRouter()
  const [scope, setScope] = useState<ScopeFilter>('all')
  const [searchText, setSearchText] = useState('')
  const [isScreenFocused, setIsScreenFocused] = useState(true)
  const [isAppActive, setIsAppActive] = useState(
    AppState.currentState === 'active',
  )

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true)
      const sub = AppState.addEventListener('change', (state) => {
        setIsAppActive(state === 'active')
      })
      return () => {
        setIsScreenFocused(false)
        sub.remove()
      }
    }, []),
  )

  const shouldPoll = isScreenFocused && isAppActive

  const listQuery = useQuery({
    queryKey: ['conversations', scope, searchText.trim()],
    queryFn: () =>
      layDanhSachHoiThoai({
        scope,
        q: searchText.trim() || undefined,
        page: 0,
        size: 40,
      }),
    refetchInterval: shouldPoll ? 5_000 : false,
  })

  const queueQuery = useQuery({
    queryKey: ['conversations', 'queue-status'],
    queryFn: layTinhTrangHangCho,
    refetchInterval: shouldPoll ? 5_000 : false,
  })

  const items = listQuery.data?.items ?? []

  function renderItem({ item }: { item: HoiThoaiTomTat }) {
    const statusInfo = NHAN_TRANG_THAI_HOI_THOAI[item.status]
    const timeLabel = item.lastMessageAt
      ? formatDistanceToNow(new Date(item.lastMessageAt), {
          addSuffix: true,
          locale: vi,
        })
      : ''

    return (
      <TouchableOpacity
        style={styles.itemCard}
        activeOpacity={0.8}
        onPress={() => router.push(`/conversations/${item.id}`)}
      >
        <View style={styles.itemTop}>
          <View style={styles.titleRow}>
            <Text style={styles.contactName} numberOfLines={1}>
              {item.contactName}
            </Text>
            {item.unreadCount > 0 ? (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadText}>{item.unreadCount}</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.timeText}>{timeLabel}</Text>
        </View>

        <Text style={styles.previewText} numberOfLines={2}>
          {item.lastMessagePreview || '(Chưa có nội dung)'}
        </Text>

        <View style={styles.itemBottom}>
          <View style={styles.chipsRow}>
            <StatusChip
              label={statusInfo.nhan}
              tone={statusInfo.sacThai}
              small
            />
            <StatusChip label={NHAN_KENH[item.channelType]} tone="neutral" small />
          </View>
          {item.assignedUserName ? (
            <Text style={styles.assigneeText} numberOfLines={1}>
              {item.assignedUserName}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>
    )
  }

  return (
    <View style={styles.container}>
      <View style={styles.controls}>
        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Tìm theo tên khách hoặc nội dung..."
            placeholderTextColor={COLORS.textLight}
          />
        </View>

        <View style={styles.scopeRow}>
          {SCOPES.map((s) => {
            const active = scope === s.key
            return (
              <TouchableOpacity
                key={s.key}
                style={[styles.scopeChip, active && styles.scopeChipActive]}
                onPress={() => setScope(s.key)}
              >
                <Text
                  style={[
                    styles.scopeChipText,
                    active && styles.scopeChipTextActive,
                  ]}
                >
                  {s.label}
                </Text>
              </TouchableOpacity>
            )
          })}
          {queueQuery.data ? (
            <Text style={styles.queueInline}>
              Chờ: {queueQuery.data.waitingTotal}
            </Text>
          ) : null}
        </View>
      </View>

      {listQuery.isLoading ? (
        <LoadingScreen message="Đang tải hộp thư..." />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={listQuery.isRefetching}
              onRefresh={() => void listQuery.refetch()}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title="Không có hội thoại"
              description="Thử đổi bộ lọc hoặc kéo xuống để làm mới."
              icon={<MessageSquare size={32} color={COLORS.textLight} />}
            />
          }
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  controls: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    padding: 12,
    gap: 10,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    height: 40,
  },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.text },
  scopeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  scopeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
  },
  scopeChipActive: { backgroundColor: COLORS.primary },
  scopeChipText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  scopeChipTextActive: { color: COLORS.white },
  queueInline: {
    marginLeft: 'auto',
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.warning,
  },
  listContent: { padding: 12, gap: 10, flexGrow: 1 },
  itemCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 8,
  },
  itemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  titleRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  contactName: { fontSize: 15, fontWeight: '700', color: COLORS.text, flexShrink: 1 },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  unreadText: { color: COLORS.white, fontSize: 11, fontWeight: '700' },
  timeText: { fontSize: 11, color: COLORS.textMuted },
  previewText: { fontSize: 13, color: COLORS.textMuted, lineHeight: 18 },
  itemBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  chipsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  assigneeText: { fontSize: 11, color: COLORS.textMuted, maxWidth: 120 },
})
