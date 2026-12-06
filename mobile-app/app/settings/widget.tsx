import * as Clipboard from 'expo-clipboard'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, Send } from 'lucide-react-native'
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

import {
  layCauHinhWidget,
  layMaNhungWidget,
  luuCauHinhWidget,
  sinhMaNhungWidget,
  thuChatbotWidget,
} from '@/src/api/widget'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'

export default function WidgetSettingsScreen() {
  const queryClient = useQueryClient()
  const configQuery = useQuery({
    queryKey: ['widget-config'],
    queryFn: layCauHinhWidget,
    retry: false,
  })
  const snippetQuery = useQuery({
    queryKey: ['widget-snippet'],
    queryFn: layMaNhungWidget,
    enabled: Boolean(configQuery.data),
  })

  const [displayName, setDisplayName] = useState('')
  const [greeting, setGreeting] = useState('')
  const [primaryColor, setPrimaryColor] = useState('#0F2942')
  const [domains, setDomains] = useState('')
  const [isActive, setIsActive] = useState(true)

  const [testInput, setTestInput] = useState('')
  const [history, setHistory] = useState<
    { role: 'user' | 'assistant'; content: string }[]
  >([])

  useEffect(() => {
    const c = configQuery.data
    if (!c) return
    setDisplayName(c.displayName ?? '')
    setGreeting(c.greetingMessage ?? '')
    setPrimaryColor(c.primaryColor ?? '#0F2942')
    setDomains((c.allowedDomains ?? []).join(', '))
    setIsActive(c.isActive)
  }, [configQuery.data])

  const createMutation = useMutation({
    mutationFn: sinhMaNhungWidget,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['widget-config'] }),
    onError: (err) => {
      Alert.alert('Lỗi', err instanceof ApiError ? err.message : 'Không sinh được mã widget.')
    },
  })

  const saveMutation = useMutation({
    mutationFn: () =>
      luuCauHinhWidget({
        displayName: displayName.trim() || null,
        greetingMessage: greeting.trim() || null,
        primaryColor: primaryColor.trim() || '#0F2942',
        allowedDomains: domains
          .split(',')
          .map((d) => d.trim())
          .filter(Boolean),
        isActive,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['widget-config'] })
      Alert.alert('Đã lưu cấu hình Widget')
    },
    onError: (err) => {
      Alert.alert('Không lưu được', err instanceof ApiError ? err.message : 'Vui lòng thử lại.')
    },
  })

  const testChatMutation = useMutation({
    mutationFn: (msg: string) =>
      thuChatbotWidget({ message: msg, history }),
    onSuccess: (res, msg) => {
      setHistory((prev) => [
        ...prev,
        { role: 'user', content: msg },
        { role: 'assistant', content: res.answer },
      ])
      setTestInput('')
    },
    onError: (err) => {
      Alert.alert('Lỗi thử chat', err instanceof ApiError ? err.message : 'Vui lòng thử lại.')
    },
  })

  if (configQuery.isLoading) return <LoadingScreen />

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {!configQuery.data ? (
        <View style={styles.card}>
          <Text style={styles.title}>Chưa kích hoạt Web Widget</Text>
          <TouchableOpacity
            style={styles.btn}
            onPress={() => createMutation.mutate()}
          >
            <Text style={styles.btnText}>Sinh mã nhúng Widget</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <Text style={styles.title}>Cấu hình Web Widget</Text>
              <StatusChip label={configQuery.data.publicKey} tone="info" small />
            </View>
            <TextInput
              style={styles.input}
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="Tên hiển thị trên khung chat"
              placeholderTextColor={COLORS.textLight}
            />
            <TextInput
              style={styles.input}
              value={greeting}
              onChangeText={setGreeting}
              placeholder="Lời chào mặc định"
              placeholderTextColor={COLORS.textLight}
            />
            <TextInput
              style={styles.input}
              value={primaryColor}
              onChangeText={setPrimaryColor}
              placeholder="#0F2942"
              placeholderTextColor={COLORS.textLight}
            />
            <TextInput
              style={styles.input}
              value={domains}
              onChangeText={setDomains}
              placeholder="Tên miền cho phép (cách nhau dấu phẩy)"
              placeholderTextColor={COLORS.textLight}
            />
            <View style={styles.rowBetween}>
              <Text style={styles.label}>Đang kích hoạt</Text>
              <Switch
                value={isActive}
                onValueChange={setIsActive}
                trackColor={{ true: COLORS.primary }}
              />
            </View>
            <TouchableOpacity style={styles.btn} onPress={() => saveMutation.mutate()}>
              <Text style={styles.btnText}>Lưu cấu hình Widget</Text>
            </TouchableOpacity>

            {snippetQuery.data ? (
              <TouchableOpacity
                style={styles.copyBtn}
                onPress={async () => {
                  await Clipboard.setStringAsync(snippetQuery.data!.snippet)
                  Alert.alert('Đã sao chép', 'Đã copy đoạn mã nhúng HTML vào clipboard.')
                }}
              >
                <Copy size={15} color={COLORS.primary} />
                <Text style={styles.copyText}>Sao chép mã nhúng HTML</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          <View style={styles.card}>
            <Text style={styles.title}>Thử nghiệm Chatbot AI (Sandbox)</Text>
            {history.map((turn, idx) => (
              <View
                key={idx}
                style={[
                  styles.bubble,
                  turn.role === 'user' ? styles.userBubble : styles.botBubble,
                ]}
              >
                <Text style={styles.bubbleText}>
                  {turn.role === 'user' ? 'Bạn: ' : 'AI: '}
                  {turn.content}
                </Text>
              </View>
            ))}
            <View style={styles.chatRow}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={testInput}
                onChangeText={setTestInput}
                placeholder="Hỏi thử chatbot..."
                placeholderTextColor={COLORS.textLight}
              />
              <TouchableOpacity
                style={styles.sendBtn}
                disabled={testChatMutation.isPending || !testInput.trim()}
                onPress={() => testChatMutation.mutate(testInput.trim())}
              >
                <Send size={16} color={COLORS.white} />
              </TouchableOpacity>
            </View>
          </View>
        </>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 14, gap: 14 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  label: { fontSize: 13, fontWeight: '600', color: COLORS.text },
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
  btn: {
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 40,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
  },
  copyText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  bubble: { borderRadius: 10, padding: 10 },
  userBubble: { backgroundColor: COLORS.accentSoft },
  botBubble: { backgroundColor: COLORS.surfaceMuted },
  bubbleText: { fontSize: 13, color: COLORS.text, lineHeight: 19 },
  chatRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
