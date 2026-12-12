import { router } from 'expo-router'
import React, { useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'

import * as authApi from '@/src/api/auth'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'

export default function RegisterScreen() {
  const [step, setStep] = useState<'FORM' | 'OTP'>('FORM')
  const [companyName, setCompanyName] = useState('')
  const [industry, setIndustry] = useState('')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(true)
  const [otpCode, setOtpCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  async function handleSendOtp() {
    if (!companyName.trim() || !fullName.trim() || !email.trim() || password.length < 8) {
      setErrorMsg('Vui lòng nhập tên công ty, họ tên, email và mật khẩu (>= 8 ký tự).')
      return
    }
    if (!acceptedTerms) {
      setErrorMsg('Bạn cần đồng ý điều khoản sử dụng để tiếp tục.')
      return
    }
    setErrorMsg(null)
    setLoading(true)
    try {
      await authApi.guiOtp({
        email: email.trim(),
        companyName: companyName.trim(),
        purpose: 'REGISTER',
      })
      setStep('OTP')
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Không gửi được OTP đăng ký.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSubmitRegister() {
    if (!otpCode.trim()) {
      setErrorMsg('Vui lòng nhập mã OTP 6 chữ số đã gửi về email.')
      return
    }
    setErrorMsg(null)
    setLoading(true)
    try {
      const res = await authApi.dangKy({
        companyName: companyName.trim(),
        industry: industry.trim() || null,
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        timezone: 'Asia/Ho_Chi_Minh',
        acceptedTerms,
        otpCode: otpCode.trim(),
      })
      if (res.verificationRequired) {
        Alert.alert(
          'Đăng ký thành công',
          `Đã tạo doanh nghiệp ${res.slug}. Vui lòng xác thực email trước khi đăng nhập.`,
          [
            {
              text: 'Xác thực ngay',
              onPress: () => router.replace('/(auth)/verify-email'),
            },
          ],
        )
      } else {
        Alert.alert(
          'Đăng ký thành công',
          `Đã tạo không gian doanh nghiệp (${res.slug}). Bạn có thể đăng nhập ngay bây giờ.`,
          [{ text: 'Về đăng nhập', onPress: () => router.replace('/(auth)/login') }],
        )
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Đăng ký thất bại.')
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
          <Text style={styles.title}>
            {step === 'FORM' ? 'Tạo doanh nghiệp mới' : 'Xác nhận mã OTP đăng ký'}
          </Text>
          <Text style={styles.subtitle}>
            {step === 'FORM'
              ? 'Tạo tài khoản quản trị viên và không gian làm việc riêng cho doanh nghiệp.'
              : `Nhập mã OTP 6 chữ số vừa gửi tới ${email.trim()}.`}
          </Text>

          {errorMsg ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMsg}</Text>
            </View>
          ) : null}

          {step === 'FORM' ? (
            <>
              <TextInput
                style={styles.input}
                value={companyName}
                onChangeText={setCompanyName}
                placeholder="Tên doanh nghiệp *"
                placeholderTextColor={COLORS.textLight}
              />
              <TextInput
                style={styles.input}
                value={industry}
                onChangeText={setIndustry}
                placeholder="Ngành nghề (vd: Thương mại điện tử)"
                placeholderTextColor={COLORS.textLight}
              />
              <TextInput
                style={styles.input}
                value={fullName}
                onChangeText={setFullName}
                placeholder="Họ và tên quản trị viên *"
                placeholderTextColor={COLORS.textLight}
              />
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="Email công việc *"
                placeholderTextColor={COLORS.textLight}
                autoCapitalize="none"
                keyboardType="email-address"
              />
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="Mật khẩu (>= 8 ký tự) *"
                placeholderTextColor={COLORS.textLight}
                secureTextEntry
              />
              <View style={styles.termsRow}>
                <Switch
                  value={acceptedTerms}
                  onValueChange={setAcceptedTerms}
                  trackColor={{ true: COLORS.primary }}
                />
                <Text style={styles.termsText}>
                  Tôi đồng ý với điều khoản dịch vụ & bảo mật dữ liệu
                </Text>
              </View>
              <TouchableOpacity
                style={styles.btn}
                disabled={loading}
                onPress={() => void handleSendOtp()}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.btnText}>Tiếp tục & gửi OTP</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => router.push('/(auth)/verify-email')}>
                <Text style={styles.linkText}>Đã đăng ký? Xác thực email bằng token →</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TextInput
                style={styles.input}
                value={otpCode}
                onChangeText={setOtpCode}
                placeholder="Nhập mã OTP 6 chữ số"
                placeholderTextColor={COLORS.textLight}
                keyboardType="number-pad"
              />
              <TouchableOpacity
                style={styles.btn}
                disabled={loading}
                onPress={() => void handleSubmitRegister()}
              >
                {loading ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.btnText}>Hoàn tất đăng ký</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setStep('FORM')}>
                <Text style={styles.linkText}>Quay lại sửa thông tin</Text>
              </TouchableOpacity>
            </>
          )}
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
    gap: 12,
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
    fontSize: 14,
    color: COLORS.text,
  },
  termsRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  termsText: { flex: 1, fontSize: 12, color: COLORS.textMuted },
  btn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  btnText: { color: COLORS.white, fontSize: 15, fontWeight: '700' },
  linkText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
})
