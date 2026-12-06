package com.thesis.crm.platform.service;

import com.thesis.crm.platform.dto.request.CreatePaymentOrderRequest;
import com.thesis.crm.platform.dto.request.SepayWebhookRequest;
import com.thesis.crm.platform.dto.response.PaymentOrderResponse;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public interface PaymentService {
    PaymentOrderResponse createOrder(CreatePaymentOrderRequest request);
    PaymentOrderResponse getOrder(UUID orderId);
    List<PaymentOrderResponse> listOrders();
    PaymentOrderResponse cancelOrder(UUID orderId);
    PaymentOrderResponse simulatePaid(UUID orderId);
    Map<String, Object> handleSepayWebhook(String authorizationHeader, SepayWebhookRequest payload);
}
