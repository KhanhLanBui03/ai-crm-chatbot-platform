package com.thesis.crm.analytics.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import java.io.Serializable;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/**
 * Dấu vết "nhóm tiêu thụ này đã xử lý sự kiện này" — {@code analytics.processed_events} (V110, V137).
 *
 * <p>Kafka giao ÍT NHẤT MỘT LẦN: cùng một sự kiện có thể tới hai lần khi consumer khởi động lại giữa lúc
 * xử lý xong và lúc xác nhận offset. Không chống trùng thì một lượt chat được cộng hai lần vào
 * {@code metrics_daily} và mọi con số báo cáo lệch lên (docs/events/README.md, quy ước 5).
 *
 * <p>Khoá chính là cặp {@code (consumerGroup, eventId)} — không có {@code tenantId}: consumer phải kiểm
 * trùng TRƯỚC khi mở gói sự kiện, tức là trước khi biết sự kiện thuộc doanh nghiệp nào. Cũng chính vì vậy
 * bảng này nằm trong nhóm ngoại lệ KHÔNG bật RLS (V112 mục 4). Đừng bao giờ đọc nó theo yêu cầu của người
 * dùng.
 *
 * <p>{@code eventId} là {@code varchar(64)} kể từ V137 — trước đó là {@code bigint} theo khoá tự tăng của
 * {@code outbox_events}, nhưng ai-service phát sự kiện với mã chuỗi (ULID) chứ không qua bảng outbox.
 *
 * <p><b>Đường ghi vẫn là một câu {@code INSERT … ON CONFLICT DO NOTHING}</b>, không phải
 * {@code persist()} — xem {@code TurnMetricsService.ghiNhan}. Lý do: mục đích của câu chèn là lấy kết quả
 * TRANH CHẤP (chèn được hay không) để quyết định có cộng số liệu hay không. Qua {@code persist()} thì lần
 * trùng ném {@code ConstraintViolationException}, và một ngoại lệ ở tầng JPA đánh dấu cả transaction là
 * hỏng — tức là sự kiện trùng, lẽ ra chỉ cần bỏ qua êm, lại làm rollback luôn phần việc hợp lệ. Entity
 * này là nơi khai báo lược đồ của bảng cho tầng JPA (Hibernate chạy ở chế độ {@code validate}) và là
 * đường đọc cho kiểm thử cùng việc dọn dữ liệu cũ. Cùng cách làm với {@code ChannelIdentity},
 * {@code ContactTag} và {@code UsageRecord}.
 */
@Entity
@IdClass(ProcessedEvent.Key.class)
@Table(name = "processed_events", schema = "analytics")
public class ProcessedEvent {

    /** Khoá chính kép — JPA bắt buộc có constructor rỗng, {@code equals} và {@code hashCode}. */
    public static class Key implements Serializable {
        private String consumerGroup;
        private String eventId;

        protected Key() {
        }

        public Key(String consumerGroup, String eventId) {
            this.consumerGroup = consumerGroup;
            this.eventId = eventId;
        }

        @Override
        public boolean equals(Object o) {
            return o instanceof Key k && Objects.equals(consumerGroup, k.consumerGroup)
                    && Objects.equals(eventId, k.eventId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(consumerGroup, eventId);
        }
    }

    @Id
    @Column(name = "consumer_group", nullable = false, length = 60, updatable = false)
    private String consumerGroup;

    @Id
    @Column(name = "event_id", nullable = false, length = 64, updatable = false)
    private String eventId;

    @Column(name = "tenant_id", nullable = false, updatable = false)
    private UUID tenantId;

    @Column(name = "processed_at", nullable = false, updatable = false)
    private Instant processedAt = Instant.now();

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    protected ProcessedEvent() {
        // JPA yêu cầu constructor không tham số
    }

    public ProcessedEvent(String consumerGroup, String eventId, UUID tenantId) {
        Instant now = Instant.now();
        this.consumerGroup = consumerGroup;
        this.eventId = eventId;
        this.tenantId = tenantId;
        this.processedAt = now;
        this.createdAt = now;
        this.updatedAt = now;
    }

    public String getConsumerGroup() {
        return consumerGroup;
    }

    public String getEventId() {
        return eventId;
    }

    public UUID getTenantId() {
        return tenantId;
    }

    public Instant getProcessedAt() {
        return processedAt;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }
}
