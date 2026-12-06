package com.thesis.crm.platform.erasure;

import com.thesis.crm.platform.entity.DataErasureRequest;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

/**
 * UC041 — SQL của quy trình xoá dữ liệu cá nhân: bảng yêu cầu {@code platform.data_erasure_requests}
 * (V109) và các bảng đích phía CRM.
 *
 * <p>Vì sao một kho SQL chạm nhiều schema thay vì gọi qua service từng context: lượt xoá phía CRM phải là
 * MỘT transaction (ẩn danh danh bạ + che tin + gỡ liên kết lead cùng commit hoặc cùng rollback — đặc tả
 * 8.1 "tiến độ cho biết chính xác chỗ nào đã xong"), và các bảng đích chưa có thao tác tương ứng ở service
 * của context nào. Mọi câu lọc {@code tenant_id} tường minh (lớp thứ hai cạnh RLS); gọi trong transaction
 * đã {@code TenantTransactionScope.apply()}.
 *
 * <p>Phạm vi hội thoại của khách luôn là {@code conversations.contact_id = khách} — cùng một câu con cho
 * mọi bảng, nên xem trước và thực thi đếm trên đúng một tập.
 *
 * <p><b>Hai đường đi trong cùng một kho.</b> Bảng yêu cầu ({@link DataErasureRequest}) đi qua JPA: ít
 * dòng, đọc theo định danh, có vòng đời rõ ràng nên các bước chuyển trạng thái nằm trên chính Entity.
 * Các bảng ĐÍCH phía CRM giữ SQL thuần vì chúng là những câu {@code UPDATE} hàng loạt lọc theo một câu
 * con — qua JPA thì phải nạp từng thực thể về rồi sửa từng cái, mà một khách có thể có hàng nghìn tin
 * nhắn. Số dòng bị đụng cũng là thứ biên bản UC041 phải ghi, và câu hàng loạt trả thẳng con số đó.
 *
 * <p>Hai đường nằm trong CÙNG một transaction nên cùng commit hoặc cùng rollback. Nhưng chúng không thấy
 * thay đổi chưa ghi của nhau: lệnh JDBC chạy ngay, còn thay đổi trên Entity chỉ xuống CSDL lúc flush. Ở
 * đây không thành vấn đề vì hai đường chạm hai nhóm bảng rời nhau.
 */
@Repository
public class ErasureRepository {

    /** Một dòng yêu cầu, đã nối tên khách và tên người xác minh. */
    public record RequestRow(UUID id, UUID contactId, String contactName, String requestedBy, String legalBasis,
                             String status, String itemsJson, UUID verifiedBy, String verifiedByName,
                             Instant verifiedAt, String externalNote, Instant requestedAt, Instant startedAt,
                             Instant completedAt) {}

    /** Trạng thái danh bạ — để chặn tạo yêu cầu cho hồ sơ đã ẩn danh hoặc đã gộp. */
    public record ContactRow(UUID id, String status) {}

    static final String REDACTED_TEXT = "[Nội dung đã xoá theo yêu cầu của chủ thể dữ liệu]";
    static final String ANONYMIZED_NAME = "Khách đã ẩn danh";

    private static final String CONV_OF_CONTACT =
            "SELECT id FROM engagement.conversations WHERE tenant_id = :t AND contact_id = :k";

    /**
     * Yêu cầu kèm tên khách và tên người xác minh. {@code LEFT JOIN} vì cả hai đều có thể không còn: khách
     * có thể đã bị xoá khỏi danh bạ, người xác minh có thể đã rời công ty — mà yêu cầu xoá thì phải còn
     * nguyên để tra cứu về sau.
     */
    private static final String SELECT_REQUEST = """
            SELECT r, k.fullName, u.fullName
            FROM DataErasureRequest r
            LEFT JOIN Contact k ON k.id = r.contactId AND k.tenantId = r.tenantId
            LEFT JOIN User u ON u.id = r.identityVerifiedBy AND u.tenantId = r.tenantId
            """;

    private final NamedParameterJdbcTemplate jdbc;
    private final EntityManager em;

    public ErasureRepository(NamedParameterJdbcTemplate jdbc, EntityManager em) {
        this.jdbc = jdbc;
        this.em = em;
    }

    // ── yêu cầu ─────────────────────────────────────────────────────────────────

    public List<RequestRow> list(UUID tenantId, String status, int offset, int limit) {
        var q = em.createQuery(SELECT_REQUEST + " WHERE r.tenantId = :t"
                        + (status == null ? "" : " AND r.status = :st")
                        + " ORDER BY r.requestedAt DESC, r.id", Object[].class)
                .setParameter("t", tenantId)
                .setFirstResult(offset)
                .setMaxResults(limit);
        if (status != null) {
            q.setParameter("st", status);
        }
        return q.getResultList().stream().map(ErasureRepository::dong).toList();
    }

    public long count(UUID tenantId, String status) {
        var q = em.createQuery("SELECT count(r) FROM DataErasureRequest r WHERE r.tenantId = :t"
                        + (status == null ? "" : " AND r.status = :st"), Long.class)
                .setParameter("t", tenantId);
        if (status != null) {
            q.setParameter("st", status);
        }
        return q.getSingleResult();
    }

    public Optional<RequestRow> find(UUID tenantId, UUID id) {
        return em.createQuery(SELECT_REQUEST + " WHERE r.tenantId = :t AND r.id = :id", Object[].class)
                .setParameter("t", tenantId)
                .setParameter("id", id)
                .getResultList().stream().findFirst().map(ErasureRepository::dong);
    }

    /**
     * Khoá dòng yêu cầu: hai người cùng bấm "Thực thi" thì một người thắng, người kia thấy IN_PROGRESS.
     *
     * <p>Chọn đúng một thực thể, không kèm {@code JOIN} nào — khoá bi quan trên một câu có nối bảng sẽ
     * khoá luôn dòng danh bạ và dòng nhân viên, hai thứ chẳng liên quan gì tới tranh chấp ở đây.
     */
    public boolean lock(UUID tenantId, UUID id) {
        return nap(tenantId, id, LockModeType.PESSIMISTIC_WRITE).isPresent();
    }

    /** Khoá danh bạ — hai yêu cầu tạo cùng lúc cho một khách thì nối đuôi nhau, kiểm "đang mở" mới đúng. */
    public Optional<ContactRow> lockContact(UUID tenantId, UUID contactId) {
        return jdbc.query("""
                SELECT id, status FROM engagement.contacts
                WHERE tenant_id = :t AND id = :k AND deleted_at IS NULL FOR UPDATE""",
                t(tenantId).addValue("k", contactId),
                (rs, i) -> new ContactRow(rs.getObject(1, UUID.class), rs.getString(2))).stream().findFirst();
    }

    /** Như {@link #lockContact} nhưng chỉ đọc — cho màn xem trước. */
    public Optional<ContactRow> findContact(UUID tenantId, UUID contactId) {
        return jdbc.query("""
                SELECT id, status FROM engagement.contacts
                WHERE tenant_id = :t AND id = :k AND deleted_at IS NULL""",
                t(tenantId).addValue("k", contactId),
                (rs, i) -> new ContactRow(rs.getObject(1, UUID.class), rs.getString(2))).stream().findFirst();
    }

    /** Luồng phụ 2.1 — "đang xử lý" gồm cả yêu cầu chờ và yêu cầu hỏng dở chưa chạy lại xong. */
    public boolean hasOpenRequest(UUID tenantId, UUID contactId) {
        return !em.createQuery("""
                SELECT r.id FROM DataErasureRequest r
                WHERE r.tenantId = :t AND r.contactId = :k AND r.status IN :mo""", UUID.class)
                .setParameter("t", tenantId)
                .setParameter("k", contactId)
                .setParameter("mo", List.of(DataErasureRequest.PENDING, DataErasureRequest.IN_PROGRESS,
                        DataErasureRequest.PARTIALLY_FAILED))
                .setMaxResults(1)
                .getResultList().isEmpty();
    }

    public UUID insert(UUID tenantId, UUID contactId, String requestedBy, String legalBasis, String itemsJson,
                       String externalNote) {
        DataErasureRequest r = new DataErasureRequest(tenantId, contactId, requestedBy, legalBasis, itemsJson,
                externalNote);
        em.persist(r);
        // Định danh sinh ở phía Java (GenerationType.UUID) nên có ngay, không phải chờ flush.
        return r.getId();
    }

    /** UC041 bước 4 — người và thời điểm đi cùng nhau ({@code ck_erasure_verified}). */
    public void verify(UUID tenantId, UUID id, UUID userId) {
        nap(tenantId, id, LockModeType.NONE).ifPresent(r -> r.xacMinh(userId, Instant.now()));
    }

    /**
     * UC041 bước 8. Chưa xác minh thì {@code ck_erasure_gate} (V109) làm câu này HỎNG ngay ở CSDL — lớp
     * chặn thứ hai sau phép kiểm ở service (luồng phụ 3.1: "chặn ngay ở tầng cơ sở dữ liệu").
     */
    public void markInProgress(UUID tenantId, UUID id) {
        nap(tenantId, id, LockModeType.NONE).ifPresent(r -> r.batDauThucThi(Instant.now()));
    }

    public void finish(UUID tenantId, UUID id, String status, String itemsJson, String externalNote) {
        nap(tenantId, id, LockModeType.NONE).ifPresent(r -> r.ketThuc(status, itemsJson, externalNote,
                Instant.now()));
    }

    // ── phạm vi phía CRM ────────────────────────────────────────────────────────

    public List<UUID> conversationIds(UUID tenantId, UUID contactId) {
        return jdbc.queryForList(CONV_OF_CONTACT + " ORDER BY created_at", k(tenantId, contactId), UUID.class);
    }

    public long countIdentities(UUID tenantId, UUID contactId) {
        return n("SELECT count(*) FROM engagement.channel_identities WHERE tenant_id = :t AND contact_id = :k",
                tenantId, contactId);
    }

    public long countConversations(UUID tenantId, UUID contactId) {
        return n("SELECT count(*) FROM (" + CONV_OF_CONTACT + ") x", tenantId, contactId);
    }

    /** Tin chưa che, trừ câu hệ thống (câu mẫu "Cuộc trò chuyện đã kết thúc…" không chứa gì của khách). */
    public long countMessages(UUID tenantId, UUID contactId) {
        return n("SELECT count(*) FROM engagement.messages WHERE tenant_id = :t AND sender_type <> 'SYSTEM'"
                + " AND NOT is_redacted AND conversation_id IN (" + CONV_OF_CONTACT + ")", tenantId, contactId);
    }

    public long countNotes(UUID tenantId, UUID contactId) {
        return n("SELECT count(*) FROM engagement.contact_notes WHERE tenant_id = :t AND contact_id = :k",
                tenantId, contactId);
    }

    public long countLinkedLeads(UUID tenantId, UUID contactId) {
        return n("SELECT count(*) FROM sales.leads WHERE tenant_id = :t AND source_conversation_id IN ("
                + CONV_OF_CONTACT + ")", tenantId, contactId);
    }

    public long countLeadScores(UUID tenantId, UUID contactId) {
        return em.createQuery(
                        "SELECT count(s) FROM LeadScore s WHERE s.tenantId = :t AND s.contactId = :k", Long.class)
                .setParameter("t", tenantId)
                .setParameter("k", contactId)
                .getSingleResult();
    }

    // ── thực thi phía CRM ───────────────────────────────────────────────────────

    /**
     * Ẩn danh hoá thay cho xoá vật lý (đặc tả UC041, "Lưu ý"): xoá dòng danh bạ kéo sập các tham chiếu
     * lịch sử mà nghĩa vụ kế toán/kiểm toán vẫn cần (deal, lead, hội thoại). {@code status} và
     * {@code anonymized_at} đổi cùng một câu — {@code ck_contacts_anonymized}. {@code search_text} do
     * trigger tính lại từ các cột vừa xoá.
     */
    public int anonymizeContact(UUID tenantId, UUID contactId) {
        return jdbc.update("""
                UPDATE engagement.contacts
                SET full_name = :ten, email = NULL, phone = NULL, company = NULL, consent_marketing = false,
                    status = 'ANONYMIZED', anonymized_at = now()
                WHERE tenant_id = :t AND id = :k AND status <> 'ANONYMIZED'""",
                k(tenantId, contactId).addValue("ten", ANONYMIZED_NAME));
    }

    /** Tên hiển thị, ảnh, hồ sơ thô mà kênh (Zalo/Facebook/widget) gửi về. Giữ liên kết kênh ↔ khách. */
    public int anonymizeIdentities(UUID tenantId, UUID contactId) {
        return jdbc.update("""
                UPDATE engagement.channel_identities
                SET display_name = NULL, avatar_url = NULL, raw_profile = NULL
                WHERE tenant_id = :t AND contact_id = :k""", k(tenantId, contactId));
    }

    /**
     * Che nội dung (cờ {@code is_redacted}). Che CẢ tin của bot và nhân viên, không riêng tin khách: câu
     * trả lời hay nhắc lại tên, số điện thoại của khách. {@code metadata} (trích dẫn, đoạn trích tài liệu
     * riêng của khách) và {@code attachments} xoá theo. Tin hệ thống giữ — là câu mẫu.
     */
    public int redactMessages(UUID tenantId, UUID contactId) {
        return jdbc.update("""
                UPDATE engagement.messages
                SET content = :txt, is_redacted = true, metadata = '{}'::jsonb, attachments = '[]'::jsonb
                WHERE tenant_id = :t AND sender_type <> 'SYSTEM' AND NOT is_redacted
                  AND conversation_id IN (""" + CONV_OF_CONTACT + ")",
                k(tenantId, contactId).addValue("txt", REDACTED_TEXT));
    }

    /**
     * Bản tóm tắt UC026 chứa "thông tin khách đã cung cấp" — xoá cả năm cột cùng lúc
     * ({@code ck_conv_summary_complete}); dòng xem trước và tiêu đề là trích nội dung tin. Hội thoại giữ.
     */
    public int clearConversations(UUID tenantId, UUID contactId) {
        return jdbc.update("""
                UPDATE engagement.conversations
                SET summary = NULL, summary_data = NULL, summary_trigger = NULL, summary_model_version = NULL,
                    summarized_at = NULL, last_message_preview = NULL, subject = NULL
                WHERE tenant_id = :t AND contact_id = :k""", k(tenantId, contactId));
    }

    /** Hậu điều kiện UC041: "cơ hội tiềm năng vẫn còn nhưng mất liên kết về hội thoại nguồn". */
    public int unlinkLeads(UUID tenantId, UUID contactId) {
        return jdbc.update("UPDATE sales.leads SET source_conversation_id = NULL WHERE tenant_id = :t"
                + " AND source_conversation_id IN (" + CONV_OF_CONTACT + ")", k(tenantId, contactId));
    }

    /** Ghi chú nhân viên viết về khách — văn bản tự do, chứa dữ liệu cá nhân là điều thường gặp. */
    public int deleteNotes(UUID tenantId, UUID contactId) {
        return jdbc.update("DELETE FROM engagement.contact_notes WHERE tenant_id = :t AND contact_id = :k",
                k(tenantId, contactId));
    }

    // ── nội bộ ──────────────────────────────────────────────────────────────────

    private long n(String sql, UUID tenantId, UUID contactId) {
        Long v = jdbc.queryForObject(sql, k(tenantId, contactId), Long.class);
        return v == null ? 0 : v;
    }

    /**
     * Thực thể yêu cầu, đã quản bởi phiên làm việc — gọi hàm chuyển trạng thái trên nó là đủ, không cần
     * {@code merge()} hay câu {@code UPDATE} viết tay.
     */
    private Optional<DataErasureRequest> nap(UUID tenantId, UUID id, LockModeType khoa) {
        var q = em.createQuery("SELECT r FROM DataErasureRequest r WHERE r.tenantId = :t AND r.id = :id",
                        DataErasureRequest.class)
                .setParameter("t", tenantId)
                .setParameter("id", id);
        if (khoa != LockModeType.NONE) {
            q.setLockMode(khoa);
        }
        return q.getResultList().stream().findFirst();
    }

    private static MapSqlParameterSource t(UUID tenantId) {
        return new MapSqlParameterSource("t", tenantId);
    }

    private static MapSqlParameterSource k(UUID tenantId, UUID contactId) {
        return t(tenantId).addValue("k", contactId);
    }

    /** Một dòng của {@link #SELECT_REQUEST}: thực thể yêu cầu, tên khách, tên người xác minh. */
    private static RequestRow dong(Object[] r) {
        DataErasureRequest y = (DataErasureRequest) r[0];
        return new RequestRow(y.getId(), y.getContactId(), (String) r[1], y.getRequestedBy(), y.getLegalBasis(),
                y.getStatus(), y.getItems(), y.getIdentityVerifiedBy(), (String) r[2], y.getIdentityVerifiedAt(),
                y.getExternalSystemsNote(), y.getRequestedAt(), y.getStartedAt(), y.getCompletedAt());
    }
}
