/**
 * Bảng màu & token thiết kế cho mobile-app, đồng nhất với tông Navy thương hiệu của web-dashboard.
 */
export const COLORS = {
  primary: '#0F2942',
  primaryLight: '#1E3A5F',
  accent: '#2563EB',
  accentSoft: '#EFF6FF',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  border: '#E2E8F0',
  text: '#0F172A',
  textMuted: '#64748B',
  textLight: '#94A3B8',
  success: '#16A34A',
  successSoft: '#DCFCE7',
  warning: '#D97706',
  warningSoft: '#FEF3C7',
  danger: '#DC2626',
  dangerSoft: '#FEE2E2',
  info: '#0284C7',
  infoSoft: '#E0F2FE',
  white: '#FFFFFF',
} as const

export type SacThai = 'info' | 'success' | 'warning' | 'destructive' | 'neutral'

export const CHIP_COLORS: Record<SacThai, { bg: string; fg: string }> = {
  info: { bg: COLORS.infoSoft, fg: COLORS.info },
  success: { bg: COLORS.successSoft, fg: COLORS.success },
  warning: { bg: COLORS.warningSoft, fg: COLORS.warning },
  destructive: { bg: COLORS.dangerSoft, fg: COLORS.danger },
  neutral: { bg: COLORS.surfaceMuted, fg: COLORS.textMuted },
}
