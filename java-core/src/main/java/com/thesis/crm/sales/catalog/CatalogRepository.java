package com.thesis.crm.sales.catalog;

import com.thesis.crm.sales.catalog.CatalogDtos.CatalogItemDto;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/**
 * Truy vấn thuần SQL cho {@code sales.catalog_items} (V148). Mọi truy vấn lọc {@code tenant_id}
 * tường minh bên cạnh FORCE RLS của PostgreSQL.
 */
@Repository
public class CatalogRepository {

    private static final String SELECT_COLS = """
            SELECT id, sku, name, item_type, unit, unit_price_vnd, track_inventory, stock_qty,
                   status, description, created_at, updated_at
            FROM sales.catalog_items
            """;

    private final EntityManager em;

    public CatalogRepository(EntityManager em) {
        this.em = em;
    }

    public List<CatalogItemDto> search(UUID tenantId, String q, String itemType, String status, int page, int size) {
        StringBuilder sql = new StringBuilder(SELECT_COLS)
                .append("WHERE tenant_id = :t AND deleted_at IS NULL ");
        appendFilters(sql, q, itemType, status);
        sql.append("ORDER BY status ASC, name ASC LIMIT :lim OFFSET :off");
        Query qry = em.createNativeQuery(sql.toString());
        bindFilters(qry, tenantId, q, itemType, status);
        qry.setParameter("lim", size);
        qry.setParameter("off", page * size);
        @SuppressWarnings("unchecked")
        List<Object[]> rows = qry.getResultList();
        return rows.stream().map(CatalogRepository::toDto).toList();
    }

    public long count(UUID tenantId, String q, String itemType, String status) {
        StringBuilder sql = new StringBuilder("SELECT count(*) FROM sales.catalog_items WHERE tenant_id = :t AND deleted_at IS NULL ");
        appendFilters(sql, q, itemType, status);
        Query qry = em.createNativeQuery(sql.toString());
        bindFilters(qry, tenantId, q, itemType, status);
        return ((Number) qry.getSingleResult()).longValue();
    }

    public Optional<CatalogItemDto> findById(UUID tenantId, UUID id) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(
                SELECT_COLS + "WHERE tenant_id = :t AND id = :id AND deleted_at IS NULL")
                .setParameter("t", tenantId)
                .setParameter("id", id)
                .getResultList();
        return rows.isEmpty() ? Optional.empty() : Optional.of(toDto(rows.get(0)));
    }

    public Optional<CatalogItemDto> findByIdForUpdate(UUID tenantId, UUID id) {
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(
                SELECT_COLS + "WHERE tenant_id = :t AND id = :id AND deleted_at IS NULL FOR UPDATE")
                .setParameter("t", tenantId)
                .setParameter("id", id)
                .getResultList();
        return rows.isEmpty() ? Optional.empty() : Optional.of(toDto(rows.get(0)));
    }

    /** Tìm sản phẩm/dịch vụ khớp nhất theo tên khi chuyển Lead AI → Deal. */
    public Optional<CatalogItemDto> findBestMatchByName(UUID tenantId, String phrase) {
        if (phrase == null || phrase.isBlank()) {
            return Optional.empty();
        }
        String clean = phrase.trim();
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(SELECT_COLS + """
                WHERE tenant_id = :t AND deleted_at IS NULL AND status = 'ACTIVE'
                  AND (lower(name) = lower(:q)
                       OR lower(name) LIKE '%' || lower(:q) || '%'
                       OR lower(:q) LIKE '%' || lower(name) || '%')
                ORDER BY (lower(name) = lower(:q)) DESC, char_length(name) ASC
                LIMIT 1
                """)
                .setParameter("t", tenantId)
                .setParameter("q", clean)
                .getResultList();
        return rows.isEmpty() ? Optional.empty() : Optional.of(toDto(rows.get(0)));
    }

    /** Tìm mục còn sống theo SKU (không phân biệt hoa thường) — dùng cho import kiểu cập nhật. */
    public Optional<CatalogItemDto> findBySku(UUID tenantId, String sku) {
        if (sku == null || sku.isBlank()) {
            return Optional.empty();
        }
        @SuppressWarnings("unchecked")
        List<Object[]> rows = em.createNativeQuery(
                SELECT_COLS + "WHERE tenant_id = :t AND deleted_at IS NULL AND lower(sku) = lower(:sku) LIMIT 1")
                .setParameter("t", tenantId)
                .setParameter("sku", sku.trim())
                .getResultList();
        return rows.isEmpty() ? Optional.empty() : Optional.of(toDto(rows.get(0)));
    }

    public boolean existsSku(UUID tenantId, String sku, UUID excludeId) {
        if (sku == null || sku.isBlank()) {
            return false;
        }
        String sql = "SELECT count(*) FROM sales.catalog_items WHERE tenant_id = :t AND deleted_at IS NULL AND lower(sku) = lower(:sku)"
                + (excludeId != null ? " AND id <> :ex" : "");
        Query q = em.createNativeQuery(sql)
                .setParameter("t", tenantId)
                .setParameter("sku", sku.trim());
        if (excludeId != null) {
            q.setParameter("ex", excludeId);
        }
        return ((Number) q.getSingleResult()).longValue() > 0;
    }

    public UUID insert(UUID tenantId, String sku, String name, String itemType, String unit,
                       long unitPriceVnd, boolean trackInventory, Integer stockQty, String description) {
        return (UUID) em.createNativeQuery("""
                INSERT INTO sales.catalog_items
                    (tenant_id, sku, name, item_type, unit, unit_price_vnd, track_inventory, stock_qty, description)
                VALUES (:t, :sku, :name, :type, :unit, :price, :track, :qty, :desc)
                RETURNING id
                """)
                .setParameter("t", tenantId)
                .setParameter("sku", sku)
                .setParameter("name", name)
                .setParameter("type", itemType)
                .setParameter("unit", unit)
                .setParameter("price", unitPriceVnd)
                .setParameter("track", trackInventory)
                .setParameter("qty", stockQty)
                .setParameter("desc", description)
                .getSingleResult();
    }

    public void update(UUID tenantId, UUID id, String sku, String name, String itemType, String unit,
                       long unitPriceVnd, boolean trackInventory, Integer stockQty, String status, String description) {
        em.createNativeQuery("""
                UPDATE sales.catalog_items
                SET sku = :sku, name = :name, item_type = :type, unit = :unit,
                    unit_price_vnd = :price, track_inventory = :track, stock_qty = :qty,
                    status = :st, description = :desc
                WHERE tenant_id = :t AND id = :id AND deleted_at IS NULL
                """)
                .setParameter("t", tenantId)
                .setParameter("id", id)
                .setParameter("sku", sku)
                .setParameter("name", name)
                .setParameter("type", itemType)
                .setParameter("unit", unit)
                .setParameter("price", unitPriceVnd)
                .setParameter("track", trackInventory)
                .setParameter("qty", stockQty)
                .setParameter("st", status)
                .setParameter("desc", description)
                .executeUpdate();
    }

    public void updateStock(UUID tenantId, UUID id, int newStockQty) {
        em.createNativeQuery("""
                UPDATE sales.catalog_items
                SET stock_qty = :qty
                WHERE tenant_id = :t AND id = :id AND deleted_at IS NULL
                """)
                .setParameter("t", tenantId)
                .setParameter("id", id)
                .setParameter("qty", newStockQty)
                .executeUpdate();
    }

    public boolean softDelete(UUID tenantId, UUID id) {
        return em.createNativeQuery("""
                UPDATE sales.catalog_items
                SET deleted_at = now(), status = 'INACTIVE'
                WHERE tenant_id = :t AND id = :id AND deleted_at IS NULL
                """)
                .setParameter("t", tenantId)
                .setParameter("id", id)
                .executeUpdate() > 0;
    }

    private static void appendFilters(StringBuilder sql, String q, String itemType, String status) {
        if (q != null && !q.isBlank()) {
            sql.append("AND (lower(name) LIKE '%' || lower(:q) || '%' OR lower(coalesce(sku, '')) LIKE '%' || lower(:q) || '%') ");
        }
        if (itemType != null && !itemType.isBlank()) {
            sql.append("AND item_type = :type ");
        }
        if (status != null && !status.isBlank()) {
            sql.append("AND status = :st ");
        }
    }

    private static void bindFilters(Query qry, UUID tenantId, String q, String itemType, String status) {
        qry.setParameter("t", tenantId);
        if (q != null && !q.isBlank()) {
            qry.setParameter("q", q.trim());
        }
        if (itemType != null && !itemType.isBlank()) {
            qry.setParameter("type", itemType.trim());
        }
        if (status != null && !status.isBlank()) {
            qry.setParameter("st", status.trim());
        }
    }

    private static CatalogItemDto toDto(Object[] r) {
        return new CatalogItemDto(
                (UUID) r[0],
                (String) r[1],
                (String) r[2],
                (String) r[3],
                (String) r[4],
                ((Number) r[5]).longValue(),
                (Boolean) r[6],
                r[7] == null ? null : ((Number) r[7]).intValue(),
                (String) r[8],
                (String) r[9],
                toInstant(r[10]),
                toInstant(r[11])
        );
    }

    private static Instant toInstant(Object o) {
        if (o == null) return null;
        if (o instanceof Instant i) return i;
        if (o instanceof OffsetDateTime odt) return odt.toInstant();
        return null;
    }
}
