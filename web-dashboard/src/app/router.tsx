import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { toast } from 'sonner'

import { useAppSelector } from '@/app/store/hooks'
import { AdminShell } from '@/components/layout/AdminShell'
import { AppShell } from '@/components/layout/AppShell'
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage'
import { AdminLoginPage, LoginPage } from '@/features/auth/LoginPage'
import { RegisterPage } from '@/features/auth/RegisterPage'
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage'
import { VerifyEmailPage } from '@/features/auth/VerifyEmailPage'
import { LandingPage } from '@/features/landing/LandingPage'
import { AiInteractionsPage } from '@/features/ai-agent/AiInteractionsPage'
import { AiPerformancePage } from '@/features/ai-agent/AiPerformancePage'
import { McpServersPage } from '@/features/ai-agent/McpServersPage'
import { ToolCallLogPage } from '@/features/ai-agent/ToolCallLogPage'
import { ToolRegistryPage } from '@/features/ai-agent/ToolRegistryPage'
import { DocumentChunksPage } from '@/features/knowledge/DocumentChunksPage'
import { DocumentsPage } from '@/features/knowledge/DocumentsPage'
import { IngestionProgressPage } from '@/features/knowledge/IngestionProgressPage'
import { KnowledgeGapsPage } from '@/features/knowledge/KnowledgeGapsPage'
import { KnowledgeSearchPage } from '@/features/knowledge/KnowledgeSearchPage'
import { AuditLogPage } from '@/features/audit/AuditLogPage'
import { SafetyEventsPage } from '@/features/audit/SafetyEventsPage'
import { ErasurePreviewPage } from '@/features/audit/ErasurePreviewPage'
import { ErasureProgressPage } from '@/features/audit/ErasureProgressPage'
import { ErasureRequestsPage } from '@/features/audit/ErasureRequestsPage'
import { ConversationStatsPage } from '@/features/analytics/ConversationStatsPage'
import { FunnelPage } from '@/features/analytics/FunnelPage'
import { OverviewPage } from '@/features/analytics/OverviewPage'
import { TopicsPage } from '@/features/analytics/TopicsPage'
import { ContactDetailPage } from '@/features/contacts/ContactDetailPage'
import { ContactsPage } from '@/features/contacts/ContactsPage'
import { ActivitiesPage } from '@/features/deals/ActivitiesPage'
import { CatalogPage } from '@/features/deals/CatalogPage'
import { DealDetailPage } from '@/features/deals/DealDetailPage'
import { DealsBoardPage } from '@/features/deals/DealsBoardPage'
import { OrdersPage } from '@/features/deals/OrdersPage'
import { TicketsPage } from '@/features/deals/TicketsPage'
import { LeadDetailPage } from '@/features/leads/LeadDetailPage'
import { LeadsPage } from '@/features/leads/LeadsPage'
import { InboxPage } from '@/features/conversations/InboxPage'
import { ChannelsPage } from '@/features/settings/ChannelsPage'
import { RolesPage } from '@/features/settings/RolesPage'
import { SecurityPage } from '@/features/settings/SecurityPage'
import { SettingsIndexPage } from '@/features/settings/SettingsIndexPage'
import { SubscriptionPage } from '@/features/settings/SubscriptionPage'
import { TenantProfilePage } from '@/features/settings/TenantProfilePage'
import { UsageDailyPage } from '@/features/settings/UsageDailyPage'
import { UsagePage } from '@/features/settings/UsagePage'
import { UsersPage } from '@/features/settings/UsersPage'
import { WidgetConfigPage } from '@/features/settings/WidgetConfigPage'
import { AdminOverviewPage } from '@/features/admin/AdminOverviewPage'
import { AdminAnalyticsPage } from '@/features/admin/AdminAnalyticsPage'
import { AdminTenantsPage } from '@/features/admin/AdminTenantsPage'
import { AdminPlansPage } from '@/features/admin/AdminPlansPage'
import { AdminTransactionsPage } from '@/features/admin/AdminTransactionsPage'
import { AdminAiUsagePage } from '@/features/admin/AdminAiUsagePage'

/** Chặn route khi chưa đăng nhập, nhớ đường dẫn đích để quay lại sau khi đăng nhập xong. */
function CanDangNhap({ children }: { children: React.ReactNode }) {
  const daDangNhap = useAppSelector((s) => Boolean(s.auth.accessToken))
  const viTri = useLocation()

  if (!daDangNhap) {
    const dichDangNhap = viTri.pathname.startsWith('/admin') ? '/admin/dang-nhap' : '/dang-nhap'
    return <Navigate to={dichDangNhap} replace state={{ tu: viTri.pathname }} />
  }
  return <>{children}</>
}

/**
 * Chặn route `/admin/**` nếu không phải PLATFORM_ADMIN.
 * Kiểm tra `roleCode` hoặc `scope` — cả hai đều đáng tin vì đến từ JWT do server ký.
 */
function CanVaoAdmin({ children }: { children: React.ReactNode }) {
  const nguoiDung = useAppSelector((s) => s.auth.nguoiDung)

  const laAdmin =
    nguoiDung?.roleCode === 'PLATFORM_ADMIN' || nguoiDung?.scope === 'PLATFORM'

  if (!laAdmin) {
    toast.error('Bạn không có quyền truy cập Cổng Quản trị Nền tảng')
    return <Navigate to="/hop-thu" replace />
  }
  return <>{children}</>
}

/**
 * Chặn tài khoản PLATFORM_ADMIN vào Cổng Doanh nghiệp.
 * Tài khoản Quản trị Nền tảng chỉ được phép hoạt động trong phạm vi Cổng Quản trị `/admin/**`.
 */
function CanVaoTenant({ children }: { children: React.ReactNode }) {
  const nguoiDung = useAppSelector((s) => s.auth.nguoiDung)
  const laAdmin =
    nguoiDung?.roleCode === 'PLATFORM_ADMIN' || nguoiDung?.scope === 'PLATFORM'

  if (laAdmin) {
    return <Navigate to="/admin/tong-quan" replace />
  }
  return <>{children}</>
}

export function Router() {
  return (
    <Routes>
      {/* Trang chủ Landing Page giới thiệu sản phẩm */}
      <Route path="/" element={<LandingPage />} />

      {/* C2 — vòng đời tài khoản, nằm NGOÀI `AppShell` vì chưa có phiên đăng nhập */}
      <Route path="/dang-nhap" element={<LoginPage />} />
      <Route path="/admin/dang-nhap" element={<AdminLoginPage />} />
      <Route path="/dang-ky" element={<RegisterPage />} />
      <Route path="/xac-thuc-thu" element={<VerifyEmailPage />} />
      <Route path="/quen-mat-khau" element={<ForgotPasswordPage />} />
      <Route path="/dat-lai-mat-khau" element={<ResetPasswordPage />} />

      {/* ── Cổng Quản trị Nền tảng (Platform Admin Portal) ─────────────────── */}
      <Route
        element={
          <CanDangNhap>
            <CanVaoAdmin>
              <AdminShell />
            </CanVaoAdmin>
          </CanDangNhap>
        }
      >
        <Route path="/admin" element={<Navigate to="/admin/tong-quan" replace />} />
        <Route path="/admin/tong-quan" element={<AdminOverviewPage />} />
        <Route path="/admin/phan-tich" element={<AdminAnalyticsPage />} />
        <Route path="/admin/doanh-nghiep" element={<AdminTenantsPage />} />
        <Route path="/admin/goi-dich-vu" element={<AdminPlansPage />} />
        <Route path="/admin/giao-dich" element={<AdminTransactionsPage />} />
        <Route path="/admin/tai-nguyen-ai" element={<AdminAiUsagePage />} />
        <Route path="/admin/bao-mat" element={<SecurityPage />} />
      </Route>

      {/* ── Cổng Doanh nghiệp (Tenant Portal) ─────────────────────────────── */}
      <Route
        element={
          <CanDangNhap>
            <CanVaoTenant>
              <AppShell />
            </CanVaoTenant>
          </CanDangNhap>
        }
      >
        <Route path="/hop-thu" element={<InboxPage />} />
        <Route path="/tong-quan" element={<OverviewPage />} />
        <Route path="/quan-tri" element={<Navigate to="/tong-quan" replace />} />
        <Route path="/khach-hang" element={<ContactsPage />} />
        <Route path="/khach-hang/:id" element={<ContactDetailPage />} />
        <Route path="/ban-hang/co-hoi-tiem-nang" element={<LeadsPage />} />
        <Route path="/ban-hang/co-hoi-tiem-nang/:id" element={<LeadDetailPage />} />
        <Route path="/ban-hang/pheu" element={<DealsBoardPage />} />
        <Route path="/ban-hang/pheu/:id" element={<DealDetailPage />} />
        <Route path="/ban-hang/don-hang" element={<OrdersPage />} />
        <Route path="/ban-hang/ho-tro" element={<TicketsPage />} />
        <Route path="/ban-hang/san-pham" element={<CatalogPage />} />
        <Route path="/ban-hang/hoat-dong" element={<ActivitiesPage />} />
        {/* C5 — kho tri thức. SCR029–SCR034 */}
        <Route path="/tri-thuc" element={<DocumentsPage />} />
        <Route path="/tri-thuc/tim-thu" element={<KnowledgeSearchPage />} />
        <Route path="/tri-thuc/tien-do" element={<IngestionProgressPage />} />
        <Route path="/tri-thuc/khoang-trong" element={<KnowledgeGapsPage />} />
        <Route path="/tri-thuc/tai-lieu/:id" element={<DocumentChunksPage />} />
        <Route path="/tri-thuc/tai-lieu/:id/tien-do" element={<IngestionProgressPage />} />

        {/* C5 — tác tử AI và MCP. SCR035–SCR040 */}
        <Route path="/tac-tu-ai" element={<Navigate to="/tac-tu-ai/luot-xu-ly" replace />} />
        <Route path="/tac-tu-ai/luot-xu-ly" element={<AiInteractionsPage />} />
        <Route path="/tac-tu-ai/goi-cong-cu" element={<ToolCallLogPage />} />
        <Route path="/tac-tu-ai/mcp" element={<McpServersPage />} />
        <Route path="/tac-tu-ai/cong-cu" element={<ToolRegistryPage />} />

        {/* Kiểm toán và quyền xoá dữ liệu cá nhân — SCR054–SCR058, Nghị định 13/2023/NĐ-CP */}
        <Route path="/kiem-toan" element={<Navigate to="/kiem-toan/nhat-ky" replace />} />
        <Route path="/kiem-toan/nhat-ky" element={<AuditLogPage />} />
        <Route path="/kiem-toan/canh-bao-an-toan" element={<SafetyEventsPage />} />
        <Route path="/kiem-toan/yeu-cau-xoa" element={<ErasureRequestsPage />} />
        <Route path="/kiem-toan/yeu-cau-xoa/:id" element={<ErasureProgressPage />} />
        <Route path="/kiem-toan/xem-truoc-xoa" element={<ErasurePreviewPage />} />

        <Route path="/phan-tich" element={<Navigate to="/phan-tich/hoi-thoai" replace />} />
        <Route path="/phan-tich/hoi-thoai" element={<ConversationStatsPage />} />
        <Route path="/phan-tich/pheu" element={<FunnelPage />} />
        <Route path="/phan-tich/chu-de" element={<TopicsPage />} />
        <Route path="/phan-tich/hieu-qua-ai" element={<AiPerformancePage />} />

        {/* Cài đặt — mười mục gom sau một trang chủ thay vì rải ra thanh bên */}
        <Route path="/cai-dat" element={<SettingsIndexPage />} />
        <Route path="/cai-dat/doanh-nghiep" element={<TenantProfilePage />} />
        <Route path="/cai-dat/nguoi-dung" element={<UsersPage />} />
        <Route path="/cai-dat/phan-quyen" element={<RolesPage />} />
        <Route path="/cai-dat/thue-bao" element={<SubscriptionPage />} />
        <Route path="/cai-dat/han-muc" element={<UsagePage />} />
        <Route path="/cai-dat/muc-su-dung" element={<UsageDailyPage />} />
        <Route path="/cai-dat/kenh" element={<ChannelsPage />} />
        <Route path="/cai-dat/widget" element={<WidgetConfigPage />} />
        <Route path="/cai-dat/bao-mat" element={<SecurityPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/hop-thu" replace />} />
    </Routes>
  )
}

