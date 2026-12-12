package com.thesis.crm.platform.service;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.WriterException;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;
import java.io.ByteArrayOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.net.URLEncoder;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import java.util.EnumMap;
import java.util.Locale;
import java.util.Map;
import java.util.zip.CRC32;
import java.util.zip.Deflater;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Service;

/**
 * Xử lý TOTP chuẩn RFC 6238 (6 chữ số, chu kỳ 30 giây, HMAC-SHA1) và sinh QR PNG cục bộ.
 */
@Service
public class TotpService {

    private static final String BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    private static final int[] BASE32_LOOKUP = new int[128];
    private static final int SECRET_BYTES = 20;
    private static final int TIME_STEP_SECONDS = 30;
    private static final int CODE_DIGITS = 6;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    static {
        Arrays.fill(BASE32_LOOKUP, -1);
        for (int i = 0; i < BASE32_ALPHABET.length(); i++) {
            BASE32_LOOKUP[BASE32_ALPHABET.charAt(i)] = i;
        }
    }

    public String generateSecret() {
        byte[] bytes = new byte[SECRET_BYTES];
        SECURE_RANDOM.nextBytes(bytes);
        return encodeBase32(bytes);
    }

    public String buildOtpAuthUri(String issuer, String accountEmail, String secret) {
        String label = urlEncode(issuer) + ":" + urlEncode(accountEmail);
        return "otpauth://totp/" + label
                + "?secret=" + urlEncode(secret)
                + "&issuer=" + urlEncode(issuer)
                + "&algorithm=SHA1&digits=" + CODE_DIGITS
                + "&period=" + TIME_STEP_SECONDS;
    }

    public String generateCode(String base32Secret, long timeStep) {
        byte[] key = decodeBase32(base32Secret);
        byte[] data = ByteBuffer.allocate(8).putLong(timeStep).array();
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(key, "HmacSHA1"));
            byte[] hash = mac.doFinal(data);
            int offset = hash[hash.length - 1] & 0x0F;
            int binary = ((hash[offset] & 0x7F) << 24)
                    | ((hash[offset + 1] & 0xFF) << 16)
                    | ((hash[offset + 2] & 0xFF) << 8)
                    | (hash[offset + 3] & 0xFF);
            int otp = binary % 1_000_000;
            return String.format(Locale.ROOT, "%06d", otp);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Không thể tính mã TOTP", e);
        }
    }

    /**
     * Kiểm tra mã 6 số trong cửa sổ lệch ±1 bước (±30 giây) bằng so sánh constant-time.
     * Trả về bước thời gian khớp để chống replay, hoặc {@code null} nếu không khớp.
     */
    public Long findMatchingStep(String base32Secret, String code, long epochSeconds) {
        if (base32Secret == null || base32Secret.isBlank() || code == null) {
            return null;
        }
        String trimmed = code.trim();
        if (!trimmed.matches("^\\d{6}$")) {
            return null;
        }
        byte[] actual = trimmed.getBytes(StandardCharsets.US_ASCII);
        long currentStep = Math.floorDiv(epochSeconds, TIME_STEP_SECONDS);
        for (long offset = -1; offset <= 1; offset++) {
            long step = currentStep + offset;
            String expected = generateCode(base32Secret, step);
            if (MessageDigest.isEqual(expected.getBytes(StandardCharsets.US_ASCII), actual)) {
                return step;
            }
        }
        return null;
    }

    public String generateQrPngDataUrl(String content) {
        int size = 240;
        Map<EncodeHintType, Object> hints = new EnumMap<>(EncodeHintType.class);
        hints.put(EncodeHintType.ERROR_CORRECTION, ErrorCorrectionLevel.M);
        hints.put(EncodeHintType.MARGIN, 2);
        hints.put(EncodeHintType.CHARACTER_SET, "UTF-8");

        BitMatrix matrix;
        try {
            matrix = new QRCodeWriter().encode(content, BarcodeFormat.QR_CODE, size, size, hints);
        } catch (WriterException e) {
            throw new IllegalStateException("Không thể tạo mã QR", e);
        }

        byte[] png = encodeGrayscalePng(matrix);
        return "data:image/png;base64," + Base64.getEncoder().encodeToString(png);
    }

    private static byte[] encodeGrayscalePng(BitMatrix matrix) {
        int width = matrix.getWidth();
        int height = matrix.getHeight();
        byte[] raw = new byte[height * (width + 1)];
        int pos = 0;
        for (int y = 0; y < height; y++) {
            raw[pos++] = 0; // filter None
            for (int x = 0; x < width; x++) {
                raw[pos++] = matrix.get(x, y) ? (byte) 0x00 : (byte) 0xFF;
            }
        }

        byte[] compressed = deflate(raw);

        try {
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            DataOutputStream out = new DataOutputStream(baos);
            out.write(new byte[] { (byte) 137, 80, 78, 71, 13, 10, 26, 10 });

            ByteArrayOutputStream ihdr = new ByteArrayOutputStream();
            DataOutputStream ihdrOut = new DataOutputStream(ihdr);
            ihdrOut.writeInt(width);
            ihdrOut.writeInt(height);
            ihdrOut.writeByte(8); // bit depth
            ihdrOut.writeByte(0); // grayscale
            ihdrOut.writeByte(0); // compression
            ihdrOut.writeByte(0); // filter
            ihdrOut.writeByte(0); // interlace
            writeChunk(out, "IHDR", ihdr.toByteArray());

            writeChunk(out, "IDAT", compressed);
            writeChunk(out, "IEND", new byte[0]);
            out.flush();
            return baos.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Không thể mã hóa PNG", e);
        }
    }

    private static byte[] deflate(byte[] input) {
        Deflater deflater = new Deflater(Deflater.BEST_SPEED);
        deflater.setInput(input);
        deflater.finish();
        ByteArrayOutputStream out = new ByteArrayOutputStream(input.length / 4 + 64);
        byte[] buf = new byte[4096];
        while (!deflater.finished()) {
            int n = deflater.deflate(buf);
            out.write(buf, 0, n);
        }
        deflater.end();
        return out.toByteArray();
    }

    private static void writeChunk(DataOutputStream out, String type, byte[] data) throws IOException {
        byte[] typeBytes = type.getBytes(StandardCharsets.US_ASCII);
        out.writeInt(data.length);
        out.write(typeBytes);
        out.write(data);
        CRC32 crc = new CRC32();
        crc.update(typeBytes);
        crc.update(data);
        out.writeInt((int) crc.getValue());
    }

    private static String encodeBase32(byte[] data) {
        StringBuilder out = new StringBuilder((data.length * 8 + 4) / 5);
        int buffer = 0;
        int bitsLeft = 0;
        for (byte b : data) {
            buffer = (buffer << 8) | (b & 0xFF);
            bitsLeft += 8;
            while (bitsLeft >= 5) {
                int index = (buffer >> (bitsLeft - 5)) & 0x1F;
                bitsLeft -= 5;
                out.append(BASE32_ALPHABET.charAt(index));
            }
        }
        if (bitsLeft > 0) {
            int index = (buffer << (5 - bitsLeft)) & 0x1F;
            out.append(BASE32_ALPHABET.charAt(index));
        }
        return out.toString();
    }

    static byte[] decodeBase32(String base32) {
        String normalized = base32.trim().replace("=", "").replace(" ", "").toUpperCase(Locale.ROOT);
        ByteArrayOutputStream out = new ByteArrayOutputStream((normalized.length() * 5) / 8);
        int buffer = 0;
        int bitsLeft = 0;
        for (int i = 0; i < normalized.length(); i++) {
            char c = normalized.charAt(i);
            int val = c < 128 ? BASE32_LOOKUP[c] : -1;
            if (val < 0) {
                throw new IllegalArgumentException("Ký tự Base32 không hợp lệ");
            }
            buffer = (buffer << 5) | val;
            bitsLeft += 5;
            if (bitsLeft >= 8) {
                out.write((buffer >> (bitsLeft - 8)) & 0xFF);
                bitsLeft -= 8;
            }
        }
        return out.toByteArray();
    }

    private static String urlEncode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }
}
