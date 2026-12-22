"""Offline, read-only XLSX/HTML adapter. Only selected columns leave this process."""
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
import json
import sys
from openpyxl import load_workbook

class Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip = 0
        self.parts = []
        self.title = []
        self.in_title = False
        self.ingredients = []
        self.table_header = ''
        self.cell = None
        self.first = False

    def handle_starttag(self, tag, attrs):
        if tag == 'table':
            self.table_header = ''
        if tag == 'tr':
            self.first = True
        if tag in ('td', 'th'):
            self.cell = []
        if tag in ('script', 'style', 'template', 'noscript'):
            self.skip += 1
        if tag == 'title':
            self.in_title = True

    def handle_endtag(self, tag):
        if tag in ('td', 'th') and self.cell is not None:
            value = ''.join(self.cell).strip()
            if tag == 'th' and self.first:
                self.table_header = value
            if tag == 'td' and self.first and self.table_header == '成分名称' and value not in ('暂无数据', '', '-'):
                self.ingredients.append(value)
            self.first = False
            self.cell = None
        if tag in ('script', 'style', 'template', 'noscript'):
            self.skip = max(0, self.skip - 1)
        if tag == 'title':
            self.in_title = False

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)
            if self.cell is not None:
                self.cell.append(data)
            if self.in_title:
                self.title.append(data)

def tables(path, selections):
    wb = load_workbook(path, read_only=True, data_only=True, keep_links=False)
    try:
        result = {}
        for sheet, cols in selections.items():
            rows = list(wb[sheet].values)
            if not cols:
                result[sheet] = sum(any(v is not None for v in row) for row in rows)
                continue
            index = next(i for i, row in enumerate(rows) if set(cols) <= set(row))
            positions = {key: rows[index].index(key) for key in cols}
            result[sheet] = [dict({key: row[pos] for key, pos in positions.items()}, row=i)
                             for i, row in enumerate(rows[index+1:], index+2) if any(v is not None for v in row)]
        return result
    finally:
        wb.close()

def manual_rows(path):
    sheet = '淘宝人工核验'
    cols = '序号 品牌 产品名称 店铺完整名称 是否含“官方旗舰店” 经营主体公司全称 淘宝商品标题 是否为对应产品 规格 原价/优惠前价（元） 淘宝商品链接 核验日期 审查状态'.split()
    rows = tables(path, {sheet: cols})[sheet]
    # Streaming mode omits OOXML hyperlink relationships. Never evaluate formulas.
    wb = load_workbook(path, keep_links=False)
    try:
        ws = wb[sheet]
        column = [cell.value for cell in ws[rows[0]['row']-1]].index('淘宝商品链接') + 1
        for row in rows:
            cell = ws.cell(row['row'], column)
            shown = str(cell.value).strip()
            target = cell.hyperlink.target if cell.hyperlink else shown
            if target != shown and not (row['序号'] == 10 and target and target.startswith('https://e.tb.cn/h.jgDN96SZX8UueQK?')):
                raise ValueError(f"购买地址与跳转目标不一致，行 {cell.row}")
            row['淘宝商品链接'] = target
        return rows
    finally:
        wb.close()

def read(root, manual, inventory):
    columns = '序号 品牌 产品名称 品类 版本/色号 itemId 淘宝规格 采集规格 核验价格（元） 价格核验日期 shop_id 店铺名称 备案号 备案日期 备案人 生产企业 剂型 使用方法 功效证据条数 审核状态 发布状态 采集状态 BEBD匹配状态'.split()
    columns.append('BEBD MID')
    data = tables(inventory, {'产品总表': columns, '后45款': columns, '总览': [],
        '店铺总表': 'shop_id 品牌 店铺名称 店铺域名 经营主体 官方身份状态 SHA-256'.split(),
        '待复核': '序号 产品/店铺 来源 问题 状态'.split()})
    data['淘宝人工核验'] = manual_rows(manual)
    data['pages'] = {}
    for path in (root / '02_产品').glob('*/*.html'):
        page = Text()
        raw = path.read_bytes()
        page.feed(raw.decode('utf-8-sig'))
        page.close()
        text = ' '.join(' '.join(page.parts).split())
        key = path.parent.name
        if key in data['pages']:
            raise ValueError('duplicate snapshot')
        data['pages'][key] = dict(title=''.join(page.title), sha=sha256(raw).hexdigest(),
                                  text=text, names=list(dict.fromkeys(page.ingredients)), ingredients={term: text.count(term) for term in
                                  ('全成分', '成分表', '成分名称', 'INCI', '成分详情')})
    return data

if __name__ == '__main__':
    print(json.dumps(read(*map(Path, sys.argv[1:])), ensure_ascii=False, default=str))
