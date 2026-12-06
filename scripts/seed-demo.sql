-- ═════════════════════════════════════════════════════════════════════════════
-- Dữ liệu demo — chạy TAY, KHÔNG phải migration Flyway
-- ═════════════════════════════════════════════════════════════════════════════
-- Vì sao không để trong db/migration: dữ liệu demo mà nằm trong dải V1xx thì mọi
-- môi trường đều nạp, kể cả môi trường thật. Tệp này nằm ở scripts/ nên phải gọi
-- mới chạy.
--
-- CÁCH CHẠY (stack đang lên):
--   docker compose exec -T postgres psql -U crm_owner -d thesis_crm < scripts/seed-demo.sql
--
-- GỌI LẠI ĐƯỢC NHIỀU LẦN. Mọi định danh đều viết cứng và mọi câu chèn đều có
-- ON CONFLICT DO NOTHING, nên lần chạy thứ hai không nhân đôi gì. Cũng KHÔNG đụng
-- tới dữ liệu đã có: trong tệp này không có câu DELETE hay TRUNCATE nào. Toàn bộ
-- nằm trong một giao dịch — hỏng ở giữa thì quay lại nguyên trạng.
--
-- ─────────────────────────────────────────────────────────────────────────────
-- CHỖ NÀY CỐ TÌNH ĐỂ TRỐNG — đọc trước khi demo
-- ─────────────────────────────────────────────────────────────────────────────
-- Tệp này nạp dữ liệu NGHIỆP VỤ: doanh nghiệp, người dùng, khách hàng, hội thoại,
-- cơ hội, hoạt động. Nó KHÔNG nạp bất cứ con số nào do AI sinh ra:
--
--   · analytics.metrics_daily   — số lượt, độ trễ, tỉ lệ lượt không gọi LLM
--   · sales.lead_scores         — điểm tiềm năng của lead
--   · tin nhắn của bot và trích dẫn kèm theo
--   · usage_records.AI_TOKEN    — token đã tiêu
--
-- Lý do: đó là KẾT QUẢ ĐO, không phải dữ liệu mẫu. Nạp sẵn thì màn "Hiệu quả AI"
-- hiện số trông như đã đo mà thật ra do tệp này viết ra — hội đồng hỏi "số này ở
-- đâu ra" là không trả lời được. Muốn các màn đó có số thì chat thật vài lượt
-- trước giờ demo; có bao nhiêu lượt thì hiện bấy nhiêu.
--
-- Hệ quả thấy được trên giao diện:
--   · Hộp thư — bộ lọc "Bot đang xử lý" trống cho tới khi có lượt chat thật
--   · Danh sách Lead — cột điểm tiềm năng trống
--   · Phân tích → Hiệu quả AI — đồ thị trống
--   · Cổng quản trị → Tài nguyên AI — token bằng 0
--
-- ─────────────────────────────────────────────────────────────────────────────
-- TÀI KHOẢN ĐĂNG NHẬP (mật khẩu giống nhau cho mọi tài khoản demo)
-- ─────────────────────────────────────────────────────────────────────────────
--   admin@nganha.vn    Admin@123456   Quản trị viên — Siêu Thị Điện Máy Ngân Hà
--   linh@nganha.vn     Admin@123456   Nhân viên (Trần Thị Mỹ Linh)
--   tuan@nganha.vn     Admin@123456   Nhân viên (Lê Minh Tuấn)
--   admin@triviet.vn   Admin@123456   Quản trị viên — Nhà Sách Trí Việt
--   admin@platform.vn  Admin@123456   Quản trị viên nền tảng (đã có từ V120)
--
--   Khoá nhúng widget của Ngân Hà: wk_demo_nganha_2026
--   Mở thử: http://localhost:5174/?key=wk_demo_nganha_2026
--
-- Doanh nghiệp trong tệp này là HƯ CẤU. Bộ tài liệu mẫu ở data/kb_samples/ viết
-- cho cùng doanh nghiệp Ngân Hà này, nên câu khách hỏi trong các hội thoại demo
-- khớp với tài liệu sẽ nạp vào kho tri thức.
--
-- ─────────────────────────────────────────────────────────────────────────────
-- QUY ƯỚC THỜI GIAN
-- ─────────────────────────────────────────────────────────────────────────────
-- Mọi mốc đều tính lùi từ now(), không viết ngày tuyệt đối: chạy hôm nào thì dữ
-- liệu tươi hôm đó, không phải sửa tệp.
--
-- Thứ tự trong một hội thoại giữ đúng dòng thời gian thật:
--   tạo hội thoại → tin khách → chuyển giao → giao cho nhân viên → nhân viên trả
--   lời → giải quyết
-- Lệch thứ tự này thì nhìn vào Hộp thư thấy nhân viên trả lời trước khi được giao
-- việc. Không ràng buộc nào của CSDL chặn chuyện đó, nên phải tự giữ.
-- ═════════════════════════════════════════════════════════════════════════════

\set ON_ERROR_STOP on

BEGIN;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Bốn doanh nghiệp
--
-- Gọi platform.register_tenant() thay vì tự chèn: hàm đó (V118) tạo liền một mạch
-- doanh nghiệp + quản trị viên + vai trò TENANT_ADMIN + thuê bao TRIAL + năm dòng
-- hạn mức. Tự chèn tay mà thiếu một dòng hạn mức là màn Mức sử dụng vỡ.
-- Trigger của V133 tự tạo phễu năm giai đoạn cho mỗi doanh nghiệp mới.
--
-- Bốn doanh nghiệp chứ không một: cổng quản trị nền tảng có cột trạng thái và
-- bảng phân bố gói — một doanh nghiệp thì không có gì để xem.
-- Mật khẩu dùng chung mã băm BCrypt của V120, tức Admin@123456.
-- ─────────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
    bam text := '$2a$10$wv1XPVzuOhI3qcqXsQ4fxOaFj6e/TtjeJyLX29pSd61t52aiAukOe';
BEGIN
    IF NOT EXISTS (SELECT 1 FROM platform.tenants WHERE id = 'd1000000-0000-4000-8000-000000000001') THEN
        PERFORM * FROM platform.register_tenant(
            'd1000000-0000-4000-8000-000000000001'::uuid,
            'Siêu Thị Điện Máy Ngân Hà', 'nganha', 'admin@nganha.vn', bam,
            'Nguyễn Văn Hoàng', 'Bán lẻ điện máy', 'Asia/Ho_Chi_Minh');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM platform.tenants WHERE id = 'd1000000-0000-4000-8000-000000000002') THEN
        PERFORM * FROM platform.register_tenant(
            'd1000000-0000-4000-8000-000000000002'::uuid,
            'Nhà Sách Trí Việt', 'triviet', 'admin@triviet.vn', bam,
            'Phạm Thu Hà', 'Bán lẻ sách', 'Asia/Ho_Chi_Minh');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM platform.tenants WHERE id = 'd1000000-0000-4000-8000-000000000003') THEN
        PERFORM * FROM platform.register_tenant(
            'd1000000-0000-4000-8000-000000000003'::uuid,
            'Phòng Khám Đa Khoa An Tâm', 'antam', 'admin@antam.vn', bam,
            'Trương Quốc Bảo', 'Y tế', 'Asia/Ho_Chi_Minh');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM platform.tenants WHERE id = 'd1000000-0000-4000-8000-000000000004') THEN
        PERFORM * FROM platform.register_tenant(
            'd1000000-0000-4000-8000-000000000004'::uuid,
            'Quán Cà Phê Gió Biển', 'gioben', 'admin@gioben.vn', bam,
            'Đỗ Hải Yến', 'Ăn uống', 'Asia/Ho_Chi_Minh');
    END IF;
END $$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Trạng thái, ngày tạo và thuê bao
--
-- Lùi ngày tạo về nhiều tháng trước để đồ thị tăng trưởng của cổng quản trị có
-- đường đi lên thật: nó tính luỹ kế theo tenants.created_at và tổng giá gói theo
-- tenant_subscriptions.period_start, không nội suy.
--
-- MRR chỉ tính doanh nghiệp đang ACTIVE (xem AdminStatsService): Ngân Hà
-- 1.490.000 + Trí Việt 490.000 = 1.980.000 đ một tháng. Gió Biển bị đình chỉ nên
-- không tính, An Tâm dùng gói thử giá 0.
-- ─────────────────────────────────────────────────────────────────────────────
UPDATE platform.tenants SET
    status     = 'ACTIVE',
    phone      = '02838221144',
    created_at = now() - interval '5 months',
    updated_at = now() - interval '5 months'
WHERE id = 'd1000000-0000-4000-8000-000000000001' AND status = 'TRIAL';

UPDATE platform.tenants SET
    status     = 'ACTIVE',
    phone      = '02873005566',
    created_at = now() - interval '3 months',
    updated_at = now() - interval '3 months'
WHERE id = 'd1000000-0000-4000-8000-000000000002' AND status = 'TRIAL';

UPDATE platform.tenants SET
    phone      = '02836667788',
    created_at = now() - interval '12 days',
    updated_at = now() - interval '12 days'
WHERE id = 'd1000000-0000-4000-8000-000000000003' AND status = 'TRIAL';

UPDATE platform.tenants SET
    status           = 'SUSPENDED',
    suspended_reason = 'Quá hạn thanh toán 45 ngày, đã gửi ba lần nhắc qua thư điện tử.',
    suspended_at     = now() - interval '18 days',
    phone            = '02512445566',
    created_at       = now() - interval '4 months',
    updated_at       = now() - interval '18 days'
WHERE id = 'd1000000-0000-4000-8000-000000000004' AND status = 'TRIAL';

-- Đổi gói và lùi mốc bắt đầu chu kỳ. Giữ ĐÚNG MỘT dòng thuê bao mỗi doanh nghiệp:
-- thêm dòng lịch sử mà quên đặt canceled_at là MRR hiện tại bị nhân lên.
UPDATE platform.tenant_subscriptions s SET
    plan_id      = (SELECT id FROM platform.subscription_plans WHERE code = 'GROWTH'),
    status       = 'ACTIVE',
    period_start = now() - interval '5 months',
    period_end   = now() + interval '25 days',
    created_at   = now() - interval '5 months'
WHERE s.tenant_id = 'd1000000-0000-4000-8000-000000000001' AND s.status = 'TRIALING';

UPDATE platform.tenant_subscriptions s SET
    plan_id      = (SELECT id FROM platform.subscription_plans WHERE code = 'STARTER'),
    status       = 'ACTIVE',
    period_start = now() - interval '3 months',
    period_end   = now() + interval '11 days',
    created_at   = now() - interval '3 months'
WHERE s.tenant_id = 'd1000000-0000-4000-8000-000000000002' AND s.status = 'TRIALING';

UPDATE platform.tenant_subscriptions s SET
    status       = 'PAST_DUE',
    period_start = now() - interval '4 months',
    period_end   = now() - interval '18 days',
    created_at   = now() - interval '4 months'
WHERE s.tenant_id = 'd1000000-0000-4000-8000-000000000004' AND s.status = 'TRIALING';

-- Hạn mức phải khớp gói mới, nếu không màn Mức sử dụng hiện mẫu số của gói thử.
--
-- STORAGE_MB lưu bằng BYTE ở cả used_value lẫn quota_value, dù tên trường là MB
-- (UsageRecord.java). Phải nhân 1048576 y như UsageRecordRepository:54 và
-- SubscriptionCycleService:157 — thiếu phép nhân này thì trần của Ngân Hà thành 2000 BYTE,
-- và mọi tệp tri thức đều bị chặn với thông báo "đang chiếm 0,0/0,0 MB".
UPDATE platform.usage_records u SET quota_value = CASE u.metric
        WHEN 'CONVERSATION' THEN p.conversation_quota::bigint
        WHEN 'AI_TOKEN'     THEN p.ai_token_quota
        WHEN 'DOCUMENT'     THEN p.max_documents::bigint
        WHEN 'STORAGE_MB'   THEN p.storage_mb::bigint * 1048576
        WHEN 'USER'         THEN p.max_users::bigint
    END
FROM platform.tenant_subscriptions s, platform.subscription_plans p
WHERE u.subscription_id = s.id AND p.id = s.plan_id
  AND u.tenant_id IN ('d1000000-0000-4000-8000-000000000001',
                      'd1000000-0000-4000-8000-000000000002');

-- register_tenant để quản trị viên ở PENDING (chờ kích hoạt qua thư). Demo thì bật sẵn.
UPDATE platform.users SET status = 'ACTIVE', email_verified_at = now() - interval '3 months'
WHERE scope = 'TENANT' AND status = 'PENDING'
  AND tenant_id IN ('d1000000-0000-4000-8000-000000000001',
                    'd1000000-0000-4000-8000-000000000002',
                    'd1000000-0000-4000-8000-000000000003',
                    'd1000000-0000-4000-8000-000000000004');

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Hai nhân viên của Ngân Hà
--
-- Cần ít nhất hai người mới demo được phân công tự động (UC015): một người thì
-- "chọn người ít việc nhất" không có gì để chọn.
-- ─────────────────────────────────────────────────────────────────────────────
SELECT set_config('app.tenant_id', 'd1000000-0000-4000-8000-000000000001', false);

INSERT INTO platform.users (id, tenant_id, email, password_hash, full_name, phone, scope, status,
                            email_verified_at, created_at, updated_at)
VALUES
    ('d2000000-0000-4000-8000-000000000011', 'd1000000-0000-4000-8000-000000000001',
     'linh@nganha.vn', '$2a$10$wv1XPVzuOhI3qcqXsQ4fxOaFj6e/TtjeJyLX29pSd61t52aiAukOe',
     'Trần Thị Mỹ Linh', '0903114477', 'TENANT', 'ACTIVE',
     now() - interval '4 months', now() - interval '4 months', now() - interval '4 months'),
    ('d2000000-0000-4000-8000-000000000012', 'd1000000-0000-4000-8000-000000000001',
     'tuan@nganha.vn', '$2a$10$wv1XPVzuOhI3qcqXsQ4fxOaFj6e/TtjeJyLX29pSd61t52aiAukOe',
     'Lê Minh Tuấn', '0912556688', 'TENANT', 'ACTIVE',
     now() - interval '3 months', now() - interval '3 months', now() - interval '3 months')
ON CONFLICT (id) DO NOTHING;

INSERT INTO platform.user_roles (user_id, role_id, tenant_id, granted_by, granted_at, created_at, updated_at)
SELECT u.id, r.id, u.tenant_id,
       (SELECT id FROM platform.users WHERE tenant_id = u.tenant_id AND email = 'admin@nganha.vn'),
       u.created_at, u.created_at, u.created_at
FROM platform.users u, platform.roles r
WHERE u.id IN ('d2000000-0000-4000-8000-000000000011', 'd2000000-0000-4000-8000-000000000012')
  AND r.code = 'AGENT' AND r.tenant_id IS NULL
ON CONFLICT (user_id, role_id) DO NOTHING;

-- Số người dùng đã tiêu: ĐẾM từ bảng users, không viết sẵn con số. Đây là số thật
-- của dữ liệu thật trong bảng, khác hẳn với việc gán một con số đo.
UPDATE platform.usage_records u
   SET used_value = (SELECT count(*) FROM platform.users x
                      WHERE x.tenant_id = u.tenant_id AND x.deleted_at IS NULL),
       last_calculated_at = now()
 WHERE u.metric = 'USER' AND u.tenant_id = 'd1000000-0000-4000-8000-000000000001';

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Kênh Web Widget
--
-- Mỗi doanh nghiệp đúng một widget (chỉ mục duy nhất uq_channels_one_widget, V127).
-- Khoá dưới đây dùng cho web-widget/index.html lúc demo nhúng.
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO engagement.channels (id, tenant_id, type, name, widget_key, status, config,
                                 created_by, created_at, updated_at)
VALUES ('d3000000-0000-4000-8000-000000000001', 'd1000000-0000-4000-8000-000000000001',
        'WEB_WIDGET', 'Widget trên website Ngân Hà', 'wk_demo_nganha_2026', 'ACTIVE',
        '{"mauChinh": "#0F766E", "viTri": "phai-duoi", "loiChao": "Ngân Hà xin chào! Em giúp gì được cho mình ạ?"}'::jsonb,
        (SELECT id FROM platform.users WHERE tenant_id = 'd1000000-0000-4000-8000-000000000001'
                                         AND email = 'admin@nganha.vn'),
        now() - interval '5 months', now() - interval '5 months')
ON CONFLICT (id) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Năm thẻ
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO engagement.tags (id, tenant_id, name, color, description, created_by, created_at, updated_at)
SELECT x.id, 'd1000000-0000-4000-8000-000000000001', x.ten, x.mau, x.mo_ta,
       (SELECT id FROM platform.users WHERE tenant_id = 'd1000000-0000-4000-8000-000000000001'
                                        AND email = 'admin@nganha.vn'),
       now() - interval '4 months', now() - interval '4 months'
FROM (VALUES
    ('d8000000-0000-4000-8000-000000000001'::uuid, 'Khách thân thiết',  '#B45309', 'Đã mua từ ba đơn trở lên.'),
    ('d8000000-0000-4000-8000-000000000002'::uuid, 'Cần gọi lại',       '#DC2626', 'Hẹn gọi lại trong 24 giờ.'),
    ('d8000000-0000-4000-8000-000000000003'::uuid, 'Khiếu nại',         '#7C3AED', 'Có phản ánh về dịch vụ hoặc sản phẩm.'),
    ('d8000000-0000-4000-8000-000000000004'::uuid, 'Quan tâm máy lạnh', '#0369A1', 'Đang tìm hiểu dòng máy lạnh inverter.'),
    ('d8000000-0000-4000-8000-000000000005'::uuid, 'Hỏi trả góp',       '#059669', 'Có nhu cầu trả góp 0%.')
) AS x(id, ten, mau, mo_ta)
ON CONFLICT (id) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. Mười sáu khách hàng
--
-- Không khách nào cũng có đủ thư và điện thoại: khách đến từ widget thường chỉ để
-- lại tên. Đó là hình dạng thật của dữ liệu và là lý do màn danh bạ phải chịu được
-- ô trống. Cột search_text do trigger của V124 tính — đừng đặt tay.
--
-- Ràng buộc ck_contacts_consent: đã đồng ý thì phải có cả thời điểm và nguồn.
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO engagement.contacts (id, tenant_id, full_name, email, phone, company, primary_channel,
                                 owner_user_id, status, last_contacted_at, consent_marketing,
                                 consent_granted, consent_at, consent_source, created_at, updated_at)
SELECT x.id, 'd1000000-0000-4000-8000-000000000001', x.ten, x.thu, x.dt, x.cty, 'WEB_WIDGET',
       x.chu, 'ACTIVE', now() - (x.cham || ' days')::interval, x.qc,
       x.dy, CASE WHEN x.dy THEN now() - (x.tao || ' days')::interval END,
       CASE WHEN x.dy THEN 'WIDGET' END,
       now() - (x.tao || ' days')::interval, now() - (x.cham || ' days')::interval
FROM (VALUES
    ('d4000000-0000-4000-8000-000000000001'::uuid, 'Nguyễn Thị Bích Trâm', 'tram.nguyen@gmail.com', '0903221144', NULL,
     'd2000000-0000-4000-8000-000000000011'::uuid, 48,  1, true,  true),
    ('d4000000-0000-4000-8000-000000000002'::uuid, 'Trần Quốc Dũng',       'dung.tran@gmail.com',   '0912883366', NULL,
     'd2000000-0000-4000-8000-000000000012'::uuid, 60,  1, false, true),
    ('d4000000-0000-4000-8000-000000000003'::uuid, 'Lê Thị Hồng Nhung',    NULL,                    '0937445522', NULL,
     'd2000000-0000-4000-8000-000000000011'::uuid, 35,  1, false, false),
    ('d4000000-0000-4000-8000-000000000004'::uuid, 'Phạm Văn Khánh',       'khanh.pham@yahoo.com',  '0908112299', NULL,
     'd2000000-0000-4000-8000-000000000012'::uuid, 90,  3, true,  true),
    ('d4000000-0000-4000-8000-000000000005'::uuid, 'Võ Thị Kim Ngân',      'ngan.vo@gmail.com',     '0945667788', NULL,
     'd2000000-0000-4000-8000-000000000011'::uuid, 28,  2, false, true),
    ('d4000000-0000-4000-8000-000000000006'::uuid, 'Đặng Minh Hiếu',       NULL,                    '0919334455', NULL,
     'd2000000-0000-4000-8000-000000000012'::uuid, 22,  3, false, false),
    ('d4000000-0000-4000-8000-000000000007'::uuid, 'Bùi Thị Thanh Thảo',   'thao.bui@gmail.com',    '0977221133', NULL,
     'd2000000-0000-4000-8000-000000000011'::uuid, 120, 1, true,  true),
    ('d4000000-0000-4000-8000-000000000008'::uuid, 'Hoàng Trọng Nghĩa',    'nghia.hoang@cty.vn',    '0902556677',
     'Công ty TNHH Nội Thất Nam Phong', 'd2000000-0000-4000-8000-000000000012'::uuid, 75, 1, true, true),
    ('d4000000-0000-4000-8000-000000000009'::uuid, 'Ngô Thị Mai Phương',   NULL,                    '0933887766', NULL,
     'd2000000-0000-4000-8000-000000000011'::uuid, 18,  1, false, false),
    ('d4000000-0000-4000-8000-000000000010'::uuid, 'Trương Công Định',     'dinh.truong@gmail.com', '0966443322', NULL,
     'd2000000-0000-4000-8000-000000000012'::uuid, 40,  2, false, true),
    ('d4000000-0000-4000-8000-000000000011'::uuid, 'Lý Thị Tuyết Mai',     'mai.ly@gmail.com',      '0988112244', NULL,
     'd2000000-0000-4000-8000-000000000011'::uuid, 55,  4, true,  true),
    ('d4000000-0000-4000-8000-000000000012'::uuid, 'Chu Văn Lộc',          NULL,                    '0921556644', NULL,
     'd2000000-0000-4000-8000-000000000012'::uuid, 16,  6, false, false),
    ('d4000000-0000-4000-8000-000000000013'::uuid, 'Đinh Thị Hải Yến',     'yen.dinh@gmail.com',    '0907332211',
     'Nhà hàng Bảy Món', 'd2000000-0000-4000-8000-000000000011'::uuid, 66, 2, true, true),
    ('d4000000-0000-4000-8000-000000000014'::uuid, 'Phan Anh Quân',        'quan.phan@gmail.com',   '0934778899', NULL,
     'd2000000-0000-4000-8000-000000000012'::uuid, 30, 15, false, true),
    ('d4000000-0000-4000-8000-000000000015'::uuid, 'Tạ Thị Ngọc Hân',      NULL,                    '0961224488', NULL,
     'd2000000-0000-4000-8000-000000000011'::uuid, 14,  9, false, false),
    ('d4000000-0000-4000-8000-000000000016'::uuid, 'Huỳnh Gia Bảo',        'bao.huynh@gmail.com',   '0914556633', NULL,
     NULL::uuid, 26, 1, false, true)
) AS x(id, ten, thu, dt, cty, chu, tao, cham, qc, dy)
ON CONFLICT (id) DO NOTHING;

-- Một danh tính kênh cho mỗi khách. Định danh suy ra từ định danh khách bằng cách
-- đổi chữ số đầu — khỏi phải bảo trì bảng tra thứ hai mà vẫn viết cứng được.
INSERT INTO engagement.channel_identities (id, tenant_id, channel_id, contact_id, external_user_id,
                                           display_name, first_seen_at, last_seen_at, created_at, updated_at)
SELECT overlay(k.id::text placing '5' from 1)::uuid,
       k.tenant_id, 'd3000000-0000-4000-8000-000000000001', k.id,
       'web-' || right(k.id::text, 4), k.full_name, k.created_at, k.last_contacted_at,
       k.created_at, k.updated_at
FROM engagement.contacts k
WHERE k.tenant_id = 'd1000000-0000-4000-8000-000000000001'
  AND k.id::text LIKE 'd4000000-%'
ON CONFLICT (id) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────────────────
-- 7. Thẻ và ghi chú của khách
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO engagement.contact_tags (contact_id, tag_id, tenant_id, tagged_by, tagged_at, created_at, updated_at)
SELECT x.k, x.t, 'd1000000-0000-4000-8000-000000000001', x.boi, now() - interval '10 days',
       now() - interval '10 days', now() - interval '10 days'
FROM (VALUES
    ('d4000000-0000-4000-8000-000000000001'::uuid, 'd8000000-0000-4000-8000-000000000001'::uuid, 'd2000000-0000-4000-8000-000000000011'::uuid),
    ('d4000000-0000-4000-8000-000000000001'::uuid, 'd8000000-0000-4000-8000-000000000004'::uuid, 'd2000000-0000-4000-8000-000000000011'::uuid),
    ('d4000000-0000-4000-8000-000000000002'::uuid, 'd8000000-0000-4000-8000-000000000005'::uuid, 'd2000000-0000-4000-8000-000000000012'::uuid),
    ('d4000000-0000-4000-8000-000000000004'::uuid, 'd8000000-0000-4000-8000-000000000003'::uuid, 'd2000000-0000-4000-8000-000000000012'::uuid),
    ('d4000000-0000-4000-8000-000000000004'::uuid, 'd8000000-0000-4000-8000-000000000002'::uuid, 'd2000000-0000-4000-8000-000000000012'::uuid),
    ('d4000000-0000-4000-8000-000000000007'::uuid, 'd8000000-0000-4000-8000-000000000001'::uuid, 'd2000000-0000-4000-8000-000000000011'::uuid),
    ('d4000000-0000-4000-8000-000000000008'::uuid, 'd8000000-0000-4000-8000-000000000004'::uuid, 'd2000000-0000-4000-8000-000000000012'::uuid),
    ('d4000000-0000-4000-8000-000000000011'::uuid, 'd8000000-0000-4000-8000-000000000005'::uuid, 'd2000000-0000-4000-8000-000000000011'::uuid),
    ('d4000000-0000-4000-8000-000000000013'::uuid, 'd8000000-0000-4000-8000-000000000001'::uuid, 'd2000000-0000-4000-8000-000000000011'::uuid),
    ('d4000000-0000-4000-8000-000000000014'::uuid, 'd8000000-0000-4000-8000-000000000002'::uuid, 'd2000000-0000-4000-8000-000000000012'::uuid)
) AS x(k, t, boi)
ON CONFLICT (contact_id, tag_id) DO NOTHING;

UPDATE engagement.tags t
   SET usage_count = (SELECT count(*) FROM engagement.contact_tags ct WHERE ct.tag_id = t.id)
 WHERE t.tenant_id = 'd1000000-0000-4000-8000-000000000001';

INSERT INTO engagement.contact_notes (id, tenant_id, contact_id, author_user_id, content, is_pinned,
                                      created_at, updated_at)
SELECT x.id, 'd1000000-0000-4000-8000-000000000001', x.k, x.boi, x.noi, x.ghim,
       now() - (x.ngay || ' days')::interval, now() - (x.ngay || ' days')::interval
FROM (VALUES
    ('d9000000-0000-4000-8000-000000000001'::uuid, 'd4000000-0000-4000-8000-000000000001'::uuid,
     'd2000000-0000-4000-8000-000000000011'::uuid,
     'Khách mua máy lạnh Panasonic hồi tháng 7, nay hỏi thêm cho phòng con. Ưu tiên dòng tiết kiệm điện, ngân sách khoảng 12 triệu.', true, 9),
    ('d9000000-0000-4000-8000-000000000002'::uuid, 'd4000000-0000-4000-8000-000000000004'::uuid,
     'd2000000-0000-4000-8000-000000000012'::uuid,
     'Giao hàng trễ hai ngày vì xe tải hỏng dọc đường. Đã xin lỗi và tặng phiếu giảm 300.000. Khách đồng ý bỏ qua nhưng nhắc lần sau gọi trước.', true, 4),
    ('d9000000-0000-4000-8000-000000000003'::uuid, 'd4000000-0000-4000-8000-000000000008'::uuid,
     'd2000000-0000-4000-8000-000000000012'::uuid,
     'Bên công ty cần 12 máy lạnh cho văn phòng mới ở Tân Bình. Đã gửi báo giá, chờ duyệt ngân sách đầu tháng sau.', false, 5),
    ('d9000000-0000-4000-8000-000000000004'::uuid, 'd4000000-0000-4000-8000-000000000011'::uuid,
     'd2000000-0000-4000-8000-000000000011'::uuid,
     'Hỏi trả góp 0% cho tủ lạnh side-by-side. Thẻ Techcombank, đủ điều kiện theo bảng trả góp hiện hành.', false, 12),
    ('d9000000-0000-4000-8000-000000000005'::uuid, 'd4000000-0000-4000-8000-000000000013'::uuid,
     'd2000000-0000-4000-8000-000000000011'::uuid,
     'Nhà hàng cần hai tủ đông công nghiệp. Hẹn khảo sát mặt bằng tuần sau, nhớ mang theo thước và bảng phí lắp đặt.', false, 15)
) AS x(id, k, boi, noi, ghim, ngay)
ON CONFLICT (id) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────────────────
-- 8. Mười hai hội thoại
--
-- Không hội thoại nào ở trạng thái BOT_HANDLING: tin của bot phải do chính
-- ai-service sinh ra, viết tay vào đây là bịa câu trả lời của AI. Chat thật trước
-- giờ demo thì các ngả của bot tự xuất hiện.
--
-- Mỗi hội thoại có bốn mốc, tính bằng giờ lùi từ now(), lớn tới nhỏ theo đúng
-- dòng thời gian:  tao > ban (chuyển giao) > giao (giao việc) > xong (giải quyết).
--
-- Hai ràng buộc dễ vướng: đã giao cho ai thì phải có mốc giao (ck_conv_assigned),
-- đã chuyển giao thì phải có lý do (ck_conv_handover).
-- Đếm tin, mốc tin cuối và dòng trích do trigger của V130 tự giữ — không đặt tay.
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO engagement.conversations (id, tenant_id, channel_id, channel_identity_id, contact_id,
                                      subject, status, priority, assigned_user_id, assigned_at,
                                      handover_at, handover_reason, queued_at, topic, sentiment,
                                      resolved_at, closed_reason, csat_score, created_at, updated_at)
SELECT x.id, 'd1000000-0000-4000-8000-000000000001', 'd3000000-0000-4000-8000-000000000001',
       overlay(x.k::text placing '5' from 1)::uuid, x.k,
       x.tieu_de, x.tt, x.uu_tien,
       x.nguoi, CASE WHEN x.nguoi IS NOT NULL THEN now() - (x.giao || ' hours')::interval END,
       CASE WHEN x.ly_do IS NOT NULL THEN now() - (x.ban || ' hours')::interval END, x.ly_do,
       CASE WHEN x.tt = 'PENDING_AGENT' THEN now() - (x.ban || ' hours')::interval END,
       x.chu_de, x.cam_xuc,
       CASE WHEN x.tt IN ('RESOLVED', 'CLOSED') THEN now() - (x.xong || ' hours')::interval END,
       CASE WHEN x.tt = 'CLOSED' THEN 'Khách không phản hồi thêm sau 48 giờ.' END,
       x.csat, now() - (x.tao || ' hours')::interval,
       now() - (COALESCE(x.xong, x.giao, x.ban) || ' hours')::interval
FROM (VALUES
    ('d6000000-0000-4000-8000-000000000001'::uuid, 'd4000000-0000-4000-8000-000000000001'::uuid,
     'Hỏi thời hạn bảo hành máy lạnh', 'RESOLVED', 'NORMAL',
     'd2000000-0000-4000-8000-000000000011'::uuid, 'LOW_CONFIDENCE', 'bao-hanh', 'POSITIVE',
     5::smallint, 30, 29, 28::int, 24::int),
    ('d6000000-0000-4000-8000-000000000002'::uuid, 'd4000000-0000-4000-8000-000000000002'::uuid,
     'Trả góp 0% cho tủ lạnh', 'PENDING_AGENT', 'NORMAL',
     NULL::uuid, 'LOW_CONFIDENCE', 'tra-gop', 'NEUTRAL',
     NULL::smallint, 5, 3, NULL::int, NULL::int),
    ('d6000000-0000-4000-8000-000000000003'::uuid, 'd4000000-0000-4000-8000-000000000003'::uuid,
     'Đổi nồi chiên mua online', 'AGENT_HANDLING', 'HIGH',
     'd2000000-0000-4000-8000-000000000011'::uuid, 'CUSTOMER_REQUEST', 'doi-tra', 'NEUTRAL',
     NULL::smallint, 7, 6, 5::int, NULL::int),
    ('d6000000-0000-4000-8000-000000000004'::uuid, 'd4000000-0000-4000-8000-000000000004'::uuid,
     'Giao hàng trễ hai ngày', 'AGENT_HANDLING', 'URGENT',
     'd2000000-0000-4000-8000-000000000012'::uuid, 'NEGATIVE_SENTIMENT', 'van-chuyen', 'NEGATIVE',
     NULL::smallint, 52, 49, 48::int, NULL::int),
    ('d6000000-0000-4000-8000-000000000005'::uuid, 'd4000000-0000-4000-8000-000000000005'::uuid,
     'Giờ mở cửa chi nhánh Thủ Đức', 'RESOLVED', 'LOW',
     'd2000000-0000-4000-8000-000000000011'::uuid, 'LOW_CONFIDENCE', 'gio-mo-cua', 'POSITIVE',
     4::smallint, 32, 31, 30::int, 29::int),
    ('d6000000-0000-4000-8000-000000000006'::uuid, 'd4000000-0000-4000-8000-000000000006'::uuid,
     'Phí lắp đặt máy lạnh', 'CLOSED', 'NORMAL',
     NULL::uuid, NULL::varchar, 'lap-dat', 'NEUTRAL',
     NULL::smallint, 62, NULL, NULL::int, 56::int),
    ('d6000000-0000-4000-8000-000000000007'::uuid, 'd4000000-0000-4000-8000-000000000007'::uuid,
     'Bảo quản nồi chiên không khí', 'RESOLVED', 'LOW',
     'd2000000-0000-4000-8000-000000000011'::uuid, 'LOW_CONFIDENCE', 'huong-dan-su-dung', 'POSITIVE',
     5::smallint, 24, 23, 22::int, 21::int),
    ('d6000000-0000-4000-8000-000000000008'::uuid, 'd4000000-0000-4000-8000-000000000008'::uuid,
     'Báo giá 12 máy lạnh cho văn phòng', 'AGENT_HANDLING', 'HIGH',
     'd2000000-0000-4000-8000-000000000012'::uuid, 'CUSTOMER_REQUEST', 'mua-so-luong-lon', 'POSITIVE',
     NULL::smallint, 152, 149, 148::int, NULL::int),
    ('d6000000-0000-4000-8000-000000000009'::uuid, 'd4000000-0000-4000-8000-000000000009'::uuid,
     'Thay lõi máy lọc nước', 'PENDING_AGENT', 'NORMAL',
     NULL::uuid, 'CUSTOMER_REQUEST', 'bao-tri', 'NEUTRAL',
     NULL::smallint, 8, 6, NULL::int, NULL::int),
    ('d6000000-0000-4000-8000-000000000010'::uuid, 'd4000000-0000-4000-8000-000000000010'::uuid,
     'Máy lạnh mới lắp bị chảy nước', 'RESOLVED', 'HIGH',
     'd2000000-0000-4000-8000-000000000012'::uuid, 'NEGATIVE_SENTIMENT', 'bao-hanh', 'NEGATIVE',
     3::smallint, 72, 70, 69::int, 44::int),
    ('d6000000-0000-4000-8000-000000000011'::uuid, 'd4000000-0000-4000-8000-000000000011'::uuid,
     'Khuyến mãi tháng này có gì', 'CLOSED', 'LOW',
     NULL::uuid, NULL::varchar, 'khuyen-mai', 'NEUTRAL',
     NULL::smallint, 84, NULL, NULL::int, 79::int),
    ('d6000000-0000-4000-8000-000000000012'::uuid, 'd4000000-0000-4000-8000-000000000016'::uuid,
     'Tủ đông cho nhà hàng', 'RESOLVED', 'NORMAL',
     'd2000000-0000-4000-8000-000000000011'::uuid, 'CUSTOMER_REQUEST', 'mua-so-luong-lon', 'POSITIVE',
     5::smallint, 42, 40, 39::int, 16::int)
) AS x(id, k, tieu_de, tt, uu_tien, nguoi, ly_do, chu_de, cam_xuc, csat, tao, ban, giao, xong)
ON CONFLICT (id) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────────────────
-- 9. Tin nhắn — tính bằng phút lùi từ now()
--
-- Chỉ tin của KHÁCH, của NHÂN VIÊN và ghi chú hệ thống. Tin của bot để lượt chat
-- thật sinh ra — xem phần đầu tệp.
--
-- Ràng buộc ck_msg_sender: chỉ tin của nhân viên mới có sender_user_id.
-- Mỗi tin của nhân viên phải nằm SAU mốc giao việc của hội thoại đó (xem bảng ở
-- mục 8). Mốc chuyển giao của hội thoại trùng với ghi chú hệ thống "đã chuyển".
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO engagement.messages (id, tenant_id, conversation_id, sender_type, sender_user_id,
                                 direction, content, content_type, delivery_status, sent_at,
                                 created_at, updated_at)
SELECT x.id, 'd1000000-0000-4000-8000-000000000001', x.hoi_thoai, x.ai,
       CASE WHEN x.ai = 'AGENT' THEN x.nguoi END,
       CASE WHEN x.ai = 'CUSTOMER' THEN 'INBOUND' ELSE 'OUTBOUND' END,
       x.noi_dung,
       CASE WHEN x.ai = 'SYSTEM' THEN 'SYSTEM_NOTE' ELSE 'TEXT' END,
       'DELIVERED', now() - (x.phut || ' minutes')::interval,
       now() - (x.phut || ' minutes')::interval, now() - (x.phut || ' minutes')::interval
FROM (VALUES
    -- Hội thoại 1 — bảo hành máy lạnh (tạo 30h, chuyển 29h, giao 28h, xong 24h)
    ('d7000000-0000-4000-8000-000000000101'::uuid, 'd6000000-0000-4000-8000-000000000001'::uuid, 'CUSTOMER', NULL::uuid,
     'Chào shop, mình mua máy lạnh Panasonic hồi tháng 7 thì bảo hành mấy năm ạ?', 1780),
    ('d7000000-0000-4000-8000-000000000102'::uuid, 'd6000000-0000-4000-8000-000000000001'::uuid, 'SYSTEM', NULL::uuid,
     'Hội thoại được chuyển cho nhân viên: trợ lý không đủ căn cứ để trả lời.', 1740),
    ('d7000000-0000-4000-8000-000000000103'::uuid, 'd6000000-0000-4000-8000-000000000001'::uuid, 'AGENT',
     'd2000000-0000-4000-8000-000000000011'::uuid,
     'Dạ em Linh bên Ngân Hà. Máy lạnh của mình bảo hành toàn máy 24 tháng, riêng máy nén inverter được 10 năm ạ.', 1660),
    ('d7000000-0000-4000-8000-000000000104'::uuid, 'd6000000-0000-4000-8000-000000000001'::uuid, 'CUSTOMER', NULL::uuid,
     'Vậy mình cần giữ hoá đơn không em?', 1620),
    ('d7000000-0000-4000-8000-000000000105'::uuid, 'd6000000-0000-4000-8000-000000000001'::uuid, 'AGENT',
     'd2000000-0000-4000-8000-000000000011'::uuid,
     'Mình giữ phiếu bảo hành có đóng dấu là đủ ạ. Nếu mất thì bên em tra theo số điện thoại lúc mua được.', 1580),
    ('d7000000-0000-4000-8000-000000000106'::uuid, 'd6000000-0000-4000-8000-000000000001'::uuid, 'CUSTOMER', NULL::uuid,
     'Cảm ơn em nhiều nha!', 1500),

    -- Hội thoại 2 — trả góp, đang chờ nhân viên (tạo 5h, chuyển 3h)
    ('d7000000-0000-4000-8000-000000000201'::uuid, 'd6000000-0000-4000-8000-000000000002'::uuid, 'CUSTOMER', NULL::uuid,
     'Shop ơi tủ lạnh 18 triệu có trả góp 0% không?', 280),
    ('d7000000-0000-4000-8000-000000000202'::uuid, 'd6000000-0000-4000-8000-000000000002'::uuid, 'CUSTOMER', NULL::uuid,
     'Mình dùng thẻ Techcombank ạ', 260),
    ('d7000000-0000-4000-8000-000000000203'::uuid, 'd6000000-0000-4000-8000-000000000002'::uuid, 'SYSTEM', NULL::uuid,
     'Hội thoại được chuyển cho nhân viên: trợ lý không đủ căn cứ để trả lời.', 180),

    -- Hội thoại 3 — đổi nồi chiên (tạo 7h, chuyển 6h, giao 5h)
    ('d7000000-0000-4000-8000-000000000301'::uuid, 'd6000000-0000-4000-8000-000000000003'::uuid, 'CUSTOMER', NULL::uuid,
     'Mình mua nồi chiên online hôm thứ ba, mở ra thấy bị móp một bên. Đổi được không shop?', 400),
    ('d7000000-0000-4000-8000-000000000302'::uuid, 'd6000000-0000-4000-8000-000000000003'::uuid, 'CUSTOMER', NULL::uuid,
     'Cho mình nói chuyện với nhân viên luôn nha', 390),
    ('d7000000-0000-4000-8000-000000000303'::uuid, 'd6000000-0000-4000-8000-000000000003'::uuid, 'SYSTEM', NULL::uuid,
     'Hội thoại được chuyển cho nhân viên: khách yêu cầu gặp người thật.', 360),
    ('d7000000-0000-4000-8000-000000000304'::uuid, 'd6000000-0000-4000-8000-000000000003'::uuid, 'AGENT',
     'd2000000-0000-4000-8000-000000000011'::uuid,
     'Dạ mình chụp giúp em ảnh chỗ móp và ảnh thùng hàng nha, em mở phiếu đổi ngay. Đơn online đổi trong 10 ngày ạ.', 150),
    ('d7000000-0000-4000-8000-000000000305'::uuid, 'd6000000-0000-4000-8000-000000000003'::uuid, 'CUSTOMER', NULL::uuid,
     'Ok mình gửi liền', 130),

    -- Hội thoại 4 — giao hàng trễ (tạo 52h, chuyển 49h, giao 48h)
    ('d7000000-0000-4000-8000-000000000401'::uuid, 'd6000000-0000-4000-8000-000000000004'::uuid, 'CUSTOMER', NULL::uuid,
     'Đơn của tôi hẹn thứ năm mà tới nay vẫn chưa có ai giao. Gọi hotline thì không ai bắt máy.', 3000),
    ('d7000000-0000-4000-8000-000000000402'::uuid, 'd6000000-0000-4000-8000-000000000004'::uuid, 'CUSTOMER', NULL::uuid,
     'Tôi nghỉ làm một ngày để chờ đó', 2990),
    ('d7000000-0000-4000-8000-000000000403'::uuid, 'd6000000-0000-4000-8000-000000000004'::uuid, 'SYSTEM', NULL::uuid,
     'Hội thoại được chuyển cho nhân viên: khách đang không hài lòng.', 2940),
    ('d7000000-0000-4000-8000-000000000404'::uuid, 'd6000000-0000-4000-8000-000000000004'::uuid, 'AGENT',
     'd2000000-0000-4000-8000-000000000012'::uuid,
     'Em Tuấn xin lỗi anh ạ. Em vừa kiểm tra, xe giao tuyến Bình Thạnh bị hỏng dọc đường. Em xếp lại cho anh sáng mai 8 giờ và tặng anh phiếu giảm 300.000 cho đơn sau.', 400),
    ('d7000000-0000-4000-8000-000000000405'::uuid, 'd6000000-0000-4000-8000-000000000004'::uuid, 'CUSTOMER', NULL::uuid,
     'Lần sau nhớ gọi trước cho tôi một tiếng', 320),

    -- Hội thoại 5 — giờ mở cửa (tạo 32h, chuyển 31h, giao 30h, xong 29h)
    ('d7000000-0000-4000-8000-000000000501'::uuid, 'd6000000-0000-4000-8000-000000000005'::uuid, 'CUSTOMER', NULL::uuid,
     'Chi nhánh Thủ Đức mở cửa tới mấy giờ ạ? Chủ nhật có mở không?', 1890),
    ('d7000000-0000-4000-8000-000000000502'::uuid, 'd6000000-0000-4000-8000-000000000005'::uuid, 'CUSTOMER', NULL::uuid,
     'Mình định ghé chiều nay', 1880),
    ('d7000000-0000-4000-8000-000000000503'::uuid, 'd6000000-0000-4000-8000-000000000005'::uuid, 'SYSTEM', NULL::uuid,
     'Hội thoại được chuyển cho nhân viên: trợ lý không đủ căn cứ để trả lời.', 1860),
    ('d7000000-0000-4000-8000-000000000504'::uuid, 'd6000000-0000-4000-8000-000000000005'::uuid, 'AGENT',
     'd2000000-0000-4000-8000-000000000011'::uuid,
     'Dạ chi nhánh Thủ Đức mở 8 giờ tới 21 giờ 30 tất cả các ngày, chủ nhật vẫn mở bình thường ạ.', 1790),
    ('d7000000-0000-4000-8000-000000000505'::uuid, 'd6000000-0000-4000-8000-000000000005'::uuid, 'CUSTOMER', NULL::uuid,
     'Rõ rồi, cảm ơn em', 1760),

    -- Hội thoại 6 — phí lắp đặt, khách im luôn (tạo 62h, đóng 56h)
    ('d7000000-0000-4000-8000-000000000601'::uuid, 'd6000000-0000-4000-8000-000000000006'::uuid, 'CUSTOMER', NULL::uuid,
     'Lắp máy lạnh có tính thêm tiền không shop?', 3600),
    ('d7000000-0000-4000-8000-000000000602'::uuid, 'd6000000-0000-4000-8000-000000000006'::uuid, 'SYSTEM', NULL::uuid,
     'Hội thoại tự đóng: khách không phản hồi thêm sau 48 giờ.', 3360),

    -- Hội thoại 7 — bảo quản nồi chiên (tạo 24h, chuyển 23h, giao 22h, xong 21h)
    ('d7000000-0000-4000-8000-000000000701'::uuid, 'd6000000-0000-4000-8000-000000000007'::uuid, 'CUSTOMER', NULL::uuid,
     'Nồi chiên không khí vệ sinh sao cho đúng ạ? Mình sợ làm hỏng lớp chống dính.', 1400),
    ('d7000000-0000-4000-8000-000000000702'::uuid, 'd6000000-0000-4000-8000-000000000007'::uuid, 'SYSTEM', NULL::uuid,
     'Hội thoại được chuyển cho nhân viên: trợ lý không đủ căn cứ để trả lời.', 1380),
    ('d7000000-0000-4000-8000-000000000703'::uuid, 'd6000000-0000-4000-8000-000000000007'::uuid, 'AGENT',
     'd2000000-0000-4000-8000-000000000011'::uuid,
     'Dạ mình để nguội hẳn rồi rửa giỏ bằng nước ấm với khăn mềm, đừng dùng miếng cọ kim loại. Lòng nồi lau khô trước khi cắm lại ạ.', 1300),
    ('d7000000-0000-4000-8000-000000000704'::uuid, 'd6000000-0000-4000-8000-000000000007'::uuid, 'CUSTOMER', NULL::uuid,
     'Hay quá, cảm ơn nhiều', 1280),

    -- Hội thoại 8 — khách công ty (tạo 152h, chuyển 149h, giao 148h)
    ('d7000000-0000-4000-8000-000000000801'::uuid, 'd6000000-0000-4000-8000-000000000008'::uuid, 'CUSTOMER', NULL::uuid,
     'Bên tôi là Nội Thất Nam Phong, cần 12 máy lạnh cho văn phòng mới ở Tân Bình. Báo giá giúp tôi nhé.', 9000),
    ('d7000000-0000-4000-8000-000000000802'::uuid, 'd6000000-0000-4000-8000-000000000008'::uuid, 'CUSTOMER', NULL::uuid,
     'Cho tôi gặp người phụ trách khách doanh nghiệp', 8990),
    ('d7000000-0000-4000-8000-000000000803'::uuid, 'd6000000-0000-4000-8000-000000000008'::uuid, 'SYSTEM', NULL::uuid,
     'Hội thoại được chuyển cho nhân viên: khách yêu cầu gặp người thật.', 8940),
    ('d7000000-0000-4000-8000-000000000804'::uuid, 'd6000000-0000-4000-8000-000000000008'::uuid, 'AGENT',
     'd2000000-0000-4000-8000-000000000012'::uuid,
     'Dạ em Tuấn phụ trách khách doanh nghiệp. Anh cho em diện tích từng phòng với số người ngồi, em tính công suất rồi gửi báo giá kèm phí lắp đặt trong hôm nay ạ.', 8600),
    ('d7000000-0000-4000-8000-000000000805'::uuid, 'd6000000-0000-4000-8000-000000000008'::uuid, 'CUSTOMER', NULL::uuid,
     'Tôi gửi sơ đồ mặt bằng qua thư rồi nhé', 8400),
    ('d7000000-0000-4000-8000-000000000806'::uuid, 'd6000000-0000-4000-8000-000000000008'::uuid, 'AGENT',
     'd2000000-0000-4000-8000-000000000012'::uuid,
     'Em nhận được rồi ạ. Báo giá em đã gửi, tổng 186 triệu cho 12 máy kèm lắp đặt. Anh xem giúp em nha.', 500),

    -- Hội thoại 9 — thay lõi, đang chờ (tạo 8h, chuyển 6h)
    ('d7000000-0000-4000-8000-000000000901'::uuid, 'd6000000-0000-4000-8000-000000000009'::uuid, 'CUSTOMER', NULL::uuid,
     'Máy lọc nước nhà mình tới hạn thay lõi chưa ạ, mua hồi tháng 3', 420),
    ('d7000000-0000-4000-8000-000000000902'::uuid, 'd6000000-0000-4000-8000-000000000009'::uuid, 'CUSTOMER', NULL::uuid,
     'Cho mình nói với nhân viên nha', 400),
    ('d7000000-0000-4000-8000-000000000903'::uuid, 'd6000000-0000-4000-8000-000000000009'::uuid, 'SYSTEM', NULL::uuid,
     'Hội thoại được chuyển cho nhân viên: khách yêu cầu gặp người thật.', 360),

    -- Hội thoại 10 — máy lạnh chảy nước (tạo 72h, chuyển 70h, giao 69h, xong 44h)
    ('d7000000-0000-4000-8000-000000001001'::uuid, 'd6000000-0000-4000-8000-000000000010'::uuid, 'CUSTOMER', NULL::uuid,
     'Máy lạnh lắp hôm qua mà sáng nay chảy nước ướt hết tường. Lắp kiểu gì vậy?', 4280),
    ('d7000000-0000-4000-8000-000000001002'::uuid, 'd6000000-0000-4000-8000-000000000010'::uuid, 'SYSTEM', NULL::uuid,
     'Hội thoại được chuyển cho nhân viên: khách đang không hài lòng.', 4200),
    ('d7000000-0000-4000-8000-000000001003'::uuid, 'd6000000-0000-4000-8000-000000000010'::uuid, 'AGENT',
     'd2000000-0000-4000-8000-000000000012'::uuid,
     'Em xin lỗi anh. Trường hợp này thường do ống thoát nước bị gập. Em cho thợ qua trong hôm nay, không tính phí ạ. Anh ở nhà khoảng mấy giờ thì tiện?', 4100),
    ('d7000000-0000-4000-8000-000000001004'::uuid, 'd6000000-0000-4000-8000-000000000010'::uuid, 'CUSTOMER', NULL::uuid,
     'Chiều sau 4 giờ', 4050),
    ('d7000000-0000-4000-8000-000000001005'::uuid, 'd6000000-0000-4000-8000-000000000010'::uuid, 'AGENT',
     'd2000000-0000-4000-8000-000000000012'::uuid,
     'Thợ đã qua xử lý xong, đúng là ống thoát bị gập lúc luồn qua tường. Em kiểm tra lại rồi, không còn chảy nữa ạ.', 2700),

    -- Hội thoại 11 — hỏi khuyến mãi rồi im (tạo 84h, đóng 79h)
    ('d7000000-0000-4000-8000-000000001101'::uuid, 'd6000000-0000-4000-8000-000000000011'::uuid, 'CUSTOMER', NULL::uuid,
     'Tháng này có khuyến mãi gì cho máy giặt không shop?', 4980),
    ('d7000000-0000-4000-8000-000000001102'::uuid, 'd6000000-0000-4000-8000-000000000011'::uuid, 'SYSTEM', NULL::uuid,
     'Hội thoại tự đóng: khách không phản hồi thêm sau 48 giờ.', 4740),

    -- Hội thoại 12 — tủ đông nhà hàng (tạo 42h, chuyển 40h, giao 39h, xong 16h)
    ('d7000000-0000-4000-8000-000000001201'::uuid, 'd6000000-0000-4000-8000-000000000012'::uuid, 'CUSTOMER', NULL::uuid,
     'Nhà hàng mình cần hai tủ đông loại lớn, shop có khảo sát mặt bằng không?', 2460),
    ('d7000000-0000-4000-8000-000000001202'::uuid, 'd6000000-0000-4000-8000-000000000012'::uuid, 'CUSTOMER', NULL::uuid,
     'Cho mình gặp nhân viên tư vấn nha', 2450),
    ('d7000000-0000-4000-8000-000000001203'::uuid, 'd6000000-0000-4000-8000-000000000012'::uuid, 'SYSTEM', NULL::uuid,
     'Hội thoại được chuyển cho nhân viên: khách yêu cầu gặp người thật.', 2400),
    ('d7000000-0000-4000-8000-000000001204'::uuid, 'd6000000-0000-4000-8000-000000000012'::uuid, 'AGENT',
     'd2000000-0000-4000-8000-000000000011'::uuid,
     'Dạ bên em có khảo sát miễn phí trong nội thành. Mình cho em địa chỉ và giờ tiện nha, em xếp người qua đo.', 2330),
    ('d7000000-0000-4000-8000-000000001205'::uuid, 'd6000000-0000-4000-8000-000000000012'::uuid, 'CUSTOMER', NULL::uuid,
     'Tốt quá, vậy hẹn sáng thứ bảy nhé', 1000)
) AS x(id, hoi_thoai, ai, nguoi, noi_dung, phut)
ON CONFLICT (id) DO NOTHING;

-- Hội thoại đã xong thì không còn tin chưa đọc. Trigger đếm theo tin của khách nên
-- phải trừ lại ở đây, nếu không Hộp thư hiện huy hiệu đỏ trên hội thoại đã đóng.
UPDATE engagement.conversations SET unread_count = 0
 WHERE tenant_id = 'd1000000-0000-4000-8000-000000000001'
   AND status IN ('RESOLVED', 'CLOSED');

-- Số hội thoại đã tiêu: ĐẾM từ bảng, không viết sẵn con số.
UPDATE platform.usage_records u
   SET used_value = (SELECT count(*) FROM engagement.conversations c WHERE c.tenant_id = u.tenant_id),
       last_calculated_at = now()
 WHERE u.metric = 'CONVERSATION' AND u.tenant_id = 'd1000000-0000-4000-8000-000000000001';

-- ─────────────────────────────────────────────────────────────────────────────
-- 10. Mười cơ hội tiềm năng
--
-- current_score và score_updated_at để NULL: điểm tiềm năng do mô hình UC030 chấm.
-- Viết sẵn một con số vào đây là bịa kết quả mô hình. Cột điểm trên màn Lead sẽ
-- trống cho tới khi chạy chấm điểm thật.
--
-- source = MANUAL cho cả mười: AI_AUTO nghĩa là trợ lý tự tạo lead từ hội thoại,
-- mà ở đây chưa có lượt AI nào chạy.
--
-- Lead nào có hội thoại nguồn thì phải được tạo SAU hội thoại đó — nên mốc tính
-- bằng giờ, không bằng ngày: hội thoại mới nhất chỉ 5 giờ tuổi.
-- Mỗi khách đúng một lead đang mở (chỉ mục duy nhất của V132), nên mười lead này
-- thuộc mười khách khác nhau.
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO sales.leads (id, tenant_id, contact_id, source_conversation_id, source, status,
                         interested_product, budget_min, budget_max, budget_confidence, urgency,
                         interest_summary, owner_user_id, converted_at, disqualified_reason,
                         created_at, updated_at)
SELECT x.id, 'd1000000-0000-4000-8000-000000000001', x.k, x.hoi_thoai, 'MANUAL', x.tt,
       x.sp, x.gia_min, x.gia_max, x.tin, x.gap, x.tom_tat, x.chu,
       CASE WHEN x.tt = 'CONVERTED' THEN now() - (x.sua || ' hours')::interval END,
       CASE WHEN x.tt = 'DISQUALIFIED' THEN x.ly_do END,
       now() - (x.tao || ' hours')::interval, now() - (x.sua || ' hours')::interval
FROM (VALUES
    ('da000000-0000-4000-8000-000000000001'::uuid, 'd4000000-0000-4000-8000-000000000001'::uuid,
     'd6000000-0000-4000-8000-000000000001'::uuid, 'QUALIFIED', 'Máy lạnh inverter 1 HP',
     10000000::numeric, 14000000::numeric, 'HIGH', 'MEDIUM',
     'Khách cũ, cần thêm một máy cho phòng con. Ưu tiên tiết kiệm điện.',
     'd2000000-0000-4000-8000-000000000011'::uuid, 24, 20, NULL),
    ('da000000-0000-4000-8000-000000000002'::uuid, 'd4000000-0000-4000-8000-000000000002'::uuid,
     'd6000000-0000-4000-8000-000000000002'::uuid, 'CONTACTED', 'Tủ lạnh side-by-side',
     16000000::numeric, 20000000::numeric, 'MEDIUM', 'MEDIUM',
     'Muốn trả góp 0% qua thẻ Techcombank. Đang so sánh hai mẫu.',
     'd2000000-0000-4000-8000-000000000012'::uuid, 4, 3, NULL),
    ('da000000-0000-4000-8000-000000000003'::uuid, 'd4000000-0000-4000-8000-000000000008'::uuid,
     'd6000000-0000-4000-8000-000000000008'::uuid, 'CONVERTED', '12 máy lạnh cho văn phòng',
     170000000::numeric, 200000000::numeric, 'HIGH', 'HIGH',
     'Khách doanh nghiệp, văn phòng mới ở Tân Bình. Đã gửi báo giá 186 triệu.',
     'd2000000-0000-4000-8000-000000000012'::uuid, 144, 120, NULL),
    ('da000000-0000-4000-8000-000000000004'::uuid, 'd4000000-0000-4000-8000-000000000013'::uuid,
     NULL::uuid, 'CONVERTED', 'Hai tủ đông công nghiệp',
     40000000::numeric, 55000000::numeric, 'MEDIUM', 'HIGH',
     'Nhà hàng Bảy Món, cần gấp trước khi khai trương chi nhánh hai.',
     'd2000000-0000-4000-8000-000000000011'::uuid, 360, 200, NULL),
    ('da000000-0000-4000-8000-000000000005'::uuid, 'd4000000-0000-4000-8000-000000000016'::uuid,
     'd6000000-0000-4000-8000-000000000012'::uuid, 'NEW', 'Tủ đông loại lớn',
     20000000::numeric, 30000000::numeric, 'LOW', 'MEDIUM',
     'Mới hỏi, chờ khảo sát mặt bằng sáng thứ bảy.',
     'd2000000-0000-4000-8000-000000000011'::uuid, 36, 30, NULL),
    ('da000000-0000-4000-8000-000000000006'::uuid, 'd4000000-0000-4000-8000-000000000011'::uuid,
     NULL::uuid, 'CONTACTED', 'Máy giặt sấy 10 kg',
     14000000::numeric, 18000000::numeric, 'MEDIUM', 'LOW',
     'Hỏi khuyến mãi tháng. Chưa chốt thời điểm mua.',
     'd2000000-0000-4000-8000-000000000011'::uuid, 216, 200, NULL),
    ('da000000-0000-4000-8000-000000000007'::uuid, 'd4000000-0000-4000-8000-000000000007'::uuid,
     NULL::uuid, 'CONVERTED', 'Bộ nồi chiên và lò vi sóng',
     5000000::numeric, 7000000::numeric, 'HIGH', 'LOW',
     'Khách thân thiết, mua bổ sung đồ nhà bếp.',
     'd2000000-0000-4000-8000-000000000011'::uuid, 672, 600, NULL),
    ('da000000-0000-4000-8000-000000000008'::uuid, 'd4000000-0000-4000-8000-000000000014'::uuid,
     NULL::uuid, 'DISQUALIFIED', 'Máy lạnh âm trần',
     NULL::numeric, NULL::numeric, NULL::varchar, 'LOW',
     'Hỏi giá rồi báo đã mua nơi khác.',
     'd2000000-0000-4000-8000-000000000012'::uuid, 528, 380, 'Khách đã mua ở nơi khác.'),
    ('da000000-0000-4000-8000-000000000009'::uuid, 'd4000000-0000-4000-8000-000000000005'::uuid,
     NULL::uuid, 'NEW', 'Máy lọc nước RO',
     4000000::numeric, 6000000::numeric, 'LOW', 'LOW',
     'Ghé xem ở chi nhánh Thủ Đức, chưa quyết.',
     'd2000000-0000-4000-8000-000000000011'::uuid, 48, 40, NULL),
    ('da000000-0000-4000-8000-000000000010'::uuid, 'd4000000-0000-4000-8000-000000000010'::uuid,
     NULL::uuid, 'QUALIFIED', 'Máy lạnh thêm cho phòng khách',
     11000000::numeric, 13000000::numeric, 'MEDIUM', 'MEDIUM',
     'Sau khi được bảo hành nhanh thì quay lại hỏi mua thêm máy.',
     'd2000000-0000-4000-8000-000000000012'::uuid, 60, 50, NULL)
) AS x(id, k, hoi_thoai, tt, sp, gia_min, gia_max, tin, gap, tom_tat, chu, tao, sua, ly_do)
ON CONFLICT (id) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────────────────
-- 11. Bảy cơ hội trên phễu
--
-- Giai đoạn tra theo TÊN, không viết cứng định danh: phễu do trigger V133 tạo nên
-- định danh mỗi lần dựng lại cơ sở dữ liệu là một dãy khác.
--
-- Ràng buộc ck_deals_closed: trạng thái khác OPEN thì phải có mốc đóng, và OPEN
-- thì không được có. Khoá duy nhất uq_deals_lead: một lead sinh đúng một cơ hội —
-- ba cơ hội dưới đây gắn lead là ba lead đã ở trạng thái CONVERTED.
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO sales.deals (id, tenant_id, lead_id, contact_id, pipeline_id, stage_id, title, status,
                         source, amount, currency, expected_close_date, stage_changed_at,
                         closed_at, close_reason, owner_user_id, created_at, updated_at)
SELECT x.id, 'd1000000-0000-4000-8000-000000000001', x.lead, x.k,
       (SELECT id FROM sales.pipelines
         WHERE tenant_id = 'd1000000-0000-4000-8000-000000000001' AND is_default),
       (SELECT s.id FROM sales.deal_stages s JOIN sales.pipelines p ON p.id = s.pipeline_id
         WHERE p.tenant_id = 'd1000000-0000-4000-8000-000000000001' AND p.is_default AND s.name = x.giai_doan),
       x.ten, x.tt, 'MANUAL', x.tien, 'VND',
       (now() + (x.du_kien || ' days')::interval)::date,
       now() - (x.doi_gd || ' hours')::interval,
       CASE WHEN x.tt <> 'OPEN' THEN now() - (x.doi_gd || ' hours')::interval END,
       x.ly_do, x.chu,
       now() - (x.tao || ' hours')::interval, now() - (x.doi_gd || ' hours')::interval
FROM (VALUES
    ('db000000-0000-4000-8000-000000000001'::uuid, 'da000000-0000-4000-8000-000000000003'::uuid,
     'd4000000-0000-4000-8000-000000000008'::uuid, 'Nam Phong — 12 máy lạnh văn phòng',
     'Thương lượng', 'OPEN', 186000000::numeric, 14, 48, 120,
     NULL::varchar, 'd2000000-0000-4000-8000-000000000012'::uuid),
    ('db000000-0000-4000-8000-000000000002'::uuid, 'da000000-0000-4000-8000-000000000007'::uuid,
     'd4000000-0000-4000-8000-000000000007'::uuid, 'Bộ đồ bếp — chị Thảo',
     'Thắng', 'WON', 6400000::numeric, -20, 480, 624,
     'Khách chốt tại cửa hàng, thanh toán một lần.', 'd2000000-0000-4000-8000-000000000011'::uuid),
    ('db000000-0000-4000-8000-000000000003'::uuid, NULL::uuid,
     'd4000000-0000-4000-8000-000000000001'::uuid, 'Máy lạnh Panasonic — chị Trâm',
     'Đã báo giá', 'OPEN', 12900000::numeric, 9, 10, 20,
     NULL::varchar, 'd2000000-0000-4000-8000-000000000011'::uuid),
    ('db000000-0000-4000-8000-000000000004'::uuid, 'da000000-0000-4000-8000-000000000004'::uuid,
     'd4000000-0000-4000-8000-000000000013'::uuid, 'Bảy Món — hai tủ đông công nghiệp',
     'Đã báo giá', 'OPEN', 48500000::numeric, 11, 96, 192,
     NULL::varchar, 'd2000000-0000-4000-8000-000000000011'::uuid),
    ('db000000-0000-4000-8000-000000000005'::uuid, NULL::uuid,
     'd4000000-0000-4000-8000-000000000011'::uuid, 'Máy giặt sấy — chị Mai',
     'Mới tiếp nhận', 'OPEN', NULL::numeric, 20, 192, 192,
     NULL::varchar, 'd2000000-0000-4000-8000-000000000011'::uuid),
    ('db000000-0000-4000-8000-000000000006'::uuid, NULL::uuid,
     'd4000000-0000-4000-8000-000000000004'::uuid, 'Tủ lạnh — anh Khánh',
     'Thắng', 'WON', 21500000::numeric, -40, 960, 1248,
     'Giao và lắp xong, khách hài lòng sau khi xử lý giao trễ.', 'd2000000-0000-4000-8000-000000000012'::uuid),
    ('db000000-0000-4000-8000-000000000007'::uuid, NULL::uuid,
     'd4000000-0000-4000-8000-000000000014'::uuid, 'Máy lạnh âm trần — anh Quân',
     'Thua', 'LOST', 32000000::numeric, -15, 360, 552,
     'Khách chọn nhà cung cấp khác vì giao nhanh hơn.', 'd2000000-0000-4000-8000-000000000012'::uuid)
) AS x(id, lead, k, ten, giai_doan, tt, tien, du_kien, doi_gd, tao, ly_do, chu)
ON CONFLICT (id) DO NOTHING;

-- Lịch sử giai đoạn. Dòng đầu của mỗi cơ hội là lúc tạo: from_stage_id và
-- duration_seconds cùng NULL (ck_dsh_first).
INSERT INTO sales.deal_stage_history (id, tenant_id, deal_id, from_stage_id, to_stage_id,
                                      duration_seconds, changed_by, changed_at)
SELECT x.id, 'd1000000-0000-4000-8000-000000000001', x.deal,
       CASE WHEN x.tu IS NOT NULL THEN
           (SELECT s.id FROM sales.deal_stages s JOIN sales.pipelines p ON p.id = s.pipeline_id
             WHERE p.tenant_id = 'd1000000-0000-4000-8000-000000000001' AND p.is_default AND s.name = x.tu)
       END,
       (SELECT s.id FROM sales.deal_stages s JOIN sales.pipelines p ON p.id = s.pipeline_id
         WHERE p.tenant_id = 'd1000000-0000-4000-8000-000000000001' AND p.is_default AND s.name = x.den),
       x.giay, x.boi, now() - (x.gio || ' hours')::interval
FROM (VALUES
    ('dd000000-0000-4000-8000-000000000001'::uuid, 'db000000-0000-4000-8000-000000000001'::uuid,
     NULL::varchar, 'Mới tiếp nhận', NULL::bigint, 'd2000000-0000-4000-8000-000000000012'::uuid, 120),
    ('dd000000-0000-4000-8000-000000000002'::uuid, 'db000000-0000-4000-8000-000000000001'::uuid,
     'Mới tiếp nhận', 'Đã báo giá', 86400::bigint, 'd2000000-0000-4000-8000-000000000012'::uuid, 96),
    ('dd000000-0000-4000-8000-000000000003'::uuid, 'db000000-0000-4000-8000-000000000001'::uuid,
     'Đã báo giá', 'Thương lượng', 172800::bigint, 'd2000000-0000-4000-8000-000000000012'::uuid, 48),
    ('dd000000-0000-4000-8000-000000000004'::uuid, 'db000000-0000-4000-8000-000000000002'::uuid,
     NULL::varchar, 'Mới tiếp nhận', NULL::bigint, 'd2000000-0000-4000-8000-000000000011'::uuid, 624),
    ('dd000000-0000-4000-8000-000000000005'::uuid, 'db000000-0000-4000-8000-000000000002'::uuid,
     'Mới tiếp nhận', 'Thắng', 518400::bigint, 'd2000000-0000-4000-8000-000000000011'::uuid, 480),
    ('dd000000-0000-4000-8000-000000000006'::uuid, 'db000000-0000-4000-8000-000000000003'::uuid,
     NULL::varchar, 'Mới tiếp nhận', NULL::bigint, 'd2000000-0000-4000-8000-000000000011'::uuid, 20),
    ('dd000000-0000-4000-8000-000000000007'::uuid, 'db000000-0000-4000-8000-000000000003'::uuid,
     'Mới tiếp nhận', 'Đã báo giá', 36000::bigint, 'd2000000-0000-4000-8000-000000000011'::uuid, 10),
    ('dd000000-0000-4000-8000-000000000008'::uuid, 'db000000-0000-4000-8000-000000000004'::uuid,
     NULL::varchar, 'Mới tiếp nhận', NULL::bigint, 'd2000000-0000-4000-8000-000000000011'::uuid, 192),
    ('dd000000-0000-4000-8000-000000000009'::uuid, 'db000000-0000-4000-8000-000000000004'::uuid,
     'Mới tiếp nhận', 'Đã báo giá', 345600::bigint, 'd2000000-0000-4000-8000-000000000011'::uuid, 96),
    ('dd000000-0000-4000-8000-000000000010'::uuid, 'db000000-0000-4000-8000-000000000005'::uuid,
     NULL::varchar, 'Mới tiếp nhận', NULL::bigint, 'd2000000-0000-4000-8000-000000000011'::uuid, 192),
    ('dd000000-0000-4000-8000-000000000011'::uuid, 'db000000-0000-4000-8000-000000000006'::uuid,
     NULL::varchar, 'Mới tiếp nhận', NULL::bigint, 'd2000000-0000-4000-8000-000000000012'::uuid, 1248),
    ('dd000000-0000-4000-8000-000000000012'::uuid, 'db000000-0000-4000-8000-000000000006'::uuid,
     'Mới tiếp nhận', 'Thắng', 1036800::bigint, 'd2000000-0000-4000-8000-000000000012'::uuid, 960),
    ('dd000000-0000-4000-8000-000000000013'::uuid, 'db000000-0000-4000-8000-000000000007'::uuid,
     NULL::varchar, 'Mới tiếp nhận', NULL::bigint, 'd2000000-0000-4000-8000-000000000012'::uuid, 552),
    ('dd000000-0000-4000-8000-000000000014'::uuid, 'db000000-0000-4000-8000-000000000007'::uuid,
     'Mới tiếp nhận', 'Thua', 691200::bigint, 'd2000000-0000-4000-8000-000000000012'::uuid, 360)
) AS x(id, deal, tu, den, giay, boi, gio)
ON CONFLICT (id) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────────────────
-- 12. Mười bốn hoạt động
--
-- ck_act_toi_da_mot_dich: một hoạt động gắn vào lead HOẶC deal, không cả hai.
-- ck_act_remind: có hẹn nhắc thì phải có mốc, không hẹn thì không được có mốc.
-- Bốn việc để mốc nhắc ở tương lai gần, cho màn "Việc cần làm" có nội dung.
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO sales.activities (id, tenant_id, contact_id, lead_id, deal_id, type, subject, content,
                              outcome, source, performed_by, performed_at, remind_at,
                              remind_user_id, remind_status, created_at, updated_at)
SELECT x.id, 'd1000000-0000-4000-8000-000000000001', x.k, x.lead, x.deal, x.loai, x.tieu_de, x.noi,
       x.kq, 'MANUAL', x.boi,
       CASE WHEN x.lam IS NOT NULL THEN now() - (x.lam || ' hours')::interval END,
       CASE WHEN x.nhac IS NOT NULL THEN now() + (x.nhac || ' hours')::interval END,
       CASE WHEN x.nhac IS NOT NULL THEN x.boi END,
       CASE WHEN x.nhac IS NOT NULL THEN 'PENDING' ELSE 'NONE' END,
       now() - (x.tao || ' hours')::interval, now() - (x.tao || ' hours')::interval
FROM (VALUES
    ('dc000000-0000-4000-8000-000000000001'::uuid, 'd4000000-0000-4000-8000-000000000008'::uuid,
     NULL::uuid, 'db000000-0000-4000-8000-000000000001'::uuid, 'QUOTE',
     'Gửi báo giá 12 máy lạnh', 'Báo giá 186 triệu kèm phí lắp đặt và sơ đồ công suất từng phòng.',
     'DONE'::varchar, 'd2000000-0000-4000-8000-000000000012'::uuid, 96::int, NULL::int, 100),
    ('dc000000-0000-4000-8000-000000000002'::uuid, 'd4000000-0000-4000-8000-000000000008'::uuid,
     NULL::uuid, 'db000000-0000-4000-8000-000000000001'::uuid, 'CALL',
     'Gọi theo dõi báo giá', 'Bên khách đang chờ duyệt ngân sách, hẹn trả lời đầu tháng sau.',
     'DONE'::varchar, 'd2000000-0000-4000-8000-000000000012'::uuid, 20::int, 18::int, 24),
    ('dc000000-0000-4000-8000-000000000003'::uuid, 'd4000000-0000-4000-8000-000000000013'::uuid,
     'da000000-0000-4000-8000-000000000004'::uuid, NULL::uuid, 'MEETING',
     'Khảo sát mặt bằng nhà hàng', 'Đo khu bếp và chỗ đặt tủ đông, kiểm tra nguồn điện ba pha.',
     NULL::varchar, 'd2000000-0000-4000-8000-000000000011'::uuid, NULL::int, 40::int, 30),
    ('dc000000-0000-4000-8000-000000000004'::uuid, 'd4000000-0000-4000-8000-000000000001'::uuid,
     NULL::uuid, 'db000000-0000-4000-8000-000000000003'::uuid, 'CALL',
     'Tư vấn chọn công suất', 'Phòng 18 mét vuông, tư vấn máy 1 HP. Khách xin thêm thời gian bàn với gia đình.',
     'DONE'::varchar, 'd2000000-0000-4000-8000-000000000011'::uuid, 12::int, 24::int, 14),
    ('dc000000-0000-4000-8000-000000000005'::uuid, 'd4000000-0000-4000-8000-000000000004'::uuid,
     NULL::uuid, NULL::uuid, 'CALL',
     'Gọi xin lỗi vì giao trễ', 'Đã xin lỗi và tặng phiếu giảm 300.000. Khách đồng ý bỏ qua.',
     'DONE'::varchar, 'd2000000-0000-4000-8000-000000000012'::uuid, 44::int, NULL::int, 46),
    ('dc000000-0000-4000-8000-000000000006'::uuid, 'd4000000-0000-4000-8000-000000000004'::uuid,
     NULL::uuid, 'db000000-0000-4000-8000-000000000006'::uuid, 'NOTE',
     'Đã giao và lắp xong', 'Thợ lắp xong tủ lạnh, khách ký biên bản nghiệm thu.',
     'DONE'::varchar, 'd2000000-0000-4000-8000-000000000012'::uuid, 960::int, NULL::int, 962),
    ('dc000000-0000-4000-8000-000000000007'::uuid, 'd4000000-0000-4000-8000-000000000002'::uuid,
     'da000000-0000-4000-8000-000000000002'::uuid, NULL::uuid, 'CALL',
     'Gọi tư vấn trả góp', 'Khách không bắt máy hai lần, đã để lại tin nhắn.',
     'NO_ANSWER'::varchar, 'd2000000-0000-4000-8000-000000000012'::uuid, 2::int, 4::int, 3),
    ('dc000000-0000-4000-8000-000000000008'::uuid, 'd4000000-0000-4000-8000-000000000011'::uuid,
     'da000000-0000-4000-8000-000000000006'::uuid, NULL::uuid, 'EMAIL',
     'Gửi bảng khuyến mãi tháng', 'Gửi bảng giá máy giặt kèm chương trình giảm giá đang chạy.',
     'DONE'::varchar, 'd2000000-0000-4000-8000-000000000011'::uuid, 200::int, NULL::int, 202),
    ('dc000000-0000-4000-8000-000000000009'::uuid, 'd4000000-0000-4000-8000-000000000014'::uuid,
     'da000000-0000-4000-8000-000000000008'::uuid, NULL::uuid, 'CALL',
     'Gọi chốt đơn máy lạnh âm trần', 'Khách báo đã mua nơi khác vì bên đó giao trong hai ngày.',
     'NOT_INTERESTED'::varchar, 'd2000000-0000-4000-8000-000000000012'::uuid, 380::int, NULL::int, 382),
    ('dc000000-0000-4000-8000-000000000010'::uuid, 'd4000000-0000-4000-8000-000000000010'::uuid,
     'da000000-0000-4000-8000-000000000010'::uuid, NULL::uuid, 'NOTE',
     'Xử lý bảo hành xong', 'Thợ sửa ống thoát nước bị gập, không tính phí. Khách quay lại hỏi mua thêm.',
     'DONE'::varchar, 'd2000000-0000-4000-8000-000000000012'::uuid, 44::int, NULL::int, 46),
    ('dc000000-0000-4000-8000-000000000011'::uuid, 'd4000000-0000-4000-8000-000000000003'::uuid,
     NULL::uuid, NULL::uuid, 'NOTE',
     'Mở phiếu đổi nồi chiên', 'Đã nhận ảnh sản phẩm móp, mở phiếu đổi theo chính sách 10 ngày.',
     'DONE'::varchar, 'd2000000-0000-4000-8000-000000000011'::uuid, 2::int, 6::int, 2),
    ('dc000000-0000-4000-8000-000000000012'::uuid, 'd4000000-0000-4000-8000-000000000016'::uuid,
     'da000000-0000-4000-8000-000000000005'::uuid, NULL::uuid, 'MEETING',
     'Hẹn khảo sát sáng thứ bảy', 'Khách hẹn 9 giờ sáng thứ bảy tại nhà hàng.',
     NULL::varchar, 'd2000000-0000-4000-8000-000000000011'::uuid, NULL::int, 60::int, 16),
    ('dc000000-0000-4000-8000-000000000013'::uuid, 'd4000000-0000-4000-8000-000000000009'::uuid,
     NULL::uuid, NULL::uuid, 'CALL',
     'Gọi hẹn thay lõi máy lọc nước', 'Chưa gọi được, khách đang trong giờ làm.',
     'RESCHEDULED'::varchar, 'd2000000-0000-4000-8000-000000000011'::uuid, 4::int, 10::int, 5),
    ('dc000000-0000-4000-8000-000000000014'::uuid, 'd4000000-0000-4000-8000-000000000007'::uuid,
     NULL::uuid, 'db000000-0000-4000-8000-000000000002'::uuid, 'NOTE',
     'Khách chốt tại cửa hàng', 'Thanh toán một lần, lấy hàng ngay.',
     'DONE'::varchar, 'd2000000-0000-4000-8000-000000000011'::uuid, 480::int, NULL::int, 482)
) AS x(id, k, lead, deal, loai, tieu_de, noi, kq, boi, lam, nhac, tao)
ON CONFLICT (id) DO NOTHING;

-- ─────────────────────────────────────────────────────────────────────────────
-- 13. Nhật ký kiểm toán
--
-- Cho màn kiểm toán của doanh nghiệp và của nền tảng. Khoá chính là dãy tự tăng
-- nên không viết cứng định danh được — chống trùng bằng NOT EXISTS.
-- ─────────────────────────────────────────────────────────────────────────────
INSERT INTO platform.audit_logs (tenant_id, actor_type, actor_user_id, action, entity_type,
                                 entity_id, severity, ip_address, created_at, updated_at)
SELECT 'd1000000-0000-4000-8000-000000000001', 'USER', x.boi, x.hanh_dong, x.doi_tuong, x.dinh_danh,
       x.muc, '192.168.1.24'::inet,
       now() - (x.gio || ' hours')::interval, now() - (x.gio || ' hours')::interval
FROM (VALUES
    ('d2000000-0000-4000-8000-000000000011'::uuid, 'CONTACT_CREATED',       'CONTACT',
     'd4000000-0000-4000-8000-000000000016'::uuid, 'INFO',     600),
    ('d2000000-0000-4000-8000-000000000012'::uuid, 'LEAD_CONVERTED',        'LEAD',
     'da000000-0000-4000-8000-000000000003'::uuid, 'INFO',     120),
    ('d2000000-0000-4000-8000-000000000012'::uuid, 'DEAL_STAGE_CHANGED',    'DEAL',
     'db000000-0000-4000-8000-000000000001'::uuid, 'INFO',      48),
    ('d2000000-0000-4000-8000-000000000011'::uuid, 'CONVERSATION_ASSIGNED', 'CONVERSATION',
     'd6000000-0000-4000-8000-000000000003'::uuid, 'INFO',       5),
    ('d2000000-0000-4000-8000-000000000012'::uuid, 'DEAL_WON',              'DEAL',
     'db000000-0000-4000-8000-000000000006'::uuid, 'INFO',     960),
    ('d2000000-0000-4000-8000-000000000012'::uuid, 'DEAL_LOST',             'DEAL',
     'db000000-0000-4000-8000-000000000007'::uuid, 'WARNING',  360)
) AS x(boi, hanh_dong, doi_tuong, dinh_danh, muc, gio)
WHERE NOT EXISTS (
    SELECT 1 FROM platform.audit_logs a
     WHERE a.tenant_id = 'd1000000-0000-4000-8000-000000000001'
       AND a.action = x.hanh_dong AND a.entity_id = x.dinh_danh);

INSERT INTO platform.audit_logs (tenant_id, actor_type, actor_user_id, action, entity_type,
                                 entity_id, severity, created_at, updated_at)
SELECT x.tenant, 'PLATFORM_ADMIN', 'a0000000-0000-4000-8000-000000000099', x.hanh_dong, 'TENANT',
       x.tenant, x.muc, now() - (x.gio || ' hours')::interval, now() - (x.gio || ' hours')::interval
FROM (VALUES
    ('d1000000-0000-4000-8000-000000000001'::uuid, 'TENANT_PLAN_CHANGED', 'INFO',     3600),
    ('d1000000-0000-4000-8000-000000000002'::uuid, 'TENANT_PLAN_CHANGED', 'INFO',     2160),
    ('d1000000-0000-4000-8000-000000000004'::uuid, 'TENANT_SUSPENDED',    'CRITICAL',  432)
) AS x(tenant, hanh_dong, muc, gio)
WHERE NOT EXISTS (
    SELECT 1 FROM platform.audit_logs a
     WHERE a.tenant_id = x.tenant AND a.action = x.hanh_dong AND a.actor_type = 'PLATFORM_ADMIN');

-- ─────────────────────────────────────────────────────────────────────────────
-- 14. Doanh nghiệp thứ hai — vài khách để cổng quản trị không có hàng rỗng
-- ─────────────────────────────────────────────────────────────────────────────
SELECT set_config('app.tenant_id', 'd1000000-0000-4000-8000-000000000002', false);

INSERT INTO engagement.contacts (id, tenant_id, full_name, email, phone, primary_channel,
                                 status, last_contacted_at, consent_marketing, consent_granted,
                                 created_at, updated_at)
VALUES
    ('d4000000-0000-4000-8000-000000000101', 'd1000000-0000-4000-8000-000000000002',
     'Nguyễn Hoài An', 'an.nguyen@gmail.com', '0905221133', 'WEB_WIDGET', 'ACTIVE',
     now() - interval '12 days', false, false, now() - interval '40 days', now() - interval '12 days'),
    ('d4000000-0000-4000-8000-000000000102', 'd1000000-0000-4000-8000-000000000002',
     'Lê Bảo Châu', NULL, '0918554422', 'WEB_WIDGET', 'ACTIVE',
     now() - interval '5 days', false, false, now() - interval '22 days', now() - interval '5 days'),
    ('d4000000-0000-4000-8000-000000000103', 'd1000000-0000-4000-8000-000000000002',
     'Vũ Thị Diễm My', 'my.vu@gmail.com', '0932887744', 'WEB_WIDGET', 'ACTIVE',
     now() - interval '2 days', true, false, now() - interval '9 days', now() - interval '2 days')
ON CONFLICT (id) DO NOTHING;

UPDATE platform.usage_records u
   SET used_value = (SELECT count(*) FROM platform.users x
                      WHERE x.tenant_id = u.tenant_id AND x.deleted_at IS NULL),
       last_calculated_at = now()
 WHERE u.metric = 'USER' AND u.tenant_id = 'd1000000-0000-4000-8000-000000000002';

RESET ALL;

COMMIT;

-- ─────────────────────────────────────────────────────────────────────────────
-- Đếm lại để biết đã nạp đúng chưa
-- ─────────────────────────────────────────────────────────────────────────────
SELECT 'doanh nghiep'  AS bang, count(*) FROM platform.tenants
UNION ALL SELECT 'nguoi dung',   count(*) FROM platform.users
UNION ALL SELECT 'khach hang',   count(*) FROM engagement.contacts
UNION ALL SELECT 'hoi thoai',    count(*) FROM engagement.conversations
UNION ALL SELECT 'tin nhan',     count(*) FROM engagement.messages
UNION ALL SELECT 'the',          count(*) FROM engagement.tags
UNION ALL SELECT 'ghi chu',      count(*) FROM engagement.contact_notes
UNION ALL SELECT 'lead',         count(*) FROM sales.leads
UNION ALL SELECT 'deal',         count(*) FROM sales.deals
UNION ALL SELECT 'lich su gd',   count(*) FROM sales.deal_stage_history
UNION ALL SELECT 'hoat dong',    count(*) FROM sales.activities
UNION ALL SELECT 'kiem toan',    count(*) FROM platform.audit_logs
UNION ALL SELECT 'diem lead (de trong co y)',  count(*) FROM sales.lead_scores
UNION ALL SELECT 'so lieu AI (de trong co y)', count(*) FROM analytics.metrics_daily;
