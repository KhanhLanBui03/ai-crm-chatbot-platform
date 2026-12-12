import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from lib_sodo import bang, cao_bang, vung, noi_mau, ghichu, trang, MAU

V, A, N = [], [], []
VW, VH = 1280, 1200
W = 250

# ── các bảng, cột chọn lọc (khoá chính + cột đáng kể; đủ 139 cột xem erd-mermaid) ──
T = {}
T["kdoc"] = ("knowledge_documents", [
    ("PK", "id", "uuid"), ("", "tenant_id", "uuid"), ("", "title", "varchar(255)"),
    ("", "source_type", "varchar(30)"), ("", "status", "varchar(30)"),
    ("", "chunk_count", "int"), ("", "version", "int")])
T["kchunk"] = ("knowledge_chunks", [
    ("PK", "id", "uuid"), ("", "tenant_id", "uuid"), ("FK", "document_id", "uuid"),
    ("", "chunk_index", "int"), ("", "content", "text"),
    ("", "content_segmented", "tsvector"), ("", "embedding", "vector(1024)")])
T["inter"] = ("ai_interactions", [
    ("PK", "id", "uuid"), ("", "tenant_id", "uuid"),
    ("↗", "conversation_id", "uuid"), ("↗", "message_id", "uuid"),
    ("", "branch", "varchar(30)"), ("", "intent", "varchar(50)"),
    ("", "intent_confidence", "numeric(4,3)"), ("", "is_answered", "boolean"),
    ("", "cost_vnd", "numeric(16,4)"), ("", "latency_ms", "int")])
T["fb"] = ("ai_feedback", [
    ("PK", "id", "uuid"), ("", "tenant_id", "uuid"), ("FK", "ai_interaction_id", "uuid"),
    ("", "rater_type", "varchar(20)"), ("", "rating", "varchar(20)"),
    ("", "reason_code", "varchar(30)")])
T["pev"] = ("processed_events", [
    ("PK", "consumer_group", "varchar(60)"), ("PK", "event_id", "bigint"),
    ("", "tenant_id", "uuid"), ("", "aggregate_id", "uuid"),
    ("", "processed_at", "timestamptz")])
T["tool"] = ("ai_tool_calls", [
    ("PK", "id", "bigint"), ("", "tenant_id", "uuid"), ("FK", "ai_interaction_id", "uuid"),
    ("FK", "mcp_server_id", "uuid"), ("", "tool_name", "varchar(100)"),
    ("", "risk_level", "varchar(20)"), ("", "decision", "varchar(20)"),
    ("", "approval_status", "varchar(20)")])
T["mcp"] = ("mcp_servers", [
    ("PK", "id", "uuid"), ("", "tenant_id", "uuid"), ("", "name", "varchar(150)"),
    ("", "endpoint_url", "text"), ("", "transport", "varchar(20)"),
    ("", "auth_type", "varchar(20)"), ("", "credential_encrypted", "bytea"),
    ("", "allowed_tools", "text[]")])
T["run"] = ("topic_cluster_runs", [
    ("PK", "id", "uuid"), ("", "tenant_id", "uuid"), ("", "window_from", "timestamptz"),
    ("", "window_to", "timestamptz"), ("", "conversation_count", "int"),
    ("", "status", "varchar(10)"), ("", "k", "int"), ("", "silhouette", "numeric(5,4)")])
T["clu"] = ("topic_clusters", [
    ("FK", "run_id", "uuid"), ("PK", "cluster_id", "uuid"), ("", "tenant_id", "uuid"),
    ("", "label", "varchar(200)"), ("", "size", "int")])
T["asg"] = ("topic_cluster_assignments", [
    ("PK", "run_id", "uuid"), ("FK", "cluster_id", "uuid"), ("", "tenant_id", "uuid"),
    ("↗", "conversation_id", "uuid")])
T["conv"] = ("engagement.conversations", [
    ("PK", "id", "uuid"), ("", "tenant_id", "uuid"), ("", "status", "varchar(30)")])
T["msg"] = ("engagement.messages", [
    ("PK", "id", "uuid"), ("", "tenant_id", "uuid"), ("↗", "ai_interaction_id", "uuid")])

# ── vùng ─────────────────────────────────────────────────────────────────────
V.append(vung( 40, 190, 290, 390, "KHO TRI THỨC · schema knowledge", "suyluan"))
V.append(vung(350, 190, 290, 560, "XỬ LÝ MỘT LƯỢT · schema ai",      "ai"))
V.append(vung(660, 190, 290, 400, "GỌI CÔNG CỤ NGOÀI",               "cong"))
V.append(vung(970, 190, 270, 490, "PHÂN CỤM CHỦ ĐỀ · schema ai",     "dulieu"))
V.append(vung( 40, 830, 1200, 200, "LÀN CRM — bảng của java-core, vẽ mờ để chỉ chỗ", "nghiepvu"))

# ── đặt bảng ─────────────────────────────────────────────────────────────────
P = {}
def dat(k, x, y, mau, mo=False):
    ten, cot = T[k]
    P[k] = (x, y, cao_bang(cot))
    N.append(bang(x, y, W, ten, cot, mau, mo))

dat("kdoc",  60, 230, "suyluan");  dat("kchunk",  60, 415, "suyluan")
dat("inter", 370, 230, "ai");      dat("fb",     370, 450, "ai")
dat("pev",   370, 610, "ai")
dat("tool",  680, 230, "cong");    dat("mcp",    680, 420, "cong")
dat("run",   980, 230, "dulieu");  dat("clu",    980, 410, "dulieu")
dat("asg",   980, 540, "dulieu")
dat("conv",  300, 870, "nghiepvu", True)
dat("msg",   700, 870, "nghiepvu", True)

NGOC, LUC, CAM, CHAM, DO = (MAU["suyluan"], MAU["ai"], MAU["cong"],
                            MAU["dulieu"], MAU["canhbao"])

# khoá ngoại THẬT trong cùng một làn
A.append(noi_mau([(185, 230 + P["kdoc"][2]), (185, 415)], NGOC))
A.append(noi_mau([(495, 230 + P["inter"][2]), (495, 450)], LUC))
A.append(noi_mau([(620, 290), (680, 290)], LUC))
A.append(noi_mau([(805, 420), (805, 230 + P["tool"][2])], CAM))
A.append(noi_mau([(1105, 230 + P["run"][2]), (1105, 410)], CHAM))
A.append(noi_mau([(1105, 410 + P["clu"][2]), (1105, 540)], CHAM))

# tham chiếu LOGIC bắc qua hai làn — KHÔNG có khoá ngoại
# đi trong KHE 330–350 giữa hai vùng, không xuyên qua ô nào
A.append(noi_mau([(370, 290), (336, 290), (336, 800), (360, 800), (360, 870)], DO,
                 dash=True, nhan="conversation_id", nhan_at=(336, 772)))
A.append(noi_mau([(370, 305), (348, 305), (348, 790), (760, 790), (760, 870)], DO,
                 dash=True, nhan="message_id", nhan_at=(560, 786)))
A.append(noi_mau([(980, 595), (950, 595), (950, 810), (470, 810), (470, 870)], DO,
                 dash=True, nhan="conversation_id", nhan_at=(700, 806)))

N.append(ghichu(40, 1060, 760, [
    "Ba đường đứt là tham chiếu LOGIC: cột có mang khoá của làn kia nhưng",
    "KHÔNG khai báo khoá ngoại. Vai trò ai_app không được cấp cả quyền USAGE",
    "trên schema engagement (ADR-0002). Chiều ngược lại cũng vậy:",
    "engagement.messages.ai_interaction_id trỏ sang ai.ai_interactions, cũng không FK.",
]))

html = trang(
    slug="lop-du-lieu-ai", eyebrow="Chương 4 · Hình 4.7",
    title="Mô hình dữ liệu — làn AI",
    subtitle="Mười bảng thuộc bốn schema do ai-service sở hữu, tổng 139 cột. Mỗi ô chỉ liệt kê "
             "khoá chính và các cột đáng kể; bản đầy đủ ở docs/erd-mermaid.md. Dấu ↗ đánh dấu "
             "cột trỏ sang làn CRM mà cố tình không có khoá ngoại — mất một lớp bảo đảm toàn "
             "vẹn, đổi lấy việc mô hình ngôn ngữ không có đường nào chạm thẳng vào bảng nghiệp vụ.",
    desc="Sơ đồ lớp dữ liệu của làn AI: mười bảng thuộc schema knowledge, ai và integration.",
    colophon="Nguồn: ai-service/migration/V2*.sql — đếm trực tiếp từ migration, 21/11/2026",
    vw=VW, vh=VH, body="\n".join(V + A + N))

pathlib.Path(__file__).with_name("d7.html").write_text(html, encoding="utf-8")
print("viet d7.html")
