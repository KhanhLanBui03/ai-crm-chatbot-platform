# Chạy tay demo crmai.id.vn khi bị dừng

> Mỗi lệnh mở **một cửa sổ PowerShell riêng** rồi **để yên** (đừng đóng — đóng là service tắt).
> Thứ tự: docker → dashboard → server 8090 → tunnel. Thường chỉ 2 cái cuối bị dừng.

---

## A. Hai thứ HAY BỊ DỪNG nhất (reboot/đóng phiên là mất)

### 1) Tunnel Cloudflare  → sửa Error 1033
```powershell
& "C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel --config "C:\Users\Admin\.cloudflared\config.yml" run crmai
```
Thấy 4 dòng `Registered tunnel connection connIndex=0..3` là xong.

### 2) Server định tuyến 4 trang doanh nghiệp (cổng 8090)
```powershell
python "e:\KLTN\ai-crm-chatbot-platform\scripts\demo\tenant_server.py"
```
(phục vụ antam / giobien / triviet.crmai.id.vn)

---

## B. Nếu TẮT HẾT (sau khi tắt máy) — chạy đủ 4 cửa sổ

### 1) Hạ tầng (docker: gateway, java-core, ai-service, postgres, kafka…)
```powershell
cd e:\KLTN\ai-crm-chatbot-platform
docker compose up -d
```

### 2) Dashboard (Vite, cổng 5173)
```powershell
cd e:\KLTN\ai-crm-chatbot-platform\web-dashboard
npm run dev
```

### 3) Server tenant 8090  — xem A.2
### 4) Tunnel Cloudflare  — xem A.1

---

## Kiểm nhanh cái nào đang sống / đang chết
```powershell
Get-Process cloudflared -ErrorAction SilentlyContinue | Select-Object Id          # tunnel
5173,8080,8090 | %{ "{0}: {1}" -f $_, (Test-NetConnection localhost -Port $_ -WarningAction SilentlyContinue -InformationLevel Quiet) }
docker compose ps                                                                 # container
```
- `5173 UP` = dashboard · `8080 UP` = gateway (docker) · `8090 UP` = server tenant · có PID = tunnel sống.

## Dừng tay
- Cửa sổ của lệnh nào → bấm **Ctrl+C** trong cửa sổ đó (hoặc đóng cửa sổ).
- Tunnel còn sót tiến trình: `Stop-Process -Name cloudflared -Force`
- Docker: `docker compose down` (ở thư mục gốc repo).

## Nhớ
- Mật khẩu demo chung: `Admin@123456`.
- Dùng bậc miễn phí Gemini → cột tiền = 0đ.
- Config tunnel: `C:\Users\Admin\.cloudflared\config.yml` (7 miền con → các cổng nội bộ).
- **Đừng** chạy `scripts/demo/bat-demo.sh` cũ — nó dùng quick tunnel, đã lỗi thời.
