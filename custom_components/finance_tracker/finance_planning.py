"""Read planning snapshots and non-destructive overlays."""
import sqlite3
from .closing_balance import differences, balance
from datetime import date, timedelta
import calendar
from pathlib import Path
KINDS=('income','expense','balance','saving_transfer','derived','household_aggregate','clearing','status')
def category_trends(db, year, periods, historical, timeline):
 """Read-only category totals using the same plan overlays and closing precedence."""
 tables={r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
 def exists(name): return name in tables
 groups={}
 if exists('ft_categories'):
  for r in db.execute('SELECT id,name FROM ft_categories'):
   groups[r[0]]=('name:'+ (r[1].split(' · ')[0] if ' · ' in r[1] else 'Weitere Kategorien'),r[1].split(' · ')[0] if ' · ' in r[1] else 'Weitere Kategorien')
 if exists('ft3_category_hierarchy') and exists('ft3_category_groups'):
  for r in db.execute('SELECT h.category_id,g.id,g.name FROM ft3_category_hierarchy h JOIN ft3_category_groups g ON g.id=h.group_id'):
   groups[r[0]]=(r[1],r[2])
 mappings={(r[0],r[1]):r[2] for r in db.execute('SELECT source_name,source_kind,category_id FROM ft3_category_mapping')} if exists('ft3_category_mapping') else {}
 sources={r['period']:r['source'] for r in historical}
 available={r['period'] for r in timeline}
 result=[]
 for item in periods:
  period=item['period']
  if not (int(year)-2 <= int(period[:4]) <= int(year)): continue
  source=sources.get(period,'plan')
  totals={}
  def add(kind,cid,amount):
   if amount is None: return
   gid,name=groups.get(cid,('uncategorized','Ohne Kategorie'))
   key=(kind,gid,name)
   totals[key]=totals.get(key,0)+int(amount)*( -1 if kind=='expense' else 1)
  if source=='closing':
   for r in db.execute("SELECT kind,category_id,SUM(amount_cents) FROM ft_transactions WHERE booked LIKE ? AND voided=0 AND kind IN ('income','expense') GROUP BY kind,category_id",(period+'%',)):
    add(*r)
  elif period in available:
   overlay=item['status'] in ('draft','released') and exists('ft3_plan_values')
   values=dict(db.execute('SELECT position_id,amount_cents FROM ft3_plan_values WHERE month=?',(period,))) if overlay else {}
   excluded={r[0] for r in db.execute('SELECT position_id FROM ft3_plan_exclusions WHERE month=?',(period,))} if overlay and exists('ft3_plan_exclusions') else set()
   assigned=dict(db.execute('SELECT position_id,category_id FROM ft3_plan_categories WHERE month=?',(period,))) if exists('ft3_plan_categories') else {}
   for r in db.execute("SELECT p.id,p.name,p.kind,v.amount_cents FROM ft3_positions p LEFT JOIN ft3_monthly_values v ON v.position_id=p.id AND v.period=? WHERE p.kind IN ('income','expense')",(period,)):
    if r[0] not in excluded: add(r[2],assigned.get(r[0]) or mappings.get((r[1],r[2])),values.get(r[0],r[3]))
   if overlay and exists('ft3_template_plan_items') and exists('ft3_templates'):
    for r in db.execute("SELECT t.kind,i.category_id,i.amount_cents FROM ft3_template_plan_items i JOIN ft3_templates t ON t.id=i.template_id WHERE i.month=? AND t.kind IN ('income','expense')",(period,)): add(*r)
  else: continue
  result.append({'period':period,'source':source,'groups':[{'kind':k,'id':g,'name':n,'amount_cents':v} for (k,g,n),v in totals.items()]})
 return result

def account_trends(db, selected):
 """Read confirmed closing balances or booked balances, without forecasts or writes."""
 tables={r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
 if not {'ft_accounts','ft_transactions','ft_closings'} <= tables:
  return {'accounts':[], 'periods':[]}
 y=int(selected[:4]); end=y*12+11
 today=date.today(); current=today.strftime('%Y-%m')
 periods=[]
 for n in range((y-2)*12,end+1):
  period=f'{n//12:04d}-{n%12+1:02d}'
  if period<=current: periods.append(period)
 meta={r['account_id']:dict(r) for r in db.execute('SELECT * FROM ft_account_meta')} if 'ft_account_meta' in tables else {}
 accounts=[]
 for row in db.execute('SELECT * FROM ft_accounts ORDER BY name').fetchall():
  a=dict(row); info=meta.get(a['id'],{})
  last=db.execute('SELECT MAX(month) FROM ft_closings WHERE account_id=?',(a['id'],)).fetchone()[0]
  points=[]
  for period in periods:
   yy,mm=map(int,period.split('-'))
   lastday=f'{period}-{calendar.monthrange(yy,mm)[1]:02d}'
   cutoff=min(lastday,today.isoformat())
   if a['opening_date']>cutoff or (not a['active'] and (not last or period>last)): continue
   closed=db.execute('SELECT actual_cents FROM ft_closings WHERE account_id=? AND month=?',(a['id'],period)).fetchone()
   if closed:
    value=closed['actual_cents']; source='Abschluss'
   else:
    value=balance(db,a,cutoff); source='Buchungsstand' if period==current else 'Berechnet'
   points.append({'period':period,'balance_cents':int(value),'source':source})
  accounts.append({'id':a['id'],'name':info.get('display_name') or a['name'], 'owner':info.get('owner') or 'Nicht zugeordnet', 'bank':info.get('bank') or '', 'active':bool(a['active']), 'points':points})
 return {'accounts':accounts,'periods':periods}

def planning_rows(db, selected, tables):
  """Resolve the same imported positions, overlays and templates for all readers."""
  def exists(name): return name in tables
  rows=[dict(r) for r in db.execute('''SELECT p.id AS position_id,p.name,p.kind,p.group_name,p.source_row,v.amount_cents,v.text_value,v.value_type,v.source_cell FROM ft3_monthly_values v JOIN ft3_positions p ON p.id=v.position_id WHERE v.period=? ORDER BY p.source_row''',(selected,))]
  if exists('ft3_plan_months') and exists('ft3_plan_values'):
   overlays={r['position_id']:r['amount_cents'] for r in db.execute('SELECT position_id,amount_cents FROM ft3_plan_values WHERE month=?',(selected,))}
   by_id={r['position_id']:r for r in rows}
   for p in db.execute('SELECT id,name,kind,group_name,source_row FROM ft3_positions ORDER BY source_row'):
    if p['id'] in overlays:
     row=by_id.get(p['id'])
     if row is None:
      row={'position_id':p['id'],'name':p['name'],'kind':p['kind'],'group_name':p['group_name'],'source_row':p['source_row'],'text_value':None,'value_type':'number','source_cell':'Planentwurf'}
      rows.append(row)
     row['amount_cents']=overlays[p['id']]
   if exists('ft3_plan_exclusions'):
    excluded={r['position_id'] for r in db.execute('SELECT position_id FROM ft3_plan_exclusions WHERE month=?',(selected,))}
    rows=[r for r in rows if r['position_id'] not in excluded]
   if exists('ft3_template_plan_items'):
    for t in db.execute('''SELECT i.template_id,i.amount_cents,t.name,t.kind FROM ft3_template_plan_items i JOIN ft3_templates t ON t.id=i.template_id WHERE i.month=? ORDER BY t.name''',(selected,)):
     rows.append({'position_id':'tpl:'+t['template_id'],'name':t['name'],'kind':t['kind'],'group_name':'Vorlagen','source_row':999999,'amount_cents':t['amount_cents'],'text_value':None,'value_type':'number','source_cell':'Planungsvorlage'})
   rows.sort(key=lambda x:(x['source_row'],x['name']))
  return rows

def stock_forecast_inputs(db, periods, tables, today):
 """Read signed future postings and outstanding explicitly allocated plan amounts."""
 if not {'ft_accounts','ft_transactions','ft_closings'} <= tables:
  return {}
 current=today.strftime('%Y-%m'); cutoff=today.isoformat()
 accounts=[dict(a) for a in db.execute('SELECT * FROM ft_accounts WHERE active=1 AND opening_date<=?',(cutoff,))]
 if not accounts: return {}
 base=sum((closed[0] if (closed:=db.execute('SELECT actual_cents FROM ft_closings WHERE account_id=? AND month=?',(a['id'],current)).fetchone()) else balance(db,a,cutoff)) for a in accounts)
 result={}; known={p['period']:p['status'] for p in periods}
 for n in range(24):
  y,m=divmod(today.year*12+today.month-1+n,12); month=f'{y:04d}-{m+1:02d}'
  if month not in known: break
  if month==current and all(db.execute('SELECT 1 FROM ft_closings WHERE account_id=? AND month=?',(a['id'],month)).fetchone() for a in accounts):
   base=sum(db.execute('SELECT actual_cents FROM ft_closings WHERE account_id=? AND month=?',(a['id'],month)).fetchone()[0] for a in accounts)
   continue
  rows=planning_rows(db,month,tables)
  if not any(r['kind'] in ('income','expense') and r['amount_cents'] is not None for r in rows): break
  linked=dict(db.execute("SELECT l.position_id,SUM(l.amount_cents) FROM ft4_plan_actual_links l JOIN ft_transactions t ON t.id=l.transaction_id WHERE l.month=? AND t.voided=0 GROUP BY l.position_id",(month,))) if 'ft4_plan_actual_links' in tables else {}
  skipped={(r[0],r[1]) for r in db.execute("SELECT source_name,kind FROM ft3_proposal_decisions WHERE month=? AND status='skipped'",(month,))} if 'ft3_proposal_decisions' in tables else set()
  mapped={r[0] for r in db.execute('SELECT p.position_id FROM ft_interest_plan p JOIN ft_interest_accounts a ON a.account_id=p.account_id WHERE p.month=? AND a.enabled=1',(month,))} if {'ft_interest_plan','ft_interest_accounts'} <= tables and known[month]=='released' else set()
  income=expense=mapped_remaining=0
  for r in rows:
   kind=r['kind']; actual=linked.get(r['position_id'],0)
   if kind not in ('income','expense') or r['amount_cents'] is None or (not actual and (r['name'],kind) in skipped): continue
   remaining=max(0,abs(r['amount_cents'])-actual)
   if kind=='income':
    income+=remaining
    if r['position_id'] in mapped: mapped_remaining+=remaining
   else: expense-=remaining
  posted=db.execute("SELECT COALESCE(SUM(t.amount_cents),0) FROM ft_transactions t JOIN ft_accounts a ON a.id=t.account_id WHERE t.voided=0 AND t.booked>? AND substr(t.booked,1,7)=? AND t.kind IN ('income','expense') AND a.active=1",(cutoff,month)).fetchone()[0]
  posted+=db.execute("SELECT COALESCE(SUM(opening_cents),0) FROM ft_accounts WHERE active=1 AND opening_date>? AND substr(opening_date,1,7)=?",(cutoff,month)).fetchone()[0]
  result[month]={'income':income,'expense':expense,'posted':posted,'mapped_remaining':mapped_remaining,'count':len(accounts),'status':known[month]}
 return {'base':base,'months':result,'as_of':cutoff}

def read_planning(db_path,month=None):
 path=Path(db_path)
 if not path.is_file():raise ValueError('Finanzdatenbank nicht vorhanden')
 with sqlite3.connect(path.as_uri()+'?mode=ro',uri=True,timeout=5) as db:
  db.row_factory=sqlite3.Row
  db.execute('PRAGMA query_only=ON')
  periods=[dict(r) for r in db.execute('SELECT period,status FROM ft3_periods ORDER BY period')]
  has_plan=bool(db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ft3_plan_months'").fetchone())
  released_plan_months=[]
  if has_plan:
   released_plan_months=[r[0] for r in db.execute("SELECT month FROM ft3_plan_months WHERE status='released' ORDER BY month")]
   drafts=[dict(r) for r in db.execute('SELECT month AS period,status FROM ft3_plan_months')]
   periods=sorted({p['period']:p for p in periods+drafts}.values(),key=lambda x:x['period'])
  selected=month or (periods[-1]['period'] if periods else __import__('datetime').date.today().strftime('%Y-%m'))
  if not __import__('re').fullmatch(r'\d{4}-(0[1-9]|1[0-2])',selected):raise ValueError('Ungültiger Monat')
  rows=planning_rows(db,selected,{r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")})
  balances=[dict(r) for r in db.execute('''SELECT p.name,p.source_row,b.balance_cents,b.source_cell FROM ft3_balance_snapshots b JOIN ft3_positions p ON p.id=b.position_id WHERE b.period=? ORDER BY p.source_row''',(selected,))]
  timeline=[]
  for r in db.execute('''SELECT v.period,p.kind,SUM(v.amount_cents) amount FROM ft3_monthly_values v JOIN ft3_positions p ON p.id=v.position_id WHERE p.kind IN ('income','expense') GROUP BY v.period,p.kind ORDER BY v.period'''):
   timeline.append(dict(r))
  if has_plan:
   existing={(r['period'],r['kind']):r for r in timeline}
   for period in [p['period'] for p in periods if p['status'] in ('draft','released')]:
    source={r['position_id']:r['amount_cents'] for r in db.execute('SELECT position_id,amount_cents FROM ft3_plan_values WHERE month=?',(period,))}
    excluded={r['position_id'] for r in db.execute('SELECT position_id FROM ft3_plan_exclusions WHERE month=?',(period,))} if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ft3_plan_exclusions'").fetchone() else set()
    for kind in ('income','expense'):
     total=0
     for r in db.execute('SELECT p.id,v.amount_cents FROM ft3_positions p LEFT JOIN ft3_monthly_values v ON v.position_id=p.id AND v.period=? WHERE p.kind=?',(period,kind)):
      if r['id'] not in excluded:total+=(source[r['id']] if r['id'] in source else r['amount_cents']) or 0
     if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ft3_template_plan_items'").fetchone():
      total+=(db.execute('SELECT COALESCE(SUM(i.amount_cents),0) FROM ft3_template_plan_items i JOIN ft3_templates t ON t.id=i.template_id WHERE i.month=? AND t.kind=?',(period,kind)).fetchone()[0] or 0)
     existing[(period,kind)]={'period':period,'kind':kind,'amount':total}
   timeline=sorted(existing.values(),key=lambda x:(x['period'],x['kind']))
  # Historical comparison: never synthesize future periods. A fully closed ledger month
  # is authoritative and therefore uses final booked income/expense. Otherwise the
  # available planning/import values remain the comparison basis.
  current_month=__import__('datetime').date.today().strftime('%Y-%m')
  timeline_by_period={}
  for item in timeline:
   timeline_by_period.setdefault(item['period'],{})[item['kind']]=int(item.get('amount') or 0)
  historical_months=[]
  ledger_ready=all(db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",(name,)).fetchone() for name in ('ft_accounts','ft_transactions','ft_closings'))
  comparison_periods={p['period'] for p in periods if p['period']<=current_month}
  if ledger_ready:
   comparison_periods.update(r[0] for r in db.execute('SELECT DISTINCT month FROM ft_closings WHERE month<=?',(current_month,)))
  for period in sorted(comparison_periods):
   plan=timeline_by_period.get(period,{})
   use_closing=False
   income=int(plan.get('income') or 0);expense=int(plan.get('expense') or 0)
   if ledger_ready:
    end_day=(__import__('datetime').date.fromisoformat(period+'-01').replace(day=28)+__import__('datetime').timedelta(days=4))
    end_day=(end_day-__import__('datetime').timedelta(days=end_day.day)).isoformat()
    account_ids=[r[0] for r in db.execute('SELECT id FROM ft_accounts WHERE opening_date<=? AND (active=1 OR id IN (SELECT account_id FROM ft_closings WHERE month=?))',(end_day,period))]
    closed_ids={r[0] for r in db.execute('SELECT account_id FROM ft_closings WHERE month=?',(period,))}
    use_closing=bool(account_ids) and all(aid in closed_ids for aid in account_ids)
    if use_closing:
     actual=db.execute("""SELECT COALESCE(SUM(CASE WHEN kind='income' THEN amount_cents ELSE 0 END),0),
                                COALESCE(SUM(CASE WHEN kind='expense' THEN amount_cents ELSE 0 END),0)
                         FROM ft_transactions WHERE booked LIKE ? AND voided=0""",(period+'%',)).fetchone()
     income=int(actual[0] or 0);expense=int(actual[1] or 0)
   if use_closing or plan:
    historical_months.append({'period':period,'income':income,'expense':expense,'source':'closing' if use_closing else 'plan'})
  totals={kind:sum(r.get('amount_cents') or 0 for r in rows if r['kind']==kind) for kind in KINDS}
  closing_differences={}
  if ledger_ready:
   for (period,aid),v in differences(db).items():
    closing_differences[period]=closing_differences.get(period,0)+v['actual']-v['calculated']
   for period in list(closing_differences):
    required={r[0] for r in db.execute('SELECT id FROM ft_accounts WHERE opening_date<=? AND active=1',(period+'-31',))}
    confirmed={r[0] for r in db.execute('SELECT account_id FROM ft_closings WHERE month=?',(period,))}
    if not required.issubset(confirmed): del closing_differences[period]
  return {'stock_forecast_inputs':stock_forecast_inputs(db,periods,{r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")},date.today()),'account_trends':account_trends(db,selected),'category_trends':category_trends(db,selected[:4],periods,historical_months,timeline),'closing_differences':closing_differences,'month':selected,'periods':periods,'released_plan_months':released_plan_months,'rows':rows,'balances':balances,'timeline':timeline,'historical_months':historical_months,'totals_cents':totals,'source':'Excel-Monatsplanung','note':'Keine Einzelbuchungen. Summen je Typ ohne abgeleitete Kontrollwerte; Kontostände sind Bestandsgrößen und nicht zu addieren.'}
