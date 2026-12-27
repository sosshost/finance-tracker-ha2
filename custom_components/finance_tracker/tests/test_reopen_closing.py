"""Offline regression tests with real SQLite and minimal HA exception/config stubs."""
import importlib
import json
from pathlib import Path
import sqlite3
import sys
import tempfile
import types
import unittest

ROOT = Path(__file__).resolve().parents[1]
pkg = types.ModuleType('ft_offline'); pkg.__path__ = [str(ROOT)]; sys.modules['ft_offline'] = pkg
ha = types.ModuleType('homeassistant'); exceptions = types.ModuleType('homeassistant.exceptions')
class HomeAssistantError(Exception): pass
exceptions.HomeAssistantError = HomeAssistantError
sys.modules.setdefault('homeassistant', ha); sys.modules.setdefault('homeassistant.exceptions', exceptions)
HomeAssistantError = sys.modules['homeassistant.exceptions'].HomeAssistantError
ledger_mod = importlib.import_module('ft_offline.ledger')
Ledger = ledger_mod.Ledger
validate = importlib.import_module('ft_offline.month_validation').validate_month_report

class ReopenTests(unittest.TestCase):
 def setUp(self):
  self.tmp = tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
  root = Path(self.tmp.name)
  self.hass = types.SimpleNamespace(config=types.SimpleNamespace(path=lambda x: str(root/x)))
  self.ledger = Ledger(self.hass, {'id':'tester','name':'Test'})
  db = self.ledger._db()
  for aid,opening,active in [('a',10000,1),('z',0,1),('n',-500,0)]:
   db.execute('INSERT INTO ft_accounts VALUES(?,?,?,?,?,?,?)',(aid,aid,'bank',opening,'2026-01-01',active,'test'))
   db.execute('INSERT INTO ft_closings VALUES(?,?,?,?,?,?,?)',('2026-11',aid,opening,opening,'old',0,0))
  db.execute("INSERT INTO ft_categories VALUES('c','Einkauf','expense')")
  db.execute("INSERT INTO ft_transactions VALUES('tx','2026-11-05','a','c','expense',-1000,'Einkauf',NULL,'test',0)")
  db.execute("INSERT INTO ft_closings VALUES('2026-12','a',10000,10000,'later',0,0)")
  db.commit();db.close()
 def rows(self,table):
  with sqlite3.connect(self.ledger.path) as db:return db.execute('SELECT * FROM '+table+' ORDER BY 1,2').fetchall()
 def reopen(self):return self.ledger.execute('reopen_closing',{'month':'2026-11','_actor':'tester'})
 def test_roundtrip_edit_and_reclose_without_entering_balances(self):
  before_tx=self.rows('ft_transactions');before_periods=self.rows('ft3_periods')
  result=self.reopen();self.assertTrue(result['balances_retained']);self.assertEqual(result['accounts'],3)
  self.assertEqual(self.rows('ft_transactions'),before_tx);self.assertEqual(self.rows('ft3_periods'),before_periods)
  self.assertEqual(self.rows('ft_closing_drafts'),[('2026-11','a',10000),('2026-11','n',-500),('2026-11','z',0)])
  report=validate(self.hass,'2026-11');self.assertFalse(report['closed']);self.assertEqual(len(report['accounts']),3)
  self.assertTrue(all(a['closed_at'] is None for a in report['accounts']))
  self.ledger.execute('edit_transaction',{'id':'tx','booked':'2026-11-05','account_id':'a','category_id':'c','kind':'expense','amount_cents':1500,'description':'Korrigiert','reason':'Korrektur'})
  self.assertTrue(self.ledger.execute('confirm_closing',{'month':'2026-11'})['closed'])
  report=validate(self.hass,'2026-11');self.assertTrue(report['closed'])
  self.assertEqual({a['account_id']:a['confirmed_cents'] for a in report['accounts']},{'a':10000,'z':0,'n':-500})
  self.assertEqual(next(a for a in report['accounts'] if a['account_id']=='a')['difference_cents'],1500)
  self.assertFalse(self.rows('ft_closing_drafts'))
  self.assertEqual(self.rows('ft_transactions')[0][0],'tx')
  self.assertEqual(next(x for x in self.rows('ft_closings') if x[0]=='2026-12')[2],10000)
  hist=self.rows('ft_closing_history');self.assertEqual(sum(x[4]=='reopen_closing' for x in hist),3)
  self.assertTrue(all('closing_snapshot' in json.loads(x[5]) for x in hist if x[4]=='reopen_closing'))
 def test_readonly_and_invalid_month_do_not_mutate(self):
  before=self.rows('ft_closings')
  with self.assertRaises(HomeAssistantError):Ledger(self.hass,read_only=True).execute('reopen_closing',{'month':'2026-11'})
  with self.assertRaises(HomeAssistantError):self.ledger.execute('reopen_closing',{'month':'invalid'})
  self.assertEqual(self.rows('ft_closings'),before);self.assertFalse(self.rows('ft_closing_drafts'))
 def test_duplicate_reopen_and_other_month(self):
  self.reopen();hist=self.rows('ft_closing_history')
  with self.assertRaises(HomeAssistantError):self.reopen()
  self.assertEqual(hist,self.rows('ft_closing_history'))
  self.assertEqual(len(self.rows('ft_closings')),1)
 def test_newer_draft_retained_and_editable(self):
  self.ledger.execute('save_closing_draft',{'month':'2026-11','account_id':'a','actual_cents':12345})
  self.reopen();self.assertEqual(next(x[2] for x in self.rows('ft_closing_drafts') if x[1]=='a'),12345)
  self.ledger.execute('save_closing_draft',{'month':'2026-11','account_id':'a','actual_cents':9999})
  self.ledger.execute('confirm_closing',{'month':'2026-11'})
  self.assertEqual(next(x[2] for x in self.rows('ft_closings') if x[:2]==('2026-11','a')),9999)
 def test_partial_closing_keeps_unclosed_drafts(self):
  with sqlite3.connect(self.ledger.path) as db:
   db.execute("DELETE FROM ft_closings WHERE month='2026-11' AND account_id='z'")
   db.execute("INSERT INTO ft_closing_drafts VALUES('2026-11','z',777)")
  result=self.reopen();self.assertEqual(result['accounts'],2)
  self.assertEqual(next(x[2] for x in self.rows('ft_closing_drafts') if x[1]=='z'),777)
  self.ledger.execute('confirm_closing',{'month':'2026-11'})
  self.assertTrue(validate(self.hass,'2026-11')['closed'])
 def test_quick_draft_is_atomic_and_does_not_confirm(self):
  before=self.rows('ft_closings')
  base={'month':'2026-10','account_id':'a','actual_cents':0,'expected_actual_cents':None}
  self.ledger.execute('save_closing_draft',base)
  overview=self.ledger.execute('overview',{'month':'2026-10'})
  self.assertEqual(overview['closing_drafts'],[{'account_id':'a','actual_cents':0}])
  other=Ledger(self.hass,{'id':'other','name':'Other'})
  with self.assertRaises(HomeAssistantError):other.execute('save_closing_draft',{**base,'actual_cents':900})
  other.execute('save_closing_draft',{**base,'expected_actual_cents':0,'actual_cents':-250})
  self.assertEqual(self.rows('ft_closing_drafts'),[('2026-10','a',-250)])
  with self.assertRaises(HomeAssistantError):self.ledger.execute('save_closing_draft',{**base,'month':'2026-11'})
  with self.assertRaises(HomeAssistantError):self.ledger.execute('save_closing_draft',{**base,'month':'2099-12'})
  self.assertEqual(self.rows('ft_closings'),before)
 def test_failure_rolls_back_all_balances_and_audit(self):
  before=self.rows('ft_closings')
  original=self.ledger._audit
  def fail(db,action,payload):original(db,action,payload);raise RuntimeError('simulated failure')
  self.ledger._audit=fail
  with self.assertRaises(RuntimeError):self.reopen()
  self.assertEqual(self.rows('ft_closings'),before);self.assertFalse(self.rows('ft_closing_drafts'));self.assertFalse(self.rows('ft_audit'))

if __name__=='__main__':unittest.main(verbosity=2)
