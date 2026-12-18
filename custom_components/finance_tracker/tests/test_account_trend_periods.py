"""Offline regression for the read-only account trend period range and source."""
import importlib, pathlib, sqlite3, sys, types, unittest
from datetime import date
root=pathlib.Path(__file__).resolve().parents[1]
pkg=types.ModuleType('ft_trends_test');pkg.__path__=[str(root)];sys.modules[pkg.__name__]=pkg
fp=importlib.import_module('ft_trends_test.finance_planning')
class FixedDate(date):
 @classmethod
 def today(cls):return cls(2026,12,18)
fp.date=FixedDate
class Tests(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(':memory:');self.db.row_factory=sqlite3.Row;self.addCleanup(self.db.close)
  self.db.executescript("""
  CREATE TABLE ft_accounts(id TEXT,name TEXT,active INTEGER,opening_date TEXT,opening_cents INTEGER);
  CREATE TABLE ft_transactions(account_id TEXT,booked TEXT,amount_cents INTEGER,voided INTEGER);
  CREATE TABLE ft_closings(account_id TEXT,month TEXT,actual_cents INTEGER);
  INSERT INTO ft_accounts VALUES ('a','Giro',1,'2026-10-01',10000),('b','Kredit',1,'2026-10-01',-30000),('future','Zukunft',1,'2026-12-25',50000),('archived','Archiv',0,'2026-10-01',0);
  INSERT INTO ft_closings VALUES ('a','2026-11',15000),('archived','2026-11',0);
  INSERT INTO ft_transactions VALUES ('a','2026-12-10',2000,0),('a','2026-12-29',4000,0),('a','2026-12-12',1000,1);
  """)
 def test_selection_range_and_actual_values(self):
  before=list(self.db.iterdump())
  r=fp.account_trends(self.db,'2026-01')
  self.assertEqual(len(r['periods']),36);self.assertEqual(r['periods'][0],'2024-01');self.assertEqual(r['periods'][-1],'2026-12')
  by_id={a['id']:{p['period']:p for p in a['points']} for a in r['accounts']}
  self.assertNotIn('2026-09',by_id['a'])
  self.assertEqual(by_id['a']['2026-11']['balance_cents'],15000)
  self.assertEqual(by_id['a']['2026-11']['source'],'Abschluss')
  self.assertEqual(by_id['a']['2026-12']['balance_cents'],17000)
  self.assertEqual(by_id['a']['2026-12']['source'],'Buchungsstand')
  self.assertEqual(by_id['b']['2026-12']['balance_cents'],-30000)
  self.assertNotIn('2026-12',by_id['archived'])
  self.assertEqual(by_id['future'],{})
  self.assertEqual(before,list(self.db.iterdump()))
 def test_no_future_months(self):
  r=fp.account_trends(self.db,'2027-02')
  self.assertEqual(r['periods'][0],'2025-01');self.assertEqual(r['periods'][-1],'2026-12')
  self.assertEqual(fp.account_trends(self.db,'2025-01')['periods'][-1],'2025-12')
if __name__=='__main__':unittest.main(verbosity=2)
