-- V141 — Thanh toán thuê bao qua VietQR + Webhook SePay (có mô phỏng dev).

CREATE TABLE platform.payment_transactions (
    id                   uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id            uuid         NOT NULL REFERENCES platform.tenants(id) ON DELETE CASCADE,
    user_id              uuid         NULL     REFERENCES platform.users(id) ON DELETE SET NULL,
    plan_id              uuid         NOT NULL REFERENCES platform.subscription_plans(id),
    plan_code            varchar(50)  NOT NULL,
    order_code           varchar(40)  NOT NULL UNIQUE,
    amount_vnd           bigint       NOT NULL CHECK (amount_vnd >= 0),
    status               varchar(20)  NOT NULL DEFAULT 'PENDING'
                         CHECK (status IN ('PENDING', 'PAID', 'EXPIRED', 'CANCELED')),
    provider             varchar(30)  NOT NULL DEFAULT 'VIETQR_SEPAY',
    bank_code            varchar(30)  NOT NULL,
    account_number       varchar(50)  NOT NULL,
    account_name         varchar(120) NOT NULL,
    qr_url               text         NOT NULL,
    sepay_transaction_id varchar(100) NULL UNIQUE,
    gateway_reference    varchar(120) NULL,
    raw_webhook          jsonb        NULL,
    expires_at           timestamptz  NOT NULL,
    paid_at              timestamptz  NULL,
    created_at           timestamptz  NOT NULL DEFAULT now(),
    updated_at           timestamptz  NOT NULL DEFAULT now()
);

CREATE INDEX idx_payment_transactions_tenant_created
    ON platform.payment_transactions (tenant_id, created_at DESC);

CREATE INDEX idx_payment_transactions_order_code
    ON platform.payment_transactions (order_code);

GRANT SELECT, INSERT, UPDATE ON platform.payment_transactions TO crm_app;

ALTER TABLE platform.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform.payment_transactions FORCE  ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON platform.payment_transactions
    USING      (tenant_id = platform.current_tenant())
    WITH CHECK (tenant_id = platform.current_tenant());

CREATE POLICY platform_admin_read ON platform.payment_transactions FOR SELECT
    USING (current_setting('app.is_platform_admin', true) = 'true');

-- Webhook SePay gọi từ ngoài vào không có JWT/tenant context -> tra tenant_id bằng mã đơn trước khi set_config RLS.
CREATE FUNCTION platform.find_payment_tenant_by_order_code(p_order_code text)
RETURNS uuid
LANGUAGE sql SECURITY DEFINER SET search_path = platform, pg_temp STABLE
AS $$
    SELECT tenant_id
      FROM platform.payment_transactions
     WHERE order_code = p_order_code
     LIMIT 1
$$;

REVOKE ALL ON FUNCTION platform.find_payment_tenant_by_order_code(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.find_payment_tenant_by_order_code(text) TO crm_app;
