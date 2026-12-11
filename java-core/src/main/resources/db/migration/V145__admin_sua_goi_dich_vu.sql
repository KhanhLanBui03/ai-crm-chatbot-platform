-- V145 — Cho phép Super Admin sửa gói dịch vụ qua hàm SECURITY DEFINER và đối soát giao dịch VietQR.

-- 1. Hàm cập nhật gói dịch vụ (V111 đã thu hồi UPDATE trên platform.subscription_plans của crm_app).
CREATE FUNCTION platform.admin_update_subscription_plan(
    p_code               text,
    p_name               text,
    p_monthly_price_vnd  numeric,
    p_max_users          integer,
    p_conversation_quota integer,
    p_ai_token_quota     bigint,
    p_max_documents      integer,
    p_max_channels       smallint
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = platform, pg_temp
AS $$
BEGIN
    UPDATE platform.subscription_plans
       SET name               = p_name,
           monthly_price_vnd  = p_monthly_price_vnd,
           max_users          = p_max_users,
           conversation_quota = p_conversation_quota,
           ai_token_quota     = p_ai_token_quota,
           max_documents      = p_max_documents,
           max_channels       = p_max_channels,
           updated_at         = now()
     WHERE code = p_code;
    RETURN FOUND;
END;
$$;

REVOKE ALL ON FUNCTION platform.admin_update_subscription_plan(
    text, text, numeric, integer, integer, bigint, integer, smallint
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform.admin_update_subscription_plan(
    text, text, numeric, integer, integer, bigint, integer, smallint
) TO crm_app;

-- 2. Cho phép Super Admin cập nhật trạng thái giao dịch khi đối soát thủ công.
DROP POLICY IF EXISTS platform_admin_update ON platform.payment_transactions;
CREATE POLICY platform_admin_update ON platform.payment_transactions FOR UPDATE
    USING (current_setting('app.is_platform_admin', true) = 'true')
    WITH CHECK (current_setting('app.is_platform_admin', true) = 'true');
