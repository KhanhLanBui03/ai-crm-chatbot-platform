import { router } from 'expo-router'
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

type Buoc = 'EMAIL' | 'OTP' | 'RESET'

export default function ForgotPasswordScreen() {
  const [buoc, setBuoc] = useState<Buoc>('EMAIL')
  const [email, setEmail] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [resetToken, setResetToken] = useState<string | undefined>(undefined)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  async function handleSendOtp() {
    const trimmed = email.trim()
    if (!trimmed) {
      setErrorMsg('Vui lòng nhập email.')
      return
    }
    setErrorMsg(null)
    setLoading(true)
    try {
      await authApi.guiOtp({ email: trimmed, purpose: 'FORGOT_PASSWORD' })
      setBuoc('OTP')
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError
          ? err.message
          : 'Không gửi được mã OTP. Vui lòng thử lại.',
      )
    } finally {
      setLoading(false)
    }
  }

  async function handleVerifyOtp() {
    if (!otpCode.trim()) {
      setErrorMsg('Vui lòng nhập mã OTP 6 chữ số.')
      return
    }
    setErrorMsg(null)
    setLoading(true)
    try {
      const res = await authApi.xacThucOtp({
        email: email.trim(),
        otpCode: otpCode.trim(),
        purpose: 'FORGOT_PASSWORD',
      })
      if (!res.valid) {
        setErrorMsg('Mã OTP không hợp lệ hoặc đã hết hạn.')
        return
      }
      setResetToken(res.resetToken)
      setBuoc('RESET')
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Xác thực OTP lỗi.')
    } finally {
      setLoading(false)
    }
  }

  async function handleResetPassword() {
    if (newPassword.length < 8) {
      setErrorMsg('Mật khẩu mới cần tối thiểu 8 ký tự.')
      return
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Mật khẩu xác nhận không khớp.')
      return
    }
    setErrorMsg(null)
    setLoading(true)
    try {
      await authApi.datLaiMatKhau({
        email: email.trim(),
        otpCode: otpCode.trim(),
        token: resetToken,
        newPassword,
      })
      Alert.alert(
        'Đổi mật khẩu thành công',
        'Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ.',
        [{ text: 'Về đăng nhập', onPress: () => router.replace('/(auth)/login') }],
      )
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Không đặt lại được mật khẩu.',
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
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.title}>
            {buoc === 'EMAIL'
              ? 'Nhập email tài khoản'
              : buoc === 'OTP'
                ? 'Nhập mã xác nhận OTP'
                : 'Tạo mật khẩu mới'}
          </Text>
          <Text style={styles.subtitle}>
            {buoc === 'EMAIL'
              ? 'Hệ thống sẽ gửi mã OTP 6 chữ số đến email của bạn.'
              : buoc === 'OTP'
                ? `Mã đã được gửi tới ${email.trim()}.`
                : 'Nhập mật khẩu mới tối thiểu 8 ký tự.'}
          </Text>

          {errorMsg ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          {buoc === 'EMAIL' ? (
            <>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="nhanvien@congty.vn"
                placeholderTextColor={COLORS.textLight}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <TouchableOpacity
                style={styles.btn}
                disabled={loading}
                onPress={() => void handleSendOtp()}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.btnText}>Gửi mã OTP</Text>
                )}
              </TouchableOpacity>
            </>
          ) : null}

          {buoc === 'OTP' ? (
            <>
              <TextInput
                style={styles.input}
                value={otpCode}
                onChangeText={setOtpCode}
                placeholder="Nhập mã OTP"
                placeholderTextColor={COLORS.textLight}
                keyboardType="number-pad"
              />
              <TouchableOpacity
                style={styles.btn}
                disabled={loading}
                onPress={() => void handleVerifyOtp()}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.btnText}>Xác thực OTP</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => void handleSendOtp()}>
                <Text style={styles.linkText}>Gửi lại mã OTP</Text>
              </TouchableOpacity>
            </>
          ) : null}

          {buoc === 'RESET' ? (
            <>
              <TextInput
                style={styles.input}
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="Mật khẩu mới"
                placeholderTextColor={COLORS.textLight}
                secureTextEntry
              />
              <TextInput
                style={styles.input}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Nhập lại mật khẩu mới"
                placeholderTextColor={COLORS.textLight}
                secureTextEntry
              />
              <TouchableOpacity
                style={styles.btn}
                disabled={loading}
                onPress={() => void handleResetPassword()}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.btnText}>Đặt lại mật khẩu</Text>
                )}
              </TouchableOpacity>
            </>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: COLORS.background },
  container: { flexGrow: 1, padding: 20, justifyContent: 'center' },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 14,
  },
  title: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.textMuted, lineHeight: 19 },
  errorBox: {
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 10,
    padding: 12,
  },
  errorText: { color: COLORS.danger, fontSize: 13 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 15,
    color: COLORS.text,
  },
  btn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { color: COLORS.white, fontSize: 15, fontWeight: '700' },
  linkText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
})
