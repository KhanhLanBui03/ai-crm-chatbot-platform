import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import React, { useEffect, useState } from 'react'
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'

import { capNhatDoanhNghiep, layDoanhNghiep } from '@/src/api/platform'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import {
  NHAN_CHE_DO_PHAN_CONG,
  NHAN_GIONG_DIEU_AI,
} from '@/src/constants/labels'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'
import type { CheDoPhanCong, GiongDieuAi } from '@/src/types/schema'

const TONES: GiongDieuAi[] = ['FRIENDLY', 'PROFESSIONAL', 'CONCISE']
const MODES: CheDoPhanCong[] = ['LEAST_BUSY', 'ROUND_ROBIN', 'MANUAL']

export default function TenantSettingsScreen() {
  const queryClient = useQueryClient()
  const tenantQuery = useQuery({
    queryKey: ['platform', 'tenant'],
    queryFn: layDoanhNghiep,
  })

  const [name, setName] = useState('')
  const [industry, setIndustry] = useState('')
  const [timezone, setTimezone] = useState('Asia/Ho_Chi_Minh')
  const [aiTone, setAiTone] = useState<GiongDieuAi>('FRIENDLY')
  const [assignmentMode, setAssignmentMode] = useState<CheDoPhanCong>('LEAST_BUSY')
  const [threshold, setThreshold] = useState('70')
  const [autoLead, setAutoLead] = useState(true)

  useEffect(() => {
    const t = tenantQuery.data
    if (!t) return
    setName(t.name ?? '')
    setIndustry(t.industry ?? '')
    setTimezone(t.timezone ?? 'Asia/Ho_Chi_Minh')
    setAiTone(t.aiTone ?? 'FRIENDLY')
    setAssignmentMode(t.assignmentMode ?? 'LEAST_BUSY')
    setThreshold(String(t.leadScoreThreshold ?? 70))
    setAutoLead(Boolean(t.autoLeadCreation ?? true))
  }, [tenantQuery.data])

  const saveMutation = useMutation({
    mutationFn: () =>
      capNhatDoanhNghiep({
        name: name.trim(),
        industry: industry.trim() || null,
        timezone: timezone.trim() || 'Asia/Ho_Chi_Minh',
        aiTone,
        assignmentMode,
        leadScoreThreshold: Number(threshold) || 70,
        autoLeadCreation: autoLead,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['platform', 'tenant'] })
      Alert.alert('Đã lưu', 'Thông tin doanh nghiệp đã được cập nhật.')
    },
    onError: (err) => {
      Alert.alert(
        'Không lưu được',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    },
  })

  if (tenantQuery.isLoading) return <LoadingScreen />

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <Text style={styles.label}>Tên doanh nghiệp</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} />

        <Text style={styles.label}>Ngành nghề</Text>
        <TextInput style={styles.input} value={industry} onChangeText={setIndustry} />

        <Text style={styles.label}>Múi giờ</Text>
        <TextInput style={styles.input} value={timezone} onChangeText={setTimezone} />

        <Text style={styles.label}>Giọng điệu AI</Text>
        <View style={styles.wrap}>
          {TONES.map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.chip, aiTone === t && styles.chipActive]}
              onPress={() => setAiTone(t)}
            >
              <Text style={[styles.chipText, aiTone === t && styles.chipTextActive]}>
                {NHAN_GIONG_DIEU_AI[t]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Chế độ phân công hội thoại</Text>
        <View style={styles.wrap}>
          {MODES.map((m) => (
            <TouchableOpacity
              key={m}
              style={[styles.chip, assignmentMode === m && styles.chipActive]}
              onPress={() => setAssignmentMode(m)}
            >
              <Text
                style={[
                  styles.chipText,
                  assignmentMode === m && styles.chipTextActive,
                ]}
              >
                {NHAN_CHE_DO_PHAN_CONG[m]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Ngưỡng điểm tự tạo Lead</Text>
        <TextInput
          style={styles.input}
          value={threshold}
          onChangeText={setThreshold}
          keyboardType="numeric"
        />

        <View style={styles.switchRow}>
          <Text style={styles.label}>Tự động tạo Lead khi đạt ngưỡng</Text>
          <Switch
            value={autoLead}
            onValueChange={setAutoLead}
            trackColor={{ true: COLORS.primary }}
          />
        </View>

        <TouchableOpacity
          style={styles.btn}
          disabled={saveMutation.isPending}
          onPress={() => saveMutation.mutate()}
        >
          <Text style={styles.btnText}>
            {saveMutation.isPending ? 'Đang lưu...' : 'Lưu cài đặt'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 14 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  label: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
    color: COLORS.text,
  },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
  },
  chipActive: { backgroundColor: COLORS.primary },
  chipText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  chipTextActive: { color: COLORS.white },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  btn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  btnText: { color: COLORS.white, fontSize: 15, fontWeight: '700' },
})
