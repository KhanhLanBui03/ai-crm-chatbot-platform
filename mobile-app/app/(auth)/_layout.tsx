import { Stack } from 'expo-router'
import { COLORS } from '@/src/constants/theme'

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: COLORS.background },
      }}
    >
      <Stack.Screen name="login" />
      <Stack.Screen
        name="forgot-password"
        options={{
          headerShown: true,
          title: 'Quên mật khẩu',
          headerTintColor: COLORS.primary,
          headerStyle: { backgroundColor: COLORS.surface },
        }}
      />
      <Stack.Screen
        name="register"
        options={{
          headerShown: true,
          title: 'Đăng ký doanh nghiệp',
          headerTintColor: COLORS.primary,
          headerStyle: { backgroundColor: COLORS.surface },
        }}
      />
      <Stack.Screen
        name="verify-email"
        options={{
          headerShown: true,
          title: 'Xác thực email',
          headerTintColor: COLORS.primary,
          headerStyle: { backgroundColor: COLORS.surface },
        }}
      />
    </Stack>
  )
}
