"""Integration test for the optional monthly cash-flow summary on real SQLite."""
import importlib, pathlib, sqlite3, sys, tempfile, types, unittest
from datetime import date
from unittest.mock import patch
root=pathlib.Path(__file__).resolve().parents[1]
pkg=types.ModuleType('ft_summary_test');pkg.__path__=[str(root)];sys.modules[pkg.__name__]=pkg
ha=types.ModuleType('homeassistant');exc=types.ModuleType('homeassistant.exceptions')
class HomeAssistantError(Exception):pass
exc.HomeAssistantError=HomeAssistantError
sys.modules.setdefault('homeassistant',ha);sys.modules.setdefault('homeassistant.exceptions',exc)
pa=importlib.import_module(pkg.__name__+'.plan_actual')
ledger=importlib.import_module(pkg.__name__+'.ledger')
class SummaryTests(unittest.TestCase):
 def setUp(self):
  tmp=tempfile.TemporaryDirectory();self.addCleanup(tmp.cleanup)
  self.hass=types.SimpleNamespace(config=types.SimpleNamespace(path=lambda x:str(pathlib.Path(tmp.name)/x)))
  self.ledger=ledger.Ledger(self.hass)
  self.month='2026-12'
  with self.ledger._db() as db:
   db.executescript(pa.SCHEMA)
   db.executescript("""
   CREATE TABLE ft3_plan_months(month TEXT PRIMARY KEY,status TEXT);
   CREATE TABLE ft3_plan_values(month TEXT,position_id TEXT,amount_cents INT);
   CREATE TABLE ft3_proposal_decisions(month TEXT,source_name TEXT,kind TEXT,status TEXT);
   CREATE TABLE ft_interest_plan(month TEXT,position_id TEXT);
   INSERT INTO ft3_plan_months VALUES('2026-12','released');
   INSERT INTO ft_accounts VALUES('a','Konto','bank',0,'2026-01-01',1,'test');
   INSERT INTO ft3_proposal_decisions VALUES('2026-12','Skip','expense','skipped'),('2026-12','Interest','income','skipped');
   INSERT INTO ft_interest_plan VALUES('2026-12','interest');
   """)
   for k,(pid,name,kind,amount) in enumerate([('i','Salary','income',10000),('e','Rent','expense',-4000),('e2','Food','expense',-2000),('s','Skip','expense',-600),('interest','Interest','income',500),('t','Transfer','saving_transfer',-800)]):
    db.execute('INSERT INTO ft3_positions VALUES(?,?,?,?,?,?,?)',(pid,'Test',k,name,'Group',kind,None))
    db.execute('INSERT INTO ft3_plan_values VALUES(?,?,?)',(self.month,pid,amount))
   for ident,day,kind,cents,void in [('salary','10','income',7000,0),('rent','26','expense',-4000,0),('food','12','expense',-2300,0),('other','15','income',300,0),('unlinked','27','expense',-500,0),('void','16','income',1000,1),('transfer','11','transfer',-800,0)]:
    db.execute('INSERT INTO ft_transactions VALUES(?,?,?,?,?,?,?,?,?,?)',(ident,self.month+'-'+day,'a',None,kind,cents,ident,None,'test',void))
   for pos,tx,cents in [('i','salary',7000),('e','rent',4000),('e2','food',2300),('i','void',1000),('t','transfer',800)]:
    db.execute('INSERT INTO ft4_plan_actual_links VALUES(?,?,?,?,?,?)',(tx,self.month,pos,tx,cents,'test'))
  self.before=self.dump()
 def dump(self):
  with sqlite3.connect(self.ledger.path) as db:return list(db.iterdump())
 def summary(self,today=date(2026,12,25)):
  with patch.object(pa,'date',types.SimpleNamespace(today=lambda:today)):
   return pa.action(self.hass,'list',{'month':self.month,'include_summary':True})['monthly_summary']
 def test_forecast(self):
  m=self.summary()
  for kind,totals in m['totals'].items():
   for field,total in totals.items():
    self.assertEqual(sum(r['values'][field] for r in m['parts'] if r['kind']==kind),total)
  self.assertTrue(any(r['account_id']=='a' and r['values']['scheduled']==4500 for r in m['parts']))
  self.assertTrue(any(r['account_id'] is None and r['values']['skipped']==600 for r in m['parts']))
  i,e=m['totals']['income'],m['totals']['expense']
  self.assertTrue(m['can_forecast'])
  self.assertEqual(i,dict(plan=10500,booked=7300,scheduled=0,remaining=3500,skipped=0,unassigned=300))
  self.assertEqual(e,dict(plan=6600,booked=2300,scheduled=4500,remaining=0,skipped=600,unassigned=500))
  self.assertEqual(i['booked']+i['scheduled']+i['remaining']-(e['booked']+e['scheduled']+e['remaining']),4000)
  overview=self.ledger.execute('overview',{'month':self.month})
  self.assertEqual((overview['income_cents'],overview['expense_cents']),(7300,6800))
  self.assertEqual(self.dump(),self.before)
  self.assertNotIn('monthly_summary',pa.action(self.hass,'list',{'month':self.month}))
 def test_draft_past_closed_and_future(self):
  self.assertFalse(self.summary(date(2027,1,1))['can_forecast'])
  future=self.summary(date(2026,11,30));self.assertTrue(future['can_forecast']);self.assertEqual(future['totals']['income']['booked'],0)
  with self.ledger._db() as db:db.execute("UPDATE ft3_plan_months SET status='draft'")
  self.assertFalse(self.summary()['can_forecast'])
  with self.ledger._db() as db:
   db.execute("UPDATE ft3_plan_months SET status='released'")
   db.execute("INSERT INTO ft_closings VALUES('2026-12','a',0,0,'test',0,0)")
  m=self.summary();self.assertTrue(m['closed']);self.assertFalse(m['can_forecast']);self.assertEqual(m['totals']['expense']['booked'],6800)
 def test_partial_remaining_not_offset_by_overpayment(self):
  with self.ledger._db() as db:db.execute("UPDATE ft4_plan_actual_links SET amount_cents=1000 WHERE position_id='e'")
  self.assertEqual(self.summary()['totals']['expense']['remaining'],3000)
if __name__=='__main__':unittest.main()
