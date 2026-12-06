-- V142 — Hỗ trợ bảo mật 2 lớp TOTP (Google Authenticator / Microsoft Authenticator) cho người dùng.

ALTER TABLE platform.users
    ADD COLUMN IF NOT EXISTS totp_secret     varchar(128) NULL,
    ADD COLUMN IF NOT EXISTS totp_enabled    boolean      NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS totp_enabled_at timestamptz  NULL;
