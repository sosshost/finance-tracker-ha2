import importlib, pathlib, sqlite3, sys, tempfile, types, unittest
root=pathlib.Path(__file__).resolve().parents[1]
pkg=types.ModuleType('ft_annual_test');pkg.__path__=[str(root)];sys.modules[pkg.__name__]=pkg
annual=importlib.import_module('ft_annual_test.annual_planning')

class AnnualTests(unittest.TestCase):
 def test_matrix_readonly(self):
  with tempfile.TemporaryDirectory() as tmp:
   path=pathlib.Path(tmp)/'test.db'
   with sqlite3.connect(path) as db:
    db.executescript("""
    CREATE TABLE ft3_plan_months(month TEXT,status TEXT);
    CREATE TABLE ft3_positions(id TEXT,name TEXT,kind TEXT,group_name TEXT,source_row INT);
    CREATE TABLE ft3_monthly_values(period TEXT,position_id TEXT,amount_cents INT,text_value TEXT,value_type TEXT,source_cell TEXT);
    CREATE TABLE ft3_plan_values(month TEXT,position_id TEXT,amount_cents INT);
    CREATE TABLE ft_accounts(id TEXT,active INT,opening_date TEXT,opening_cents INT DEFAULT 0);
    CREATE TABLE ft_transactions(id TEXT,booked TEXT,amount_cents INT,voided INT,kind TEXT,account_id TEXT DEFAULT 'a');
    CREATE TABLE ft_closings(month TEXT,account_id TEXT,actual_cents INT DEFAULT 0);
    CREATE TABLE ft_closing_drafts(month TEXT,account_id TEXT,actual_cents INTEGER);
    CREATE TABLE ft4_plan_actual_links(position_id TEXT,transaction_id TEXT,month TEXT,amount_cents INT);
    CREATE TABLE ft3_proposal_decisions(source_name TEXT,kind TEXT,month TEXT,status TEXT);
    INSERT INTO ft_accounts(id,active,opening_date) VALUES ('a',1,'2026-01-01'),('b',1,'2026-12-01');
    INSERT INTO ft3_plan_months VALUES ('2026-11','draft'),('2026-12','released'),('2027-01','released'),('2027-02','released'),('2027-03','released'),('2027-04','released'),('2027-05','released');
    INSERT INTO ft3_positions VALUES ('i','Einkommen','income','',1),('e','Ausgabe','expense','',2);
    INSERT INTO ft3_plan_values VALUES ('2026-11','i',10000),('2026-12','i',10000),('2026-12','e',-3000),('2027-01','i',10000),('2027-01','e',-3000),('2027-02','i',10000),('2027-04','i',10000),('2027-04','e',-3000),('2027-05','i',10000);
    INSERT INTO ft_transactions(id,booked,amount_cents,voided,kind) VALUES ('partial','2026-12-01',5000,0,'income'),('void','2026-12-01',5000,1,'income'),('full','2027-01-01',10000,0,'income'),('first','2027-04-01',100,0,'income'),('second','2027-04-01',-50,0,'expense'),('only_void','2027-05-01',100,1,'income');
    INSERT INTO ft4_plan_actual_links VALUES ('i','partial','2026-12',5000),('i','void','2026-12',5000),('i','full','2027-01',10000),('i','first','2027-04',100),('e','second','2027-04',50),('i','only_void','2027-05',100);
    INSERT INTO ft3_proposal_decisions VALUES ('Ausgabe','expense','2027-01','skipped');
    INSERT INTO ft_closings(month,account_id) VALUES ('2027-02','a'),('2027-02','b'),('2026-12','a');
    INSERT INTO ft_closing_drafts VALUES ('2027-03','a',0);
    """)
   before=path.read_bytes()
   months=['2027-05','2027-04','2027-03','2027-02','2027-01','2026-12','2026-11','2026-10']
   rows=annual.read_annual(path,months)['months']
   self.assertEqual([r['status'] for r in rows],['none','planned','closing_started','booked','closed','closing_started','booked','released'])
   self.assertEqual(rows[2]['actual_income'],5000);self.assertEqual(rows[2]['remaining'],1)
   self.assertTrue(rows[2]['booking_started']);self.assertTrue(rows[2]['closing_started']);self.assertFalse(rows[2]['booked'])
   self.assertEqual(rows[5]['closing_entered'],1);self.assertTrue(rows[5]['closing_started'])
   self.assertEqual(rows[6]['covered'],2);self.assertTrue(rows[6]['booked']);self.assertFalse(rows[6]['booking_started'])
   self.assertFalse(rows[7]['booking_started']);self.assertFalse(rows[7]['booked']);self.assertEqual(rows[7]['actual_income'],0)
   self.assertEqual(rows[3]['plan_expense'],3000);self.assertEqual(rows[3]['remaining'],0)
   self.assertFalse(rows[4]['booked']);self.assertIsNone(rows[0]['plan_income'])
   self.assertEqual(before,path.read_bytes())
   self.assertEqual(annual.read_annual(path,[])['months'],[])
   with self.assertRaises(ValueError):annual.read_annual(path,['2027-13'])
   with self.assertRaises(ValueError):annual.read_annual(path,['2027-01']*13)

if __name__=='__main__':unittest.main()
