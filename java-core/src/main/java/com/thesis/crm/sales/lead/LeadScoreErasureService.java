package com.thesis.crm.sales.lead;

import com.thesis.crm.sales.entity.LeadScore;
import com.thesis.crm.security.TenantTransactionScope;
import jakarta.persistence.EntityManager;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * UC041 — xoá lịch sử điểm tiềm năng của một khách ({@link LeadScore}, cột {@code features} chứa vector
 * đặc trưng có dữ liệu cá nhân). Quyền DELETE của {@code crm_app} trên bảng này giữ lại chính vì việc
 * này (V113 thu hồi UPDATE, giữ DELETE — ADR-0016). Lead vẫn còn (đặc tả UC041: "cơ hội tiềm năng vẫn
 * còn"), chỉ lịch sử điểm bị xoá.
 *
 * <p>Tách khỏi {@code LeadService} (phần UC030/UC032) vì đây là việc của luồng xoá dữ liệu, không phải
 * nghiệp vụ lead.
 *
 * <p>Xoá bằng một câu JPQL {@code DELETE} thay vì nạp từng thực thể rồi {@code remove()}: một khách có
 * thể có hàng trăm lần chấm điểm, mỗi dòng mang theo một vector đặc trưng — kéo tất cả về bộ nhớ chỉ để
 * xoá là việc vô ích. Đổi lại, câu này KHÔNG đi qua vùng nhớ phiên làm việc, nên một thực thể
 * {@code LeadScore} đã nạp trước đó trong cùng transaction sẽ còn nằm đó dù dòng dưới CSDL đã mất; luồng
 * UC041 không đọc lại điểm sau khi xoá nên điều đó không thành vấn đề.
 */
@Service
public class LeadScoreErasureService {

    private final EntityManager em;
    private final TenantTransactionScope scope;

    public LeadScoreErasureService(EntityManager em, TenantTransactionScope scope) {
        this.em = em;
        this.scope = scope;
    }

    /** Số dòng đã xoá. LUỸ ĐẲNG — lần hai trả 0. */
    @Transactional
    public int deleteScoresOfContact(UUID tenantId, UUID contactId) {
        scope.apply(tenantId);
        return em.createQuery(
                        "DELETE FROM LeadScore s WHERE s.tenantId = :t AND s.contactId = :c")
                .setParameter("t", tenantId)
                .setParameter("c", contactId)
                .executeUpdate();
    }

    /** Số dòng sẽ bị xoá — cho màn xem trước (UC041 bước 5). */
    @Transactional(readOnly = true)
    public long countScoresOfContact(UUID tenantId, UUID contactId) {
        scope.apply(tenantId);
        return em.createQuery(
                        "SELECT count(s) FROM LeadScore s WHERE s.tenantId = :t AND s.contactId = :c", Long.class)
                .setParameter("t", tenantId)
                .setParameter("c", contactId)
                .getSingleResult();
    }
}
