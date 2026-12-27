"""Annual editor operations reuse actual SQLite guards and do not alter booked data."""
import importlib,pathlib,sqlite3,sys,tempfile,types,unittest
root=pathlib.Path(__file__).resolve().parents[1]
pkg=types.ModuleType('ft_annual_actions');pkg.__path__=[str(root)];sys.modules[pkg.__name__]=pkg
ha=types.ModuleType('homeassistant');exc=types.ModuleType('homeassistant.exceptions')
class HomeAssistantError(Exception):pass
exc.HomeAssistantError=HomeAssistantError
sys.modules['homeassistant']=ha;sys.modules['homeassistant.exceptions']=exc
util=types.ModuleType('homeassistant.util');util.dt=types.SimpleNamespace();sys.modules['homeassistant.util']=util
ledger=importlib.import_module(pkg.__name__+'.ledger')
editor=importlib.import_module(pkg.__name__+'.planning_edit')
templates=importlib.import_module(pkg.__name__+'.plan_templates')

class AnnualActions(unittest.TestCase):
 def test_planned_bookings(self):
  from unittest.mock import patch
  from datetime import date
  self.test_sync_transfer()
  self.call('release')
  proposals=importlib.import_module(pkg.__name__+'.booking_proposals')
  debit=importlib.import_module(pkg.__name__+'.direct_debit')
  with proposals._db(self.hass) as db:
   db.executemany("INSERT OR REPLACE INTO ft5_debit_account_settings(account_id,automatic) VALUES(?,1)",[('a',),('b',)])
  row=dict(position_id='tpl:x',kind='saving_transfer',name='Sparen',amount_cents=-200)
  with patch.object(debit,'_emit'), patch.object(debit,'read_planning',return_value={'rows':[row]}):
   result=debit.run(self.hass,date(2026,12,16))
   self.assertEqual(result['posted'],1,result)
  second=dict(row,position_id='manual:second',name='Ferien')
  with patch.object(proposals,'read_planning',return_value={'rows':[second]}):
   proposals.decide(self.hass,dict(month='2026-12',source_name='Ferien',kind='saving_transfer',action='confirm',booked='2026-12-17',account_id='a',to_account_id='b',amount_cents=200,description='Ferien',category_id='u'))
  self.assertEqual([r[3] for r in self.rows('ft_transactions') if r[4]=='transfer'],['u']*4)
 def test_booked_transfer_categories(self):
  with self.ledger._db() as db:
   db.execute("INSERT INTO ft_accounts VALUES('b','Ziel','bank',0,'2026-01-01',1,'test')")
   db.executemany("INSERT INTO ft_categories VALUES(?,?,?)",[('u','Sparen · Urlaub','saving_transfer'),('v','Sparen · Auto','saving_transfer'),('x','Falsch','expense'),('old','Archiv','saving_transfer')])
   db.execute("INSERT INTO ft_category_archive VALUES('old')")
  run=self.ledger.execute
  data=dict(booked='2026-12-10',description='Urlaubskasse',from_id='a',to_id='b',amount_cents=1700,category_id='u')
  for bad in ['x','old','invalid']:
   with self.assertRaises(HomeAssistantError):run('transfer',dict(data,category_id=bad))
  t=run('transfer',data)
  def check(cid):
   overview=run('overview',{'month':'2026-12'})
   self.assertEqual((overview['income_cents'],overview['expense_cents']),(500,0))
   legs=[r for r in overview['account_transactions'] if r['transfer_id']==t['id']]
   self.assertEqual({r['id']: (r['amount_cents'],r['category_id']) for r in legs},{t['from_transaction_id']:(-1700,cid),t['to_transaction_id']:(1700,cid)})
   self.assertEqual([r['category_id'] for r in overview['transactions'] if r['kind']=='transfer'],[cid])
  check('u')
  report=importlib.import_module(pkg.__name__+'.month_validation').validate_month_report(self.hass,'2026-12')
  self.assertFalse([f for f in report['findings'] if f['code']=='BK-01' or f['code'].startswith('UB-')])
  suggest=importlib.import_module(pkg.__name__+'.booking_suggestions').suggest_db
  with self.ledger._db() as db:
   suggest(db,dict(data,kind='transfer',account_id='a',to_account_id='b'))
  change=dict(data,id=t['to_transaction_id'],reason='Korrektur',category_id='v')
  run('edit_transfer',change);check('v')
  with self.assertRaises(HomeAssistantError):run('edit_transfer',dict(change,category_id='x'))
  check('v')
  del change['category_id']
  run('edit_transfer',change);check('v')
  run('edit_transfer',dict(change,category_id=''));check(None)
 def test_transfer_category(self):
  importlib.import_module(pkg.__name__+'.category_catalog').initialize(self.hass)
  before=self.rows('ft_transactions'),self.rows('ft_closings')
  with self.ledger._db() as db:
   db.execute("INSERT INTO ft_accounts VALUES('b','Ziel','bank',0,'2026-01-01',1,'test')")
   db.executemany("INSERT INTO ft_categories VALUES(?,?,?)",[('u','Sparen · Urlaub','saving_transfer'),('v','Sparen · Auto','saving_transfer'),('x','Falsch','expense'),('old','Archiv','saving_transfer')])
   db.execute("INSERT INTO ft_category_archive VALUES('old')")
  data=dict(name='Transfer',kind='saving_transfer',account_id='a',to_account_id='b',amount_cents=500,category_id='u',months=['12'],active=True)
  for bad in ('old','x','missing'):
   with self.assertRaises(HomeAssistantError):templates.action(self.hass,'save',dict(data,category_id=bad))
  tid=templates.action(self.hass,'save',data)['id']
  self.call('create',template_ids=[tid])
  def plan(op,**kw):return editor.action(self.hass,op,dict(data,month='2026-12',**kw))
  def cats():return editor.action(self.hass,'info',{'month':'2026-12'})['categories']
  key='tpl:'+tid
  self.assertEqual(cats()[key],'u')
  plan('save',position_id=key,category_id='v')
  self.assertEqual(cats()[key],'v')
  self.assertEqual(next(t for t in templates.action(self.hass,'list',{})['templates'] if t['id']==tid)['category_id'],'u')
  pid=plan('add_position',name='Zweite Umbuchung')['position_id']
  self.assertEqual(cats()[pid],'u')
  with self.assertRaises(HomeAssistantError):plan('save',position_id=pid,category_id='x')
  self.assertEqual(cats()[pid],'u')
  plan('save',position_id=pid,category_id=None)
  self.assertIsNone(cats().get(pid))
  self.assertEqual((self.rows('ft_transactions'),self.rows('ft_closings')),before)
 def setUp(self):
  tmp=tempfile.TemporaryDirectory();self.addCleanup(tmp.cleanup)
  self.hass=types.SimpleNamespace(config=types.SimpleNamespace(path=lambda x:str(pathlib.Path(tmp.name)/x)))
  self.ledger=ledger.Ledger(self.hass)
  with self.ledger._db() as db:
   db.execute("INSERT INTO ft_accounts VALUES('a','Konto','bank',0,'2026-01-01',1,'test')")
   db.execute("INSERT INTO ft_closings VALUES('2026-11','a',0,0,'old',0,0)")
   db.execute("INSERT INTO ft_transactions VALUES('tx','2026-12-01','a',NULL,'income',500,'Test',NULL,'test',0)")
  with templates.connect(self.hass) as db:
   db.execute("INSERT INTO ft3_templates(id,name,kind,amount_cents,months,active,updated,deleted) VALUES('t','Vorlage','income',1000,'[\"12\"]',1,'test',0)")
 def call(self,op,month='2026-12',**extra):return editor.action(self.hass,'annual_'+op,dict(month=month,**extra))
 def rows(self,table):
  with sqlite3.connect(self.ledger.path) as db:return db.execute('SELECT * FROM '+table+' ORDER BY 1').fetchall()
 def test_workflow_and_closed_guard(self):
  before=self.rows('ft_transactions');closings=self.rows('ft_closings')
  for op in ('create','release','revise','delete'):
   with self.assertRaisesRegex(HomeAssistantError,'abgeschlossen'):self.call(op,'2026-11')
  self.assertTrue(self.call('create',template_ids=['t'])['created'])
  with self.assertRaises(HomeAssistantError):self.call('create',template_ids=['t'])
  self.assertTrue(self.call('release')['released'])
  with self.assertRaises(HomeAssistantError):self.call('delete')
  self.assertTrue(self.call('revise')['draft'])
  self.assertTrue(self.call('delete')['deleted'])
  self.assertEqual(self.rows('ft3_plan_months'),[])
  self.assertEqual(self.rows('ft_transactions'),before);self.assertEqual(self.rows('ft_closings'),closings)
 def test_preserve_link_and_invalid_template(self):
  with self.assertRaises(HomeAssistantError):self.call('create','2027-01',template_ids=['t'])
  self.assertEqual(self.rows('ft3_plan_months'),[])
  self.call('create',template_ids=['t']);self.call('release')
  with sqlite3.connect(self.ledger.path) as db:
   db.executescript(importlib.import_module(pkg.__name__+'.plan_actual').SCHEMA)
   db.execute("INSERT INTO ft4_plan_actual_links VALUES('l','2026-12','tpl:t','tx',500,'test')")
  self.call('revise')
  with self.assertRaisesRegex(HomeAssistantError,'Plan-Ist'):self.call('delete')
  self.assertEqual(len(self.rows('ft4_plan_actual_links')),1);self.assertEqual(len(self.rows('ft3_template_plan_items')),1)

 def preview(self,admin=False,month='2026-12'):
  return editor.action(self.hass,'template_preview',{'month':month},admin)
 def sync(self,preview,ids,admin=False):
  return editor.action(self.hass,'template_sync',dict(month='2026-12',preview=preview,selected=ids),admin)
 def test_refresh(self):
  with self.assertRaises(HomeAssistantError):self.preview()
  self.call('create',template_ids=['t'])
  self.assertEqual(self.preview()['changes'],[])
  editor.action(self.hass,'add_position',dict(month='2026-12',name='Einmalig',kind='expense',amount_cents=45))
  manual=self.rows('ft3_plan_values')
  with templates.connect(self.hass) as db:
   db.execute("UPDATE ft3_templates SET amount_cents=2000")
  proposal=self.preview()
  self.assertEqual(proposal['changes'][0]['new']['amount_cents'],2000)
  with templates.connect(self.hass) as db:db.execute("UPDATE ft3_templates SET amount_cents=2100")
  with self.assertRaises(HomeAssistantError):self.sync(proposal,['t'])
  self.assertEqual(self.rows('ft3_template_plan_items')[0][2],1000)
  self.sync(self.preview(),['t'])
  self.assertEqual(self.preview()['changes'],[])
  editor.action(self.hass,'save',dict(month='2026-12',position_id='tpl:t',amount_cents=500))
  self.assertTrue(self.preview()['changes'][0]['custom'])
  with templates.connect(self.hass) as db:db.execute("UPDATE ft3_templates SET active=0")
  self.assertIsNone(self.preview()['changes'][0]['new'])
  self.sync(self.preview(),['t'])
  self.assertEqual(self.rows('ft3_template_plan_items'),[])
  self.assertEqual(manual,self.rows('ft3_plan_values'))
  with templates.connect(self.hass) as db:db.execute("UPDATE ft3_templates SET active=1")
  self.assertIsNone(self.preview()['changes'][0]['old'])
  self.sync(self.preview(),['t'])
  self.call('release')
  with self.assertRaises(HomeAssistantError):self.sync(proposal,['t'])
  with self.assertRaises(HomeAssistantError):self.preview()
  with templates.connect(self.hass) as db:db.execute("INSERT INTO ft3_plan_months VALUES('2026-11','draft','x','x')")
  with self.assertRaisesRegex(HomeAssistantError,'abgeschlossen'):self.preview(month='2026-11')
 def test_sync_transfer(self):
  self.call('create',template_ids=[])
  with templates.connect(self.hass) as db:
   db.execute("INSERT INTO ft_accounts VALUES('b','Ziel','bank',0,'2026-01-01',1,'test')")
   db.execute("INSERT INTO ft_categories VALUES('u','Sparen · Auto','saving_transfer')")
  templates.action(self.hass,'save',dict(id='x',category_id='u',name='Sparen',kind='saving_transfer',months=['12'],amount_cents=-200,active=True,account_id='a',to_account_id='b',debit_enabled=True,debit_day=15,debit_automatic=True))
  self.assertTrue(next(c for c in self.preview()['changes'] if c['id']=='x')['blocked'])
  with self.assertRaises(HomeAssistantError):self.sync(self.preview(),['t','x'])
  self.assertEqual(self.rows('ft3_template_plan_items'),[])
  self.sync(self.preview(True),['x'],True)
  self.assertEqual(self.rows('ft4_plan_transfer_targets'),[('2026-12','x','b')])
  self.assertEqual(self.rows('ft3_template_plan_items')[0][3],'u')
  self.assertEqual(self.rows('ft5_debit_positions')[0][2:5],(1,15,1))
  self.assertEqual([c['id'] for c in self.preview(True)['changes']],['t'])
 def test_sync_link(self):
  self.call('create',template_ids=['t'])
  with templates.connect(self.hass) as db:
   db.executescript(importlib.import_module(pkg.__name__+'.plan_actual').SCHEMA)
   db.execute("INSERT INTO ft4_plan_actual_links VALUES('l','2026-12','tpl:t','tx',500,'test')")
   db.execute("UPDATE ft3_templates SET deleted=1")
  preview=self.preview(True)
  self.assertTrue(preview['changes'][0]['blocked'])
  with self.assertRaises(HomeAssistantError):self.sync(preview,['t'],True)
  self.assertEqual(len(self.rows('ft4_plan_actual_links')),1)

 def test_template_multi_draft(self):
  self.call("create","2027-03",template_ids=[])
  with templates.connect(self.hass) as db:
   db.execute("UPDATE ft3_templates SET months=?",('["11","12","01","02"]',))
   db.execute("INSERT INTO ft3_plan_months VALUES('2026-11','draft','x','x')")
  for month in ('2026-12','2027-01','2027-02'):
   self.call('create',month,template_ids=['t'])
  self.call('release','2027-02')
  saved=templates.action(self.hass,'save',dict(id='t',name='Vorlage',kind='income',amount_cents=2200,active=True,months=['12','02']))
  def run(op,**extra):return editor.action(self.hass,'drafts_'+op,dict(template_id=saved['id'],**extra),True)
  a,b=run('preview')['drafts']
  self.assertEqual([a['month'],b['month']],['2026-12','2027-01'])
  self.assertIsNone(b['changes'][0]['new'])
  before=self.rows('ft3_template_plan_items')
  with self.assertRaises(HomeAssistantError):run('apply',drafts=[a,a])
  self.assertEqual(before,self.rows('ft3_template_plan_items'))
  self.call('release','2027-01')
  with self.assertRaises(HomeAssistantError):run('apply',drafts=[a,b])
  self.assertEqual(before,self.rows('ft3_template_plan_items'))
  self.call('revise','2027-01')
  self.assertEqual(run('apply',drafts=[a])['updated'],1)
  self.assertEqual(run('preview')['drafts'],[b])
  self.assertEqual(run('apply',drafts=[b])['updated'],1)
  self.assertEqual(run('preview')['drafts'],[])
  self.assertEqual([(r[0],r[2]) for r in self.rows('ft3_template_plan_items')],[('2026-12',2200),('2027-02',1000)])
  templates.action(self.hass,'save',dict(id='t',name='Vorlage',kind='income',amount_cents=3300,active=True,months=['12','01']))
  picks=run('preview')['drafts']
  self.assertIsNone(picks[1]['changes'][0]['old'])
  self.assertEqual(run('apply',drafts=picks)['updated'],2)
  self.assertEqual(run('preview')['drafts'],[])

if __name__=='__main__':unittest.main()
