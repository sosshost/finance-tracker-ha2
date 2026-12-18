import importlib, pathlib, sqlite3, sys, types, unittest
from datetime import date
root=pathlib.Path(__file__).resolve().parents[1]
pkg=types.ModuleType('ft_stock_test');pkg.__path__=[str(root)];sys.modules[pkg.__name__]=pkg
fp=importlib.import_module('ft_stock_test.finance_planning')
class Tests(unittest.TestCase):
 def test_remaining(self):
  db=sqlite3.connect(':memory:');db.row_factory=sqlite3.Row;self.addCleanup(db.close)
  db.executescript('''CREATE TABLE ft_accounts(id TEXT,active INT,opening_date TEXT,opening_cents INT);
  CREATE TABLE ft_transactions(id TEXT,account_id TEXT,booked TEXT,amount_cents INT,voided INT,kind TEXT);
  CREATE TABLE ft_closings(account_id TEXT,month TEXT,actual_cents INT);
  CREATE TABLE ft4_plan_actual_links(position_id TEXT,transaction_id TEXT,month TEXT,amount_cents INT);
  CREATE TABLE ft3_proposal_decisions(source_name TEXT,kind TEXT,month TEXT,status TEXT);
  INSERT INTO ft_accounts VALUES ('a',1,'2026-11-01',10000),('b',1,'2026-11-01',-2000);
  INSERT INTO ft_transactions VALUES ('x','a','2026-12-10',2000,0,'income'),('y','a','2026-12-25',-500,0,'expense'),('z','a','2026-12-11',1000,1,'income');
  INSERT INTO ft4_plan_actual_links VALUES ('i','x','2026-12',2000),('e','y','2026-12',500),('i','z','2026-12',1000);
  INSERT INTO ft3_proposal_decisions VALUES ('Skip','expense','2026-12','skipped');''')
  old=fp.planning_rows;self.addCleanup(setattr,fp,'planning_rows',old)
  fp.planning_rows=lambda db,m,t:[dict(position_id='i',kind='income',name='Income',amount_cents=5000),dict(position_id='e',kind='expense',name='Expense',amount_cents=-1000),dict(position_id='s',kind='expense',name='Skip',amount_cents=-100),dict(position_id='t',kind='saving_transfer',name='Transfer',amount_cents=-10000)]
  tables={r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")};before=list(db.iterdump())
  r=fp.stock_forecast_inputs(db,[{'period':m,'status':'released'} for m in ['2026-12','2027-01','2027-03']],tables,date(2026,12,18))
  self.assertEqual(r['base'],10000);self.assertEqual(list(r['months']),['2026-12','2027-01']);self.assertEqual(r['months']['2026-12']['income'],3000);self.assertEqual(r['months']['2026-12']['expense'],-500);self.assertEqual(r['months']['2026-12']['posted'],-500);self.assertEqual(before,list(db.iterdump()))
if __name__=='__main__':unittest.main()
