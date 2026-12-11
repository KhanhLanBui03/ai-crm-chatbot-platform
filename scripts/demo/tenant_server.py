#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Server tinh phuc vu thu muc web-widget/, dinh tuyen "/" theo header Host sang
trang cua tung doanh nghiep demo. Mot cong duy nhat (8090), nhieu mien con
cloudflare cung tro vao day; phan biet bang Host.

Chay:  python scripts/demo/tenant_server.py        (mac dinh cong 8090)
"""
import http.server, functools, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, "..", "..", "web-widget"))
PORT = int(os.environ.get("TENANT_SERVER_PORT", "8090"))

HOST_MAP = {
    "nganha.crmai.id.vn":  "/nganha.html",
    "antam.crmai.id.vn":   "/tenant-antam.html",
    "giobien.crmai.id.vn": "/tenant-giobien.html",
    "triviet.crmai.id.vn": "/tenant-triviet.html",
}

class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        host = (self.headers.get("Host") or "").split(":")[0].lower()
        path = self.path.split("?")[0]
        if path in ("/", "") and host in HOST_MAP:
            self.path = HOST_MAP[host]
        return super().do_GET()
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()
    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.headers.get("Host", "-"), fmt % args))

Handler = functools.partial(Handler, directory=ROOT)
print("Phuc vu %s tren 127.0.0.1:%d (dinh tuyen theo Host)" % (ROOT, PORT))
http.server.HTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
