-- V148 — Danh mục Sản phẩm & Dịch vụ (hỗ trợ cả Hàng hóa có tồn kho và Dịch vụ không tính kho).

CREATE TABLE sales.catalog_items (
    id              uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       uuid         NOT NULL REFERENCES platform.tenants (id),
    sku             varchar(60),
    name            varchar(200) NOT NULL,
    item_type       varchar(20)  NOT NULL DEFAULT 'GOODS'
                    CHECK (item_type IN ('GOODS', 'SERVICE')),
    unit            varchar(40)  NOT NULL DEFAULT 'Cái',
    unit_price_vnd  bigint       NOT NULL DEFAULT 0 CHECK (unit_price_vnd >= 0),
    track_inventory boolean      NOT NULL DEFAULT false,
    stock_qty       integer      CHECK (stock_qty IS NULL OR stock_qty >= 0),
    status          varchar(20)  NOT NULL DEFAULT 'ACTIVE'
                    CHECK (status IN ('ACTIVE', 'INACTIVE')),
    description     varchar(500),
    created_at      timestamptz  NOT NULL DEFAULT now(),
    updated_at      timestamptz  NOT NULL DEFAULT now(),
    deleted_at      timestamptz,

    CONSTRAINT ck_catalog_service_no_inventory
        CHECK (item_type = 'GOODS' OR (track_inventory = false AND stock_qty IS NULL))
);

CREATE UNIQUE INDEX uq_catalog_sku
    ON sales.catalog_items (tenant_id, lower(sku))
    WHERE sku IS NOT NULL AND deleted_at IS NULL;

CREATE INDEX ix_catalog_tenant_status
    ON sales.catalog_items (tenant_id, status, item_type, created_at DESC)
    WHERE deleted_at IS NULL;

CREATE TRIGGER trg_touch_updated_at
    BEFORE UPDATE ON sales.catalog_items
    FOR EACH ROW EXECUTE FUNCTION platform.touch_updated_at();

GRANT SELECT, INSERT, UPDATE, DELETE ON sales.catalog_items TO crm_app;

ALTER TABLE sales.catalog_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales.catalog_items FORCE  ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON sales.catalog_items
    USING      (tenant_id = platform.current_tenant())
    WITH CHECK (tenant_id = platform.current_tenant());

-- Gắn tham chiếu tùy chọn từ hạng mục Deal & Đơn hàng về Danh mục (giữ product_name & unit_price_vnd làm snapshot).
ALTER TABLE sales.deal_items  ADD COLUMN IF NOT EXISTS catalog_item_id uuid;
ALTER TABLE sales.order_items ADD COLUMN IF NOT EXISTS catalog_item_id uuid;
