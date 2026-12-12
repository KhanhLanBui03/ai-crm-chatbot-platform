package com.thesis.crm.platform.controller;

import com.thesis.crm.common.response.ApiResponse;
import com.thesis.crm.platform.dto.request.CreatePaymentOrderRequest;
import com.thesis.crm.platform.dto.request.SepayWebhookRequest;
import com.thesis.crm.platform.dto.response.PaymentOrderResponse;
import com.thesis.crm.platform.service.PaymentService;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/payments")
public class PaymentController {

    private final PaymentService paymentService;

    public PaymentController(PaymentService paymentService) {
        this.paymentService = paymentService;
    }

    @PostMapping("/orders")
    public ResponseEntity<ApiResponse<PaymentOrderResponse>> createOrder(
            @Valid @RequestBody CreatePaymentOrderRequest request) {
        return ResponseEntity.ok(ApiResponse.ok(paymentService.createOrder(request)));
    }

    @GetMapping("/orders")
    public ResponseEntity<ApiResponse<List<PaymentOrderResponse>>> listOrders() {
        return ResponseEntity.ok(ApiResponse.ok(paymentService.listOrders()));
    }

    @GetMapping("/orders/{id}")
    public ResponseEntity<ApiResponse<PaymentOrderResponse>> getOrder(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(paymentService.getOrder(id)));
    }

    @PostMapping("/orders/{id}/cancel")
    public ResponseEntity<ApiResponse<PaymentOrderResponse>> cancelOrder(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(paymentService.cancelOrder(id)));
    }

    @PostMapping("/orders/{id}/simulate-paid")
    public ResponseEntity<ApiResponse<PaymentOrderResponse>> simulatePaid(@PathVariable UUID id) {
        return ResponseEntity.ok(ApiResponse.ok(paymentService.simulatePaid(id)));
    }

    @PostMapping("/webhook/sepay")
    public ResponseEntity<Map<String, Object>> sepayWebhook(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) SepayWebhookRequest payload) {
        return ResponseEntity.ok(paymentService.handleSepayWebhook(authorization, payload));
    }
}
