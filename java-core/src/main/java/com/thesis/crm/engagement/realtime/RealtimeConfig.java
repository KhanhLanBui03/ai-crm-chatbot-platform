package com.thesis.crm.engagement.realtime;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

/**
 * Gan lop WebSocket vao {@code /ws}. Gateway chuyen tiep {@code /ws} toi day ({@code lb:ws://java-core}).
 *
 * <p>{@code setAllowedOriginPatterns("*")}: kiem soat truy cap KHONG dua vao Origin o day — moi
 * socket phai gui khung {@code AUTH} mang JWT nhan vien hop le trong 10 giay, neu khong bi dong
 * 4408. Mot trang web la khong co JWT do nguoi dung, nen khong lam gi duoc ngoai viec mo roi bi
 * dong. Cach ly tenant do bo phat loc theo {@code tenant_id} cua JWT dam bao.
 */
@Configuration
@EnableWebSocket
public class RealtimeConfig implements WebSocketConfigurer {

    private final RealtimeSocketHandler handler;

    public RealtimeConfig(RealtimeSocketHandler handler) {
        this.handler = handler;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(handler, "/ws").setAllowedOriginPatterns("*");
    }
}
