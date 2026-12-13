"""Settlement calendar and deterministic interest simulation in integer cents."""

from __future__ import annotations

import calendar
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, timedelta
from fractions import Fraction

DAY = timedelta(days=1)
METHODS = ("ACT/ACT", "ACT/365", "ACT/360", "30/360")
ACCRUALS = ("daily", "monthly")
CREDITS = ("daily", "monthly", "quarterly", "yearly")


def cents(value):
    n = Fraction(value)
    rounded = (2 * abs(n.numerator) + n.denominator) // (2 * n.denominator)
    return rounded if n >= 0 else -rounded


def month_end(day):
    return day.replace(day=calendar.monthrange(day.year, day.month)[1])


def due_on(day, interval):
    if interval == "daily":
        return True
    return day == month_end(day) and (
        interval == "monthly"
        or (interval == "quarterly" and day.month % 3 == 0)
        or day.month == 12
    )


def day_fraction(day, method):
    if method == "30/360":
        # European 30E/360. Applying it to each value-date interval also
        # preserves the exact convention across rate and balance changes.
        end = day + DAY
        numerator = 360 * (end.year - day.year) + 30 * (end.month - day.month)
        numerator += min(30, end.day) - min(30, day.day)
        return Fraction(numerator, 360)
    denominator = {"ACT/365": 365, "ACT/360": 360}.get(method)
    return Fraction(1, denominator or (366 if calendar.isleap(day.year) else 365))


@dataclass
class Account:
    account_id: str
    opening: date
    opening_cents: int
    start_balance: int
    target_account_id: str
    target_opening: date
    accrual: str
    credit: str
    method: str
    rates: dict
    movements: dict
    actual_credits: dict
    anchors: dict
    uncertain_months: set
    covered: dict
    forecast_enabled: bool


@dataclass
class Segment:
    start: date
    end: date
    amount: Fraction = Fraction(0)
    incomplete: bool = False


@dataclass
class Result:
    balance: int
    rate: Fraction | None = None
    month_total: Fraction = Fraction(0)
    period_total: Fraction = Fraction(0)
    segment: Segment | None = None
    uncovered: list = field(default_factory=list)
    settled: list = field(default_factory=list)
    expected: dict = field(default_factory=lambda: defaultdict(int))
    outstanding: dict = field(default_factory=dict)
    accrued: dict = field(default_factory=dict)
    incomplete_months: set = field(default_factory=set)
    calculated_by_booking: dict = field(default_factory=lambda: defaultdict(Fraction))


def simulate(accounts, start, end, actual_through, future_movements=None, *, use_future_bookings=True):
    """Apply value-date cash movements, accrue, then settle at end of day.

    The forecast uses the same accrual rules with model-specific future flows.
    A posted credit affects interest beginning on the next value date.
    """
    future_movements = future_movements or {}
    states = {
        a.account_id: Result(a.start_balance, next(
            (a.rates[d] for d in reversed(sorted(a.rates)) if d < start), None
        )) for a in accounts
    }
    day = start
    while day <= end:
        period = day.isoformat()[:7]
        projected = day > actual_through
        settlement_credits = defaultdict(int)
        for a in accounts:
            state = states[a.account_id]
            if day < a.opening:
                continue
            if day == a.opening:
                state.balance += a.opening_cents
            if not projected or use_future_bookings:
                state.balance += a.movements.get(day, 0)
            if projected:
                state.balance += future_movements.get((day, a.account_id), 0)

            if day in a.rates:
                state.rate = a.rates[day]
            valid = state.rate is not None and (projected or period not in a.uncertain_months)
            if not valid and (not projected or a.forecast_enabled):
                state.incomplete_months.add(period)
            amount = (
                max(0, state.balance) * state.rate * day_fraction(day, a.method) / 100
                if valid and (not projected or a.forecast_enabled) else Fraction(0)
            )
            covered_by = a.covered.get(day)
            if covered_by:
                state.calculated_by_booking[covered_by] += amount
            unsettled = Fraction(0) if covered_by else amount
            if a.accrual == "monthly":
                state.month_total += unsettled
                if day == month_end(day):
                    state.period_total += state.month_total
                    state.month_total = Fraction(0)
            else:
                state.period_total += unsettled

            if covered_by:
                if state.segment:
                    state.uncovered.append(state.segment)
                    state.segment = None
            else:
                if state.segment is None:
                    state.segment = Segment(day, day)
                state.segment.end = day
                state.segment.amount += amount
                state.segment.incomplete |= not valid
            if due_on(day, a.credit):
                if state.segment:
                    state.uncovered.append(state.segment)
                    state.segment = None
                # Round the full uncovered settlement once, then allocate its
                # cents across any segments cut by previously confirmed days.
                cumulative = Fraction(0)
                for segment in state.uncovered:
                    gross = cents(cumulative + segment.amount) - cents(cumulative)
                    cumulative += segment.amount
                    if not projected:
                        if day >= a.target_opening:
                            settlement_credits[a.target_account_id] += gross
                        if gross > 0 or segment.incomplete:
                            state.settled.append({
                                "start": segment.start.isoformat(), "end": segment.end.isoformat(),
                                "due": day.isoformat(), "gross_cents": gross,
                                "incomplete": segment.incomplete,
                            })
                    elif a.forecast_enabled and day >= a.target_opening:
                        state.expected[day.isoformat()] += gross
                        settlement_credits[a.target_account_id] += gross
                state.uncovered.clear()
                if not projected:
                    state.outstanding[period] = state.outstanding.get(period, 0) + cents(cumulative)
                state.month_total = state.period_total = Fraction(0)
            if not projected:
                state.balance += a.actual_credits.get(day, 0)
            state.accrued[period] = cents(state.month_total + state.period_total)
        # Unconfirmed settlements are calculation-only capital, never ledger rows.
        # Covered periods use actual net credits above instead of a second credit.
        for aid, gross in settlement_credits.items():
            if aid in states:
                states[aid].balance += gross
        if not projected:
            for a in accounts:
                if day in a.anchors:
                    states[a.account_id].balance = a.anchors[day]
        day += DAY
    return states
