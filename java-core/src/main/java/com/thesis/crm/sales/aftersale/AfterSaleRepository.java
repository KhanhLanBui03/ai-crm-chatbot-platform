package com.thesis.crm.sales.aftersale;

import com.thesis.crm.sales.aftersale.AfterSaleDtos.OrderDto;
import com.thesis.crm.sales.aftersale.AfterSaleDtos.OrderItemDto;
import com.thesis.crm.sales.aftersale.AfterSaleDtos.TicketDto;
import jakarta.persistence.EntityManager;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/**
 * Truy vấn thuần SQL cho đơn hàng và phiếu hỗ trợ sau bán (V147). Mọi câu đều lọc {@code tenant_id}
 * tường minh, ngoài lớp RLS FORCE của PostgreSQL (hai lớp, như phần còn lại của {@code sales}).
 */
@Repository
public class AfterSaleRepository {

    private static final String ORDER_SELECT = """
            SELECT o.id, o.deal_id, o.contact_id, coalesce(c.full_name, 'Khách chưa có tên'), o.order_code,
                   o.title, o.total_vnd, o.status, o.owner_user_id, u.full_name, o.note, o.created_at, o.updated_at,
                   o.confirmation_email_sent_at
            FROM sales.orders o
            LEFT JOIN engagement.contacts c ON c.id = o.contact_id AND c.tenant_id = o.tenant_id
            LEFT JOIN platform.users u ON u.id = o.owner_user_id AND u.tenant_id = o.tenant_id
            """;

    private static final String TICKET_SELECT = """
            SELECT t.id, t.order_id, o.order_code, t.contact_id, coalesce(c.full_name, 'Khách chưa có tên'),
                   t.ticket_code, t.ticket_type, t.subject, t.description, t.status, t.priority,
                   t.assignee_user_id, u.full_name, t.due_at, t.source, t.created_at, t.updated_at, t.resolved_at
            FROM sales.support_tickets t
            LEFT JOIN sales.orders o ON o.id = t.order_id AND o.tenant_id = t.tenant_id
            LEFT JOIN engagement.contacts c ON c.id = t.contact_id AND c.tenant_id = t.tenant_id
            LEFT JOIN platform.users u ON u.id = t.assignee_user_id AND u.tenant_id = t.tenant_id
            """;

    private final EntityManager em;

    public AfterSaleRepository(EntityManager em) {
        this.em = em;
    }

    // ── đơn hàng ────────────────────────────────────────────────────────────────

    /** Trả về id đơn mới, hoặc rỗng nếu deal đã có đơn (UNIQUE tenant_id + deal_id). */
    @SuppressWarnings("unchecked")
    public Optional<UUID> insertOrder(UUID tenantId, UUID dealId, UUID contactId, String orderCode, String title,
                                      long totalVnd, UUID ownerUserId) {
        List<Object> rows = em.createNativeQuery("""
                INSERT INTO sales.orders (tenant_id, deal_id, contact_id, order_code, title, total_vnd, owner_user_id)
                VALUES (:t, :d, :c, :code, :title, :total, :owner)
                ON CONFLICT (tenant_id, deal_id) DO NOTHING
                RETURNING id
                """)
                .setParameter("t", tenantId)
                .setParameter("d", dealId)
                .setParameter("c", contactId)
                .setParameter("code", orderCode)
                .setParameter("title", title)
                .setParameter("total", totalVnd)
                .setParameter("owner", ownerUserId)
                .getResultList();
        return rows.isEmpty() ? Optional.empty() : Optional.of((UUID) rows.get(0));
    }

    /** Chụp lại hạng mục của deal vào đơn; trả về tổng tiền các dòng. */
    public long snapshotItems(UUID tenantId, UUID dealId, UUID orderId) {
        em.createNativeQuery("""
                INSERT INTO sales.order_items (tenant_id, order_id, catalog_item_id, product_name, quantity, unit_price_vnd, note)
                SELECT tenant_id, :o, catalog_item_id, product_name, quantity, unit_price_vnd, note
                FROM sales.deal_items WHERE tenant_id = :t AND deal_id = :d
                """)
                .setParameter("o", orderId)
                .setParameter("t", tenantId)
                .setParameter("d", dealId)
                .executeUpdate();
        Object sum = em.createNativeQuery(
                        "SELECT coalesce(sum(line_total_vnd), 0) FROM sales.order_items WHERE tenant_id = :t AND order_id = :o")
                .setParameter("t", tenantId)
                .setParameter("o", orderId)
                .getSingleResult();
        return ((Number) sum).longValue();
    }

    @SuppressWarnings("unchecked")
    public List<Object[]> orderCatalogQuantities(UUID tenantId, UUID orderId) {
        return em.createNativeQuery("""
                SELECT catalog_item_id, coalesce(sum(quantity), 0)
                FROM sales.order_items
                WHERE tenant_id = :t AND order_id = :o AND catalog_item_id IS NOT NULL
                GROUP BY catalog_item_id
                """)
                .setParameter("t", tenantId)
                .setParameter("o", orderId)
                .getResultList();
    }

    public void setOrderTotal(UUID tenantId, UUID orderId, long totalVnd) {
        em.createNativeQuery("UPDATE sales.orders SET total_vnd = :v WHERE tenant_id = :t AND id = :o")
                .setParameter("v", totalVnd)
                .setParameter("t", tenantId)
                .setParameter("o", orderId)
                .executeUpdate();
    }

    /** Đánh dấu đã gửi email xác nhận cho đơn (giữ thời điểm gửi gần nhất). */
    public void markEmailSent(UUID tenantId, UUID orderId) {
        em.createNativeQuery(
                        "UPDATE sales.orders SET confirmation_email_sent_at = now() WHERE tenant_id = :t AND id = :o")
                .setParameter("t", tenantId)
                .setParameter("o", orderId)
                .executeUpdate();
    }

    @SuppressWarnings("unchecked")
    public List<OrderDto> searchOrders(UUID tenantId, String status, String q, int page, int size) {
        StringBuilder sql = new StringBuilder(ORDER_SELECT).append(" WHERE o.tenant_id = :t");
        appendOrderFilter(sql, status, q);
        sql.append(" ORDER BY o.created_at DESC");
        var query = em.createNativeQuery(sql.toString()).setParameter("t", tenantId);
        bindOrderFilter(query, status, q);
        List<Object[]> rows = query.setFirstResult(page * size).setMaxResults(size).getResultList();
        return rows.stream().map(AfterSaleRepository::toOrder).toList();
    }

    public long countOrders(UUID tenantId, String status, String q) {
        StringBuilder sql = new StringBuilder("""
                SELECT count(*) FROM sales.orders o
                LEFT JOIN engagement.contacts c ON c.id = o.contact_id AND c.tenant_id = o.tenant_id
                WHERE o.tenant_id = :t""");
        appendOrderFilter(sql, status, q);
        var query = em.createNativeQuery(sql.toString()).setParameter("t", tenantId);
        bindOrderFilter(query, status, q);
        return ((Number) query.getSingleResult()).longValue();
    }

    @SuppressWarnings("unchecked")
    public Optional<OrderDto> findOrder(UUID tenantId, UUID orderId) {
        List<Object[]> rows = em.createNativeQuery(ORDER_SELECT + " WHERE o.tenant_id = :t AND o.id = :id")
                .setParameter("t", tenantId)
                .setParameter("id", orderId)
                .getResultList();
        return rows.stream().findFirst().map(AfterSaleRepository::toOrder);
    }

    @SuppressWarnings("unchecked")
    public List<OrderItemDto> orderItems(UUID tenantId, UUID orderId) {
        List<Object[]> rows = em.createNativeQuery("""
                SELECT id, product_name, quantity, unit_price_vnd, line_total_vnd, note
                FROM sales.order_items WHERE tenant_id = :t AND order_id = :o ORDER BY product_name
                """)
                .setParameter("t", tenantId)
                .setParameter("o", orderId)
                .getResultList();
        List<OrderItemDto> out = new ArrayList<>();
        for (Object[] r : rows) {
            out.add(new OrderItemDto((UUID) r[0], (String) r[1], ((Number) r[2]).intValue(),
                    ((Number) r[3]).longValue(), ((Number) r[4]).longValue(), (String) r[5]));
        }
        return out;
    }

    public void updateOrder(UUID tenantId, UUID orderId, String status, String note) {
        em.createNativeQuery("""
                UPDATE sales.orders SET status = :s, note = :n, updated_at = now()
                WHERE tenant_id = :t AND id = :id
                """)
                .setParameter("s", status)
                .setParameter("n", note)
                .setParameter("t", tenantId)
                .setParameter("id", orderId)
                .executeUpdate();
    }

    // ── phiếu hỗ trợ ────────────────────────────────────────────────────────────

    public UUID insertTicket(UUID tenantId, UUID orderId, UUID contactId, String code, String type, String subject,
                             String description, String priority, UUID assignee, Instant dueAt, String source,
                             UUID createdBy) {
        UUID id = UUID.randomUUID();
        em.createNativeQuery("""
                INSERT INTO sales.support_tickets (id, tenant_id, order_id, contact_id, ticket_code, ticket_type,
                    subject, description, priority, assignee_user_id, due_at, source, created_by)
                VALUES (:id, :t, :o, :c, :code, :type, :subject, :desc, :prio, :assignee, :due, :src, :by)
                """)
                .setParameter("id", id)
                .setParameter("t", tenantId)
                .setParameter("o", orderId)
                .setParameter("c", contactId)
                .setParameter("code", code)
                .setParameter("type", type)
                .setParameter("subject", subject)
                .setParameter("desc", description)
                .setParameter("prio", priority)
                .setParameter("assignee", assignee)
                .setParameter("due", dueAt)
                .setParameter("src", source)
                .setParameter("by", createdBy)
                .executeUpdate();
        return id;
    }

    @SuppressWarnings("unchecked")
    public List<TicketDto> searchTickets(UUID tenantId, String status, UUID orderId, String q, int page, int size) {
        StringBuilder sql = new StringBuilder(TICKET_SELECT).append(" WHERE t.tenant_id = :t");
        appendTicketFilter(sql, status, orderId, q);
        sql.append(" ORDER BY t.created_at DESC");
        var query = em.createNativeQuery(sql.toString()).setParameter("t", tenantId);
        bindTicketFilter(query, status, orderId, q);
        List<Object[]> rows = query.setFirstResult(page * size).setMaxResults(size).getResultList();
        return rows.stream().map(AfterSaleRepository::toTicket).toList();
    }

    public long countTickets(UUID tenantId, String status, UUID orderId, String q) {
        StringBuilder sql = new StringBuilder("""
                SELECT count(*) FROM sales.support_tickets t
                LEFT JOIN engagement.contacts c ON c.id = t.contact_id AND c.tenant_id = t.tenant_id
                WHERE t.tenant_id = :t""");
        appendTicketFilter(sql, status, orderId, q);
        var query = em.createNativeQuery(sql.toString()).setParameter("t", tenantId);
        bindTicketFilter(query, status, orderId, q);
        return ((Number) query.getSingleResult()).longValue();
    }

    @SuppressWarnings("unchecked")
    public Optional<TicketDto> findTicket(UUID tenantId, UUID ticketId) {
        List<Object[]> rows = em.createNativeQuery(TICKET_SELECT + " WHERE t.tenant_id = :t AND t.id = :id")
                .setParameter("t", tenantId)
                .setParameter("id", ticketId)
                .getResultList();
        return rows.stream().findFirst().map(AfterSaleRepository::toTicket);
    }

    public void updateTicket(UUID tenantId, UUID ticketId, String status, String priority, UUID assignee) {
        em.createNativeQuery("""
                UPDATE sales.support_tickets
                SET status = :s, priority = :p, assignee_user_id = :a, updated_at = now(),
                    resolved_at = CASE WHEN :s IN ('RESOLVED', 'CLOSED') THEN coalesce(resolved_at, now()) ELSE NULL END
                WHERE tenant_id = :t AND id = :id
                """)
                .setParameter("s", status)
                .setParameter("p", priority)
                .setParameter("a", assignee)
                .setParameter("t", tenantId)
                .setParameter("id", ticketId)
                .executeUpdate();
    }

    public boolean userActive(UUID tenantId, UUID userId) {
        Object n = em.createNativeQuery("""
                SELECT count(*) FROM platform.users
                WHERE tenant_id = :t AND id = :u AND deleted_at IS NULL AND status <> 'DISABLED'
                """)
                .setParameter("t", tenantId)
                .setParameter("u", userId)
                .getSingleResult();
        return ((Number) n).longValue() > 0;
    }

    public boolean contactExists(UUID tenantId, UUID contactId) {
        Object n = em.createNativeQuery("SELECT count(*) FROM engagement.contacts WHERE tenant_id = :t AND id = :c")
                .setParameter("t", tenantId)
                .setParameter("c", contactId)
                .getSingleResult();
        return ((Number) n).longValue() > 0;
    }

    /** Khách của một đơn — để phiếu thủ công gắn đơn không phải chọn lại khách. */
    public Optional<UUID> contactOfOrder(UUID tenantId, UUID orderId) {
        return findOrder(tenantId, orderId).map(OrderDto::contactId);
    }

    @SuppressWarnings("unchecked")
    public Optional<String> contactEmail(UUID tenantId, UUID contactId) {
        List<Object> rows = em.createNativeQuery(
                        "SELECT email FROM engagement.contacts WHERE tenant_id = :t AND id = :c")
                .setParameter("t", tenantId)
                .setParameter("c", contactId)
                .getResultList();
        return rows.stream().findFirst().map(o -> o == null ? null : o.toString().trim()).filter(s -> !s.isEmpty());
    }

    @SuppressWarnings("unchecked")
    public String tenantName(UUID tenantId) {
        List<Object> rows = em.createNativeQuery("SELECT name FROM platform.tenants WHERE id = :t")
                .setParameter("t", tenantId)
                .getResultList();
        return rows.stream().findFirst().map(Object::toString).orElse("Cửa hàng");
    }

    public void insertEmailActivity(UUID tenantId, UUID contactId, UUID dealId, String subject, String content, UUID actorUserId) {
        em.createNativeQuery("""
                INSERT INTO sales.activities (id, tenant_id, contact_id, deal_id, type, subject, content, outcome, source, performed_by, performed_at)
                VALUES (:id, :t, :c, :d, 'EMAIL', :sub, :cnt, 'DONE', 'AUTO', :by, now())
                """)
                .setParameter("id", UUID.randomUUID())
                .setParameter("t", tenantId)
                .setParameter("c", contactId)
                .setParameter("d", dealId)
                .setParameter("sub", subject)
                .setParameter("cnt", content)
                .setParameter("by", actorUserId)
                .executeUpdate();
    }

    // ── tiện ích ────────────────────────────────────────────────────────────────

    private static void appendOrderFilter(StringBuilder sql, String status, String q) {
        if (status != null && !status.isBlank()) {
            sql.append(" AND o.status = :status");
        }
        if (q != null && !q.isBlank()) {
            sql.append(" AND (lower(o.order_code) LIKE :q OR lower(o.title) LIKE :q OR lower(coalesce(c.full_name, '')) LIKE :q)");
        }
    }

    private static void bindOrderFilter(jakarta.persistence.Query query, String status, String q) {
        if (status != null && !status.isBlank()) {
            query.setParameter("status", status);
        }
        if (q != null && !q.isBlank()) {
            query.setParameter("q", "%" + q.trim().toLowerCase() + "%");
        }
    }

    private static void appendTicketFilter(StringBuilder sql, String status, UUID orderId, String q) {
        if (status != null && !status.isBlank()) {
            sql.append(" AND t.status = :status");
        }
        if (orderId != null) {
            sql.append(" AND t.order_id = :orderId");
        }
        if (q != null && !q.isBlank()) {
            sql.append(" AND (lower(t.ticket_code) LIKE :q OR lower(t.subject) LIKE :q OR lower(coalesce(c.full_name, '')) LIKE :q)");
        }
    }

    private static void bindTicketFilter(jakarta.persistence.Query query, String status, UUID orderId, String q) {
        if (status != null && !status.isBlank()) {
            query.setParameter("status", status);
        }
        if (orderId != null) {
            query.setParameter("orderId", orderId);
        }
        if (q != null && !q.isBlank()) {
            query.setParameter("q", "%" + q.trim().toLowerCase() + "%");
        }
    }

    private static OrderDto toOrder(Object[] r) {
        return new OrderDto((UUID) r[0], (UUID) r[1], (UUID) r[2], (String) r[3], (String) r[4], (String) r[5],
                ((Number) r[6]).longValue(), (String) r[7], (UUID) r[8], (String) r[9], (String) r[10],
                toInstant(r[11]), toInstant(r[12]), toInstant(r[13]));
    }

    private static TicketDto toTicket(Object[] r) {
        return new TicketDto((UUID) r[0], (UUID) r[1], (String) r[2], (UUID) r[3], (String) r[4], (String) r[5],
                (String) r[6], (String) r[7], (String) r[8], (String) r[9], (String) r[10], (UUID) r[11],
                (String) r[12], toInstant(r[13]), (String) r[14], toInstant(r[15]), toInstant(r[16]),
                toInstant(r[17]));
    }

    static Instant toInstant(Object o) {
        if (o == null) {
            return null;
        }
        if (o instanceof Instant i) {
            return i;
        }
        if (o instanceof OffsetDateTime odt) {
            return odt.toInstant();
        }
        if (o instanceof java.sql.Timestamp ts) {
            return ts.toInstant();
        }
        return Instant.parse(o.toString());
    }

    static long soTien(BigDecimal v) {
        return v == null ? 0L : v.longValue();
    }
}
