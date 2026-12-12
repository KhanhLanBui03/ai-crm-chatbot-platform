package com.thesis.crm.platform.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

@JsonInclude(JsonInclude.Include.NON_NULL)
public record KetQuaDangNhap(
        String accessToken,
        NguoiDungHienTaiDto nguoiDung,
        String refreshToken,
        Boolean mfaRequired,
        String mfaToken
) {
    public KetQuaDangNhap(String accessToken, NguoiDungHienTaiDto nguoiDung) {
        this(accessToken, nguoiDung, null, null, null);
    }

    public KetQuaDangNhap(String accessToken, NguoiDungHienTaiDto nguoiDung, String refreshToken) {
        this(accessToken, nguoiDung, refreshToken, null, null);
    }

    public static KetQuaDangNhap mfaChallenge(String mfaToken) {
        return new KetQuaDangNhap(null, null, null, true, mfaToken);
    }
}
