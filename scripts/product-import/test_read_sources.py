"""Synthetic spreadsheets and snapshots. Does not open the collection."""
import unittest
from io import BytesIO
from openpyxl import Workbook
from read_sources import Text, tables


class ReadSources(unittest.TestCase):
    def test_missing_and_uncached_are_not_numbers(self):
        workbook = Workbook()
        sheet = workbook.active
        sheet.append(['index', 'shade', 'price'])
        sheet.append([1, '01', '=3+2'])
        sheet.append([2, None, 0])
        data = BytesIO()
        workbook.save(data)
        workbook.close()
        before = data.getvalue()
        result = tables(data, {'Sheet': ['index', 'shade', 'price']})['Sheet']
        self.assertEqual(result, [
            {'index': 1, 'shade': '01', 'price': None, 'row': 2},
            {'index': 2, 'shade': None, 'price': 0, 'row': 3},
        ])
        self.assertEqual(before, data.getvalue())

    def test_snapshot_ignores_scripts_and_unrelated_tables(self):
        page = Text()
        page.feed('<title>资料</title><script>假的成分</script>'
                  '<table><tr><th>成分名称</th></tr><tr><td>示例</td></tr></table>'
                  '<table><tr><td>其他</td></tr></table>')
        page.close()
        self.assertEqual(page.ingredients, ['示例'])
        self.assertNotIn('假的成分', page.parts)


if __name__ == '__main__':
    unittest.main()
