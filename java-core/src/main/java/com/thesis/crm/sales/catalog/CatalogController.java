package com.thesis.crm.sales.catalog;

import static com.thesis.crm.security.CurrentActor.isTenantAdmin;
import static com.thesis.crm.security.CurrentActor.requireTenantId;
import static com.thesis.crm.security.CurrentActor.requireUserId;

import com.thesis.crm.common.response.ApiResponse;
import com.thesis.crm.common.response.PageResponse;
import com.thesis.crm.sales.catalog.CatalogDtos.CatalogItemDto;
import com.thesis.crm.sales.catalog.CatalogDtos.CreateCatalogItemRequest;
import com.thesis.crm.sales.catalog.CatalogDtos.ImportCatalogRequest;
import com.thesis.crm.sales.catalog.CatalogDtos.ImportCatalogResult;
import com.thesis.crm.sales.catalog.CatalogDtos.UpdateCatalogItemRequest;
import com.thesis.crm.sales.lead.LeadService.Actor;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Danh mục Sản phẩm & Dịch vụ dùng chung cho Deal và Đơn hàng. */
@RestController
@RequestMapping("/api/v1/catalog")
public class CatalogController {

    private final CatalogService service;

    public CatalogController(CatalogService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<CatalogItemDto>>> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String itemType,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        return ResponseEntity.ok(ApiResponse.ok(
                service.list(requireTenantId(), q, itemType, status, page, size)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<CatalogItemDto>> create(@RequestBody CreateCatalogItemRequest body) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(service.create(requireTenantId(), actor(), body)));
    }

    @PatchMapping("/{id}")
    public ResponseEntity<ApiResponse<CatalogItemDto>> update(@PathVariable UUID id,
                                                              @RequestBody UpdateCatalogItemRequest body) {
        return ResponseEntity.ok(ApiResponse.ok(service.update(requireTenantId(), actor(), id, body)));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID id) {
        service.delete(requireTenantId(), actor(), id);
        return ResponseEntity.ok(ApiResponse.ok(null));
    }

    @PostMapping("/import")
    public ResponseEntity<ApiResponse<ImportCatalogResult>> importCsv(@RequestBody ImportCatalogRequest body) {
        return ResponseEntity.ok(ApiResponse.ok(
                service.importCsv(requireTenantId(), actor(), body == null ? null : body.csv())));
    }

    private static Actor actor() {
        return new Actor(requireUserId(), isTenantAdmin());
    }
}
