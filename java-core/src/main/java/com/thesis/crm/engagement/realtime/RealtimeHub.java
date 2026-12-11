package com.thesis.crm.engagement.realtime;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.time.Instant;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

/**
 * So dang ky ket noi thoi gian thuc + bo phat khung xuong trinh duyet.
 * Giao uoc: {@code docs/openapi/dashboard-realtime.md}.
 *
 * <p>Dinh tuyen theo {@code tenant_id} la rang buoc an toan, khong phai toi uu: khung day do may
 * chu TU SINH khi co su kien, nen KHONG di qua RLS (dashboard-realtime.md rang buoc 4). Neu phat
 * cho moi socket dang mo thi ro ri cheo tenant xay ra ma khong truy van nao sai. Bo phat phai loc
 * theo tenant cua tung socket — day la lop chan duy nhat o day.
 */
@Component
public class RealtimeHub {

    private static final Logger log = LoggerFactory.getLogger(RealtimeHub.class);

    private final ObjectMapper json;

    /** tenant_id → cac phien dang mo cua tenant (day danh sach hop thu TOAN tenant). */
    private final Map<UUID, Set<WebSocketSession>> theoTenant = new ConcurrentHashMap<>();
    /** conversation_id → cac phien DANG XEM hoi thoai do (day MESSAGE_CREATED dung noi). */
    private final Map<String, Set<WebSocketSession>> theoHoiThoai = new ConcurrentHashMap<>();

    public RealtimeHub(ObjectMapper json) {
        this.json = json;
    }

    // ── Dang ky (goi tu RealtimeSocketHandler) ──────────────────────────────────

    void themPhien(UUID tenantId, WebSocketSession phien) {
        theoTenant.computeIfAbsent(tenantId, k -> moTapPhien()).add(phien);
    }

    void goPhien(UUID tenantId, WebSocketSession phien, Set<String> dangXem) {
        Set<WebSocketSession> tap = theoTenant.get(tenantId);
        if (tap != null) {
            tap.remove(phien);
            if (tap.isEmpty()) {
                theoTenant.remove(tenantId);
            }
        }
        if (dangXem != null) {
            for (String id : dangXem) {
                boTheoDoi(id, phien);
            }
        }
    }

    void theoDoi(String convId, WebSocketSession phien) {
        theoHoiThoai.computeIfAbsent(convId, k -> moTapPhien()).add(phien);
    }

    void boTheoDoi(String convId, WebSocketSession phien) {
        Set<WebSocketSession> tap = theoHoiThoai.get(convId);
        if (tap != null) {
            tap.remove(phien);
            if (tap.isEmpty()) {
                theoHoiThoai.remove(convId);
            }
        }
    }

    int soKetNoiCuaTenant(UUID tenantId) {
        Set<WebSocketSession> tap = theoTenant.get(tenantId);
        return tap == null ? 0 : tap.size();
    }

    // ── Bo phat (goi tu service nghiep vu) ──────────────────────────────────────

    /** Tin nhan moi → chi cac phien DANG XEM hoi thoai do, va dung tenant. */
    public void tinNhanMoi(UUID tenantId, UUID convId, Object tinNhanDto) {
        Set<WebSocketSession> tap = theoHoiThoai.get(convId.toString());
        if (tap == null || tap.isEmpty()) {
            return;
        }
        Map<String, Object> khung = phongBi("MESSAGE_CREATED");
        khung.put("conversationId", convId.toString());
        khung.put("message", tinNhanDto);
        String text = viet(khung);
        if (text == null) {
            return;
        }
        for (WebSocketSession s : tap) {
            if (cungTenant(s, tenantId)) {
                gui(s, text);
            }
        }
    }

    /** Dong hoi thoai doi → TOAN tenant (moi nhan vien deu nhin danh sach hop thu). */
    public void hoiThoaiDoi(UUID tenantId, Object tomTatDto) {
        Map<String, Object> khung = phongBi("CONVERSATION_UPDATED");
        khung.put("conversation", tomTatDto);
        guiToanTenant(tenantId, khung);
    }

    /** Yeu cau chuyen giao cho nguoi → TOAN tenant (SCR021 bao cho nhan vien). */
    public void yeuCauChuyenGiao(UUID tenantId, UUID convId, String lyDo, Object tomTatDto) {
        Map<String, Object> khung = phongBi("HANDOFF_REQUESTED");
        khung.put("conversationId", convId.toString());
        khung.put("reason", lyDo == null ? "" : lyDo);
        khung.put("conversation", tomTatDto);
        guiToanTenant(tenantId, khung);
    }

    /** Giao viec (Lead / Deal) cho nhan vien → TOAN tenant (client loc theo targetUserId). */
    public void congViecDuocGiao(UUID tenantId, String kind, UUID entityId, String title, UUID targetUserId) {
        if (tenantId == null || entityId == null || targetUserId == null) {
            return;
        }
        Map<String, Object> khung = phongBi("WORK_ASSIGNED");
        khung.put("kind", kind);
        khung.put("entityId", entityId.toString());
        khung.put("title", title == null ? "" : title);
        khung.put("targetUserId", targetUserId.toString());
        guiToanTenant(tenantId, khung);
    }

    private void guiToanTenant(UUID tenantId, Map<String, Object> khung) {
        Set<WebSocketSession> tap = theoTenant.get(tenantId);
        if (tap == null || tap.isEmpty()) {
            return;
        }
        String text = viet(khung);
        if (text == null) {
            return;
        }
        for (WebSocketSession s : tap) {
            gui(s, text);
        }
    }

    // ── Tien ich ────────────────────────────────────────────────────────────────

    private static boolean cungTenant(WebSocketSession s, UUID tenantId) {
        return tenantId.equals(s.getAttributes().get("tenantId"));
    }

    private static Set<WebSocketSession> moTapPhien() {
        return Collections.newSetFromMap(new ConcurrentHashMap<>());
    }

    private Map<String, Object> phongBi(String type) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("type", type);
        m.put("eventId", UUID.randomUUID().toString());
        m.put("occurredAt", Instant.now().toString());
        return m;
    }

    private String viet(Object o) {
        try {
            return json.writeValueAsString(o);
        } catch (Exception e) {
            log.warn("Khong serialize duoc khung realtime: {}", e.toString());
            return null;
        }
    }

    /**
     * Gui mot khung. {@code sendMessage} cua WebSocketSession KHONG an toan khi nhieu luong cung
     * goi — hai khung day song song (vi du MESSAGE_CREATED tu widget va CONVERSATION_UPDATED cung
     * luc) se lam hong khung tren day. Khoa theo tung phien de noi tiep.
     */
    void gui(WebSocketSession s, String text) {
        if (!s.isOpen()) {
            return;
        }
        try {
            synchronized (s) {
                if (s.isOpen()) {
                    s.sendMessage(new TextMessage(text));
                }
            }
        } catch (IOException e) {
            log.debug("Gui khung that bai (phien co the vua dong): {}", e.toString());
        }
    }
}
