package com.thesis.crm.sales.catalog;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** DTO & Request cho Danh mục Sản phẩm & Dịch vụ (V148). */
public final class CatalogDtos {
    private CatalogDtos() {}

    public record CatalogItemDto(
            UUID id,
            String sku,
            String name,
            String itemType,
            String unit,
            long unitPriceVnd,
            boolean trackInventory,
            Integer stockQty,
            String status,
            String description,
            Instant createdAt,
            Instant updatedAt
    ) {}

    public record CreateCatalogItemRequest(
            String sku,
            String name,
            String itemType,
            String unit,
            Long unitPriceVnd,
            Boolean trackInventory,
            Integer stockQty,
            String description
    ) {}

    public record UpdateCatalogItemRequest(
            String sku,
            String name,
            String itemType,
            String unit,
            Long unitPriceVnd,
            Boolean trackInventory,
            Integer stockQty,
            String status,
            String description
    ) {}

    public record ImportCatalogRequest(String csv) {}

    public record ImportCatalogResult(int imported, int updated, int skipped, List<String> errors) {}
}
