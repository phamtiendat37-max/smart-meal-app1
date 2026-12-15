"""Future cycle previews never spend cash, move the plan day, or mutate stock."""
from copy import deepcopy

from backend import cycle_finance
from backend.cycle_needs import compute_needs
from backend.quantities import parse_quantity, read_lot, set_lot
from backend.suggestion_jobs import SuggestionError


def accepted(row):
    return bool(row and (row.get('proposal_id') or row.get('status') == 'purchased'))


def next_cycle(state):
    if not state.get('hasPlan') or state.get('completed'):
        return {'visible': False}
    interval = cycle_finance.cycle_interval(state)
    current, _ = cycle_finance.bounds(state)
    records = state.get('cycleRecords', {})
    start = current + interval
    while start <= state['days'] and accepted(records.get(str(start))):
        start += interval
    if start > state['days']:
        return {'visible': False}
    saved = accepted(records.get(str(current)))
    unlock = start - 1
    enabled = saved and state['day'] >= unlock
    code = 'READY' if enabled else 'WAITING_FOR_DAY' if saved else 'CURRENT_NOT_SAVED'
    reason = ('Có thể tìm phương án dự kiến cho đợt tiếp theo.' if enabled else
              'Có thể tìm phương án đợt tiếp theo từ ngày '+str(unlock)+'.' if saved else
              'Hãy chấp nhận và lưu phương án của đợt hiện tại trước.')
    return dict(visible=saved, start=start, end=min(start+interval-1, state['days']),
                unlockDay=unlock, enabled=enabled, reason=reason, reasonCode=code,
                status='pending', remainingBudget=max(0, state['budget']-sum(log['actual'] for log in state['logs'])))


def require_target(state, target):
    if type(target) is not int or target < 1:
        raise SuggestionError('Đợt tiếp theo không hợp lệ.', 'REQUEST_INVALID', 400)
    choice = next_cycle(state)
    if choice.get('start') != target:
        raise SuggestionError('Đợt tiếp theo đã thay đổi. Hãy tải lại kế hoạch.', 'NEXT_CYCLE_INVALID', 409)
    if choice.get('reasonCode') == 'CURRENT_NOT_SAVED':
        raise SuggestionError(choice['reason'], 'NEXT_CYCLE_NOT_READY', 409)
    if not choice.get('enabled'):
        raise SuggestionError(choice.get('reason', 'Chưa đến lượt tìm đợt tiếp theo.'), 'NEXT_CYCLE_LOCKED', 409)
    return choice


def projected_state(state, catalog, start):
    """Forecast only existing lots and unpaid prior-cycle basket commitments.

    Stock already needed by saved meals before the target is reserved once.
    Unmade purchases are not invented as inventory; their estimated cash is
    reserved conservatively until actual receipts replace it.
    """
    future = deepcopy(state)
    interval = cycle_finance.cycle_interval(state)
    reserved_cash = 0
    records = state.get('cycleRecords', {})
    current, _ = cycle_finance.bounds(state)
    for first in range(current, start, interval):
        row = records.get(str(first), {})
        last = min(first+interval-1, state['days'])
        if any(not log.get('partial') and log['day'] <= first and log.get('coverageEnd', log['day']) >= last
               for log in state['logs']):
            continue
        if accepted(row) and type(row.get('estimated')) is int:
            actual = sum(log['actual'] for log in state['logs'] if first <= log['day'] <= last)
            reserved_cash += max(0, row['estimated']-actual)
    future['budget'] = max(0, state['budget']-reserved_cash)
    if state.get('hasFridge') is not False:
        reservation = deepcopy(state)
        menus = {}
        reviews = state.get('dishReviews', {})
        for day in range(state['day'], start):
            menus[str(day)] = [
                [ident for ident in meal if not reviews.get(f'{day}_{slot}_{ident}', {}).get('cooked')]
                for slot, meal in enumerate(state.get('dailyMenus', {}).get(str(day), []))]
        reservation['dailyMenus'] = menus
        demand = compute_needs(dict(state=reservation, catalog=catalog,
            cycleStart=state['day'], cycleEnd=start-1, purchaseDay=state['day']))
        reserved = {}
        for allocation in demand['allocatedLots']:
            ident = str(allocation['lotId'])
            reserved[ident] = reserved.get(ident, 0)+parse_quantity(allocation['quantityExact'], internal=True)
        lots = []
        for source in future['fridge']:
            left = max(0, read_lot(source)-reserved.get(str(source['id']), 0))
            if left and source['expiry'] >= start:
                lots.append(set_lot(source, left))
        future['fridge'] = lots
    else:
        future['fridge'] = []
    future['day'] = start
    future['shoppingTrip'] = None
    return future, reserved_cash


def guard_preview_action(state, day):
    interval = cycle_finance.cycle_interval(state)
    first = (day-1)//interval*interval+1
    row = state.get('cycleRecords', {}).get(str(first), {})
    if row.get('provisional'):
        raise SuggestionError('Đợt dự kiến cần tới ngày và kiểm tra lại trước khi ghi mua hoặc nấu.',
                              'CYCLE_PREVIEW_LOCKED', 409)
