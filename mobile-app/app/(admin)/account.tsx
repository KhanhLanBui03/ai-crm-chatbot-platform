import { useRouter } from 'expo-router'
import { ChevronRight, LogOut, Server, ShieldCheck, User } from 'lucide-react-native'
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

import { useAuth } from '@/src/auth/AuthContext'
import {
  getApiBaseUrl,
  getDefaultApiBaseUrl,
  setCustomApiBaseUrl,
} from '@/src/auth/tokenStorage'
import { StatusChip } from '@/src/components/StatusChip'
import { COLORS } from '@/src/constants/theme'

export default function AdminAccountScreen() {
  const router = useRouter()
  const { nguoiDung, dangXuat } = useAuth()
  const [serverUrl, setServerUrl] = useState('')

  useEffect(() => {
    void getApiBaseUrl().then(setServerUrl)
  }, [])

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.rowGap}>
          <User size={18} color={COLORS.primary} />
          <Text style={styles.title}>Quản trị viên Nền tảng</Text>
        </View>
        <Text style={styles.bold}>{nguoiDung?.fullName}</Text>
        <Text style={styles.muted}>{nguoiDung?.email}</Text>
        <StatusChip label={nguoiDung?.roleCode ?? 'PLATFORM_ADMIN'} tone="info" small />
      </View>

      <TouchableOpacity
        style={styles.card}
        onPress={() => router.push('/settings/security')}
      >
        <View style={styles.rowBetween}>
          <View style={styles.rowGap}>
            <ShieldCheck size={18} color={COLORS.success} />
            <Text style={styles.title}>Bảo mật 2 lớp (Google Authenticator)</Text>
          </View>
          <ChevronRight size={16} color={COLORS.textMuted} />
        </View>
      </TouchableOpacity>

      <View style={styles.card}>
        <View style={styles.rowGap}>
          <Server size={18} color={COLORS.primary} />
          <Text style={styles.title}>Địa chỉ máy chủ Gateway</Text>
        </View>
        <TextInput
          style={styles.input}
          value={serverUrl}
          onChangeText={setServerUrl}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <View style={styles.btnRow}>
          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={async () => {
              await setCustomApiBaseUrl(null)
              const def = getDefaultApiBaseUrl()
              setServerUrl(def)
              Alert.alert('Đã khôi phục mặc định', def)
            }}
          >
            <Text style={styles.secondaryText}>Mặc định</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={async () => {
              await setCustomApiBaseUrl(serverUrl)
              const saved = await getApiBaseUrl()
              setServerUrl(saved)
              Alert.alert('Đã lưu máy chủ', saved)
            }}
          >
            <Text style={styles.primaryText}>Lưu địa chỉ</Text>
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity
        style={styles.logoutBtn}
        onPress={() =>
          Alert.alert('Đăng xuất', 'Bạn muốn đăng xuất?', [
            { text: 'Huỷ', style: 'cancel' },
            { text: 'Đăng xuất', style: 'destructive', onPress: () => void dangXuat() },
          ])
        }
      >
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
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  bold: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  muted: { fontSize: 13, color: COLORS.textMuted },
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
  secondaryText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  primaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: COLORS.primary,
  },
  primaryText: { fontSize: 12, fontWeight: '600', color: COLORS.white },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 14,
    padding: 14,
  },
  logoutText: { fontSize: 15, fontWeight: '700', color: COLORS.danger },
})
