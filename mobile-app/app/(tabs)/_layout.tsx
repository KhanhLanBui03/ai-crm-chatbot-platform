import { useQuery } from '@tanstack/react-query'
import { Tabs } from 'expo-router'
import {
  Briefcase,
  LayoutDashboard,
  MessageSquare,
  MoreHorizontal,
  Users,
} from 'lucide-react-native'
import React from 'react'

import { laySoHoiThoaiCho } from '@/src/api/conversations'
import { laySoViecCanLam } from '@/src/api/sales'
import { COLORS } from '@/src/constants/theme'

export default function TabLayout() {
  const { data: waitingData } = useQuery({
    queryKey: ['conversations', 'waiting-count'],
    queryFn: laySoHoiThoaiCho,
    refetchInterval: 15_000,
  })

  const { data: todoData } = useQuery({
    queryKey: ['activities', 'todo-count'],
    queryFn: laySoViecCanLam,
    refetchInterval: 30_000,
  })

  const waitingCount = waitingData?.waiting ?? 0
  const todoCount = (todoData?.overdue ?? 0) + (todoData?.today ?? 0)

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
        },
        headerStyle: {
          backgroundColor: COLORS.surface,
        },
        headerTintColor: COLORS.primary,
        headerTitleStyle: {
          fontWeight: '700',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Tổng quan',
          tabBarIcon: ({ color, size }) => (
            <LayoutDashboard size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="inbox"
        options={{
          title: 'Hộp thư',
          tabBarBadge: waitingCount > 0 ? waitingCount : undefined,
          tabBarIcon: ({ color, size }) => (
            <MessageSquare size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="contacts"
        options={{
          title: 'Khách hàng',
          tabBarIcon: ({ color, size }) => <Users size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="sales"
        options={{
          title: 'Bán hàng',
          tabBarBadge: todoCount > 0 ? todoCount : undefined,
          tabBarIcon: ({ color, size }) => (
            <Briefcase size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'Thêm',
          tabBarIcon: ({ color, size }) => (
            <MoreHorizontal size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  )
}
