import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib_sodo import bang, cao_bang, vung, noi_mau, ghichu, trang, MAU

V, A, N = [], [], []
VW, VH = 1280, 1330
W = 250

T = {
"contacts": ("contacts", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("","full_name","varchar(200)"),
    ("","email","varchar(255)"), ("","phone","varchar(20)"), ("","company","varchar(200)"),
    ("","owner_user_id","uuid"), ("","status","varchar(30)")]),
"notes": ("contact_notes", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("FK","contact_id","uuid"),
    ("","author_user_id","uuid"), ("","content","text"), ("","is_pinned","boolean")]),
"tags": ("tags", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("","name","varchar(50)"),
    ("","color","varchar(7)"), ("","usage_count","int")]),
"ctags": ("contact_tags", [
    ("PK","contact_id","uuid"), ("PK","tag_id","uuid"), ("","tenant_id","uuid"),
    ("","tagged_by","uuid"), ("","tagged_at","timestamptz")]),
"chan": ("channels", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("","type","varchar(30)"),
    ("","name","varchar(150)"), ("","widget_key","varchar(64)"),
    ("","status","varchar(30)"), ("","credential_encrypted","bytea"),
    ("","config","jsonb")]),
"ident": ("channel_identities", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("FK","channel_id","uuid"),
    ("FK","contact_id","uuid"), ("","external_user_id","varchar(255)"),
    ("","display_name","varchar(200)")]),
"conv": ("conversations", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("FK","channel_id","uuid"),
    ("FK","contact_id","uuid"), ("","status","varchar(30)"),
    ("","assigned_user_id","uuid"), ("","handover_reason","varchar(30)"),
    ("","primary_intent","varchar(50)"), ("","csat_score","smallint")]),
"msg": ("messages", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("FK","conversation_id","uuid"),
    ("","sender_type","varchar(20)"), ("","direction","varchar(10)"),
    ("","content","text"), ("↗","ai_interaction_id","uuid")]),
"hand": ("handoff_events", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("FK","conversation_id","uuid"),
    ("","direction","varchar(20)"), ("","reason","varchar(30)"),
    ("","triggered_by","varchar(20)"), ("","to_user_id","uuid")]),
"leads": ("leads", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("FK","contact_id","uuid"),
    ("FK","source_conversation_id","uuid"), ("","source","varchar(30)"),
    ("","status","varchar(30)"), ("","current_score","smallint"),
    ("","owner_user_id","uuid")]),
"lscore": ("lead_scores", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("FK","lead_id","uuid"),
    ("","score","smallint"), ("","model_version","varchar(50)"),
    ("","top_factors","jsonb"), ("","confidence","varchar(10)")]),
"act": ("activities", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("FK","contact_id","uuid"),
    ("FK","lead_id","uuid"), ("FK","deal_id","uuid"), ("","type","varchar(30)"),
    ("","subject","varchar(200)"), ("","remind_at","timestamptz")]),
"pipe": ("pipelines", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("","name","varchar(150)"),
    ("","is_default","boolean"), ("","is_active","boolean")]),
"stage": ("deal_stages", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("FK","pipeline_id","uuid"),
    ("","name","varchar(100)"), ("","position","smallint"),
    ("","probability","smallint"), ("","is_won","boolean"), ("","is_lost","boolean")]),
"deals": ("deals", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("FK","lead_id","uuid"),
    ("FK","contact_id","uuid"), ("FK","stage_id","uuid"), ("","title","varchar(200)"),
    ("","amount","numeric(18,2)"), ("","status","varchar(20)"),
    ("","owner_user_id","uuid")]),
"hist": ("deal_stage_history", [
    ("PK","id","uuid"), ("","tenant_id","uuid"), ("FK","deal_id","uuid"),
    ("","from_stage_id","uuid"), ("","to_stage_id","uuid"),
    ("","duration_seconds","bigint")]),
}

V.append(vung( 40, 190, 290, 680, "LIÊN HỆ, THẺ, GHI CHÚ", "khach"))
V.append(vung(350, 190, 290, 945, "KÊNH & HỘI THOẠI",      "nghiepvu"))
V.append(vung(660, 190, 290, 600, "LEAD & HOẠT ĐỘNG",      "cong"))
V.append(vung(970, 190, 270, 740, "PHỄU & GIAO DỊCH",      "ai"))

P = {}
def dat(k, x, y, mau):
    ten, cot = T[k]
    P[k] = (x, y, cao_bang(cot))
    N.append(bang(x, y, W, ten, cot, mau))

dat("contacts",  60, 230, "khach");  dat("notes",  60, 420, "khach")
dat("tags",      60, 580, "khach");  dat("ctags",  60, 725, "khach")
dat("chan",     370, 230, "nghiepvu"); dat("ident", 370, 420, "nghiepvu")
dat("conv",     370, 590, "nghiepvu"); dat("msg",   370, 800, "nghiepvu")
dat("hand",     370, 975, "nghiepvu")
dat("leads",    680, 230, "cong");   dat("lscore", 680, 420, "cong")
dat("act",      680, 595, "cong")
dat("pipe",     990, 230, "ai");     dat("stage",  990, 375, "ai")
dat("deals",    990, 565, "ai");     dat("hist",   990, 770, "ai")

TIM, LAM, CAM, LUC = MAU["khach"], MAU["nghiepvu"], MAU["cong"], MAU["ai"]
A.append(noi_mau([(185, 230 + P["contacts"][2]), (185, 420)], TIM))
A.append(noi_mau([(185, 580 + P["tags"][2]),     (185, 725)], TIM))
A.append(noi_mau([(310, 320), (340, 320), (340, 770), (310, 770)], TIM))
A.append(noi_mau([(495, 230 + P["chan"][2]), (495, 420)], LAM))
A.append(noi_mau([(495, 420 + P["ident"][2]), (495, 590)], LAM))
A.append(noi_mau([(495, 590 + P["conv"][2]), (495, 800)], LAM))
A.append(noi_mau([(620, 300), (626, 300), (626, 640), (620, 640)], LAM))
A.append(noi_mau([(620, 700), (638, 700), (638, 1030), (620, 1030)], LAM))
A.append(noi_mau([(805, 230 + P["leads"][2]), (805, 420)], CAM))
A.append(noi_mau([(930, 300), (960, 300), (960, 620), (970, 620)], CAM))
A.append(noi_mau([(1105, 230 + P["pipe"][2]),  (1105, 375)], LUC))
A.append(noi_mau([(1105, 375 + P["stage"][2]), (1105, 565)], LUC))
A.append(noi_mau([(1105, 565 + P["deals"][2]), (1105, 770)], LUC))

N.append(ghichu(40, 1180, 1200, [
    "Mọi bảng đều có tenant_id và bật RLS — không vẽ thành khoá ngoại để hình khỏi rối.",
    "Chỉ vẽ các khoá ngoại tạo nên cấu trúc; các khoá còn lại đọc theo dấu FK trong ô.",
    "Dấu ↗ ở messages.ai_interaction_id là tham chiếu bắc qua làn AI, cố tình KHÔNG có khoá",
    "ngoại (ADR-0002) — xem Hình 4.7. Chiều ngược lại là ai.ai_interactions.message_id.",
]))

html = trang(
    slug="lop-du-lieu-nghiep-vu", eyebrow="Chương 4 · Hình 4.9",
    title="Mô hình dữ liệu — liên hệ, hội thoại và bán hàng",
    subtitle="Mười sáu bảng thuộc schema engagement và sales. Đây là tầng nghiệp vụ khách hàng: "
             "từ liên hệ và kênh trò chuyện, qua hội thoại và tin nhắn, tới lead, phễu bán hàng "
             "và giao dịch. Cột source_conversation_id của leads là chỗ một cuộc trò chuyện với "
             "chatbot trở thành một cơ hội bán hàng.",
    desc="Sơ đồ lớp dữ liệu tầng nghiệp vụ: liên hệ, kênh, hội thoại, tin nhắn, lead, phễu, "
         "giao dịch.",
    colophon="Nguồn: java-core/src/main/resources/db/migration/*.sql — đếm trực tiếp, 21/11/2026",
    vw=VW, vh=VH, body="\n".join(V + A + N))

pathlib.Path(__file__).with_name("d9.html").write_text(html, encoding="utf-8")
print("viet d9.html")
