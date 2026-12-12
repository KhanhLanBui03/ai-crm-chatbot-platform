package com.thesis.crm.sales.catalog;

import com.thesis.crm.common.exception.BusinessException;
import com.thesis.crm.common.response.PageResponse;
import com.thesis.crm.sales.catalog.CatalogDtos.CatalogItemDto;
import com.thesis.crm.sales.catalog.CatalogDtos.CreateCatalogItemRequest;
import com.thesis.crm.sales.catalog.CatalogDtos.ImportCatalogResult;
import com.thesis.crm.sales.catalog.CatalogDtos.UpdateCatalogItemRequest;
import com.thesis.crm.sales.lead.LeadService.Actor;
import com.thesis.crm.security.TenantTransactionScope;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Nghiệp vụ Danh mục Sản phẩm & Dịch vụ (hàng hóa có kho hoặc dịch vụ không tính kho).
 */
@Service
public class CatalogService {

    private static final Set<String> ITEM_TYPES = Set.of("GOODS", "SERVICE");
    private static final Set<String> STATUSES = Set.of("ACTIVE", "INACTIVE");
    private static final int MAX_PAGE = 200;

    private final CatalogRepository repo;
    private final TenantTransactionScope scope;

    public CatalogService(CatalogRepository repo, TenantTransactionScope scope) {
        this.repo = repo;
        this.scope = scope;
    }

    @Transactional(readOnly = true)
    public PageResponse<CatalogItemDto> list(UUID tenantId, String q, String itemType, String status, int page, int size) {
        scope.apply(tenantId);
        if (itemType != null && !itemType.isBlank() && !ITEM_TYPES.contains(itemType)) {
            throw invalid("INVALID_ITEM_TYPE", "Loại mục chỉ nhận GOODS hoặc SERVICE.");
        }
        if (status != null && !status.isBlank() && !STATUSES.contains(status)) {
            throw invalid("INVALID_STATUS", "Trạng thái chỉ nhận ACTIVE hoặc INACTIVE.");
        }
        int p = Math.max(0, page);
        int s = Math.min(Math.max(1, size), MAX_PAGE);
        return PageResponse.of(repo.search(tenantId, q, itemType, status, p, s), p, s,
                repo.count(tenantId, q, itemType, status));
    }

    @Transactional
    public CatalogItemDto create(UUID tenantId, Actor actor, CreateCatalogItemRequest req) {
        scope.apply(tenantId);
        requireAdmin(actor);
        if (req == null || req.name() == null || req.name().isBlank()) {
            throw invalid("NAME_REQUIRED", "Nhập tên sản phẩm hoặc dịch vụ.");
        }
        String name = cleanText(req.name(), 200);
        String sku = cleanNullable(req.sku(), 60);
        if (sku != null && repo.existsSku(tenantId, sku, null)) {
            throw new BusinessException(HttpStatus.CONFLICT, "DUPLICATE_SKU", "Mã SKU \"" + sku + "\" đã tồn tại.");
        }
        String itemType = req.itemType() == null || req.itemType().isBlank() ? "GOODS" : req.itemType().trim();
        if (!ITEM_TYPES.contains(itemType)) {
            throw invalid("INVALID_ITEM_TYPE", "Loại mục chỉ nhận GOODS hoặc SERVICE.");
        }
        String unit = req.unit() == null || req.unit().isBlank()
                ? ("SERVICE".equals(itemType) ? "Gói" : "Cái")
                : cleanText(req.unit(), 40);
        long price = req.unitPriceVnd() == null ? 0L : req.unitPriceVnd();
        if (price < 0) {
            throw invalid("INVALID_PRICE", "Đơn giá không được âm.");
        }
        boolean track = "GOODS".equals(itemType) && Boolean.TRUE.equals(req.trackInventory());
        Integer stock = track ? (req.stockQty() == null ? 0 : req.stockQty()) : null;
        if (stock != null && stock < 0) {
            throw invalid("INVALID_STOCK", "Tồn kho không được âm.");
        }
        String desc = cleanNullable(req.description(), 500);
        UUID id = repo.insert(tenantId, sku, name, itemType, unit, price, track, stock, desc);
        return repo.findById(tenantId, id).orElseThrow();
    }

    @Transactional
    public CatalogItemDto update(UUID tenantId, Actor actor, UUID id, UpdateCatalogItemRequest req) {
        scope.apply(tenantId);
        requireAdmin(actor);
        CatalogItemDto cur = repo.findById(tenantId, id).orElseThrow(CatalogService::notFound);
        String name = req.name() == null ? cur.name() : cleanText(req.name(), 200);
        if (name.isBlank()) {
            throw invalid("NAME_REQUIRED", "Tên không được để trống.");
        }
        String sku = req.sku() == null ? cur.sku() : cleanNullable(req.sku(), 60);
        if (sku != null && repo.existsSku(tenantId, sku, id)) {
            throw new BusinessException(HttpStatus.CONFLICT, "DUPLICATE_SKU", "Mã SKU \"" + sku + "\" đã tồn tại.");
        }
        String itemType = req.itemType() == null || req.itemType().isBlank() ? cur.itemType() : req.itemType().trim();
        if (!ITEM_TYPES.contains(itemType)) {
            throw invalid("INVALID_ITEM_TYPE", "Loại mục chỉ nhận GOODS hoặc SERVICE.");
        }
        String unit = req.unit() == null || req.unit().isBlank() ? cur.unit() : cleanText(req.unit(), 40);
        long price = req.unitPriceVnd() == null ? cur.unitPriceVnd() : req.unitPriceVnd();
        if (price < 0) {
            throw invalid("INVALID_PRICE", "Đơn giá không được âm.");
        }
        boolean track = "GOODS".equals(itemType)
                && (req.trackInventory() == null ? cur.trackInventory() : Boolean.TRUE.equals(req.trackInventory()));
        Integer stock = track
                ? (req.stockQty() != null ? req.stockQty() : (cur.stockQty() != null ? cur.stockQty() : 0))
                : null;
        if (stock != null && stock < 0) {
            throw invalid("INVALID_STOCK", "Tồn kho không được âm.");
        }
        String status = req.status() == null || req.status().isBlank() ? cur.status() : req.status().trim();
        if (!STATUSES.contains(status)) {
            throw invalid("INVALID_STATUS", "Trạng thái không hợp lệ.");
        }
        String desc = req.description() == null ? cur.description() : cleanNullable(req.description(), 500);
        repo.update(tenantId, id, sku, name, itemType, unit, price, track, stock, status, desc);
        return repo.findById(tenantId, id).orElseThrow();
    }

    @Transactional
    public void delete(UUID tenantId, Actor actor, UUID id) {
        scope.apply(tenantId);
        requireAdmin(actor);
        if (!repo.softDelete(tenantId, id)) {
            throw notFound();
        }
    }

    /**
     * Nạp nhanh danh sách từ CSV theo cột:
     * {@code sku,name,item_type,unit,unit_price_vnd,stock_qty} (dòng đầu có thể là header).
     */
    @Transactional
    public ImportCatalogResult importCsv(UUID tenantId, Actor actor, String rawCsv) {
        scope.apply(tenantId);
        requireAdmin(actor);
        if (rawCsv == null || rawCsv.isBlank()) {
            throw invalid("EMPTY_CSV", "Chọn tệp CSV cần nạp.");
        }
        String[] lines = rawCsv.split("\\r?\\n");
        int imported = 0;
        int updated = 0;
        int skipped = 0;
        List<String> errors = new ArrayList<>();
        for (int i = 0; i < lines.length; i++) {
            String line = lines[i].trim();
            if (line.isEmpty()) continue;
            String[] cols = line.split(",", -1);
            if (i == 0 && cols.length >= 2 && cols[1].trim().equalsIgnoreCase("name")) {
                continue; // bỏ qua dòng tiêu đề
            }
            if (cols.length < 2 || cols[1].trim().isEmpty()) {
                skipped++;
                errors.add("Dòng " + (i + 1) + ": thiếu tên sản phẩm/dịch vụ.");
                continue;
            }
            try {
                String sku = cleanNullable(cols[0], 60);
                String name = cleanText(cols[1], 200);
                String type = cols.length > 2 && !cols[2].trim().isEmpty()
                        ? cols[2].trim().toUpperCase() : "GOODS";
                if (!ITEM_TYPES.contains(type)) type = "GOODS";
                String unit = cols.length > 3 && !cols[3].trim().isEmpty()
                        ? cleanText(cols[3], 40) : ("SERVICE".equals(type) ? "Gói" : "Cái");
                long price = cols.length > 4 && !cols[4].trim().isEmpty()
                        ? Long.parseLong(cols[4].trim().replaceAll("[^0-9]", "")) : 0L;
                Integer stock = null;
                boolean track = false;
                if ("GOODS".equals(type) && cols.length > 5 && !cols[5].trim().isEmpty()) {
                    stock = Integer.parseInt(cols[5].trim());
                    track = true;
                }
                // SKU đã có → CẬP NHẬT (giá, tên, loại, đơn vị, tồn) thay vì thêm trùng hay bỏ qua.
                // Giữ trạng thái và mô tả cũ; chỉ ghi đè tồn kho khi dòng CSV có ghi cột tồn.
                if (sku != null) {
                    var hienCo = repo.findBySku(tenantId, sku);
                    if (hienCo.isPresent()) {
                        var cur = hienCo.get();
                        Integer stockMoi = "GOODS".equals(type) ? (stock != null ? stock : cur.stockQty()) : null;
                        boolean trackMoi = "GOODS".equals(type) && (stock != null || cur.trackInventory());
                        repo.update(tenantId, cur.id(), cur.sku(), name, type, unit, Math.max(0L, price),
                                trackMoi, stockMoi, cur.status(), cur.description());
                        updated++;
                        continue;
                    }
                }
                repo.insert(tenantId, sku, name, type, unit, Math.max(0L, price), track, stock, null);
                imported++;
            } catch (Exception ex) {
                skipped++;
                errors.add("Dòng " + (i + 1) + ": định dạng số chưa đúng.");
            }
        }
        return new ImportCatalogResult(imported, updated, skipped, errors);
    }

    private static void requireAdmin(Actor actor) {
        if (!actor.admin()) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN",
                    "Chỉ quản trị viên doanh nghiệp được chỉnh sửa bảng giá sản phẩm & dịch vụ.");
        }
    }

    private static String cleanText(String s, int max) {
        String t = s.trim();
        return t.length() > max ? t.substring(0, max) : t;
    }

    private static String cleanNullable(String s, int max) {
        if (s == null) return null;
        String t = s.trim();
        if (t.isEmpty()) return null;
        return t.length() > max ? t.substring(0, max) : t;
    }

    private static BusinessException invalid(String code, String msg) {
        return new BusinessException(HttpStatus.UNPROCESSABLE_ENTITY, code, msg);
    }

    private static BusinessException notFound() {
        return new BusinessException(HttpStatus.NOT_FOUND, "CATALOG_ITEM_NOT_FOUND",
                "Không tìm thấy sản phẩm hoặc dịch vụ này.");
    }
}
