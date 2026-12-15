"""Budget/history integration with three-day or daily purchases by storage mode.

Recipe generation/filtering and daily consumption stay in their existing modules.
Legacy daily receipts retain their meaning; coverage_end identifies new receipts.
"""
import math
import uuid
from copy import deepcopy
from backend.quantities import parse_quantity,canonical,mirror,read_lot,set_lot
from backend.inventory_policy import usable_lots


def cycle_interval(state):
    return 1 if state.get('hasFridge') is False else 3


def bounds(state):
    interval=cycle_interval(state)
    start=(state['day']-1)//interval*interval+1
    return start,min(state['days'],start+interval-1)


def covers(log,day):
    return not log.get('partial') and log['day']<=day<=log.get('coverageEnd',log['day'])


def finance_summary(s):
    if not s.get('hasPlan'):return {'status':'empty','message':'Chưa có kế hoạch để xem số liệu.'}
    logs=s.get('logs',[]);spent=sum(l['actual'] for l in logs);remaining=s['budget']-spent
    covered=set(range(1,s['day']))|set(s.get('consumedDays',[]))
    for log in logs:
        if not log.get('partial'):covered.update(range(log['day'],log.get('coverageEnd',log['day'])+1))
    covered={day for day in covered if 1<=day<=s['days']}
    interval=1 if s.get('hasFridge') is False else 3
    total=math.ceil(s['days']/interval)
    funded=sum(all(d in covered for d in range(start,min(start+interval,s['days']+1)))
               for start in range(1,s['days']+1,interval))
    left=s['days']-len(covered)
    allowance=remaining*min(interval,left)//left if left>0 and not s.get('completed') else None
    return dict(status='ready',initialBudget=s['budget'],spent=spent,remaining=remaining,
                daysLeft=s.get('summary',{}).get('daysLeft',0),coveredDays=len(covered),
                totalTrips=total,recordedTrips=funded,purchaseCount=len(logs),tripsLeft=max(0,total-funded),
                nextTripAllowance=allowance,lastActual=logs[-1]['actual'] if logs else None,
                scheduleExceeded=len(logs)>total)


def cycle_shopping(s,catalog,needs_by_day):
    totals={};errors=[]
    for day,needs in needs_by_day.items():
        for key,q in needs.items():totals.setdefault(key,[]).append((int(day),parse_quantity(q)))
    rows=[]
    for key,requirements in totals.items():
        info=catalog['ingredients'][key]
        lots=deepcopy([l for l in usable_lots(s,s['day']) if l['key']==key])
        need=sum(q for _,q in requirements);buy=0
        # Reserve long-lived stock for late meals before allocating early meals.
        for day,q in sorted(requirements,reverse=True):
            missing=q
            for lot in sorted(lots,key=lambda l:l['expiry']):
                if lot['expiry']>=day:
                    used=min(missing,read_lot(lot));missing-=used;set_lot(lot,read_lot(lot)-used)
            buy+=missing
            if missing>0 and day>s['day']+info['life']-1:
                errors.append(info['name']+' mua hôm nay không đủ hạn dùng đến ngày '+str(day)+'.')
        if not info['priceKnown']:errors.append(info['name']+' chưa có giá mua theo gói.')
        pack=parse_quantity(info['pack'],positive=True);packs=math.ceil(max(0,buy)/pack)
        rows.append(dict(info,key=key,need=mirror(need),needExact=canonical(need),have=mirror(need-buy),buy=mirror(buy),buyExact=canonical(buy),packs=packs,
                         bought=mirror(packs*pack),boughtExact=canonical(packs*pack),cost=packs*info['price']))
    return rows,list(dict.fromkeys(errors))


def derive(app,s,catalog):
    s['finance']=finance_summary(s)
    if not s.get('hasPlan') or s.get('completed'):
        s['cycleFinance']={'mode':'cycle','rows':[],'errors':[],'purchased':False,'completed':bool(s.get('completed'))}
        return
    start,end=bounds(s)
    receipt=next((l for l in s['logs'] if 'coverageEnd' in l and covers(l,s['day'])),None)
    legacy=any('coverageEnd' not in l and start<=l['day']<=end for l in s['logs'])
    needs={};errors=[];lookup={d['id']:d for d in catalog['dishes']}
    for day in range(s['day'],end+1):
        if day in s['consumedDays']:continue
        menus=s['dailyMenus'].get(str(day),[])
        if not menus or any(not meal for meal in menus):errors.append('Ngày '+str(day)+' chưa đủ món cho các bữa.')
        for meal in menus:
            for id in meal:
                if id not in lookup or not app.allowed(lookup[id],s,catalog):errors.append('Ngày '+str(day)+' có món không còn phù hợp.')
        for dish in app.menu(s,catalog,day):
            for key,q in dish['needs'].items():needs.setdefault(day,{})[key]=needs.setdefault(day,{}).get(key,0)+parse_quantity(dish.get('needsExact',{}).get(key,q),internal=True)
    rows,shopping_errors=cycle_shopping(s,catalog,needs)
    total=sum(r['cost'] for r in rows)
    available=min(s['summary']['remaining'],s['summary']['cycleRemaining'])
    if total>available and not receipt:errors.append('Dự chi nguyên liệu '+('hôm nay' if start==end else 'cả đợt')+' vượt hạn mức còn lại. Hãy điều chỉnh thực đơn hoặc ngân sách.')
    s['cycleFinance']=dict(mode='legacy' if legacy and not receipt else 'cycle',start=start,end=end,
                           purchaseDay=s['day'],rows=rows,estimated=total,available=available,
                           errors=list(dict.fromkeys(errors+shopping_errors)),purchased=bool(receipt),
                           receiptId=receipt['id'] if receipt else None,
                           confirmed=all(d in s['confirmedDays'] for d in range(s['day'],end+1)))
    if receipt:s['checkedOut']=True


def guard(s,action,p):
    day=p.get('day',s['day'])
    if type(day) is not int:return
    if action in ('menu_add','menu_remove','menu_replace','generate','replace_day_menu','purchase') and any(
            'coverageEnd' in l and covers(l,day) for l in s['logs']):
        raise ValueError(('Ngày này' if cycle_interval(s)==1 else 'Đợt 3 ngày này')+' đã mua nguyên liệu; không ghi mua lặp hoặc đổi món đã mua.')


def preserve_paid_menus(before,after,app,catalog):
    from backend.portions import PORTION_POLICY, LEGACY_PORTION_POLICY, portion_level, portion_policy
    covered={d for l in before['logs'] if 'coverageEnd' in l for d in range(l['day'],l['coverageEnd']+1)}
    if covered and max(covered)>after['days']:raise ValueError('Không rút ngắn kế hoạch dưới đợt đã mua.')
    for day in covered:
        after['dailyMenus'][str(day)]=deepcopy(before['dailyMenus'][str(day)])
        if after.get('portionPolicy') in (PORTION_POLICY, LEGACY_PORTION_POLICY):
            after.setdefault('portionLevelsByDay', {})[str(day)] = portion_level(before, day)
            after.setdefault('portionPoliciesByDay', {})[str(day)] = portion_policy(before, day)
        after.setdefault('dayMealCounts',{})[str(day)]=len(before['dailyMenus'][str(day)])
        if day in before['confirmedDays'] and day not in after['confirmedDays']:after['confirmedDays'].append(day)
        if day not in before['consumedDays']:
            previous={d['id']:d for d in app.menu(before,catalog,day)}
            for dish in app.menu(after,catalog,day):
                if not app.allowed(dish,after,catalog) or any(q>previous[dish['id']]['needs'].get(k,0) for k,q in dish['needs'].items()):
                    raise ValueError('Lựa chọn mới làm thay đổi nguyên liệu hoặc dị ứng của đợt đã mua. Hãy giữ thiết lập đợt hiện tại hoặc tạo kế hoạch mới.')


def command(app,s,catalog,action,p):
    view=s['cycleFinance']
    if not s['hasPlan'] or s['completed']:raise ValueError('Không có kế hoạch đang hoạt động.')
    if view['mode']=='legacy':raise ValueError('Chu kỳ hiện tại có giao dịch cũ theo ngày. Tiếp tục luồng cũ đến chu kỳ mới.')
    if view['purchased']:raise ValueError('Đợt này đã mua, không ghi lặp.')
    if view['errors']:raise ValueError(' '.join(view['errors']))
    if action=='confirm_cycle':
        s['confirmedDays']=sorted(set(s['confirmedDays'])|set(range(s['day'],view['end']+1)))
        return
    if not view['confirmed']:raise ValueError('Hãy xác nhận thực đơn '+('hôm nay' if view['start']==view['end'] else 'cả đợt')+' trước khi ghi mua.')
    actual=p.get('actual');quantities=p.get('quantities',{})
    if type(actual) is not int or not 0<=actual<=s['summary']['remaining']:raise ValueError('Thực chi phải là số nguyên từ 0 đến ngân sách còn lại.')
    if not isinstance(quantities,dict) or any(k not in {r['key'] for r in view['rows']} for k in quantities):raise ValueError('Nguyên liệu mua không hợp lệ.')
    items={};items_exact={}
    for row in view['rows']:
        q=parse_quantity(quantities.get(row['key'],row['bought']),allow_fraction=False)
        if not parse_quantity(row['buy'])<=q<=1000000:
            raise ValueError('Lượng mua chưa đủ cho '+('ngày này' if view['start']==view['end'] else 'cả đợt')+' hoặc không hợp lệ.')
        items[row['key']]=mirror(q)
        items_exact[row['key']]=canonical(q)
    for key,q in items.items():
        if q:s['fridge'].append(set_lot(dict(id=uuid.uuid4().hex,key=key,expiry=s['day']+catalog['ingredients'][key]['life']-1,
                origin=f"purchase-daily:{s['planId']}:{s['day']}" if s.get('hasFridge') is False else 'purchase'),parse_quantity(items_exact[key])))
    dishes=[d for day in range(s['day'],view['end']+1) for d in app.menu(s,catalog,day)]
    s['logs'].append(dict(id=uuid.uuid4().hex,day=s['day'],coverageEnd=view['end'],planned=view['estimated'],actual=actual,
                          names=[d['name'] for d in dishes],dishIds=[d['id'] for d in dishes],items=items,itemsExact=items_exact))
