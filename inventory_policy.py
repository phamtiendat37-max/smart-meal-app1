"""Choose inventory lots that are usable under the plan's storage mode."""


def usable_lots(state, day):
    lots = state.get('fridge', [])
    if state.get('hasFridge', True):
        return [lot for lot in lots if lot.get('expiry', 0) >= day
                and not str(lot.get('origin', '')).startswith('purchase-daily:')]

    # Without a fridge, only groceries bought for a receipt that covers this
    # day count as available. Manual stock and groceries from older cycles do not.
    active_purchases = {
        f"purchase-daily:{state.get('planId')}:{log['day']}"
        for log in state.get('logs', [])
        if log['day'] <= day <= log.get('coverageEnd', log['day'])
    }
    return [lot for lot in lots
            if lot.get('expiry', 0) >= day and lot.get('origin') in active_purchases]
