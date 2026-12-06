package com.thesis.crm.engagement.realtime;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.util.Collections;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;

/**
 * Lop WebSocket thoi gian thuc phia java-core. Giao uoc: {@code docs/openapi/dashboard-realtime.md}.
 *
 * <p>Bat tay: socket mo o trang thai CHUA XAC THUC; khung dau tien phai la {@code AUTH} mang JWT
 * trong THAN (khong tren URL — query string lot vao access log gateway, be mat T7). Qua 10 giay
 * khong co {@code AUTH} thi dong 4408. Xac thuc xong moi gui {@code READY} va bat dau day du lieu.
 * {@code tenant_id} lay tu JWT, khong bao gio tu khung tin (rang buoc bat bien so 1).
 */
@Component
public class RealtimeSocketHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(RealtimeSocketHandler.class);

    private static final long HAN_AUTH_MS = 10_000;
    private static final int TOI_DA_KET_NOI_MOI_TENANT = 20;

    private final JwtDecoder jwtDecoder;
    private final ObjectMapper json;
    private final RealtimeHub hub;

    /** Mot luong hen gio dung chung: dong 4408 khi tre AUTH, dong 4401 khi token het han. */
    private final ScheduledExecutorService lich = Executors.newScheduledThreadPool(1, r -> {
        Thread t = new Thread(r, "realtime-sched");
        t.setDaemon(true);
        return t;
    });

    public RealtimeSocketHandler(JwtDecoder jwtDecoder, ObjectMapper json, RealtimeHub hub) {
        this.jwtDecoder = jwtDecoder;
        this.json = json;
        this.hub = hub;
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession s) {
        s.getAttributes().put("dangXem", Collections.newSetFromMap(new ConcurrentHashMap<String, Boolean>()));
        ScheduledFuture<?> fAuth = lich.schedule(
                () -> dong(s, new CloseStatus(4408, "Khong gui AUTH kip")),
                HAN_AUTH_MS, TimeUnit.MILLISECONDS);
        s.getAttributes().put("fAuth", fAuth);
    }

    @Override
    protected void handleTextMessage(WebSocketSession s, TextMessage msg) {
        JsonNode k;
        try {
            k = json.readTree(msg.getPayload());
        } catch (Exception e) {
            return; // khung khong phai JSON — bo qua, khong dong
        }
        String type = k.path("type").asText("");

        if ("AUTH".equals(type)) {
            xacThuc(s, k.path("accessToken").asText(null));
            return;
        }
        // Bo qua moi khung truoc khi xac thuc xong: socket chua xac thuc chua co tenant.
        if (s.getAttributes().get("tenantId") == null) {
            return;
        }

        switch (type) {
            case "PING" -> guiKhung(s, Map.of("type", "PONG", "serverTime", Instant.now().toString()));
            case "SUBSCRIBE" -> theoDoi(s, k.path("conversationId").asText(null));
            case "UNSUBSCRIBE" -> boTheoDoi(s, k.path("conversationId").asText(null));
            default -> { /* khung la — bo qua */ }
        }
    }

    private void xacThuc(WebSocketSession s, String token) {
        if (s.getAttributes().get("tenantId") != null) {
            return; // da xac thuc roi — bo qua AUTH lap
        }
        if (token == null || token.isBlank()) {
            dong(s, new CloseStatus(4401, "Thieu token"));
            return;
        }
        Jwt jwt;
        try {
            jwt = jwtDecoder.decode(token);
        } catch (JwtException e) {
            dong(s, new CloseStatus(4401, "Token khong hop le"));
            return;
        }

        String rawTenant = jwt.getClaimAsString("tenant_id");
        UUID tenantId;
        UUID userId;
        try {
            if (rawTenant == null || rawTenant.isBlank()) {
                throw new IllegalArgumentException("thieu tenant_id");
            }
            tenantId = UUID.fromString(rawTenant);
            userId = UUID.fromString(jwt.getSubject());
        } catch (IllegalArgumentException e) {
            dong(s, new CloseStatus(4401, "Dinh danh khong hop le"));
            return;
        }

        if (hub.soKetNoiCuaTenant(tenantId) >= TOI_DA_KET_NOI_MOI_TENANT) {
            dong(s, new CloseStatus(4429, "Vuot so ket noi cho phep"));
            return;
        }

        huyHen(s, "fAuth");
        s.getAttributes().put("tenantId", tenantId);
        s.getAttributes().put("userId", userId);
        hub.themPhien(tenantId, s);

        // Token het han giua chung → dong 4401 dung luc exp (client lam moi token roi noi lai).
        Instant exp = jwt.getExpiresAt();
        if (exp != null) {
            long tre = Math.max(0, exp.toEpochMilli() - System.currentTimeMillis());
            ScheduledFuture<?> fExp = lich.schedule(
                    () -> dong(s, new CloseStatus(4401, "Token het han")), tre, TimeUnit.MILLISECONDS);
            s.getAttributes().put("fExp", fExp);
        }

        guiKhung(s, Map.of(
                "type", "READY",
                "connectionId", s.getId(),
                "serverTime", Instant.now().toString()));
        log.debug("Realtime READY tenant={} user={} phien={}", tenantId, userId, s.getId());
    }

    @SuppressWarnings("unchecked")
    private void theoDoi(WebSocketSession s, String convId) {
        if (convId == null || convId.isBlank()) {
            return;
        }
        // Khong kiem hoi thoai co thuoc tenant khong o day: bo phat tinNhanMoi() da loc theo tenant
        // cua chinh socket, nen mot conversationId doan duoc khong keo duoc tin cua tenant khac ve.
        ((Set<String>) s.getAttributes().get("dangXem")).add(convId);
        hub.theoDoi(convId, s);
    }

    @SuppressWarnings("unchecked")
    private void boTheoDoi(WebSocketSession s, String convId) {
        if (convId == null || convId.isBlank()) {
            return;
        }
        ((Set<String>) s.getAttributes().get("dangXem")).remove(convId);
        hub.boTheoDoi(convId, s);
    }

    @Override
    @SuppressWarnings("unchecked")
    public void afterConnectionClosed(WebSocketSession s, CloseStatus status) {
        huyHen(s, "fAuth");
        huyHen(s, "fExp");
        UUID tenantId = (UUID) s.getAttributes().get("tenantId");
        Set<String> dangXem = (Set<String>) s.getAttributes().get("dangXem");
        if (tenantId != null) {
            hub.goPhien(tenantId, s, dangXem);
        }
    }

    private void huyHen(WebSocketSession s, String khoa) {
        Object f = s.getAttributes().remove(khoa);
        if (f instanceof ScheduledFuture<?> future) {
            future.cancel(false);
        }
    }

    private void guiKhung(WebSocketSession s, Object khung) {
        try {
            hub.gui(s, json.writeValueAsString(khung));
        } catch (Exception e) {
            log.debug("Khong gui duoc khung: {}", e.toString());
        }
    }

    private void dong(WebSocketSession s, CloseStatus status) {
        try {
            if (s.isOpen()) {
                s.close(status);
            }
        } catch (Exception ignore) {
            // dong that bai nghia la socket da dong — khong lam gi them
        }
    }
}
