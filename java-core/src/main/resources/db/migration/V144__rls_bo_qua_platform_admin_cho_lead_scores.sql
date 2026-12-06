-- V144 — Them nhanh bo qua RLS cho PLATFORM_ADMIN tren sales.lead_scores.
--
-- Boi canh: V113 tao policy tenant_isolation cho CA HAI bang sales.lead_scores va
-- analytics.metrics_daily trong cung mot vong lap, chi voi dieu kien
--   tenant_id = platform.current_tenant()
-- V123 them nhanh "app.is_platform_admin = 'true' OR ..." cho loat bang lien tenant nhung
-- sot ca hai. V143 (06/12/2026) da va metrics_daily; day la bang con lai cua cung lo hong.
--
-- Hau qua: khi chay bang quan tri nen tang (is_platform_admin='true'), current_tenant()
-- tra NULL nen "tenant_id = NULL" luon sai -> khong doc duoc lead_scores lien tenant. Hien
-- chua co man quan tri nao doc bang nay nen chua lo ra, nhung day dung la lo hong cua V113
-- giong het metrics_daily — va bat ngay khi co bao cao diem tiem nang o cap nen tang.
--
-- Sua: dong bo policy lead_scores voi dung mau cua V123/V143.
ALTER POLICY tenant_isolation ON sales.lead_scores
    USING      (current_setting('app.is_platform_admin', true) = 'true' OR tenant_id = platform.current_tenant())
    WITH CHECK (current_setting('app.is_platform_admin', true) = 'true' OR tenant_id = platform.current_tenant());
