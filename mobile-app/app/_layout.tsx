import {
  QueryClient,
  QueryClientProvider,
  focusManager,
} from '@tanstack/react-query'
import { Stack, useRouter, useSegments } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import React, { useEffect } from 'react'
import { AppState, type AppStateStatus, Platform } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'

import { AuthProvider, useAuth } from '@/src/auth/AuthContext'
import { LoadingScreen } from '@/src/components/LoadingScreen'
import { COLORS } from '@/src/constants/theme'

export { ErrorBoundary } from 'expo-router'

void SplashScreen.preventAutoHideAsync()

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
})

function onAppStateChange(status: AppStateStatus) {
  if (Platform.OS !== 'web') {
    focusManager.setFocused(status === 'active')
  }
}

function RootNavigator() {
  const { nguoiDung, dangKhoiTao } = useAuth()
  const segments = useSegments()
  const router = useRouter()

  useEffect(() => {
    const sub = AppState.addEventListener('change', onAppStateChange)
    return () => sub.remove()
  }, [])

  useEffect(() => {
    if (!dangKhoiTao) {
      void SplashScreen.hideAsync()
    }
  }, [dangKhoiTao])

  useEffect(() => {
    if (dangKhoiTao) return
    const seg0 = segments[0]
    const inAuthGroup = seg0 === '(auth)'
    const inAdminGroup = seg0 === '(admin)'
    const inSecurityScreen = seg0 === 'settings' && segments[1] === 'security'
    const isAdmin =
      nguoiDung?.scope === 'PLATFORM' || nguoiDung?.roleCode === 'PLATFORM_ADMIN'

    if (!nguoiDung && !inAuthGroup) {
      router.replace('/(auth)/login')
    } else if (nguoiDung && isAdmin && !inAdminGroup && !inSecurityScreen) {
      router.replace('/(admin)/overview')
    } else if (nguoiDung && !isAdmin && (inAuthGroup || inAdminGroup)) {
      router.replace('/(tabs)')
    }
  }, [nguoiDung, dangKhoiTao, segments, router])

  if (dangKhoiTao) {
    return <LoadingScreen message="Đang khôi phục phiên đăng nhập..." />
  }

  const headerOpts = {
    headerShown: true,
    headerTintColor: COLORS.primary,
    headerStyle: { backgroundColor: COLORS.surface },
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: COLORS.background },
      }}
    >
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="(admin)" />
      <Stack.Screen
        name="conversations/[id]"
        options={{ ...headerOpts, title: 'Hội thoại' }}
      />
      <Stack.Screen
        name="contacts/[id]"
        options={{ ...headerOpts, title: 'Hồ sơ khách hàng' }}
      />
      <Stack.Screen
        name="sales/leads/[id]"
        options={{ ...headerOpts, title: 'Chi tiết Lead' }}
      />
      <Stack.Screen
        name="sales/deals/[id]"
        options={{ ...headerOpts, title: 'Chi tiết Deal' }}
      />
      <Stack.Screen
        name="analytics/index"
        options={{ ...headerOpts, title: 'Phân tích & Báo cáo' }}
      />
      <Stack.Screen
        name="knowledge/index"
        options={{ ...headerOpts, title: 'Kho tri thức' }}
      />
      <Stack.Screen
        name="knowledge/[id]"
        options={{ ...headerOpts, title: 'Chi tiết tài liệu' }}
      />
      <Stack.Screen
        name="ai/interactions"
        options={{ ...headerOpts, title: 'Giám sát lượt xử lý AI' }}
      />
      <Stack.Screen
        name="ai/safety"
        options={{ ...headerOpts, title: 'Sự kiện an toàn AI' }}
      />
      <Stack.Screen
        name="audit/index"
        options={{ ...headerOpts, title: 'Nhật ký kiểm toán' }}
      />
      <Stack.Screen
        name="audit/erasure"
        options={{ ...headerOpts, title: 'Yêu cầu xóa dữ liệu (NĐ 13)' }}
      />
      <Stack.Screen
        name="settings/tenant"
        options={{ ...headerOpts, title: 'Hồ sơ doanh nghiệp' }}
      />
      <Stack.Screen
        name="settings/users"
        options={{ ...headerOpts, title: 'Quản lý nhân sự' }}
      />
      <Stack.Screen
        name="settings/roles"
        options={{ ...headerOpts, title: 'Ma trận phân quyền' }}
      />
      <Stack.Screen
        name="settings/subscription"
        options={{ ...headerOpts, title: 'Gói dịch vụ' }}
      />
      <Stack.Screen
        name="settings/usage-daily"
        options={{ ...headerOpts, title: 'Mức sử dụng theo ngày' }}
      />
      <Stack.Screen
        name="settings/widget"
        options={{ ...headerOpts, title: 'Web Widget & Thử Chat AI' }}
      />
      <Stack.Screen
        name="settings/security"
        options={{ ...headerOpts, title: 'Bảo mật 2 lớp (2FA)' }}
      />
    </Stack>
  )
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RootNavigator />
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  )
}
