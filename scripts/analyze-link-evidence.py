from __future__ import annotations

import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlparse

import openpyxl


ROOT = Path(__file__).resolve().parents[1]
SOURCES = [
    ROOT / "产品核验信息" / "YasPretty-111款产品淘宝人工核验表.xlsx",
    ROOT / "产品核验信息" / "YasPretty-35款产品淘宝人工核验表.xlsx",
]
OUT = ROOT / ".tmp" / "link-evidence.json"


def clean(value):
    if value is None:
        return ""
    return str(value).strip()


def read_rows(path):
    sheet = openpyxl.load_workbook(path, data_only=True).active
    for row in sheet.iter_rows(min_row=6, values_only=True):
        values = list(row)
        if not values or not values[0]:
            continue
        yield {
            "source": path.name,
            "index": clean(values[0]),
            "brand": clean(values[1]),
            "product": clean(values[2]),
            "shop": clean(values[3]),
            "officialFlag": clean(values[4]),
            "officialType": clean(values[5]),
            "company": clean(values[7]),
            "title": clean(values[9]),
            "matched": clean(values[10]),
            "spec": clean(values[11]),
            "price": float(values[12]) if isinstance(values[12], (int, float)) else None,
            "priceNote": clean(values[13]),
            "productUrl": clean(values[15]),
            "verifiedAt": clean(values[16]),
            "reviewStatus": clean(values[17]),
            "note": clean(values[18]),
        }


rows = [row for source in SOURCES for row in read_rows(source)]
by_url = {}
for row in rows:
    url = row["productUrl"]
    if not url:
        continue
    record = by_url.setdefault(
        url,
        {
            "url": url,
            "domain": urlparse(url).netloc.lower(),
            "rows": [],
        },
    )
    record["rows"].append(row)

for record in by_url.values():
    rows_for_url = record["rows"]
    first = rows_for_url[0]
    record.update(
        {
            "brand": first["brand"],
            "product": first["product"],
            "shop": first["shop"],
            "officialType": first["officialType"],
            "company": first["company"],
            "title": first["title"],
            "matched": first["matched"],
            "spec": first["spec"],
            "price": first["price"],
            "verifiedAt": first["verifiedAt"],
            "reviewStatus": first["reviewStatus"],
            "sourceSheets": sorted({row["source"] for row in rows_for_url}),
            "duplicateCount": len(rows_for_url),
        }
    )


def url_kind(domain):
    if domain == "e.tb.cn":
        return "淘宝短链接 e.tb.cn"
    if domain == "item.taobao.com":
        return "淘宝商品页"
    if domain == "detail.tmall.com":
        return "天猫商品页"
    if domain == "detail.tmall.hk":
        return "天猫国际商品页"
    return domain or "空链接"


records = sorted(by_url.values(), key=lambda item: (item["brand"], item["product"], item["url"]))
prices = [record["price"] for record in records if isinstance(record["price"], (int, float))]
brand_count = len({record["brand"] for record in records if record["brand"]})

summary = {
    "sourceRows": len(rows),
    "uniqueLinks": len(records),
    "duplicateRows": len(rows) - len(records),
    "brandCount": brand_count,
    "linkKinds": dict(Counter(url_kind(record["domain"]) for record in records)),
    "fields": {
        "price": sum(record["price"] is not None for record in records),
        "spec": sum(bool(record["spec"]) for record in records),
        "officialType": sum(bool(record["officialType"]) for record in records),
        "matched": sum(record["matched"] in {"是", "是（对应"} or record["matched"].startswith("是") for record in records),
        "verifiedAt": sum(bool(record["verifiedAt"]) for record in records),
        "reviewStatus": sum(bool(record["reviewStatus"]) for record in records),
    },
    "price": {
        "min": min(prices) if prices else None,
        "max": max(prices) if prices else None,
        "avg": round(sum(prices) / len(prices), 1) if prices else None,
        "bands": {
            "0-100": sum(price < 100 for price in prices),
            "100-300": sum(100 <= price < 300 for price in prices),
            "300-600": sum(300 <= price < 600 for price in prices),
            "600+": sum(price >= 600 for price in prices),
        },
    },
    "verifiedAt": sorted({record["verifiedAt"] for record in records if record["verifiedAt"]}),
}

result = {"summary": summary, "records": records}
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
print(json.dumps(summary, ensure_ascii=False, indent=2))
print("sample:")
for record in records[:8]:
    print(json.dumps({key: record[key] for key in ("url", "domain", "brand", "product", "price", "officialType", "verifiedAt", "duplicateCount")}, ensure_ascii=False))
