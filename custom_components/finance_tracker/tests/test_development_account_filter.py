"""Read-only account granularity and forecast: actual, plan, templates, transfers, no writes."""
import importlib,pathlib,sqlite3,sys,types,unittest
from datetime import date
root=pathlib.Path(__file__).resolve().parents[1]
pkg=types.ModuleType('ft_filter_test');pkg.__path__=[str(root)];sys.modules[pkg.__name__]=pkg
fp=importlib.import_module('ft_filter_test.finance_planning')
class Tests(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(':memory:');self.db.row_factory=sqlite3.Row;self.addCleanup(self.db.close)
  self.db.executescript("""
  CREATE TABLE ft_accounts(id TEXT,name TEXT,active INT,opening_date TEXT,opening_cents INT);
  CREATE TABLE ft_transactions(id TEXT,account_id TEXT,booked TEXT,amount_cents INT,voided INT,kind TEXT,category_id TEXT,transfer_id TEXT);
  CREATE TABLE ft_closings(account_id TEXT,month TEXT,actual_cents INT);
  CREATE TABLE ft3_positions(id TEXT,name TEXT,kind TEXT,group_name TEXT,source_row INT);
  CREATE TABLE ft3_monthly_values(position_id TEXT,period TEXT,amount_cents INT,text_value TEXT,value_type TEXT,source_cell TEXT);
  CREATE TABLE ft3_plan_months(month TEXT,status TEXT);
  CREATE TABLE ft3_plan_values(month TEXT,position_id TEXT,amount_cents INT);
  CREATE TABLE ft3_plan_accounts(month TEXT,position_id TEXT,account_id TEXT);
  CREATE TABLE ft4_manual_plan_targets(month TEXT,position_id TEXT,to_account_id TEXT);
  CREATE TABLE ft3_templates(id TEXT,name TEXT,kind TEXT);
  CREATE TABLE ft3_template_plan_items(month TEXT,template_id TEXT,amount_cents INT,category_id TEXT,account_id TEXT);
  CREATE TABLE ft4_plan_actual_links(position_id TEXT,transaction_id TEXT,month TEXT,amount_cents INT);
  INSERT INTO ft_accounts VALUES ('a','A',1,'2026-10-01',10000),('b','B',1,'2026-10-01',20000);
  INSERT INTO ft_transactions VALUES ('x','a','2026-11-05',1000,0,'income',NULL,NULL),('y','b','2026-11-07',-700,0,'expense',NULL,NULL),('z','a','2026-11-08',2000,1,'income',NULL,NULL),('t1','a','2026-12-10',-300,0,'transfer',NULL,'t'),('t2','b','2026-12-10',300,0,'transfer',NULL,'t'),('f','a','2026-12-25',-100,0,'expense',NULL,NULL);
  INSERT INTO ft_closings VALUES ('a','2026-11',11000),('b','2026-11',19300);
  INSERT INTO ft3_positions VALUES ('i','Einkommen','income','',1),('e','Ausgabe','expense','',2),('u','Ohne Konto','expense','',3),('t','Transfer','saving_transfer','',4);
  INSERT INTO ft3_plan_months VALUES ('2026-12','released'),('2027-01','draft');
  INSERT INTO ft3_plan_values VALUES ('2026-12','i',5000),('2026-12','e',-2000),('2026-12','u',-900),('2026-12','t',-1000),('2027-01','i',6000);
  INSERT INTO ft3_plan_accounts VALUES ('2026-12','i','a'),('2026-12','e','b'),('2026-12','t','a'),('2027-01','i','b');
  INSERT INTO ft4_manual_plan_targets VALUES ('2026-12','t','b');
  INSERT INTO ft3_templates VALUES ('tpl','Vorlage','income');
  INSERT INTO ft3_template_plan_items VALUES ('2026-12','tpl',400,NULL,'b');
  INSERT INTO ft4_plan_actual_links VALUES ('t','t1','2026-12',300),('t','t2','2026-12',300);
  """)
  self.tables={r[0] for r in self.db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
  self.periods=[{'period':'2026-11','status':'closed'},{'period':'2026-12','status':'released'},{'period':'2027-01','status':'draft'}]
 def test_groups_and_actual(self):
  before=list(self.db.iterdump())
  rows=fp.category_trends(self.db,'2026',self.periods,[{'period':'2026-11','source':'closing'}],[{'period':p['period']} for p in self.periods])
  by_month={r['period']:{(g['account_id'],g['kind']):g['amount_cents'] for g in r['account_groups']} for r in rows}
  self.assertEqual(by_month['2026-11'],{('a','income'):1000,('b','expense'):700})
  self.assertEqual(by_month['2026-12'],{('a','income'):5000,('b','expense'):2000,(None,'expense'):900,('b','income'):400})
  self.assertEqual(by_month['2027-01'],{('b','income'):6000})
  self.assertEqual(before,list(self.db.iterdump()))
 def test_forecast(self):
  before=list(self.db.iterdump())
  result=fp.stock_forecast_inputs(self.db,self.periods,self.tables,date(2026,12,20))
  parts=result['accounts'];self.assertEqual(parts['base'],{'a':10700,'b':19600})
  a,b=[parts['months']['2026-12'][aid] for aid in ['a','b']]
  self.assertEqual((a['income'],a['expense'],a['posted'],a['transfers']),(5000,0,-100,-700))
  self.assertEqual((b['income'],b['expense'],b['posted'],b['transfers']),(400,-2000,0,700))
  self.assertEqual(parts['months']['2027-01']['b']['income'],6000)
  self.assertEqual(before,list(self.db.iterdump()))
 def test_shared_results(self):
  from tempfile import TemporaryDirectory
  from pathlib import Path
  annual=importlib.import_module(pkg.__name__+'.annual_planning')
  self.db.executescript("""
   CREATE TABLE ft3_periods(period TEXT,status TEXT);
   CREATE TABLE ft3_balance_snapshots(position_id TEXT,period TEXT,balance_cents INT,source_cell TEXT);
   INSERT INTO ft3_periods VALUES ('2026-11','closed');
   UPDATE ft_accounts SET opening_date='2026-11-01';
   UPDATE ft_closings SET actual_cents=11200 WHERE account_id='a' AND month='2026-11';
  """)
  tables=self.tables|{'ft3_periods','ft3_balance_snapshots'}
  first=fp.monthly_result(self.db,'2026-11',tables)
  self.assertEqual(first['source'],'closing')
  by={p['account_id']:p for p in first['parts']}
  self.assertEqual((by['a']['net'],by['b']['net']),(1200,-700))
  self.assertEqual(sum(p['net'] for p in first['parts']),500)
  self.assertEqual(sum(p['income']+p['expense'] for p in first['parts']),300)
  dec=fp.monthly_result(self.db,'2026-12',tables);self.assertEqual(dec['source'],'plan')
  self.assertEqual(sum(p['net'] for p in dec['parts']),2500)
  self.db.execute("INSERT INTO ft_closings VALUES ('a','2026-12',11000)")
  self.assertEqual(fp.monthly_result(self.db,'2026-12',tables)['source'],'plan')
  self.db.execute("INSERT INTO ft_closings VALUES ('b','2026-12',19600)")
  dec=fp.monthly_result(self.db,'2026-12',tables);self.assertEqual(dec['source'],'closing')
  self.assertEqual(sum(p['net'] for p in dec['parts']),100)
  self.assertEqual(fp.monthly_result(self.db,'2027-02',tables)['source'],'none')
  with TemporaryDirectory() as tmp:
   path=Path(tmp)/'test.db';self.db.commit()
   with sqlite3.connect(path) as disk:self.db.backup(disk)
   before=path.read_bytes()
   months=['2026-11','2026-12','2027-01']
   matrix=annual.read_annual(path,months)['months'];analysis=fp.read_planning(path,'2026-12')
   lookup={r['period']:r for r in analysis['balance_results']}
   for r in matrix:self.assertEqual(r['balance_result'],lookup[r['month']])
   self.assertEqual(before,path.read_bytes())
  # An older account without a confirmed previous month is not silently assigned zero.
  self.db.execute("UPDATE ft_accounts SET opening_date='2026-10-01' WHERE id='a'")
  first=fp.monthly_result(self.db,'2026-11',tables)
  self.assertIsNone(next(p['net'] for p in first['parts'] if p['account_id']=='a'))
 def test_full_reader(self):
  import tempfile
  self.db.executescript("CREATE TABLE ft3_periods(period TEXT,status TEXT); CREATE TABLE ft3_balance_snapshots(position_id TEXT,period TEXT,balance_cents INT,source_cell TEXT); INSERT INTO ft3_periods VALUES ('2026-11','closed');")
  with tempfile.TemporaryDirectory() as tmp:
   path=pathlib.Path(tmp)/'test.db'
   with sqlite3.connect(path) as disk:self.db.backup(disk)
   before=path.read_bytes()
   data=fp.read_planning(path,'2026-12')
   self.assertEqual(data['account_filter_revision'],1)
   self.assertTrue(any(r['period']=='2027-01' and r['account_groups'] for r in data['category_trends']))
   self.assertEqual(before,path.read_bytes())
 def test_scoped_navigation_reads(self):
  from tempfile import TemporaryDirectory
  from unittest.mock import patch
  self.db.executescript("""
   CREATE TABLE ft3_periods(period TEXT,status TEXT);
   CREATE TABLE ft3_balance_snapshots(position_id TEXT,period TEXT,balance_cents INT,source_cell TEXT);
   CREATE TABLE ft3_plan_exclusions(month TEXT,position_id TEXT);
   INSERT INTO ft3_plan_exclusions VALUES ('2026-12','u');
   INSERT INTO ft3_periods VALUES ('2026-12','planned');
  """)
  with TemporaryDirectory() as tmp:
   path=pathlib.Path(tmp)/'views.db'
   with sqlite3.connect(path) as disk:self.db.backup(disk)
   before=path.read_bytes()
   for month,previous in [('2026-12','2026-11'),('2027-01','2026-12'),('2027-02','2027-01')]:
    full=fp.read_planning(path,month)
    with patch.object(fp,'account_trends',side_effect=AssertionError('unexpected chart calculation')), \
         patch.object(fp,'stock_forecast_inputs',side_effect=AssertionError('unexpected forecast')):
     with patch.object(fp,'planning_rows',side_effect=AssertionError('unexpected position read')):
      periods=fp.read_planning(path,month,'periods')
     self.assertEqual(periods,{k:full[k] for k in ('month','periods','released_plan_months')})
     self.assertEqual(periods['released_plan_months'],['2026-12'])
     self.assertEqual(fp.read_planning(path,month,'rows'),{'month':month,'rows':full['rows']})
     compact=fp.read_planning(path,month,'month')
     for key in ('month','periods','released_plan_months','balance_revision','totals_cents','rows','balances'):
      self.assertEqual(compact[key],full[key])
     self.assertEqual(compact['balance_results'],[r for r in full['balance_results'] if r['period'] in (month,previous)])
   with self.assertRaises(ValueError):fp.read_planning(path,'2026-13','periods')
   self.assertEqual(before,path.read_bytes())

 def test_endpoint_forecast_rollup(self):
  # Stub the HA registration dependencies, not the forecast assembly.
  ha=types.ModuleType('homeassistant');components=types.ModuleType('homeassistant.components');components.websocket_api=types.SimpleNamespace()
  sys.modules['homeassistant']=ha;sys.modules['homeassistant.components']=components;sys.modules['voluptuous']=types.ModuleType('voluptuous')
  interest=types.ModuleType(pkg.__name__+'.interest')
  interest.planning_income=lambda hass,month:{'2026-12':{'expected_cents':500,'adjustment_cents':500,'accounts':{'b':{'expected_cents':500,'adjustment_cents':500}}}}
  sys.modules[interest.__name__]=interest
  endpoint=importlib.import_module(pkg.__name__+'.planning_panel')
  inputs=fp.stock_forecast_inputs(self.db,self.periods,self.tables,date(2026,12,20))
  endpoint.read_planning=lambda *a:{'stock_forecast_inputs':inputs}
  hass=types.SimpleNamespace(config=types.SimpleNamespace(path=lambda path:path))
  result=endpoint._read_with_forecast(hass,'2026-12');forecast=result['stock_forecast_by_account']
  self.assertEqual(forecast['2026-12']['a']['value'],14900)
  self.assertEqual(forecast['2026-12']['b']['value'],19200)
  self.assertEqual(forecast['2027-01']['b']['value'],25200)
  self.assertEqual(forecast['2026-12']['b']['interest_adjustment'],500)
  self.assertEqual(result['stock_forecast']['2026-12']['value'],33200)
if __name__=='__main__':unittest.main()
