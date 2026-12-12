-- V146 — Chi tiết sản phẩm / hạng mục đơn hàng gắn với Deal (hỗ trợ báo giá và chốt đơn).

CREATE TABLE sales.deal_items (
    id             uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id      uuid         NOT NULL REFERENCES platform.tenants (id),
    deal_id        uuid         NOT NULL,
    product_name   varchar(200) NOT NULL,
    quantity       integer      NOT NULL DEFAULT 1 CHECK (quantity > 0),
    unit_price_vnd bigint       NOT NULL DEFAULT 0 CHECK (unit_price_vnd >= 0),
    line_total_vnd bigint       GENERATED ALWAYS AS (quantity::bigint * unit_price_vnd) STORED,
    note           varchar(500),
    created_at     timestamptz  NOT NULL DEFAULT now(),

    CONSTRAINT fk_deal_items_deal FOREIGN KEY (deal_id, tenant_id)
        REFERENCES sales.deals (id, tenant_id) ON DELETE CASCADE
);

CREATE INDEX ix_deal_items_deal ON sales.deal_items (tenant_id, deal_id, created_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON sales.deal_items TO crm_app;

ALTER TABLE sales.deal_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales.deal_items FORCE  ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON sales.deal_items
    USING      (tenant_id = platform.current_tenant())
    WITH CHECK (tenant_id = platform.current_tenant());
