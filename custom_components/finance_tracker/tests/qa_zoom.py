"""Run from integration root with Playwright and Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import shutil
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=shutil.which("chromium"),args=['--no-sandbox'])
 page=browser.new_page(has_touch=True,is_mobile=True)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_content('<meta name="viewport" content="width=device-width"><style>body{margin:0}svg[data-zoom]{width:100%;display:block;overflow:visible}.ft-trend-axis{position:relative;height:24px}.ft-trend-axis span{position:absolute}text{font-size:10px}</style>')
 u=Path('panel/unified.js').read_text()
 page.add_script_tag(content=u[u.index('window.FTBindZoom'):u.index('// Normalize grouped')])
 page.add_script_tag(path='panel/planning_ui.js')
 page.add_script_tag(content=Path('panel/interest_ui.js').read_text().replace('function chart(rows, asOf, open) {','window.testChart=function chart(rows, asOf, open) {'))
 page.evaluate("""()=>{
 window.FTDesign={current:{profile:'dark'},themeFor:()=>({card:'#123456',card2:'#123456',ink:'#ffffff'}),readable:c=>c,contrast:()=> '#fff'};
 const h=document.createElement('finance-tracker-planning-panel-v452');
 const months=Array.from({length:12},(_,i)=>'2026-'+String(i+1).padStart(2,'0'));
 h.month=months[0];h.trendMonths=new Set(months);h.trendYear=2026;h.trendHidden=new Set();h.balanceHidden=new Set();
 h.data={timeline:months.flatMap(period=>[{period,kind:'income',amount:865000},{period,kind:'expense',amount:-405000}]),account_trends:{accounts:[{id:'a',name:'A',owner:'X',points:months.map((period,i)=>({period,balance_cents:50000+i*1200}))}]}};
 h.data.category_trends=months.map((period,i)=>({period,groups:['income','expense'].map(kind=>({kind,id:kind,name:kind,amount_cents:5000*i}))}));
 h.filteredCategoryRows=()=>h.data.category_trends;h.accountColor=()=> '#012345';h.developmentAccounts=()=>h.data.account_trends.accounts;
 const temp=document.createElement('div');
 temp.innerHTML=h.categoryTrend()+h.monthlyBalanceMarkup()+h.accountTrendMarkup()+testChart(months.map((month,i)=>({month,actual:i,planned:i,independent:i})),'2026-12',new Set());
 window.plots=[...temp.querySelectorAll('svg[data-zoom]')].map(svg=>svg.outerHTML+(svg.nextElementSibling?.matches('.ft-trend-axis')?svg.nextElementSibling.outerHTML:''));
 }""")
 assert page.evaluate('plots.length')==5
 c=page.context.new_cdp_session(page)
 def touch(kind,*xs):
  c.send('Input.dispatchTouchEvent',dict(type='touch'+kind,touchPoints=[dict(x=x,y=y,id=i) for i,x in enumerate(xs)]))
  page.wait_for_timeout(30)
 for w,h in [(390,840),(780,390)]:
  page.set_viewport_size(dict(width=w,height=h))
  for i in range(5):
   page.evaluate('(i)=>{document.body.innerHTML=plots[i];FTBindZoom(document)}',i)
   svg=page.locator('svg[data-zoom]')
   orig=svg.bounding_box()
   y=int(orig['height']*.47)
   x=w//2
   data=page.locator('[data-series-layer]')
   touch('Start',x-25,x+25);touch('Move',x-50,x+50)
   def matrix():return data.evaluate('el=>{const m=el.getScreenCTM();return [m.a,m.e,m.f]}')
   a,b,d=matrix()
   assert abs(a-2*w/(350 if i==4 else 360))<.03 and abs(b+x)<2 and abs(d+y)<2,(i,a,b,d,errors)
   touch('Move',x-30,x+70);touch('End')
   assert abs(matrix()[1]-b-20)<2 and orig==svg.bounding_box()
   for _ in range(2):touch('Start',x);touch('End')
   assert not data.get_attribute('transform') and orig==svg.bounding_box(),errors
   touch('Start',x-20,x+20);touch('Move',x-150,x+150)
   assert abs(matrix()[0]-6*w/(350 if i==4 else 360))<.03
   touch('Move',x-15,x+15);touch('End')
   assert not data.get_attribute('transform')
   touch('Start',x);touch('Move',x+45);touch('End')
   assert not data.get_attribute('transform')
   print(w,i,'OK')
 assert not errors,errors
 browser.close()
