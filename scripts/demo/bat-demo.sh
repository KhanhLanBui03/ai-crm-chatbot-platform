#!/usr/bin/env bash
# =============================================================================
# bat-demo.sh — Bat toan bo he thong de demo.
#
#   1. Cho Docker san sang (mo Docker Desktop neu chua chay)
#   2. Bat cac container  (docker compose up -d)
#   3. Dung 3 duong https tam qua Cloudflare tunnel (cong 8080 / 5174 / 3000)
#   4. Ghi 3 dia chi do vao .env roi khoi dong lai 3 container dung .env
#   5. Them ten mien trang demo vao danh sach allowedDomains cua widget
#
# Dia chi tunnel DOI MOI LAN chay — script tu cap nhat het, khong phai sua tay.
# Chay lai an toan nhieu lan. Du lieu khong bao gio bi dong vao day.
# =============================================================================
set -uo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$REPO"

CF="/c/Program Files (x86)/cloudflared/cloudflared.exe"
DOCKER_DESKTOP="/c/Program Files/Docker/Docker/Docker Desktop.exe"
RUNTIME="$REPO/scripts/demo/.runtime"
mkdir -p "$RUNTIME"

ADMIN_EMAIL="${DEMO_ADMIN_EMAIL:-admin@nganha.vn}"
ADMIN_PW="${DEMO_ADMIN_PW:-Admin@123456}"

say() { echo; echo "==> $*"; }
die() { echo; echo "!! $*"; echo "   (Cua so nay giu lai de doc loi — sua xong chay lai.)"; exit 1; }

# ── 1. Docker san sang ───────────────────────────────────────────────────────
say "1/5  Cho Docker san sang..."
if ! docker info >/dev/null 2>&1; then
  echo "    Docker chua chay — mo Docker Desktop..."
  [ -f "$DOCKER_DESKTOP" ] && ( "$DOCKER_DESKTOP" >/dev/null 2>&1 & )
  for i in $(seq 1 60); do
    docker info >/dev/null 2>&1 && break
    [ $((i % 6)) -eq 0 ] && echo "    ...van dang cho Docker ($((i*5))s)"
    sleep 5
  done
fi
docker info >/dev/null 2>&1 || die "Docker khong len. Mo Docker Desktop bang tay roi chay lai."
echo "    Docker OK"

# ── 2. Bat container ─────────────────────────────────────────────────────────
say "2/5  Bat container..."
docker compose up -d || die "docker compose up that bai."

# ── 3. Ba duong tunnel https ─────────────────────────────────────────────────
say "3/5  Dung 3 duong https (Cloudflare)..."
taskkill //F //IM cloudflared.exe >/dev/null 2>&1 && echo "    da don tunnel cu"
sleep 2

# start_tunnel <cong> -> in ra dia chi https, thu lai toi 3 lan neu bi chan 429
start_tunnel() {
  local port="$1" log="$RUNTIME/tunnel-$port.log" url="" i try
  for try in 1 2 3; do
    : > "$log"
    "$CF" tunnel --url "http://localhost:$port" --no-autoupdate >"$log" 2>&1 &
    for i in $(seq 1 30); do
      url=$(grep -oE "https://[a-z0-9-]+\.trycloudflare\.com" "$log" | head -1)
      [ -n "$url" ] && { echo "$url"; return 0; }
      grep -q "429" "$log" && break
      sleep 2
    done
    sleep 8   # bi chan — nghi roi thu lai
  done
  return 1
}

API_URL=$(start_tunnel 8080)   || die "Khong dung duoc tunnel cong 8080 (gateway)."
echo "    gateway  -> $API_URL"
sleep 3
WIDGET_URL=$(start_tunnel 5174) || die "Khong dung duoc tunnel cong 5174 (widget.js)."
echo "    widget   -> $WIDGET_URL"
sleep 3
DEMO_URL=$(start_tunnel 3000)  || die "Khong dung duoc tunnel cong 3000 (trang demo)."
echo "    trang demo-> $DEMO_URL"

# ── 4. Ghi .env + khoi dong lai 3 container ─────────────────────────────────
say "4/5  Cap nhat .env va khoi dong lai 3 container..."
python -I scripts/demo/_set_env.py .env \
  "WIDGET_SCRIPT_URL=$WIDGET_URL/widget.js" \
  "WIDGET_PUBLIC_API_URL=$API_URL" \
  "DEMO_SITE_URL=$DEMO_URL" || die "Khong ghi duoc .env."
docker compose up -d --no-deps java-core web-dashboard web-widget || die "Khoi dong lai container that bai."

echo "    cho java-core san sang..."
for i in $(seq 1 60); do
  [ "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:8081/actuator/health)" = "200" ] && break
  sleep 3
done

# ── 5. Them ten mien demo vao allowedDomains ────────────────────────────────
say "5/5  Mo khoa ten mien demo cho widget..."
DEMO_HOST=$(echo "$DEMO_URL" | sed 's#https\?://##; s#/.*##')
TOKEN=$(curl -s -X POST http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  --data-raw "{\"email\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PW\"}" \
  | sed -n 's/.*"accessToken":"\([^"]*\)".*/\1/p')
if [ -n "$TOKEN" ]; then
  curl -s -o /dev/null -X PUT http://localhost:8080/api/v1/widget-config \
    -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
    --data-raw "{\"allowedDomains\":[\"localhost\",\"$DEMO_HOST\"]}"
  echo "    da them: $DEMO_HOST"
else
  echo "    !! khong dang nhap duoc $ADMIN_EMAIL — vao Dashboard them tay '$DEMO_HOST' vao o Ten mien duoc phep."
fi

# ── Tom tat ──────────────────────────────────────────────────────────────────
cat <<EOF

=============================================================================
 SAN SANG DEMO
=============================================================================
  Trang web demo (mo cai nay) :  $DEMO_URL
  Cong API                    :  $API_URL
  File widget                 :  $WIDGET_URL/widget.js

  * DUNG DONG cua so nay — dong la 3 dia chi tren chet ngay.
  * Cau hoi tra tai lieu van cham 30-60 giay (goi mo hinh ngoai).
  * Demo xong: chay  tat-demo  de tra RAM lai cho may.
=============================================================================
EOF
