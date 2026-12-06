import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as Clipboard from 'expo-clipboard'
import { ShieldCheck, Smartphone } from 'lucide-react-native'
import React, { useState } from 'react'
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'

import {
  batDauCaiDat2fa,
  kichHoat2fa,
  layTrangThai2fa,
  tat2fa,
  type ThietLap2fa,
} from '@/src/api/auth'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { StatusChip } from '@/src/components/StatusChip'
import { COLORS } from '@/src/constants/theme'
import { ApiError } from '@/src/types/api'

export default function SecurityScreen() {
  const queryClient = useQueryClient()
  const [setupData, setSetupData] = useState<ThietLap2fa | null>(null)
  const [enableCode, setEnableCode] = useState('')
  const [disableCode, setDisableCode] = useState('')

  const statusQuery = useQuery({
    queryKey: ['auth', '2fa-status'],
    queryFn: layTrangThai2fa,
  })

  const setupMutation = useMutation({
    mutationFn: batDauCaiDat2fa,
    onSuccess: (data) => {
      setSetupData(data)
      setEnableCode('')
    },
    onError: (err) => {
      Alert.alert('Lỗi', err instanceof ApiError ? err.message : 'Không tạo được mã QR 2FA.')
    },
  })

  const enableMutation = useMutation({
    mutationFn: kichHoat2fa,
    onSuccess: () => {
      setSetupData(null)
      setEnableCode('')
      void queryClient.invalidateQueries({ queryKey: ['auth', '2fa-status'] })
      Alert.alert('Thành công', 'Đã bật xác thực 2 lớp (Google Authenticator).')
    },
    onError: (err) => {
      Alert.alert('Chưa kích hoạt được', err instanceof ApiError ? err.message : 'Mã 6 số không đúng.')
    },
  })

  const disableMutation = useMutation({
    mutationFn: tat2fa,
    onSuccess: () => {
      setDisableCode('')
      void queryClient.invalidateQueries({ queryKey: ['auth', '2fa-status'] })
      Alert.alert('Đã tắt', 'Đã tắt xác thực 2 lớp.')
    },
    onError: (err) => {
      Alert.alert('Chưa tắt được', err instanceof ApiError ? err.message : 'Mã 6 số không đúng.')
    },
  })

  if (statusQuery.isLoading) return <LoadingScreen />

  const enabled = statusQuery.data?.enabled ?? false

  const copySecret = async () => {
    if (!setupData?.secret) return
    await Clipboard.setStringAsync(setupData.secret)
    Alert.alert('Đã sao chép', 'Đã chép khoá bí mật TOTP.')
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={styles.rowGap}>
            <ShieldCheck size={20} color={enabled ? COLORS.success : COLORS.primary} />
            <Text style={styles.title}>Xác thực 2 lớp (Authenticator)</Text>
          </View>
          <StatusChip
            label={enabled ? 'Đang bật' : 'Chưa bật'}
            tone={enabled ? 'success' : 'neutral'}
            small
          />
        </View>
        <Text style={styles.muted}>
          Khi bật, mỗi lần đăng nhập bằng mật khẩu sẽ cần nhập thêm mã 6 chữ số từ ứng dụng Google
          Authenticator hoặc Microsoft Authenticator.
        </Text>
      </View>

      {enabled ? (
        <View style={styles.card}>
          <Text style={styles.title}>Tắt xác thực 2 lớp</Text>
          <Text style={styles.muted}>
            Nhập mã 6 số hiện tại trên ứng dụng Authenticator để xác nhận tắt.
          </Text>
          <TextInput
            style={styles.codeInput}
            value={disableCode}
            onChangeText={(t) => setDisableCode(t.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            placeholderTextColor={COLORS.textLight}
            keyboardType="number-pad"
            maxLength={6}
          />
          <TouchableOpacity
            style={[styles.dangerBtn, (disableMutation.isPending || disableCode.length !== 6) && styles.btnDisabled]}
            disabled={disableMutation.isPending || disableCode.length !== 6}
            onPress={() => disableMutation.mutate(disableCode)}
          >
            <Text style={styles.btnText}>
              {disableMutation.isPending ? 'Đang tắt...' : 'Xác nhận tắt 2FA'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : !setupData ? (
        <View style={styles.card}>
          <View style={styles.rowGap}>
            <Smartphone size={18} color={COLORS.primary} />
            <Text style={styles.title}>Thiết lập nhanh</Text>
          </View>
          <Text style={styles.muted}>
            1. Cài app Google Authenticator trên điện thoại.{'\n'}
            2. Bấm nút bên dưới để lấy mã QR (hoặc khoá nhập tay).{'\n'}
            3. Nhập 6 số trên app để hoàn tất.
          </Text>
          <TouchableOpacity
            style={[styles.primaryBtn, setupMutation.isPending && styles.btnDisabled]}
            disabled={setupMutation.isPending}
            onPress={() => setupMutation.mutate()}
          >
            <Text style={styles.btnText}>
              {setupMutation.isPending ? 'Đang tạo mã QR...' : 'Bật xác thực 2 lớp'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.title}>Bước 1: Quét mã QR</Text>
          <View style={styles.qrBox}>
            <Image source={{ uri: setupData.qrDataUrl }} style={styles.qrImage} resizeMode="contain" />
          </View>
          <TouchableOpacity style={styles.secretBox} onPress={() => void copySecret()}>
            <Text style={styles.secretLabel}>Khoá nhập tay (chạm để sao chép)</Text>
            <Text style={styles.secretValue}>{setupData.secret}</Text>
          </TouchableOpacity>

          <Text style={styles.title}>Bước 2: Nhập mã 6 số</Text>
          <TextInput
            style={styles.codeInput}
            value={enableCode}
            onChangeText={(t) => setEnableCode(t.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            placeholderTextColor={COLORS.textLight}
            keyboardType="number-pad"
            maxLength={6}
          />
          <TouchableOpacity
            style={[styles.primaryBtn, (enableMutation.isPending || enableCode.length !== 6) && styles.btnDisabled]}
            disabled={enableMutation.isPending || enableCode.length !== 6}
            onPress={() => enableMutation.mutate(enableCode)}
          >
            <Text style={styles.btnText}>
              {enableMutation.isPending ? 'Đang kích hoạt...' : 'Xác nhận bật 2FA'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.cancelBtn} onPress={() => setSetupData(null)}>
            <Text style={styles.cancelBtnText}>Huỷ</Text>
          </TouchableOpacity>
        </View>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 14, gap: 12 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    gap: 10,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  muted: { fontSize: 13, color: COLORS.textMuted, lineHeight: 19 },
  qrBox: {
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
  },
  qrImage: { width: 200, height: 200 },
  secretBox: {
    backgroundColor: COLORS.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    gap: 2,
  },
  secretLabel: { fontSize: 11, color: COLORS.textMuted },
  secretValue: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  codeInput: {
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 8,
    color: COLORS.text,
  },
  primaryBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: { opacity: 0.55 },
  btnText: { color: COLORS.white, fontSize: 14, fontWeight: '700' },
  cancelBtn: {
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { color: COLORS.text, fontSize: 13, fontWeight: '600' },
})
