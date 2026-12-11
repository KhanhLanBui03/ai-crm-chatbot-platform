package com.thesis.crm.sales.aftersale;

import static com.thesis.crm.security.CurrentActor.isTenantAdmin;
import static com.thesis.crm.security.CurrentActor.requireTenantId;
import static com.thesis.crm.security.CurrentActor.requireUserId;

import com.thesis.crm.common.response.ApiResponse;
import com.thesis.crm.common.response.PageResponse;
import com.thesis.crm.sales.aftersale.AfterSaleDtos.CreateTicketRequest;
import com.thesis.crm.sales.aftersale.AfterSaleDtos.OrderDetail;
import com.thesis.crm.sales.aftersale.AfterSaleDtos.OrderDto;
import com.thesis.crm.sales.aftersale.AfterSaleDtos.SendOrderEmailResponse;
import com.thesis.crm.sales.aftersale.AfterSaleDtos.TicketDto;
import com.thesis.crm.sales.aftersale.AfterSaleDtos.UpdateOrderRequest;
import com.thesis.crm.sales.aftersale.AfterSaleDtos.UpdateTicketRequest;
import com.thesis.crm.sales.lead.LeadService.Actor;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Đơn hàng sau chốt Thắng và phiếu hỗ trợ sau bán. Tenant lấy từ JWT, không nhận từ client. */
@RestController
@RequestMapping("/api/v1")
public class AfterSaleController {

    private final AfterSaleService service;

    public AfterSaleController(AfterSaleService service) {
        this.service = service;
    }

    @GetMapping("/orders")
    public ResponseEntity<ApiResponse<PageResponse<OrderDto>>> listOrders(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(ApiResponse.ok(service.listOrders(requireTenantId(), status, q, page, size)));
    }

    @GetMapping("/orders/{orderId}")
    public ResponseEntity<ApiResponse<OrderDetail>> orderDetail(@PathVariable UUID orderId) {
        return ResponseEntity.ok(ApiResponse.ok(service.orderDetail(requireTenantId(), orderId)));
    }

    @PatchMapping("/orders/{orderId}")
    public ResponseEntity<ApiResponse<OrderDetail>> updateOrder(@PathVariable UUID orderId,
                                                                @RequestBody UpdateOrderRequest body) {
        return ResponseEntity.ok(ApiResponse.ok(service.updateOrder(requireTenantId(), actor(), orderId, body)));
    }

    @PostMapping("/orders/{orderId}/send-email")
    public ResponseEntity<ApiResponse<SendOrderEmailResponse>> sendOrderEmail(@PathVariable UUID orderId) {
        return ResponseEntity.ok(ApiResponse.ok(service.guiEmailDonHang(requireTenantId(), actor(), orderId)));
    }

    @GetMapping("/tickets")
    public ResponseEntity<ApiResponse<PageResponse<TicketDto>>> listTickets(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) UUID orderId,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(ApiResponse.ok(
                service.listTickets(requireTenantId(), status, orderId, q, page, size)));
    }

    @PostMapping("/tickets")
    public ResponseEntity<ApiResponse<TicketDto>> createTicket(@RequestBody CreateTicketRequest body) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(service.createTicket(requireTenantId(), actor(), body)));
    }

    @PatchMapping("/tickets/{ticketId}")
    public ResponseEntity<ApiResponse<TicketDto>> updateTicket(@PathVariable UUID ticketId,
                                                               @RequestBody UpdateTicketRequest body) {
        return ResponseEntity.ok(ApiResponse.ok(service.updateTicket(requireTenantId(), actor(), ticketId, body)));
    }

    private static Actor actor() {
        return new Actor(requireUserId(), isTenantAdmin());
    }
}
