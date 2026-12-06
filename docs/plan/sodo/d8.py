import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib_sodo import bang, cao_bang, vung, noi_mau, ghichu, trang, MAU

V, A, N = [], [], []
VW, VH = 1280, 1120
W = 250

T = {
"tenants": ("tenants", [
    ("PK","id","uuid"), ("","name","varchar(200)"), ("","slug","varchar(64)"),
    ("","industry","varchar(100)"), ("","ai_tone","varchar(30)"),
    ("","lead_score_threshold","smallint"), ("","status","varchar(30)")]),
"plans": ("subscription_plans", [
    ("PK","id","uuid"), ("","code","varchar(30)"), ("","monthly_price_vnd","numeric(14,2)"),
    ("","conversation_quota","int"), ("","ai_token_quota","bigint"),
    ("","max_users","int"), ("","max_documents","int"), ("","storage_mb","int")]),
"subs": ("tenant_subscriptions", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("FK","plan_id","uuid"),
    ("","status","varchar(30)"), ("","period_start","timestamptz"),
    ("","period_end","timestamptz"), ("","auto_renew","boolean"),
    ("","scheduled_plan_id","uuid")]),
"usage": ("usage_records", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("FK","subscription_id","uuid"),
    ("","metric","varchar(30)"), ("","used_value","bigint"), ("","quota_value","bigint")]),
"users": ("users", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("","email","varchar(255)"),
    ("","password_hash","varchar(255)"), ("","full_name","varchar(200)"),
    ("","scope","varchar(20)"), ("","status","varchar(30)"),
    ("","last_login_at","timestamptz")]),
"roles": ("roles", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("","code","varchar(30)"),
    ("","name","varchar(100)"), ("","permissions","jsonb"), ("","is_system","boolean")]),
"urole": ("user_roles", [
    ("PK","user_id","uuid"), ("PK","role_id","uuid"), ("","tenant_id","uuid"),
    ("","granted_by","uuid"), ("","granted_at","timestamptz")]),
"pres": ("user_presence", [
    ("PK","user_id","uuid"), ("","tenant_id","uuid"), ("","last_active_at","timestamptz")]),
"audit": ("audit_logs", [
    ("PK","id","bigint"), ("","tenant_id","uuid"), ("","actor_type","varchar(20)"),
    ("","action","varchar(60)"), ("","entity_type","varchar(50)"),
    ("","before_data","jsonb"), ("","after_data","jsonb"), ("","severity","varchar(20)")]),
"eras": ("data_erasure_requests", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("","contact_id","uuid"),
    ("","status","varchar(30)"), ("","items","jsonb"), ("","legal_basis","text"),
    ("","certificate_uri","text")]),
"outbox": ("outbox_events", [
    ("PK","id","bigint"), ("","tenant_id","uuid"), ("","aggregate_type","varchar(50)"),
    ("","event_type","varchar(60)"), ("","topic","varchar(60)"), ("","payload","jsonb"),
    ("","published_at","timestamptz"), ("","attempt_count","smallint")]),
"met": ("metrics_daily", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("","metric_date","date"),
    ("","channel_id","uuid"), ("","branch","varchar(30)"),
    ("","conversation_count","int"), ("","ai_handled_count","int"),
    ("","cost_vnd","numeric(16,4)"), ("","latency_p95_ms","int")]),
"topic": ("topic_conversations", [
    ("PK","tenant_id","uuid"), ("PK","stat_date","date"), ("PK","dimension","varchar(10)"),
    ("PK","topic_key","varchar(100)"), ("","topic_label","varchar(200)"),
    ("FK","conversation_id","uuid"), ("","turn_count","int")]),
"pev": ("processed_events", [
    ("PK","consumer_group","varchar(60)"), ("PK","event_id","bigint"),
    ("","tenant_id","uuid"), ("","processed_at","timestamptz")]),
}

V.append(vung( 40, 190, 290, 760, "DOANH NGHIỆP & THUÊ BAO", "nghiepvu"))
V.append(vung(350, 190, 290, 640, "TÀI KHOẢN & PHÂN QUYỀN",  "khach"))
V.append(vung(660, 190, 290, 580, "TUÂN THỦ & SỰ KIỆN",      "canhbao"))
V.append(vung(970, 190, 270, 550, "SỐ LIỆU TỔNG HỢP",        "dulieu"))

P = {}
def dat(k, x, y, mau):
    ten, cot = T[k]
    P[k] = (x, y, cao_bang(cot))
    N.append(bang(x, y, W, ten, cot, mau))

dat("tenants", 60, 230, "nghiepvu"); dat("plans",  60, 415, "nghiepvu")
dat("subs",    60, 605, "nghiepvu"); dat("usage",  60, 795, "nghiepvu")
dat("users",  370, 230, "khach");    dat("roles", 370, 415, "khach")
dat("urole",  370, 575, "khach");    dat("pres",  370, 720, "khach")
dat("audit",  680, 230, "canhbao");  dat("eras",  680, 415, "canhbao")
dat("outbox", 680, 590, "canhbao")
dat("met",    990, 230, "dulieu");   dat("topic", 990, 435, "dulieu")
dat("pev",    990, 610, "dulieu")

LAM, TIM, DO, CHAM = MAU["nghiepvu"], MAU["khach"], MAU["canhbao"], MAU["dulieu"]
A.append(noi_mau([(185, 415 + P["plans"][2]), (185, 605)], LAM))
A.append(noi_mau([(185, 605 + P["subs"][2]),  (185, 795)], LAM))
A.append(noi_mau([(370, 310), (360, 310), (360, 620), (370, 620)], TIM))
A.append(noi_mau([(495, 415 + P["roles"][2]), (495, 575)], TIM))
A.append(noi_mau([(620, 330), (630, 330), (630, 750), (620, 750)], TIM))

N.append(ghichu(40, 980, 1200, [
    "Mọi bảng nghiệp vụ đều có cột tenant_id và bật RLS — không vẽ thành khoá ngoại để hình",
    "khỏi rối. Ba ngoại lệ: tenants (chính nó là tenant, chính sách so trên id),",
    "subscription_plans (danh mục dùng chung, không bật RLS, crm_app chỉ có SELECT), và",
    "analytics.processed_events (có tenant_id nhưng KHÔNG bật RLS — consumer đọc xuyên tenant).",
    "analytics.topic_conversations.conversation_id trỏ sang engagement.conversations — xem Hình 4.9.",
]))

html = trang(
    slug="lop-du-lieu-nen-tang", eyebrow="Chương 4 · Hình 4.8",
    title="Mô hình dữ liệu — nền tảng và số liệu",
    subtitle="Mười bốn bảng thuộc schema platform và analytics, do java-core sở hữu. Đây là "
             "tầng vận hành: doanh nghiệp dùng chung hệ thống, gói thuê bao và hạn mức, tài "
             "khoản và phân quyền, nhật ký kiểm toán, hộp thư đi sự kiện, và các bảng tổng hợp "
             "số liệu hằng ngày.",
    desc="Sơ đồ lớp dữ liệu tầng nền tảng: doanh nghiệp, thuê bao, tài khoản, kiểm toán, số liệu.",
    colophon="Nguồn: java-core/src/main/resources/db/migration/*.sql — đếm trực tiếp, 21/11/2026",
    vw=VW, vh=VH, body="\n".join(V + A + N))

pathlib.Path(__file__).with_name("d8.html").write_text(html, encoding="utf-8")
print("viet d8.html")
