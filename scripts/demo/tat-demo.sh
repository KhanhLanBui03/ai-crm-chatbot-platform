#!/usr/bin/env bash
# =============================================================================
# tat-demo.sh — Tat he thong sau khi demo xong, tra RAM lai cho may.
#   * Tat 3 duong tunnel
#   * Dung cac container (GIU nguyen du lieu — chi stop, khong xoa)
# Lan sau muon demo lai: chay bat-demo.
# =============================================================================
set -uo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$REPO"

echo "==> Tat 3 duong tunnel..."
if taskkill //F //IM cloudflared.exe >/dev/null 2>&1; then
  echo "    tunnel da tat"
else
  echo "    khong co tunnel nao dang chay"
fi

echo "==> Dung container (du lieu van con)..."
docker compose stop

echo
echo "Xong. May nhe lai roi. Du lieu (tai lieu, tai khoan, cau hinh) van con nguyen."
echo "Muon demo lai: chay bat-demo."
