-- V143 — Them nhanh bo qua RLS cho PLATFORM_ADMIN tren analytics.metrics_daily.
--
-- Boi canh: V113 tao policy tenant_isolation cho metrics_daily chi voi dieu kien
--   tenant_id = platform.current_tenant()
-- V123 sau do them nhanh "app.is_platform_admin = 'true' OR ..." cho loat bang lien tenant
-- (tenants, users, tenant_subscriptions, usage_records, conversations, audit_logs) NHUNG SOT
-- metrics_daily. Hau qua do duoc ngay 06/12/2026: khi chay bang quan tri nen tang,
-- current_tenant() tra NULL, nen "tenant_id = NULL" luon sai -> Cong Quan tri thay 0 dong
-- metrics_daily du bang co du lieu that. Man "Tai nguyen AI" vi vay bao moi doanh nghiep
-- 0 luot xu ly / 0 chi phi / do tre null.
--
-- Sua: dong bo policy metrics_daily voi dung mau cua V123.
ALTER POLICY tenant_isolation ON analytics.metrics_daily
    USING      (current_setting('app.is_platform_admin', true) = 'true' OR tenant_id = platform.current_tenant())
    WITH CHECK (current_setting('app.is_platform_admin', true) = 'true' OR tenant_id = platform.current_tenant());
