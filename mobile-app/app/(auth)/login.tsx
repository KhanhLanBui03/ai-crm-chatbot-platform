import { Link } from 'expo-router'
import { Lock, Mail, Server, ShieldCheck, Sparkles } from 'lucide-react-native'
import React, { useEffect, useState } from 'react'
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
import { SafeAreaView } from 'react-native-safe-area-context'

import { ApiError } from '@/src/types/api'
import { useAuth } from '@/src/auth/AuthContext'
import {
  getApiBaseUrl,
  getDefaultApiBaseUrl,
  setCustomApiBaseUrl,
} from '@/src/auth/tokenStorage'
import { COLORS } from '@/src/constants/theme'

export default function LoginScreen() {
  const { dangNhap, xacThuc2fa } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mfaToken, setMfaToken] = useState<string | null>(null)
  const [totpCode, setTotpCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const [showServerConfig, setShowServerConfig] = useState(false)
  const [serverUrl, setServerUrl] = useState('')
  const [currentUrl, setCurrentUrl] = useState('')

  useEffect(() => {
    void getApiBaseUrl().then((url) => {
      setServerUrl(url)
      setCurrentUrl(url)
    })
  }, [])

  async function handleLogin() {
    const trimmedEmail = email.trim()
    if (!trimmedEmail || !password) {
      setErrorMsg('Vui lòng nhập đầy đủ email và mật khẩu.')
      return
    }
    setErrorMsg(null)
    setSubmitting(true)
    try {
      const kq = await dangNhap(trimmedEmail, password)
      if (kq.mfaRequired && kq.mfaToken) {
        setMfaToken(kq.mfaToken)
        setTotpCode('')
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message)
      } else if (err instanceof Error) {
        setErrorMsg(err.message)
      } else {
        setErrorMsg('Đăng nhập thất bại. Vui lòng thử lại.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function handleVerify2fa() {
    if (!mfaToken || totpCode.length !== 6) {
      setErrorMsg('Vui lòng nhập đủ 6 chữ số từ ứng dụng Authenticator.')
      return
    }
    setErrorMsg(null)
    setSubmitting(true)
    try {
      await xacThuc2fa(mfaToken, totpCode)
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message)
      } else if (err instanceof Error) {
        setErrorMsg(err.message)
      } else {
        setErrorMsg('Xác thực 2FA thất bại. Vui lòng thử lại.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSaveServerUrl() {
    await setCustomApiBaseUrl(serverUrl)
    const saved = await getApiBaseUrl()
    setCurrentUrl(saved)
    setServerUrl(saved)
    setShowServerConfig(false)
    Alert.alert('Đã lưu máy chủ API', `Địa chỉ hiện tại: ${saved}`)
  }

  async function handleResetServerUrl() {
    const def = getDefaultApiBaseUrl()
    await setCustomApiBaseUrl(null)
    setCurrentUrl(def)
    setServerUrl(def)
    Alert.alert('Đã khôi phục mặc định', def)
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brandBox}>
            <View style={styles.logoBadge}>
              <Sparkles size={28} color={COLORS.white} />
            </View>
            <Text style={styles.brandTitle}>AI CRM Platform</Text>
            <Text style={styles.brandSubtitle}>
              Đăng nhập tài khoản doanh nghiệp để tiếp nhận hội thoại và chăm sóc
              khách hàng
            </Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {mfaToken ? 'Xác thực 2 lớp (2FA)' : 'Đăng nhập'}
            </Text>

            {errorMsg ? (
              <View style={styles.errorBanner}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            {mfaToken ? (
              <>
                <Text style={styles.serverHint}>
                  Mở Google Authenticator / Microsoft Authenticator và nhập mã 6 chữ số hiện tại.
                </Text>
                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Mã xác thực 6 số</Text>
                  <View style={styles.inputRow}>
                    <ShieldCheck size={18} color={COLORS.textMuted} />
                    <TextInput
                      style={styles.input}
                      value={totpCode}
                      onChangeText={(t) => setTotpCode(t.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      placeholderTextColor={COLORS.textLight}
                      keyboardType="number-pad"
                      maxLength={6}
                      editable={!submitting}
                      onSubmitEditing={() => void handleVerify2fa()}
                    />
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.primaryBtn, (submitting || totpCode.length !== 6) && styles.btnDisabled]}
                  onPress={() => void handleVerify2fa()}
                  disabled={submitting || totpCode.length !== 6}
                >
                  {submitting ? (
                    <ActivityIndicator color={COLORS.white} />
                  ) : (
                    <Text style={styles.primaryBtnText}>Xác nhận đăng nhập</Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => {
                    setMfaToken(null)
                    setTotpCode('')
                    setErrorMsg(null)
                  }}
                >
                  <Text style={styles.secondaryBtnText}>Quay lại nhập mật khẩu</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email</Text>
              <View style={styles.inputRow}>
                <Mail size={18} color={COLORS.textMuted} />
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="nhanvien@congty.vn"
                  placeholderTextColor={COLORS.textLight}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  autoComplete="email"
                  editable={!submitting}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Mật khẩu</Text>
              <View style={styles.inputRow}>
                <Lock size={18} color={COLORS.textMuted} />
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor={COLORS.textLight}
                  secureTextEntry
                  autoComplete="password"
                  editable={!submitting}
                  onSubmitEditing={() => void handleLogin()}
                />
              </View>
            </View>

            <View style={styles.forgotRow}>
              <Link href="/(auth)/register" asChild>
                <TouchableOpacity>
                  <Text style={styles.forgotText}>Đăng ký doanh nghiệp</Text>
                </TouchableOpacity>
              </Link>
              <Link href="/(auth)/forgot-password" asChild>
                <TouchableOpacity>
                  <Text style={styles.forgotText}>Quên mật khẩu?</Text>
                </TouchableOpacity>
              </Link>
            </View>

            <TouchableOpacity
              style={[styles.primaryBtn, submitting && styles.btnDisabled]}
              onPress={() => void handleLogin()}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color={COLORS.white} />
              ) : (
                <Text style={styles.primaryBtnText}>Đăng nhập</Text>
              )}
            </TouchableOpacity>
              </>
            )}
          </View>

          <View style={styles.serverCard}>
            <TouchableOpacity
              style={styles.serverToggle}
              onPress={() => setShowServerConfig((v) => !v)}
            >
              <Server size={16} color={COLORS.textMuted} />
              <Text style={styles.serverToggleText} numberOfLines={1}>
                Máy chủ API: {currentUrl || '...'}
              </Text>
            </TouchableOpacity>

            {showServerConfig ? (
              <View style={styles.serverEditor}>
                <Text style={styles.serverHint}>
                  Khi chạy trên điện thoại thật cùng Wi-Fi, nhập IP LAN máy chạy
                  Gateway (ví dụ http://192.168.1.50:8080).
                </Text>
                <TextInput
                  style={styles.serverInput}
                  value={serverUrl}
                  onChangeText={setServerUrl}
                  placeholder="http://192.168.1.50:8080"
                  placeholderTextColor={COLORS.textLight}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <View style={styles.serverActions}>
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => void handleResetServerUrl()}
                  >
                    <Text style={styles.secondaryBtnText}>Mặc định</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.saveUrlBtn}
                    onPress={() => void handleSaveServerUrl()}
                  >
                    <Text style={styles.saveUrlBtnText}>Lưu địa chỉ</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.background },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
    gap: 20,
  },
  brandBox: { alignItems: 'center', gap: 10 },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.primary,
  },
  brandSubtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 320,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    gap: 14,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  errorBanner: {
    backgroundColor: COLORS.dangerSoft,
    borderRadius: 10,
    padding: 12,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '500',
  },
  fieldGroup: { gap: 6 },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    backgroundColor: COLORS.background,
    paddingHorizontal: 12,
    height: 46,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
  },
  forgotRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  forgotText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.accent,
  },
  primaryBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  btnDisabled: { opacity: 0.65 },
  primaryBtnText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '700',
  },
  serverCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 10,
  },
  serverToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  serverToggleText: {
    flex: 1,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  serverEditor: { gap: 10 },
  serverHint: {
    fontSize: 12,
    color: COLORS.textMuted,
    lineHeight: 17,
  },
  serverInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    backgroundColor: COLORS.background,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13,
    color: COLORS.text,
  },
  serverActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  secondaryBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  saveUrlBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: COLORS.accent,
  },
  saveUrlBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.white,
  },
})
