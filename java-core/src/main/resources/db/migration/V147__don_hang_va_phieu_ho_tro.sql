-- V147 — Đơn hàng sau chốt Thắng (kèm hạng mục chụp lại từ Deal) và phiếu hỗ trợ sau bán / bảo hành.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Đơn hàng: tự sinh đúng MỘT lần khi Deal chuyển sang "Thắng".
--    UNIQUE (tenant_id, deal_id) chặn sinh trùng khi Deal được mở lại rồi thắng lần nữa.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE sales.orders (
    id            uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id     uuid         NOT NULL REFERENCES platform.tenants (id),
    deal_id       uuid         NOT NULL,
    contact_id    uuid         NOT NULL,
    order_code    varchar(30)  NOT NULL,
    title         varchar(200) NOT NULL,
    total_vnd     bigint       NOT NULL DEFAULT 0 CHECK (total_vnd >= 0),
    status        varchar(20)  NOT NULL DEFAULT 'NEW'
                  CHECK (status IN ('NEW', 'PROCESSING', 'DELIVERED', 'COMPLETED', 'CANCELED')),
    owner_user_id uuid,
    note          varchar(500),
    created_at    timestamptz  NOT NULL DEFAULT now(),
    updated_at    timestamptz  NOT NULL DEFAULT now(),

    CONSTRAINT uq_orders_code UNIQUE (tenant_id, order_code),
    CONSTRAINT uq_orders_deal UNIQUE (tenant_id, deal_id),
    CONSTRAINT fk_orders_deal FOREIGN KEY (deal_id, tenant_id)
        REFERENCES sales.deals (id, tenant_id) ON DELETE CASCADE
);

CREATE INDEX ix_orders_tenant_created ON sales.orders (tenant_id, created_at DESC);

CREATE TABLE sales.order_items (
    id             uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id      uuid         NOT NULL REFERENCES platform.tenants (id),
    order_id       uuid         NOT NULL REFERENCES sales.orders (id) ON DELETE CASCADE,
    product_name   varchar(200) NOT NULL,
    quantity       integer      NOT NULL CHECK (quantity > 0),
    unit_price_vnd bigint       NOT NULL CHECK (unit_price_vnd >= 0),
    line_total_vnd bigint       GENERATED ALWAYS AS (quantity::bigint * unit_price_vnd) STORED,
    note           varchar(500)
);

CREATE INDEX ix_order_items_order ON sales.order_items (tenant_id, order_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Phiếu hỗ trợ sau bán (chăm sóc, bảo hành, đổi trả, khiếu nại).
-- ─────────────────────────────────────────────────────────────────────────────
CREATE TABLE sales.support_tickets (
    id               uuid          PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id        uuid          NOT NULL REFERENCES platform.tenants (id),
    order_id         uuid          REFERENCES sales.orders (id) ON DELETE SET NULL,
    contact_id       uuid          NOT NULL,
    ticket_code      varchar(30)   NOT NULL,
    ticket_type      varchar(20)   NOT NULL DEFAULT 'AFTER_SALES'
                     CHECK (ticket_type IN ('AFTER_SALES', 'WARRANTY', 'RETURN', 'COMPLAINT', 'OTHER')),
    subject          varchar(200)  NOT NULL,
    description      varchar(2000),
    status           varchar(20)   NOT NULL DEFAULT 'OPEN'
                     CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED')),
    priority         varchar(10)   NOT NULL DEFAULT 'NORMAL'
                     CHECK (priority IN ('LOW', 'NORMAL', 'HIGH')),
    assignee_user_id uuid,
    due_at           timestamptz,
    source           varchar(10)   NOT NULL DEFAULT 'MANUAL' CHECK (source IN ('MANUAL', 'AUTO')),
    created_by       uuid,
    created_at       timestamptz   NOT NULL DEFAULT now(),
    updated_at       timestamptz   NOT NULL DEFAULT now(),
    resolved_at      timestamptz,

    CONSTRAINT uq_tickets_code UNIQUE (tenant_id, ticket_code)
);

CREATE INDEX ix_tickets_tenant_status ON sales.support_tickets (tenant_id, status, created_at DESC);
CREATE INDEX ix_tickets_order ON sales.support_tickets (tenant_id, order_id);

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Quyền và cô lập theo doanh nghiệp (RLS), giống mọi bảng nghiệp vụ khác.
-- ─────────────────────────────────────────────────────────────────────────────
GRANT SELECT, INSERT, UPDATE, DELETE
    ON sales.orders, sales.order_items, sales.support_tickets TO crm_app;

ALTER TABLE sales.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales.orders FORCE  ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON sales.orders
    USING      (tenant_id = platform.current_tenant())
    WITH CHECK (tenant_id = platform.current_tenant());

ALTER TABLE sales.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales.order_items FORCE  ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON sales.order_items
    USING      (tenant_id = platform.current_tenant())
    WITH CHECK (tenant_id = platform.current_tenant());

ALTER TABLE sales.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales.support_tickets FORCE  ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON sales.support_tickets
    USING      (tenant_id = platform.current_tenant())
    WITH CHECK (tenant_id = platform.current_tenant());
