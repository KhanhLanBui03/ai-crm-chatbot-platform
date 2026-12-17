-- V149 — Ghi lại mốc đã gửi email xác nhận cho đơn hàng.
--
-- Deal chốt "Thắng" sẽ tự sinh đơn VÀ tự gửi email xác nhận cho khách; nhân viên cũng có thể
-- gửi tay từ chi tiết đơn. Trước đây không lưu dấu nào trên đơn nên nút "Gửi email xác nhận"
-- luôn hiện như chưa gửi -> dễ gửi trùng. Cột này giữ thời điểm gửi gần nhất để giao diện
-- báo "Đã gửi" và cho phép gửi lại khi cần. NULL = chưa từng gửi.

ALTER TABLE sales.orders
    ADD COLUMN confirmation_email_sent_at timestamptz;
