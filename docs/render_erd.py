import sqlite3, pathlib, html, subprocess
root=pathlib.Path(__file__).resolve().parents[1]
db=sqlite3.connect(':memory:')
for p in sorted((root/'drizzle').glob('*.sql')):db.executescript(p.read_text())
tables=['users','orders','order_items','waste_materials','order_events','wallet_ledger','mission_definitions','mission_claims','support_tickets']
lines=['digraph ERD {','graph [rankdir=TB, bgcolor="#f6f8f4", pad="0.6", nodesep="0.65", ranksep="0.9", splines=polyline, fontname="DejaVu Sans", label="SampPick | Entity Relationship Diagram\n9 tabel · skema implementasi · 29 November 2026", labelloc=t, fontsize=24, fontcolor="#214c34"];','node [shape=plain,fontname="DejaVu Sans"];','edge [color="#92a987",arrowsize=0.7,fontname="DejaVu Sans",fontsize=10,fontcolor="#708263"];']
for t in tables:
 fks={r[3] for r in db.execute(f'PRAGMA foreign_key_list({t})')}
 rows=[]
 for _,name,kind,notnull,default,pk in db.execute(f'PRAGMA table_info({t})'):
  flag='PK' if pk else 'FK' if name in fks else 'UQ' if t=='wallet_ledger' and name=='reference' else ''
  rows.append(f'<TR><TD ALIGN="LEFT">{flag}</TD><TD ALIGN="LEFT">{name}</TD><TD ALIGN="LEFT"><FONT COLOR="#86947a">{kind.lower()}</FONT></TD></TR>')
 for _,idx,unique,origin,_ in db.execute(f'PRAGMA index_list({t})'):
  if unique and origin!='pk':
   fields=', '.join(row[2] for row in db.execute(f'PRAGMA index_info("{idx}")'))
   rows.append(f'<TR><TD ALIGN="LEFT" COLSPAN="3"><FONT POINT-SIZE="10">UNIQUE ({html.escape(fields)})</FONT></TD></TR>')
 label='<TABLE BORDER="0" CELLBORDER="0" CELLSPACING="0" CELLPADDING="7" BGCOLOR="white"><TR><TD COLSPAN="3" BGCOLOR="#24573b"><FONT COLOR="white"><B>'+t+'</B></FONT></TD></TR>'+''.join(rows)+'</TABLE>'
 lines.append(f'{t} [label=<{label}>];')
lines.extend(['{rank=same; users; waste_materials; mission_definitions;}','{rank=same; orders; wallet_ledger; mission_claims; support_tickets;}','{rank=same; order_items; order_events;}'])
for t in tables:
 for row in db.execute(f'PRAGMA foreign_key_list({t})'):
  lines.append(f'{row[2]} -> {t} [taillabel="1",headlabel="N",label="{row[3]}"];')
lines.append('}')
p=root/'docs'/'ERD-SampPick.dot';p.write_text('\n'.join(lines))
subprocess.run(['dot','-Tsvg',str(p),'-o',str(root/'docs'/'ERD-SampPick.svg')],check=True)
