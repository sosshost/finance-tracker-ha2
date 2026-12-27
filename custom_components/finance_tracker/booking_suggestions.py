"""Central, read-only booking suggestions from actual cross-month history."""
from __future__ import annotations

import math
import re
import sqlite3
import unicodedata
from collections import defaultdict
from contextlib import closing
from difflib import SequenceMatcher
from functools import lru_cache

from homeassistant.exceptions import HomeAssistantError

from .finance_planning import planning_rows
from .ledger import Ledger, validate_day
from .plan_actual import _plan_meta, active_links
from .interest import _allocated_amount

# Payment boilerplate and purchase verbs are not a merchant/category signal.
STOPWORDS = frozenset('der die das den dem des ein eine einer einem einen und oder fuer fur von vom zum zur im in am an auf mit bei durch per aus als ist war wird eur euro cent zahlung zahlungen bezahlen bezahlt buchung buchungen lastschrift gutschrift abbuchung ueberweisung uberweisung kartenzahlung karte sepa online einkauf einkaufen bestellt bestellung bestellungen kauf gekauft beleg rechnung datum referenz transaktion vorgang kunden kundennummer mandatsreferenz gmbh ag kg co de eu januar februar maerz april mai juni juli august september oktober november dezember jan feb mrz apr jun jul aug sep okt nov dez'.split())


def tokens(value):
    value=str(value or '').casefold().replace('ä','ae').replace('ö','oe').replace('ü','ue')
    value=re.sub(r'\b([a-z])\s*&\s*([a-z])\b',r'\1\2',value)
    value=''.join(c for c in unicodedata.normalize('NFKD',value) if not unicodedata.combining(c))
    return tuple(dict.fromkeys(w for w in re.findall('[a-z]+',value) if len(w)>=2 and w not in STOPWORDS))


@lru_cache(maxsize=16384)
def _token_similarity(a,b):
    if a==b:return 100
    # Short merchant names need an exact match; four-character stems can match
    # a longer compound. Avoid weak internal substring matches (e.g. GAS/GASTRO).
    if min(len(a),len(b))>=4 and (a.startswith(b) or b.startswith(a)):
        return 86
    if min(len(a),len(b))>=6 and (a in b or b in a):
        return 82
    if min(len(a),len(b))>=5:
        ratio=SequenceMatcher(None,a,b,autojunk=False).ratio()
        if ratio>=0.82:return round(80+15*ratio)
    return 0


def similarity(a,b):
    x,y=tokens(a),tokens(b)
    if not x or not y:return 0
    # One shared merchant plus changing boilerplate works; two descriptions
    # with conflicting meaningful qualifiers remain a weak match.
    left=sum(max(_token_similarity(i,j) for j in y) for i in x)/len(x)
    right=sum(max(_token_similarity(i,j) for i in x) for j in y)/len(y)
    return round(0.85*max(left,right)+0.15*min(left,right))


def _rank(groups):
    result=[]
    for key, evidence in groups.items():
        strongest=max(e['similarity'] for e in evidence)
        near=[e for e in evidence if e['similarity']>=max(70,strongest-5)]
        count=sum(e.get('count',1) for e in near)
        # Text remains decisive; repeated real allocations and this payment
        # account break close matches. Dates belong to real history, not titles.
        result.append({'id':key,'similarity':strongest,'count':count,
                       'score':strongest+min(6,round(2*math.log2(1+count)))
                           +2*any(e.get('same_account') for e in near),
                       'last_booked':max((e['booked'] for e in near),default='')})
    result.sort(key=lambda r:r['id'])  # Stable final tie-break, not confidence.
    return sorted(result,key=lambda r:(r['similarity']>=80,r['score'],r['similarity'],r['count'],r['last_booked']),reverse=True)


def _choose(ranked):
    # A proposal need not be unique. Keep the best plausible match selected,
    # expose alternatives, and let the user override it before saving.
    return ranked[0]['id'] if ranked and ranked[0]['similarity']>=80 else None


def _ambiguous(ranked):
    return bool(_choose(ranked) and len(ranked)>1 and ranked[1]['similarity']>=70
                and ranked[0]['score']-ranked[1]['score']<12)


def suggest_db(db,data):
    description=data.get('description','')
    if not isinstance(description,str) or len(description)>240:
        raise HomeAssistantError('Beschreibung für Vorschläge ungültig')
    kind=data.get('kind')
    if kind not in ('expense','income','transfer'):
        raise HomeAssistantError('Buchungsart für Vorschläge ungültig')
    booked=validate_day(data.get('booked'))
    month=booked[:7]
    account=str(data.get('account_id') or '')
    target=str(data.get('to_account_id') or '')
    manual_category=str(data.get('category_id') or '')
    for aid in (account,target):
        if aid and not db.execute('SELECT 1 FROM ft_accounts WHERE id=? AND active=1 AND opening_date<=?',(aid,booked)).fetchone():
            raise HomeAssistantError('Konto für Vorschläge nicht verfügbar')
    tables={r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    categories={r['id']:dict(r) for r in db.execute('SELECT c.* FROM ft_categories c WHERE '+
        ('NOT EXISTS(SELECT 1 FROM ft_category_archive a WHERE a.id=c.id)' if 'ft_category_archive' in tables else '1')) if r['kind']==('saving_transfer' if kind=='transfer' else kind)}
    if manual_category and manual_category not in categories:
        raise HomeAssistantError('Kategorie passt nicht zur Buchungsart')
    result={'month':month,'category_id':None,'plan_position_id':None,'category_candidates':[],
            'plan_candidates':[],'category_ambiguous':False,'plan_ambiguous':False,'plan_source':None,'history_scope':'all_accounts','status':'empty','plan_released':False}
    if not tokens(description):return result
    # Read all available months, including the booking day. Future entries and
    # voided transactions must not become training examples for this booking.
    history=[dict(r) for r in db.execute('''SELECT description,account_id,category_id,MAX(booked) AS booked,COUNT(*) AS n
        FROM ft_transactions WHERE voided=0 AND kind=? AND booked<=?
        AND (kind<>'transfer' OR amount_cents<0)
        GROUP BY description,account_id,category_id''',(kind,booked))]
    scored=[]
    for h in history:
        score=similarity(description,h['description'])
        if score>=55:scored.append({**h,'similarity':score,'count':h['n']})
    # Prefer actual categorisation on the selected account if there is strong
    # evidence there; otherwise use the central household history.
    category_rows=[h for h in scored if h['category_id'] in categories]
    same=[h for h in category_rows if account and h['account_id']==account]
    if any(h['similarity']>=80 for h in same):
        category_rows=same;result['history_scope']='same_account'
    groups=defaultdict(list)
    for h in category_rows:groups[h['category_id']].append({**h,'same_account':h['account_id']==account})
    ranked=_rank(groups)
    result['category_id']=_choose(ranked)
    result['category_ambiguous']=_ambiguous(ranked)
    result['category_candidates']=[{**r,'name':categories[r['id']]['name']} for r in ranked[:5]]
    resolved_category=manual_category or result['category_id']
    if 'ft3_plan_months' not in tables:
        result['status']='suggestions' if result['category_id'] else ('ambiguous' if ranked else 'no_match')
        return result
    state=db.execute('SELECT status FROM ft3_plan_months WHERE month=?',(month,)).fetchone()
    result['plan_released']=bool(state and state['status']=='released')
    if not state:return {**result,'status':'suggestions' if result['category_id'] else ('ambiguous' if ranked else 'no_match')}
    cats,assigned,manual,template=_plan_meta(db,month)
    plan_kind='saving_transfer' if kind=='transfer' else kind
    candidates={}
    for p in planning_rows(db,month,tables):
        pid=p['position_id']
        dest=(template if pid.startswith('tpl:') else manual).get(pid)
        if p['kind']!=plan_kind or p.get('amount_cents') is None:continue
        bound_account=assigned.get(pid)
        # An unbound plan is a shared/category budget, not an unavailable
        # account. It can classify expenses paid through any selected account.
        if not account or (bound_account and bound_account!=account):continue
        # A zero plan amount remains a valid classification, including on a
        # fixed payment account (e.g. unplanned sales income). Only nonzero,
        # fully allocated account-bound positions are considered completed.
        if bound_account and p['amount_cents']:
            if 'ft4_plan_actual_links' in tables and _allocated_amount(active_links(db,month,pid))>=abs(p['amount_cents']):continue
        if kind=='transfer' and (not target or dest!=target or account==target):continue
        # Category metadata comes from the same resolver as the plan/actual UI.
        cid=cats.get(pid)
        if cid and kind!='transfer' and cid not in categories:continue
        if resolved_category and cid and cid!=resolved_category:continue
        candidates[pid]={**p,'category_id':cid}
    plan_groups=defaultdict(list)
    for pid,p in candidates.items():
        score=similarity(description,p['name'])
        if score>=55:plan_groups[pid].append({'similarity':score,'booked':'','count':0,'source':'plan_title'})
    names={r['id']:r['name'] for r in db.execute('SELECT id,name FROM ft3_positions')}
    if 'ft3_templates' in tables:
        names.update({'tpl:'+r['id']:r['name'] for r in db.execute('SELECT id,name FROM ft3_templates')})
    links=[]
    if candidates and 'ft4_plan_actual_links' in tables:
        links=db.execute('''SELECT l.position_id,t.id,t.description,t.booked,t.transfer_id,t.account_id,t.category_id FROM ft4_plan_actual_links l
             JOIN ft_transactions t ON t.id=l.transaction_id WHERE t.voided=0 AND t.kind=? AND t.booked<=?
             AND (t.kind<>'transfer' OR (t.amount_cents<0 AND t.account_id=?))''',(kind,booked,account)).fetchall()
        destinations={r['transfer_id']:r['account_id'] for r in db.execute("SELECT transfer_id,account_id FROM ft_transactions WHERE voided=0 AND kind='transfer' AND amount_cents>0")} if kind=='transfer' else {}
        seen=set()
        for h in links:
            if kind=='transfer' and destinations.get(h['transfer_id'])!=target:continue
            score=similarity(description,h['description'])
            if score<55:continue
            old=h['position_id']
            mapped=[old] if old in candidates else [pid for pid,p in candidates.items() if tokens(p['name'])==tokens(names.get(old,'')) and tokens(p['name'])]
            # Preserve unique identity/name mapping across months. Separate
            # current plans with explicit history are ranked below.
            if len(mapped)!=1:continue
            pid=mapped[0]
            if (pid,h['id']) in seen:continue
            seen.add((pid,h['id']))
            plan_groups[pid].append({'similarity':score,'booked':h['booked'],'count':1,'source':'previous_allocation','same_account':h['account_id']==account})
    plan_ranked=_rank(plan_groups)
    result['plan_candidates']=[{**r,'position_id':r['id'],'name':candidates[r['id']]['name']} for r in plan_ranked[:8]]
    plan_choice=_choose(plan_ranked) if result['plan_released'] else None
    # Category-derived proposals apply only to shared budgets, never to an
    # unrelated account-bound contract. With several budgets, rank their real
    # category allocations by account, frequency and recency; keep alternatives.
    if (not plan_choice and result['plan_released'] and resolved_category
            and any(r['id']==resolved_category and r['similarity']>=80 for r in ranked)):
        category_plans=[pid for pid,p in candidates.items()
                        if p['category_id']==resolved_category and not assigned.get(pid)]
        evidence=next(r for r in ranked if r['id']==resolved_category)
        budget_groups=defaultdict(list)
        for pid in category_plans:
            budget_groups[pid].append({'similarity':evidence['similarity'],'count':0,'booked':''})
        seen=set()
        for h in links:
            if h['category_id']!=resolved_category:continue
            old=h['position_id']
            mapped=[old] if old in category_plans else [pid for pid in category_plans
                if tokens(candidates[pid]['name'])==tokens(names.get(old,'')) and tokens(candidates[pid]['name'])]
            if len(mapped)!=1 or (mapped[0],h['id']) in seen:continue
            pid=mapped[0];seen.add((pid,h['id']))
            budget_groups[pid].append({'similarity':evidence['similarity'],'count':1,
                'booked':h['booked'],'same_account':h['account_id']==account})
        budget_ranked=_rank(budget_groups)
        if budget_ranked:
            plan_choice=budget_ranked[0]['id']
            result['plan_source']='category_pattern'
            plan_ranked=budget_ranked
            result['plan_candidates']=[{**r,'position_id':r['id'],
                'name':candidates[r['id']]['name'],'source':'category_pattern'} for r in budget_ranked[:8]]
    result['plan_ambiguous']=_ambiguous(plan_ranked) if plan_choice else False
    if plan_choice and not result['plan_source']:
        result['plan_source']='previous_allocation' if any(e.get('source')=='previous_allocation' for e in plan_groups[plan_choice]) else 'plan_title'
    result['plan_position_id']=plan_choice
    if plan_choice and not result['category_id'] and not manual_category:
        cid=candidates[plan_choice]['category_id']
        if cid in categories:
            result['category_id']=cid
            result['category_candidates']=[{'id':cid,'name':categories[cid]['name'],'similarity':plan_ranked[0]['similarity'],'count':0,'score':plan_ranked[0]['score'],'source':'current_plan'},*[r for r in result['category_candidates'] if r['id']!=cid]][:5]
    result['status']='suggestions' if result['category_id'] or plan_choice else ('ambiguous' if ranked or plan_ranked else 'no_match')
    return result


def suggest(hass,data):
    with closing(sqlite3.connect(Ledger(hass).path.as_uri()+'?mode=ro',uri=True,timeout=5)) as db,db:
        db.row_factory=sqlite3.Row
        db.execute('PRAGMA query_only=ON')
        db.execute('BEGIN')
        return suggest_db(db,data)
