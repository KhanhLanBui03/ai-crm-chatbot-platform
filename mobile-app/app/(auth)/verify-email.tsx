import { router, useLocalSearchParams } from 'expo-router'
import React, { useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'

import * as authApi from '@/src/api/auth'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'

export default function VerifyEmailScreen() {
  const params = useLocalSearchParams<{ token?: string }>()
  const [token, setToken] = useState(params.token ?? '')
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleVerify() {
    if (!token.trim()) {
      Alert.alert('Thiếu mã xác thực', 'Vui lòng dán mã token từ email.')
      return
    }
    setLoading(true)
    try {
      await authApi.xacThucEmail({ token: token.trim() })
      Alert.alert('Xác thực thành công', 'Email đã được kích hoạt.', [
        { text: 'Đăng nhập', onPress: () => router.replace('/(auth)/login') },
      ])
    } catch (err) {
      Alert.alert(
        'Xác thực thất bại',
        err instanceof ApiError ? err.message : 'Token không hợp lệ hoặc đã hết hạn.',
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleResend() {
    if (!email.trim()) {
      Alert.alert('Thiếu email', 'Nhập email cần gửi lại thư xác thực.')
      return
    }
    setLoading(true)
    try {
      await authApi.guiLaiThuXacThuc({ email: email.trim() })
      Alert.alert('Đã gửi lại', 'Kiểm tra hộp thư đến hoặc thư rác của bạn.')
    } catch (err) {
      Alert.alert(
        'Không gửi được',
        err instanceof ApiError ? err.message : 'Vui lòng thử lại.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.title}>Xác thực địa chỉ email</Text>
          <Text style={styles.subtitle}>
            Dán token xác thực trong email kích hoạt tài khoản.
          </Text>
          <TextInput
            style={styles.input}
            value={token}
            onChangeText={setToken}
            placeholder="Token xác thực email"
            placeholderTextColor={COLORS.textLight}
            autoCapitalize="none"
          />
          <TouchableOpacity
            style={styles.btn}
            disabled={loading}
            onPress={() => void handleVerify()}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.btnText}>Xác nhận kích hoạt</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.title}>Chưa nhận được email?</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="Nhập email đã đăng ký"
            placeholderTextColor={COLORS.textLight}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <TouchableOpacity
            style={styles.secondaryBtn}
            disabled={loading}
            onPress={() => void handleResend()}
          >
            <Text style={styles.secondaryBtnText}>Gửi lại thư xác thực</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.background },
  container: { flexGrow: 1, padding: 20, gap: 16, justifyContent: 'center' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 12,
  },
  title: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.textMuted },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    color: COLORS.text,
  },
  btn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  secondaryBtn: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
})
