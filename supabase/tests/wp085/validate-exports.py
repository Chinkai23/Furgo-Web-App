from pathlib import Path
import json,csv,re,openpyxl
from pypdf import PdfReader
p=Path('/tmp/furgo-wp085/evidence');tables=json.loads((p/'export-expected-tables.json').read_text());checks=[]
for kind in ['coins','rewards']:
 rows=list(csv.reader((p/f'exports/{kind}.csv').open(encoding='utf-8-sig',newline='')));i=rows.index(tables[kind][0]);assert rows[i:]==tables[kind];checks.append({'statement':kind,'format':'CSV','rows':len(tables[kind])-1,'exactRows':True})
w=openpyxl.load_workbook(p/'exports/energy.xlsx',data_only=False);assert [list(r)for r in w['Records'].values]==tables['energy'];assert all(c.data_type!='f'for s in w for r in s for c in r);summary={r[0]:r[1]for r in w['Summary'].values};expected=json.loads((p/'energy-expected.json').read_text());assert summary['Records']==str(expected['total']);assert all(summary['Total '+k]==('Unavailable'if v is None else str(v))for k,v in expected['summary'].items());checks.append({'statement':'energy','format':'XLSX','exactRowsAndTotals':True,'formulas':0})
text=''.join(re.sub(r'\s+','',x.extract_text())for x in PdfReader(p/'exports/api.pdf').pages)
for row in tables['api'][1:]:
 for value in row:
  for line in str(value).splitlines():
   for i in range(0,len(line),118):assert re.sub(r'\s+','',line[i:i+118])in text
checks.append({'statement':'api','format':'PDF','allRecordValuesPresent':True});(p/'export-validation.json').write_text(json.dumps({'passed':True,'representativeExports':checks,'unaffectedTwelveExportMatrix':'Reused accepted WP08.3 evidence'},indent=2));print('PASS four representative exports parsed independently; exact rows/totals and PDF values')
