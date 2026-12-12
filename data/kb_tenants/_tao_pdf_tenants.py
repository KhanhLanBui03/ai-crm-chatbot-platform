"""[R&D] Sinh bộ tài liệu PDF chuyên nghiệp (nhiều trang A4) cho 3 tenant mới từ `_nguon/`.

Cách chạy:
    python data/kb_tenants/_tao_pdf_tenants.py
"""

from __future__ import annotations

import io
from pathlib import Path

import pymupdf
from markdown_it import MarkdownIt

THU_MUC = Path(__file__).resolve().parent
NGUON = THU_MUC / "_nguon"

TRANG_A4 = pymupdf.paper_rect("a4")
# Chừa vùng trên/dưới cho header & số trang
VUNG_VIET = pymupdf.Rect(52, 66, TRANG_A4.width - 52, TRANG_A4.height - 56)

TENANTS: dict[str, dict[str, object]] = {
    "an-tam": {
        "ten": "Phòng Khám Đa Khoa & Nha Khoa An Tâm",
        "mau": "#0D3B46",
        "mau_nen": "#E8F2F0",
        "files": [
            "bang-gia-dich-vu-an-tam-2026",
            "quy-trinh-dat-lich-thanh-toan-va-bao-hanh-an-tam",
            "ho-so-chuyen-khoa-bac-si-va-huong-dan-hau-phau-an-tam",
        ],
    },
    "tri-viet": {
        "ten": "Nhà Sách Trí Việt",
        "mau": "#8C2F23",
        "mau_nen": "#F7ECE9",
        "files": [
            "danh-muc-sach-noi-bat-tri-viet-2026",
            "chinh-sach-giao-hang-dong-goi-va-doi-tra-sach",
            "the-thanh-vien-clb-ban-doc-va-don-hang-doanh-nghiep",
        ],
    },
    "gio-bien": {
        "ten": "Cà Phê Gió Biển Roastery",
        "mau": "#164E63",
        "mau_nen": "#E7F2F6",
        "files": [
            "thuc-don-do-uong-banh-va-hat-rang-gio-bien",
            "ho-so-hat-rang-va-cam-nang-pha-che-gio-bien",
            "chinh-sach-giao-hang-cua-hang-va-ban-si-b2b-gio-bien",
        ],
    },
}


def tao_css(mau: str, mau_nen: str) -> str:
    return f"""
    body {{
        font-size: 11pt;
        line-height: 1.5;
        color: #1c242b;
    }}
    h1 {{
        font-size: 19pt;
        line-height: 1.25;
        color: {mau};
        margin: 0 0 10pt 0;
        padding-bottom: 6pt;
        border-bottom: 1.5pt solid {mau};
    }}
    h2 {{
        font-size: 14pt;
        line-height: 1.3;
        color: {mau};
        margin: 16pt 0 7pt 0;
    }}
    h3 {{
        font-size: 12pt;
        line-height: 1.3;
        color: #243440;
        margin: 12pt 0 5pt 0;
    }}
    p {{
        margin: 0 0 8pt 0;
    }}
    ul, ol {{
        margin: 4pt 0 10pt 0;
        padding-left: 18pt;
    }}
    li {{
        margin-bottom: 5pt;
    }}
    hr {{
        border: 0;
        border-top: 0.8pt solid #d5dce0;
        margin: 12pt 0;
    }}
    table {{
        width: 100%;
        border-collapse: collapse;
        margin: 8pt 0 12pt 0;
        font-size: 10pt;
    }}
    th {{
        background-color: {mau};
        color: #ffffff;
        border: 0.7pt solid {mau};
        padding: 6pt 7pt;
        text-align: left;
        font-weight: bold;
    }}
    td {{
        border: 0.7pt solid #cfd8dc;
        padding: 6pt 7pt;
        vertical-align: top;
    }}
    tr:nth-child(even) td {{
        background-color: {mau_nen};
    }}
    blockquote {{
        margin: 8pt 0;
        padding: 6pt 10pt;
        border-left: 2.5pt solid {mau};
        background-color: {mau_nen};
    }}
    code {{
        font-family: monospace;
        font-size: 9.5pt;
        background-color: #f1f4f6;
        padding: 1pt 3pt;
    }}
    """


def trang_tri_header_footer(doc: pymupdf.Document, ten_tenant: str, mau: str, ten_file: str) -> None:
    """Chèn header doanh nghiệp & số trang Trang X / Y bằng insert_htmlbox (hỗ trợ đầy đủ dấu tiếng Việt)."""
    tong = len(doc)
    for idx, page in enumerate(doc, start=1):
        w = page.rect.width
        h = page.rect.height
        # Kẻ vạch mảnh trên/dưới
        shape = page.new_shape()
        shape.draw_line(pymupdf.Point(52, 46), pymupdf.Point(w - 52, 46))
        shape.draw_line(pymupdf.Point(52, h - 42), pymupdf.Point(w - 52, h - 42))
        shape.finish(color=(0.82, 0.85, 0.87), width=0.6)
        shape.commit()

        header_html = (
            f'<div style="font-size:8.5pt; color:{mau}; font-weight:bold;">'
            f'{ten_tenant} &nbsp;|&nbsp; Tài liệu tri thức doanh nghiệp'
            f'</div>'
        )
        footer_html = (
            f'<div style="font-size:8.5pt; color:#5c6873;">'
            f'{ten_file}.pdf &nbsp;&bull;&nbsp; Trang {idx} / {tong}'
            f'</div>'
        )
        page.insert_htmlbox(pymupdf.Rect(52, 24, w - 52, 44), header_html)
        page.insert_htmlbox(pymupdf.Rect(52, h - 38, w - 52, h - 18), footer_html)


def tao_pdf(slug: str, info: dict[str, object], ten_file: str) -> tuple[Path, int, int]:
    src = NGUON / slug / f"{ten_file}.md"
    dst_dir = THU_MUC / slug
    dst_dir.mkdir(parents=True, exist_ok=True)
    dst = dst_dir / f"{ten_file}.pdf"

    md_text = src.read_text(encoding="utf-8")
    html = MarkdownIt("commonmark").enable("table").render(md_text)
    css = tao_css(str(info["mau"]), str(info["mau_nen"]))

    story = pymupdf.Story(html=html, user_css=css)
    buf = io.BytesIO()
    writer = pymupdf.DocumentWriter(buf)
    con_noi_dung = True
    while con_noi_dung:
        dev = writer.begin_page(TRANG_A4)
        con_noi_dung, _ = story.place(VUNG_VIET)
        story.draw(dev)
        writer.end_page()
    writer.close()

    doc = pymupdf.open("pdf", buf.getvalue())
    trang_tri_header_footer(doc, str(info["ten"]), str(info["mau"]), ten_file)
    doc.set_metadata({"title": ten_file, "author": str(info["ten"])})
    doc.save(dst, garbage=4, deflate=True, no_new_id=True)
    so_trang = len(doc)
    doc.close()
    return dst, so_trang, dst.stat().st_size


def main() -> None:
    # Xóa các file .md cũ ở thư mục đích (để các thư mục upload chỉ chứa .pdf gọn gàng)
    for slug in TENANTS:
        for old_md in (THU_MUC / slug).glob("*.md"):
            old_md.unlink()

    for slug, info in TENANTS.items():
        for ten_file in info["files"]:  # type: ignore[attr-defined]
            dst, pages, size = tao_pdf(slug, info, str(ten_file))
            print(f"{dst.relative_to(THU_MUC)} | pages={pages} | bytes={size}")


if __name__ == "__main__":
    main()
