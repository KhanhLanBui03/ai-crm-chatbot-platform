import { Link, Stack } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'

import { COLORS } from '@/src/constants/theme'

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Không tìm thấy' }} />
      <View style={styles.container}>
        <Text style={styles.title}>Màn hình này không tồn tại.</Text>
        <Link href="/(tabs)" style={styles.link}>
          <Text style={styles.linkText}>Quay lại trang chủ</Text>
        </Link>
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: COLORS.background,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  link: {
    marginTop: 14,
    paddingVertical: 10,
  },
  linkText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.accent,
  },
})
