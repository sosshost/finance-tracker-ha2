import sys, types, importlib, sqlite3, tempfile, pathlib, unittest
from datetime import date
root=pathlib.Path(__file__).resolve().parents[1]
pkg=types.ModuleType('ft_monitor_test');pkg.__path__=[str(root)];sys.modules[pkg.__name__]=pkg
ha=types.ModuleType('homeassistant');ha.__path__=[];sys.modules.setdefault('homeassistant',ha)
exc=types.ModuleType('homeassistant.exceptions');exc.HomeAssistantError=type('HomeAssistantError',(Exception,),{});sys.modules['homeassistant.exceptions']=exc
util=types.ModuleType('homeassistant.util');util.dt=types.SimpleNamespace();sys.modules['homeassistant.util']=util
for name,attrs in {'closing_balance':{'balance':lambda db,a,d:a['opening_cents']},'finance_planning':{'planning_rows':lambda *args:[]},'interest':{'_allocated_amount':lambda x:0},'ledger':{'Ledger':object},'plan_actual':{'_plan_meta':lambda *a:({},{},{},{}),'active_links':lambda *a:[]}}.items():
 m=types.ModuleType('ft_monitor_test.'+name);m.__dict__.update(attrs);sys.modules[m.__name__]=m
meta=importlib.import_module('ft_monitor_test.account_meta');liq=importlib.import_module('ft_monitor_test.liquidity')
class Tests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);root=pathlib.Path(self.tmp.name);(root/'finance').mkdir()
  self.hass=types.SimpleNamespace(config=types.SimpleNamespace(path=lambda p:str(root/p)))
  with sqlite3.connect(self.hass.config.path('finance/household_v2.db')) as d:
   d.executescript('''CREATE TABLE ft_accounts(id TEXT PRIMARY KEY,name TEXT,active INTEGER,opening_date TEXT,opening_cents INTEGER);CREATE TABLE ft_transactions(id TEXT,booked TEXT,account_id TEXT,amount_cents INTEGER,description TEXT,kind TEXT,voided INTEGER);CREATE TABLE ft_account_meta(account_id TEXT PRIMARY KEY,display_name TEXT,owner TEXT,account_type TEXT,bank TEXT,favorite INTEGER DEFAULT 0,tolerance_cents INTEGER DEFAULT 0,updated_at TEXT NOT NULL);CREATE TABLE ft_account_owners(name TEXT PRIMARY KEY,created_at TEXT,updated_at TEXT);CREATE TABLE ft5_debit_account_settings(account_id TEXT PRIMARY KEY,automatic INTEGER DEFAULT 0);INSERT INTO ft_accounts VALUES ('a','Konto A',1,'2026-01-01',20000),('b','Konto B',1,'2026-01-01',20000),('c','Konto C',1,'2026-01-01',20000);INSERT INTO ft_account_meta(account_id,account_type,updated_at) VALUES('a','Girokonto','x'),('b','Tagesgeld','x'),('c','Girokonto','x');INSERT INTO ft_transactions VALUES('t1','2026-12-18','a',-15000,'Miete','expense',0),('t2','2026-12-18','b',-3000,'Abgang','expense',0),('t3','2026-12-18','c',-15000,'Abgang','expense',0);''')
 def forecast(self):
  with sqlite3.connect(self.hass.config.path('finance/household_v2.db')) as db:
   db.row_factory=sqlite3.Row;return liq.forecast(db,date(2026,12,17))
 def save(self,aid,enabled,threshold):
  return meta.action(self.hass,'save',dict(account_id=aid,account_type='Girokonto' if aid!='b' else 'Tagesgeld',favorite=False,monitor_enabled=enabled,monitor_threshold_cents=threshold))
 def test_migration_and_account_settings(self):
  r=self.forecast();self.assertEqual({x['account_id'] for x in r['accounts']},{'a','c'});self.assertEqual(r['accounts'][0]['threshold_cents'],10000)
  self.save('a',True,4000);self.save('b',True,18000);self.save('c',False,10000)
  r=self.forecast();rows={x['account_id']:x for x in r['accounts']};self.assertEqual(set(rows),{'a','b'});self.assertFalse(rows['a']['risk']);self.assertTrue(rows['b']['risk']);self.assertEqual(rows['b']['threshold_cents'],18000)
  self.assertIn('180,00 €',liq.message(rows['b'],r)['titel'])
  before=rows.copy();self.assertTrue(meta.action(self.hass,'list',{})['accounts'])
  with self.assertRaises(exc.HomeAssistantError):self.save('a',True,'wrong')
  self.assertEqual(self.forecast(),r)
 def test_meta_save_preserves_favorite_and_monitor(self):
  self.save('b',True,12345)
  meta.action(self.hass,'save',dict(account_id='b',account_type='Tagesgeld',favorite=True))
  row=next(x for x in meta.action(self.hass,'list',{})['accounts'] if x['account_id']=='b')
  self.assertEqual((row['monitor_enabled'],row['monitor_threshold_cents'],row['favorite']),(True,12345,1))
 def test_inflow(self):
  data=dict(account_id='b',account_type='Tagesgeld',inflow_enabled=True,inflow_goal=10000,inflow_days=3,inflow_final=True)
  meta.action(self.hass,'save',data)
  with self.assertRaises(exc.HomeAssistantError):meta.action(self.hass,'save',dict(data,inflow_goal=0))
  self.save('b',False,0)
  with sqlite3.connect(self.hass.config.path('finance/household_v2.db')) as db:
   db.row_factory=sqlite3.Row
   db.executemany("INSERT INTO ft_transactions VALUES('x',?,'b',?,'',?,?)",[
    ('2026-12-01',5000,'income',0),('2026-12-28',4000,'transfer',0),
    ('2026-12-28',-4000,'transfer',0),('2026-12-28',3000,'income',1),
    ('2026-11-30',500,'income',0),('2026-12-29',999,'income',0)])
   def due(day):
    report=liq.forecast(db,day)
    return [r for r in liq.pending(self.hass,report) if 'phase' in r]
   self.assertFalse(due(date(2026,12,27)))
   row,=due(date(2026,12,28))
   self.assertEqual(row['received'],9000)
   self.assertIn('10,00 €',liq.message(row,{'as_of':'2026-12-28'})['nachricht'])
   liq.mark_attempted(self.hass,row,'2026-12-28')
   self.assertFalse(due(date(2026,12,29)))
   last,=due(date(2026,12,31))
   self.assertEqual((last['phase'],last['received']),('final',9999))
   db.execute("INSERT INTO ft_transactions VALUES('z','2026-12-31','b',1,'','income',0)")
   self.assertFalse(due(date(2026,12,31)))
   self.assertEqual(due(date(2027,1,28))[0]['received'],0)
   self.assertEqual(due(date(2028,2,29))[0]['phase'],'final')
   db.execute("UPDATE ft_account_meta SET inflow_days=0,inflow_final=0")
   for d in (26,29):self.assertFalse(due(date(2028,2,d)))
if __name__=='__main__':unittest.main(verbosity=2)
