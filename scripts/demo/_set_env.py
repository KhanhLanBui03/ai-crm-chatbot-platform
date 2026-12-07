"""Cap nhat (upsert) vai khoa trong file .env — giu nguyen moi dong khac.

Dung:  python -I _set_env.py <duong-dan-.env> KEY=VAL KEY=VAL ...
Khoa da co thi doi gia tri tai cho; chua co thi them vao cuoi.
Chay voi -I de khong nap thu vien la tu thu muc hien tai.
"""
import pathlib
import sys

f = pathlib.Path(sys.argv[1])
pairs = dict(a.split("=", 1) for a in sys.argv[2:])
lines = f.read_text(encoding="utf-8").splitlines() if f.exists() else []

seen = set()
out = []
for ln in lines:
    s = ln.lstrip()
    if "=" in s and not s.startswith("#"):
        k = s.split("=", 1)[0].strip()
        if k in pairs:
            out.append("%s=%s" % (k, pairs[k]))
            seen.add(k)
            continue
    out.append(ln)

for k, v in pairs.items():
    if k not in seen:
        out.append("%s=%s" % (k, v))

f.write_text("\n".join(out) + "\n", encoding="utf-8")
print("    da ghi .env:", ", ".join(pairs))
