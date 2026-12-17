package com.thesis.crm.sales.aftersale;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AfterSaleDtos {

    private AfterSaleDtos() {
    }

    public record OrderDto(
            UUID id, UUID dealId, UUID contactId, String contactName, String orderCode, String title,
            long totalVnd, String status, UUID ownerUserId, String ownerName, String note,
            Instant createdAt, Instant updatedAt, Instant confirmationEmailSentAt) {}

    public record OrderItemDto(
            UUID id, String productName, int quantity, long unitPriceVnd, long lineTotalVnd, String note) {}

    public record OrderDetail(OrderDto order, List<OrderItemDto> items, List<TicketDto> tickets) {}

    public record UpdateOrderRequest(String status, String note) {}

    public record TicketDto(
            UUID id, UUID orderId, String orderCode, UUID contactId, String contactName, String ticketCode,
            String ticketType, String subject, String description, String status, String priority,
            UUID assigneeUserId, String assigneeName, Instant dueAt, String source,
            Instant createdAt, Instant updatedAt, Instant resolvedAt) {}

    public record CreateTicketRequest(
            UUID orderId, UUID contactId, String ticketType, String subject, String description,
            String priority, UUID assigneeUserId, Instant dueAt) {}

    public record UpdateTicketRequest(String status, String priority, UUID assigneeUserId, Boolean clearAssignee) {}

    public record SendOrderEmailResponse(String orderCode, String sentTo) {}
}
