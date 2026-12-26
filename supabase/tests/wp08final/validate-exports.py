from pathlib import Path
import json,csv,re,zipfile,xml.etree.ElementTree as ET,warnings
import openpyxl
from pypdf import PdfReader
D=Path('/tmp/furgo-wp08final/evidence');expected=json.loads((D/'export-expected-tables.json').read_text());checks=[]
for kind,table in expected.items():
 with (D/f'exports/{kind}.csv').open(encoding='utf-8-sig',newline='')as f:rows=list(csv.reader(f))
 start=rows.index(table[0]);assert rows[start:]==table,(kind,'CSV full exact records')
 w=openpyxl.load_workbook(D/f'exports/{kind}.xlsx',data_only=False);assert [list(row)for row in w['Records'].values]==table,(kind,'XLSX exact records');assert all(c.data_type!='f'for sh in w for row in sh for c in row)
 summary={r[0]:r[1]for r in w['Summary'].values};d=json.loads((D/f'{kind}-expected.json').read_text());assert summary['Records']==str(d['total'])
 for k,v in d['summary'].items():assert summary['Total '+k]==('Unavailable'if v is None else str(v))
 pdf=PdfReader(D/f'exports/{kind}.pdf');text='\n'.join(p.extract_text()for p in pdf.pages);normalized=re.sub(r'\s+','',text)
 for row in table[1:]:
  for val in row:
   for line in str(val).splitlines():
    for i in range(0,len(line),118):assert re.sub(r'\s+','',line[i:i+118])in normalized,(kind,val,'PDF field missing')
 assert len(pdf.pages)>=1;checks.extend([{'kind':kind,'format':fmt,'passed':True,'records':d['total']}for fmt in ['csv','xlsx','pdf']])
# CSV protection must survive real parsing; XLSX keeps dangerous text literal, never formulas.
with (D/'exports/injection.csv').open(encoding='utf-8-sig',newline='')as f:rows=list(csv.reader(f))
assert any(cell.startswith("'=HYPERLINK")for row in rows for cell in row)
w=openpyxl.load_workbook(D/'exports/injection.xlsx');assert any(str(c.value).startswith('=HYPERLINK')and c.data_type=='s'for row in w['Records']for c in row);assert not any(c.data_type=='f'for sh in w for row in sh for c in row)
for suffix in ['xlsx','csv','pdf']:assert (D/f'exports/empty.{suffix}').stat().st_size>0
assert len(list(openpyxl.load_workbook(D/'exports/empty.xlsx')['Records'].values))==1
json.dump({'passed':True,'twelve_exports':checks,'formulaProtection':True,'emptyExports':True,'precision':'All financial cell/CSV strings compared exactly; PDF contains every full value via wrapped text chunks'},(D/'independent-export-validation.json').open('w'),indent=2)
print('PASS 12 exports parsed independently; exact rows/totals, formula safety and empty formats')
