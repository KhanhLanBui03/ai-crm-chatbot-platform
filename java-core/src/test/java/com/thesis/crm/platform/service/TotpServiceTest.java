package com.thesis.crm.platform.service;

import static org.junit.jupiter.api.Assertions.*;

import java.util.Base64;
import org.junit.jupiter.api.Test;

class TotpServiceTest {

    private final TotpService totpService = new TotpService();

    @Test
    void rfc6238KnownVectorMatchesSha1() {
        // RFC 6238 Test Vector: ASCII "12345678901234567890" -> Base32 "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
        String base32 = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
        // t = 59s -> step 1 -> 8-digit 94287082 -> 6-digit 287082
        String code = totpService.generateCode(base32, 1L);
        assertEquals("287082", code);
        assertEquals(1L, totpService.findMatchingStep(base32, "287082", 59L));
        // Within +30s drift window (t = 65s -> step 2 checks step 1)
        assertEquals(1L, totpService.findMatchingStep(base32, "287082", 65L));
        assertNull(totpService.findMatchingStep(base32, "000000", 59L));
    }

    @Test
    void generateSecretAndQrPngDataUrl() {
        String secret = totpService.generateSecret();
        assertEquals(32, secret.length());
        assertTrue(secret.matches("^[A-Z2-7]+$"));

        String uri = totpService.buildOtpAuthUri("AI CRM", "admin@platform.vn", secret);
        assertTrue(uri.startsWith("otpauth://totp/AI%20CRM:admin%40platform.vn?secret=" + secret));

        String dataUrl = totpService.generateQrPngDataUrl(uri);
        assertTrue(dataUrl.startsWith("data:image/png;base64,"));
        byte[] png = Base64.getDecoder().decode(dataUrl.substring("data:image/png;base64,".length()));
        assertTrue(png.length > 100);
        // PNG magic header
        assertEquals((byte) 137, png[0]);
        assertEquals((byte) 80, png[1]);
        assertEquals((byte) 78, png[2]);
        assertEquals((byte) 71, png[3]);
    }
}
