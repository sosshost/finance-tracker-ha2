"""Interest configuration, forecasts, tax allowances and atomic confirmations."""

from __future__ import annotations

import hashlib
import json
from collections import defaultdict
from contextlib import closing
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from fractions import Fraction
import sqlite3
from uuid import uuid4
from zoneinfo import ZoneInfo

from homeassistant.exceptions import HomeAssistantError

from .closing_balance import balance
from .finance_planning import planning_rows
from .interest_calc import ACCRUALS, CREDITS, DAY, METHODS, Account, cents, month_end, simulate
from .ledger import Ledger, now, validate_day, validate_month
from .plan_actual import SCHEMA as LINK_SCHEMA, _plan_meta, active_links

SCHEMA = """
CREATE TABLE IF NOT EXISTS ft_interest_accounts (
    account_id TEXT PRIMARY KEY REFERENCES ft_accounts(id) ON DELETE CASCADE,
    enabled INTEGER NOT NULL CHECK(enabled IN (0,1)),
    accrual TEXT NOT NULL CHECK(accrual IN ('daily','monthly')),
    credit TEXT NOT NULL CHECK(credit IN ('daily','monthly','quarterly','yearly')),
    method TEXT NOT NULL CHECK(method IN ('ACT/ACT','ACT/365','ACT/360','30/360')),
    target_account_id TEXT REFERENCES ft_accounts(id) ON DELETE SET NULL,
    category_id TEXT REFERENCES ft_categories(id) ON DELETE SET NULL,
    saving_cents INTEGER CHECK(saving_cents >= 0),
    revision TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ft_interest_rates (
    account_id TEXT NOT NULL REFERENCES ft_interest_accounts(account_id) ON DELETE CASCADE,
    effective TEXT NOT NULL,
    yearly_rate TEXT NOT NULL,
    PRIMARY KEY(account_id,effective)
);
CREATE TABLE IF NOT EXISTS ft_interest_plan (
    account_id TEXT NOT NULL REFERENCES ft_interest_accounts(account_id) ON DELETE CASCADE,
    month TEXT NOT NULL,
    position_id TEXT NOT NULL,
    PRIMARY KEY(account_id,month),
    UNIQUE(month,position_id)
);
CREATE TABLE IF NOT EXISTS ft_interest_credits (
    transaction_id TEXT PRIMARY KEY REFERENCES ft_transactions(id),
    source_account_id TEXT NOT NULL REFERENCES ft_accounts(id),
    period_start TEXT NOT NULL,
    period_end TEXT NOT NULL,
    due TEXT NOT NULL,
    expected_cents INTEGER NOT NULL,
    capital_tax_cents INTEGER NOT NULL CHECK(capital_tax_cents >= 0),
    solidarity_cents INTEGER NOT NULL CHECK(solidarity_cents >= 0),
    church_cents INTEGER NOT NULL CHECK(church_cents >= 0),
    batch_id TEXT NOT NULL,
    CHECK(period_start <= period_end AND period_end <= due)
);
CREATE INDEX IF NOT EXISTS ft_interest_credit_source ON ft_interest_credits(source_account_id,period_start,period_end);
CREATE INDEX IF NOT EXISTS ft_interest_credit_batch ON ft_interest_credits(batch_id);
CREATE TABLE IF NOT EXISTS ft_interest_tax_groups (
    id TEXT PRIMARY KEY,
    year INTEGER NOT NULL,
    label TEXT NOT NULL COLLATE NOCASE,
    allowance_cents INTEGER NOT NULL CHECK(allowance_cents >= 0),
    external_cents INTEGER NOT NULL CHECK(external_cents >= 0),
    revision TEXT NOT NULL,
    UNIQUE(year,label), UNIQUE(id,year)
);
CREATE TABLE IF NOT EXISTS ft_interest_tax_members (
    group_id TEXT NOT NULL,
    year INTEGER NOT NULL,
    owner TEXT NOT NULL COLLATE NOCASE REFERENCES ft_account_owners(name) ON UPDATE CASCADE,
    PRIMARY KEY(year,owner),
    FOREIGN KEY(group_id,year) REFERENCES ft_interest_tax_groups(id,year) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS ft_interest_tax_orders (
    group_id TEXT NOT NULL REFERENCES ft_interest_tax_groups(id) ON DELETE CASCADE,
    bank_key TEXT NOT NULL,
    bank TEXT NOT NULL,
    amount_cents INTEGER NOT NULL CHECK(amount_cents >= 0),
    external_cents INTEGER NOT NULL CHECK(external_cents >= 0),
    PRIMARY KEY(group_id,bank_key)
);
"""
DEFAULT = {
    "enabled": 0, "accrual": "daily", "credit": "monthly", "method": "ACT/ACT",
    "target_account_id": None, "category_id": None, "saving_cents": None, "revision": "",
}
TAX_FIELDS = ("capital_tax_cents", "solidarity_cents", "church_cents")


def today_for(hass):
    return datetime.now(ZoneInfo(getattr(hass.config, "time_zone", None) or "Europe/Berlin")).date()


def migrate(hass):
    with closing(Ledger(hass)._db()) as db:
        db.executescript("BEGIN IMMEDIATE;" + SCHEMA + "COMMIT;")


def _read_db(ledger):
    db = sqlite3.connect(ledger.path.as_uri() + "?mode=ro", uri=True, timeout=5)
    db.row_factory = sqlite3.Row
    return db


def _tables(db):
    return {r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}


def _money(value, label, *, minimum=0):
    if type(value) is not int or not minimum <= value <= 100_000_000_000:
        raise HomeAssistantError(f"{label}: ungültiger Betrag")
    return value


def _list(value, maximum):
    if not isinstance(value, list) or len(value) > maximum or any(not isinstance(x, dict) for x in value):
        raise HomeAssistantError("Ungültige Liste")
    return value


def _name(value, maximum=100):
    if not isinstance(value, str) or not (value := " ".join(value.split())) or len(value) > maximum:
        raise HomeAssistantError("Bitte eine gültige Bezeichnung eingeben")
    return value


def _year(value, today):
    if type(value) is not int or not 1900 <= value <= min(2200, today.year + 10):
        raise HomeAssistantError("Jahr außerhalb des unterstützten Bereichs")
    return value


def _settings(db, aid):
    row = db.execute("SELECT * FROM ft_interest_accounts WHERE account_id=?", (aid,)).fetchone()
    result = dict(row) if row else {**DEFAULT, "account_id": aid}
    if not row and "ft3_category_mapping" in _tables(db):
        category = db.execute("""SELECT m.category_id FROM ft3_category_mapping m
            JOIN ft_categories c ON c.id=m.category_id
            WHERE m.source_name='sonstige Erträge Bank' AND m.source_kind='income' AND c.kind='income'
            AND NOT EXISTS(SELECT 1 FROM ft_category_archive a WHERE a.id=c.id)""").fetchone()
        if category:
            result["category_id"] = category[0]
    result["rates"] = [dict(r) for r in db.execute(
        "SELECT effective,yearly_rate FROM ft_interest_rates WHERE account_id=? ORDER BY effective", (aid,)
    )]
    return result


def _save_settings(db, ledger, data):
    aid = str(data.get("account_id") or "")
    account = ledger._account(db, aid)
    previous = _settings(db, aid)
    if data.get("revision", "") != previous["revision"]:
        raise HomeAssistantError("Verzinsung wurde zwischenzeitlich geändert. Bitte neu laden.")
    enabled, accrual, credit, method = (data.get(k) for k in ("enabled", "accrual", "credit", "method"))
    if type(enabled) is not bool or accrual not in ACCRUALS or credit not in CREDITS or method not in METHODS:
        raise HomeAssistantError("Ungültiges Zinsmodell")
    target = data.get("target_account_id") or None
    target = None if target == aid else target
    if target and (enabled or target != previous["target_account_id"]):
        ledger._account(db, target)
    category = data.get("category_id") or None
    ledger._validate_category(db, category, "income", previous["category_id"])
    saving = data.get("saving_cents")
    if saving is not None:
        _money(saving, "Monatlicher Sparbetrag")
    rates = {}
    for item in _list(data.get("rates", []), 1000):
        effective = validate_day(item.get("effective"))
        if effective in rates or effective < account["opening_date"]:
            raise HomeAssistantError("Gültigkeitsdatum doppelt oder vor dem Eröffnungsdatum")
        try:
            raw = str(item.get("yearly_rate", "")).strip().replace(",", ".")
            rate = Decimal(raw)
            if len(raw) > 32 or not rate.is_finite() or not 0 <= rate <= 100 or rate.as_tuple().exponent < -8:
                raise ValueError
        except (InvalidOperation, ValueError):
            raise HomeAssistantError("Zinssatz muss zwischen 0 und 100 % liegen (maximal acht Nachkommastellen)") from None
        rates[effective] = format(rate, "f")
    if enabled and not rates:
        raise HomeAssistantError("Für aktive Verzinsung mindestens eine Kondition hinterlegen")
    if not enabled and not previous["revision"] and not rates and not target and category == previous["category_id"] and saving is None:
        return previous
    db.execute("""INSERT INTO ft_interest_accounts VALUES(?,?,?,?,?,?,?,?,?)
        ON CONFLICT(account_id) DO UPDATE SET enabled=excluded.enabled,accrual=excluded.accrual,
        credit=excluded.credit,method=excluded.method,target_account_id=excluded.target_account_id,
        category_id=excluded.category_id,saving_cents=excluded.saving_cents,revision=excluded.revision""",
        (aid, enabled, accrual, credit, method, target, category, saving, uuid4().hex))
    db.execute("DELETE FROM ft_interest_rates WHERE account_id=?", (aid,))
    db.executemany("INSERT INTO ft_interest_rates VALUES(?,?,?)", ((aid, d, r) for d, r in rates.items()))
    current = _settings(db, aid)
    ledger._audit(db, "interest_settings", {"account_id": aid, "before": previous, "after": current})
    return current


def _mapping(db, month, aid):
    row = db.execute("SELECT position_id FROM ft_interest_plan WHERE account_id=? AND month=?", (aid, month)).fetchone()
    return row[0] if row else None


def mapped_position(db, month, position_id):
    return bool(db.execute("SELECT 1 FROM ft_interest_plan WHERE month=? AND position_id=?", (month, position_id)).fetchone())


def _released(db, tables, month):
    return "ft3_plan_months" in tables and bool(db.execute(
        "SELECT 1 FROM ft3_plan_months WHERE month=? AND status='released'", (month,)
    ).fetchone())


def _mapping_options(db, tables, month, account_id, target):
    _, accounts, _, _ = _plan_meta(db, month)
    used = {r[0] for r in db.execute(
        "SELECT position_id FROM ft_interest_plan WHERE month=? AND account_id<>?", (month, account_id)
    )}
    return [{
        "id": r["position_id"], "name": r["name"], "amount_cents": abs(r["amount_cents"]),
    } for r in planning_rows(db, month, tables)
        if r["kind"] == "income" and r["amount_cents"]
        and accounts.get(r["position_id"]) in (None, target) and r["position_id"] not in used]


def _save_mapping(db, ledger, data):
    aid = str(data.get("account_id") or "")
    ledger._account(db, aid)
    month, pid = validate_month(data.get("month")), str(data.get("position_id") or "")
    previous = _mapping(db, month, aid)
    if data.get("previous_position_id") != previous:
        raise HomeAssistantError("Planbezug wurde zwischenzeitlich geändert. Bitte aktualisieren.")
    if not pid:
        db.execute("DELETE FROM ft_interest_plan WHERE account_id=? AND month=?", (aid, month))
    else:
        settings = _settings(db, aid)
        tables = _tables(db)
        if not settings["enabled"] or not _released(db, tables, month):
            raise HomeAssistantError("Aktive Verzinsung und freigegebener Monatsplan erforderlich")
        if not any(r["id"] == pid for r in _mapping_options(db, tables, month, aid, settings["target_account_id"] or aid)):
            raise HomeAssistantError("Einnahmenposition passt nicht zum Zielkonto oder ist bereits zugeordnet")
        db.execute("""INSERT INTO ft_interest_plan VALUES(?,?,?) ON CONFLICT(account_id,month)
                      DO UPDATE SET position_id=excluded.position_id""", (aid, month, pid))
    ledger._audit(db, "interest_plan", {"account_id": aid, "month": month, "position_id": pid})
    return {"position_id": pid or None}


def _bank_key(bank):
    return " ".join(bank.split()).casefold()


def _tax_groups(db, year):
    groups = {}
    for g in db.execute("SELECT * FROM ft_interest_tax_groups WHERE year=? ORDER BY label", (year,)):
        groups[g["id"]] = {**dict(g), "owners": [], "orders": []}
    for member in db.execute("SELECT group_id,owner FROM ft_interest_tax_members WHERE year=? ORDER BY owner", (year,)):
        groups[member["group_id"]]["owners"].append(member["owner"])
    for order in db.execute("""SELECT o.* FROM ft_interest_tax_orders o JOIN ft_interest_tax_groups g
                               ON g.id=o.group_id WHERE g.year=? ORDER BY o.bank""", (year,)):
        groups[order["group_id"]]["orders"].append(dict(order))
    return groups


def _save_tax(db, ledger, data, year, delete=False):
    group_id = str(data.get("id") or "")
    existing = _tax_groups(db, year).get(group_id)
    if group_id and (not existing or data.get("revision") != existing["revision"]):
        raise HomeAssistantError("Steuerliche Zuordnung wurde zwischenzeitlich geändert. Bitte neu laden.")
    if delete:
        if not existing:
            raise HomeAssistantError("Steuerliche Zuordnung fehlt")
        db.execute("DELETE FROM ft_interest_tax_groups WHERE id=?", (group_id,))
        ledger._audit(db, "interest_tax_delete", {"year": year, "group_id": group_id})
        return {"deleted": True}
    group_id = group_id or uuid4().hex
    label = _name(data.get("label"))
    allowance = _money(data.get("allowance_cents"), "Sparer-Pauschbetrag")
    external = _money(data.get("external_cents", 0), "Weitere Kapitalerträge")
    owners = data.get("owners", [])
    if not isinstance(owners, list) or not 1 <= len(owners) <= 100 or any(not isinstance(o, str) for o in owners):
        raise HomeAssistantError("Bitte mindestens einen Kontoinhaber auswählen")
    names = {r[0].casefold(): r[0] for r in db.execute("SELECT name FROM ft_account_owners")}
    keys = {o.casefold() for o in owners}
    if len(keys) != len(owners) or not keys <= names.keys():
        raise HomeAssistantError("Kontoinhaber unbekannt oder mehrfach ausgewählt")
    other = {o.casefold() for g in _tax_groups(db, year).values() if g["id"] != group_id for o in g["owners"]}
    if keys & other:
        raise HomeAssistantError("Ein Kontoinhaber darf pro Jahr nur einer steuerlichen Zuordnung angehören")
    orders = {}
    for item in _list(data.get("orders", []), 250):
        bank = _name(item.get("bank"))
        bank_key = _bank_key(bank)
        if bank_key in orders:
            raise HomeAssistantError("Je Bank und steuerlicher Zuordnung ist ein Auftrag zulässig")
        orders[bank_key] = (bank, _money(item.get("amount_cents"), "Freistellungsauftrag"),
                            _money(item.get("external_cents", 0), "Weitere Kapitalerträge der Bank"))
    if any(g["id"] != group_id and g["label"].casefold() == label.casefold() for g in _tax_groups(db, year).values()):
        raise HomeAssistantError("Bezeichnung für dieses Jahr bereits belegt")
    db.execute("""INSERT INTO ft_interest_tax_groups VALUES(?,?,?,?,?,?) ON CONFLICT(id)
        DO UPDATE SET label=excluded.label,allowance_cents=excluded.allowance_cents,
        external_cents=excluded.external_cents,revision=excluded.revision""",
        (group_id, year, label, allowance, external, uuid4().hex))
    db.execute("DELETE FROM ft_interest_tax_members WHERE group_id=?", (group_id,))
    db.execute("DELETE FROM ft_interest_tax_orders WHERE group_id=?", (group_id,))
    db.executemany("INSERT INTO ft_interest_tax_members VALUES(?,?,?)",
                   ((group_id, year, names[key]) for key in sorted(keys)))
    db.executemany("INSERT INTO ft_interest_tax_orders VALUES(?,?,?,?,?)",
                   ((group_id, key, *value) for key, value in orders.items()))
    ledger._audit(db, "interest_tax_save", {"year": year, "group_id": group_id})
    return {"id": group_id}


def _booked_credits(db, first, last):
    return [dict(r) for r in db.execute("""SELECT i.*,t.account_id,t.booked,t.amount_cents AS net_cents,
        t.description,t.category_id,t.amount_cents+i.capital_tax_cents+i.solidarity_cents+i.church_cents AS gross_cents
        FROM ft_interest_credits i JOIN ft_transactions t ON t.id=i.transaction_id
        WHERE t.voided=0 AND (t.booked BETWEEN ? AND ? OR (i.period_start<=? AND i.period_end>=?))
        ORDER BY t.booked,i.period_start""", (first, last, last, first))]


def _account_inputs(db, accounts, settings, credits, first, end, today):
    inputs = []
    actual_cut = min(today, end)
    if first <= actual_cut:
        query_end = actual_cut.isoformat()
    else:
        query_end = first.isoformat()
    credit_by_tx = {r["transaction_id"]: r for r in credits}
    movements = defaultdict(lambda: defaultdict(int))
    actual_credits = defaultdict(lambda: defaultdict(int))
    for tx in db.execute("""SELECT id,account_id,booked,amount_cents FROM ft_transactions
                            WHERE voided=0 AND booked BETWEEN ? AND ?""", (first.isoformat(), end.isoformat())):
        d = date.fromisoformat(tx["booked"])
        dest = actual_credits if tx["id"] in credit_by_tx and d <= today else movements
        dest[tx["account_id"]][d] += tx["amount_cents"]
    anchors = defaultdict(dict)
    uncertain = defaultdict(set)
    if first <= actual_cut:
        for row in db.execute("""SELECT c.*,a.id,a.opening_cents,a.opening_date FROM ft_closings c
                              JOIN ft_accounts a ON a.id=c.account_id
                              WHERE c.month>=? AND c.month<=?""", (first.isoformat()[:7], query_end[:7])):
            if row["id"] not in settings:
                continue
            day = month_end(date.fromisoformat(row["month"] + "-01"))
            if day > actual_cut:
                continue
            anchors[row["id"]][day] = row["actual_cents"]
            if balance(db, row, day.isoformat(), False) != row["actual_cents"]:
                uncertain[row["id"]].add(row["month"])
    covered = defaultdict(dict)
    for row in credits:
        d = max(first, date.fromisoformat(row["period_start"]))
        last = min(end, date.fromisoformat(row["period_end"]))
        while d <= last:
            covered[row["source_account_id"]][d] = row["transaction_id"]
            d += DAY
    for aid, setting in settings.items():
        if not setting["enabled"]:
            continue
        account = accounts[aid]
        target = accounts.get(setting["target_account_id"] or aid)
        # Forecast assumes the credited amount arrives after the accrual day.
        opening = date.fromisoformat(account["opening_date"])
        previous = (first - DAY).isoformat()
        start_balance = balance(db, account, previous[:7] + "-31") if opening < first else 0
        inputs.append(Account(
            aid, opening, account["opening_cents"], start_balance, target["id"] if target else aid,
            date.fromisoformat(target["opening_date"]) if target else opening,
            setting["accrual"], setting["credit"], setting["method"],
            {date.fromisoformat(r["effective"]): Fraction(r["yearly_rate"]) for r in setting["rates"]},
            movements[aid], actual_credits[aid], anchors[aid], uncertain[aid], covered[aid],
            bool(account["active"] and target and target["active"]),
        ))
    return inputs


def _allocated_amount(links):
    """Count a pair's allocation once even if legacy data links both legs."""
    total = 0
    transfers = defaultdict(lambda: [0, 0])
    for link in links:
        if link["kind"] == "transfer" and link["transfer_id"]:
            transfers[link["transfer_id"]][int(link["signed"] > 0)] += link["amount_cents"]
        else:
            total += link["amount_cents"]
    return total + sum(max(legs) for legs in transfers.values())


def _planned_movements(db, tables, accounts, settings, today, end, mapped_by_account=None):
    flows = defaultdict(int)
    mapped_remainders = defaultdict(int)
    releases = []
    unassigned = defaultdict(int)
    if "ft3_plan_months" not in tables or end <= today:
        return flows, mapped_remainders, releases, unassigned
    from .direct_debit import config as debit_config
    months = [r[0] for r in db.execute("""SELECT month FROM ft3_plan_months
        WHERE status='released' AND month BETWEEN ? AND ? ORDER BY month""",
        (today.isoformat()[:7], end.isoformat()[:7]))]
    for month in months:
        releases.append(month)
        _, assignments, manual, template = _plan_meta(db, month)
        mapped = {r[0]: r[1] for r in db.execute(
            "SELECT position_id,account_id FROM ft_interest_plan WHERE month=?", (month,)
        ) if settings.get(r[1], {}).get("enabled")}
        first = date.fromisoformat(month + "-01")
        last = month_end(first)
        if last <= today:
            continue
        skipped = {(r[0], r[1]) for r in db.execute(
            "SELECT source_name,kind FROM ft3_proposal_decisions WHERE month=? AND status='skipped'", (month,)
        )} if "ft3_proposal_decisions" in tables else set()
        for pos in planning_rows(db, month, tables):
            pid, kind = pos["position_id"], pos["kind"]
            if kind not in ("income", "expense", "saving_transfer") or not pos["amount_cents"]:
                continue
            links = active_links(db, month, pid) if "ft4_plan_actual_links" in tables else []
            # Future actual postings have their value dates in the ledger. Their
            # allocations still reduce the synthetic remainder for this position.
            remainder = max(0, abs(pos["amount_cents"]) - _allocated_amount(links))
            if pid in mapped:
                mapped_remainders[month] += remainder
                if mapped_by_account is not None:
                    key = (month, assignments.get(pid) or "")
                    mapped_by_account[key] = mapped_by_account.get(key, 0) + remainder
                continue
            if not remainder or (not links and (pos["name"], kind) in skipped):
                continue
            source = assignments.get(pid)
            target = (template if pid.startswith("tpl:") else manual).get(pid)
            cfg = debit_config(db, month, pid) if "ft5_debit_positions" in tables else {}
            charge = first.replace(day=min(cfg["day"], last.day)) if cfg.get("enabled") and cfg.get("day") else last
            day = max(charge, today + DAY)
            legs = [(source, remainder if kind == "income" else -remainder)]
            if kind == "saving_transfer":
                legs.append((target, remainder))
            if any(not accounts.get(aid) or not accounts[aid]["active"] or
                   accounts[aid]["opening_date"] > day.isoformat() for aid, _ in legs):
                unassigned[month] += 1
            for aid, amount in legs:
                if accounts.get(aid) and accounts[aid]["active"] and accounts[aid]["opening_date"] <= day.isoformat():
                    flows[day, aid] += amount
    return flows, mapped_remainders, releases, unassigned


def _report(db, year, today, *, forecast=True):
    tables = _tables(db)
    start, end = date(year, 1, 1), date(year, 12, 31)
    first = min(start, date(today.year, 1, 1))
    if year < today.year:
        first = start
    accounts = {r["id"]: dict(r) for r in db.execute("SELECT * FROM ft_accounts")}
    # Replay from account opening so overdue, unconfirmed credits also compound
    # across year boundaries. Confirmed month-end balances remain authoritative.
    settings = {r[0]: _settings(db, r[0]) for r in db.execute("SELECT account_id FROM ft_interest_accounts")}
    openings = [date.fromisoformat(accounts[aid]["opening_date"])
                for aid, setting in settings.items() if setting["enabled"]]
    first = min([first, *openings])
    meta = {r["account_id"]: dict(r) for r in db.execute("SELECT * FROM ft_account_meta")} if "ft_account_meta" in tables else {}
    credits = _booked_credits(db, first.isoformat(), end.isoformat())
    inputs = _account_inputs(db, accounts, settings, credits, first, end, today) if any(
        s["enabled"] for s in settings.values()
    ) else []
    actual = simulate(inputs, first, min(end, today), today)
    released = []
    bad_plans = {}
    plan = independent = {}
    plan_offsets = {}
    mapped_by_account = {}
    if forecast and inputs and end > today:
        flows, plan_offsets, released, bad_plans = _planned_movements(
            db, tables, accounts, settings, today, end, mapped_by_account
        )
        monthly_savings = {
            (day, a.account_id): settings[a.account_id]["saving_cents"]
            for a in inputs if a.forecast_enabled and settings[a.account_id]["saving_cents"]
            for y in range(today.year, year + 1) for m in range(1, 13)
            if (day := month_end(date(y, m, 1))) > today and day >= a.opening
        }
        plan = simulate(inputs, first, end, today, flows)
        independent = simulate(inputs, first, end, today, monthly_savings, use_future_bookings=False)
    months = [f"{year}-{m:02d}" for m in range(1, 13)]
    mapped_accounts = {r[0] for r in db.execute(
        "SELECT DISTINCT account_id FROM ft_interest_plan WHERE month BETWEEN ? AND ?",
        (months[0], months[-1]),
    )}
    rows = []
    for aid in set(settings) | {r["source_account_id"] for r in credits}:
        account = accounts[aid]
        setting = settings.get(aid, DEFAULT)
        source_credits = [r for r in credits if r["source_account_id"] == aid]
        if not setting["enabled"] and not source_credits and aid not in mapped_accounts:
            continue
        target_id = setting["target_account_id"] or aid
        target = accounts.get(target_id, account)
        ast = actual.get(aid)
        by_month = {month: {
            "booked_cents": 0, "booked_net_cents": 0, "withheld_cents": 0,
            "accrued_cents": ast.accrued.get(month, 0) if ast else 0,
            "due_cents": ast.outstanding.get(month, 0) if ast else 0,
            "difference_cents": 0, "historical_gap": bool(ast and month in ast.incomplete_months),
            "planned_credit_cents": 0, "independent_credit_cents": 0,
        } for month in months}
        for credit in source_credits:
            month = credit["booked"][:7]
            if month not in by_month or credit["booked"] > today.isoformat():
                continue
            result = by_month[month]
            result["booked_cents"] += credit["gross_cents"]
            result["booked_net_cents"] += credit["net_cents"]
            result["withheld_cents"] += credit["gross_cents"] - credit["net_cents"]
            # Recalculate covered days for comparison, retain the amount at
            # confirmation for older/disabled or currently unobservable periods.
            calc = credit["expected_cents"]
            if ast and credit["transaction_id"] in ast.calculated_by_booking:
                calc = cents(ast.calculated_by_booking[credit["transaction_id"]])
                # Months with missing inputs are explicitly flagged; the signed
                # difference reflects only the reconstructable calculation.
                d = date.fromisoformat(credit["period_start"])
                last = date.fromisoformat(credit["period_end"])
                while d <= last:
                    if d.isoformat()[:7] in ast.incomplete_months:
                        result["historical_gap"] = True
                        break
                    d = month_end(d) + DAY
            result["difference_cents"] += calc - credit["gross_cents"]
        for model, key in ((plan, "planned_credit_cents"), (independent, "independent_credit_cents")):
            if aid not in model:
                continue
            for d, amount in model[aid].expected.items():
                if d[:7] in by_month:
                    by_month[d[:7]][key] += amount
            for month in model[aid].incomplete_months & by_month.keys():
                by_month[month]["historical_gap"] = True
        snapshot = min(today, end)
        snapshot_month = snapshot.isoformat()[:7]
        held = None
        if account["opening_date"] <= snapshot.isoformat():
            balance_cut = snapshot_month + "-31" if snapshot == month_end(snapshot) else snapshot.isoformat()
            held = balance(db, account, balance_cut)
        due = [r for r in (ast.settled if ast else []) if r["due"][:4] == str(year)]
        upcoming = [(d, amt) for d, amt in plan[aid].expected.items() if amt and d[:4] == str(year)] if aid in plan else []
        upcoming_independent = [(d, amt) for d, amt in independent[aid].expected.items() if amt and d[:4] == str(year)] if aid in independent else []
        selected_credits = [r for r in source_credits if r["booked"][:4] == str(year) and r["booked"] <= today.isoformat()]
        totals = {k: sum(v[k] for v in by_month.values()) for k in (
            "booked_cents", "booked_net_cents", "withheld_cents", "due_cents", "difference_cents",
            "planned_credit_cents", "independent_credit_cents",
        )}
        active_rate = next((r["yearly_rate"] for r in reversed(setting.get("rates", []))
                            if r["effective"] <= snapshot.isoformat()), None)
        rows.append({
            "account_id": aid, "name": meta.get(aid, {}).get("display_name") or account["name"],
            "owner": meta.get(aid, {}).get("owner") or "Nicht zugeordnet",
            "bank": meta.get(aid, {}).get("bank") or "", "active": bool(account["active"]), "setting": setting,
            "target_account_id": target_id, "target_name": meta.get(target_id, {}).get("display_name") or target["name"],
            "target_active": bool(target["active"]), "target_opening": target["opening_date"],
            "balance_cents": held, "balance_date": snapshot.isoformat(), "rate": active_rate, "months": by_month,
            "settlements": due, "bookings": selected_credits, **totals,
            "accrued_cents": by_month.get(snapshot_month, {}).get("accrued_cents", 0),
            "planned_cents": totals["booked_cents"] + totals["due_cents"] + totals["planned_credit_cents"],
            "independent_cents": totals["booked_cents"] + totals["due_cents"] + totals["independent_credit_cents"],
            "next": min(upcoming, default=None), "next_independent": min(upcoming_independent, default=None),
            "historical_gap": any(v["historical_gap"] for v in by_month.values()) or (
                bool(ast and account["opening_date"] > start.isoformat())
            ),
        })
    rows.sort(key=lambda a: (a["owner"].casefold(), a["bank"].casefold(), a["name"].casefold(), a["account_id"]))
    account_income = {}
    for month in months:
        values = {}
        for (m, aid), amount in mapped_by_account.items():
            if m == month:
                values.setdefault(aid, {"expected_cents": 0, "adjustment_cents": 0})["adjustment_cents"] -= amount
        for row in rows:
            expected = row["months"][month]["planned_credit_cents"]
            if expected:
                value = values.setdefault(row["target_account_id"], {"expected_cents": 0, "adjustment_cents": 0})
                value["expected_cents"] += expected
                value["adjustment_cents"] += expected
        account_income[month] = values
    return {
        "year": year, "as_of": today.isoformat(), "accounts": rows,
        "released_months": [m for m in released if m.startswith(str(year))],
        "unassigned": {m: n for m, n in bad_plans.items() if m.startswith(str(year))},
        "planning_income": {
            m: {"expected_cents": expected, "adjustment_cents": expected - plan_offsets.get(m, 0), "accounts": account_income[m]}
            for m in months if (expected := sum(a["months"][m]["planned_credit_cents"] for a in rows)) or plan_offsets.get(m)
        },
    }


def _tax_report(db, year, rows):
    groups = _tax_groups(db, year)
    by_owner = {o.casefold(): g for g in groups.values() for o in g["owners"]}
    forecasts = defaultdict(lambda: defaultdict(int))
    bank_names = defaultdict(dict)
    for account in rows:
        owner = account["owner"]
        group = by_owner.get(owner.casefold())
        key = group["id"] if group else "owner:" + owner
        forecasts[key][_bank_key(account["bank"])] += account["independent_cents"]
        bank_names[key][_bank_key(account["bank"])] = account["bank"]
        if key not in groups:
            groups[key] = {"id": None, "label": owner, "owners": [owner], "allowance_cents": None,
                           "external_cents": 0, "orders": []}
    for key, group in groups.items():
        orders = {o["bank_key"]: o for o in group["orders"]}
        banks = []
        for bank_key in sorted(forecasts[key].keys() | orders.keys()):
            order = orders.get(bank_key, {})
            projected = forecasts[key].get(bank_key, 0) + order.get("external_cents", 0)
            allocated = order.get("amount_cents", 0)
            banks.append({
                "bank": order.get("bank") or bank_names[key].get(bank_key) or "Ohne Bankangabe",
                "projected_cents": projected, "allocated_cents": allocated,
                "remaining_cents": max(0, allocated - projected), "excess_cents": max(0, projected - allocated),
            })
        allowance = group["allowance_cents"]
        assigned = sum(b["allocated_cents"] for b in banks)
        expected = sum(b["projected_cents"] for b in banks) + group["external_cents"]
        group.update(
            banks=banks, projected_cents=expected, assigned_cents=assigned,
            remaining_cents=max(0, allowance - expected) if allowance is not None else None,
            excess_cents=max(0, expected - allowance) if allowance is not None else None,
            unallocated_cents=allowance - assigned if allowance is not None else None,
            redistribution_cents=min(sum(b["remaining_cents"] for b in banks), sum(b["excess_cents"] for b in banks)),
        )
    return sorted(groups.values(), key=lambda g: g["label"].casefold())


def _proposal_groups(db, report, month, account_id=None):
    proposals = []
    for a in report["accounts"]:
        s = a["setting"]
        if not s["enabled"] or not a["active"] or not a["target_active"] or (account_id and account_id != a["account_id"]):
            continue
        lines = [x for x in a["settlements"] if x["due"][:7] == month and x["due"] >= a["target_opening"]]
        if not lines:
            continue
        grouped = defaultdict(list)
        for line in lines:
            if line["gross_cents"] > 0 or line["incomplete"]:
                grouped[month if s["credit"] == "daily" else (line["start"], line["end"], line["due"])].append(line)
        for group, items in grouped.items():
            pid = _mapping(db, month, a["account_id"])
            key = hashlib.sha256(json.dumps([a["account_id"], group, s["revision"], pid, items],
                                  sort_keys=True).encode()).hexdigest()
            category = db.execute("""SELECT id FROM ft_categories c WHERE id=? AND c.kind='income'
                               AND NOT EXISTS(SELECT 1 FROM ft_category_archive x WHERE x.id=c.id)""",
                                  (s["category_id"],)).fetchone()
            proposals.append({
                "key": key, "account_id": a["account_id"], "account_name": a["name"],
                "target_account_id": a["target_account_id"], "target_name": a["target_name"],
                "category_id": category[0] if category else None, "plan_position_id": pid,
                "title": ("Zinsgutschrift · " + a["name"])[:240], "items": items, "daily": s["credit"] == "daily",
                "gross_cents": sum(x["gross_cents"] for x in items),
            })
    return proposals


def proposals(hass, month, today=None):
    month = validate_month(month)
    today = today or today_for(hass)
    with closing(_read_db(Ledger(hass))) as db, db:
        db.execute("BEGIN")
        tables = _tables(db)
        if "ft_interest_accounts" not in tables or not db.execute(
            "SELECT 1 FROM ft_interest_accounts WHERE enabled=1 UNION ALL SELECT 1 FROM ft_interest_credits LIMIT 1"
        ).fetchone():
            return {"open": [], "confirmed": []}
        year = int(month[:4])
        if not 1900 <= year <= today.year:
            return {"open": [], "confirmed": []}
        report = _report(db, year, today, forecast=False)
        history = [b for a in report["accounts"] for b in a["bookings"] if b["booked"][:7] == month]
        return {"open": _proposal_groups(db, report, month) if today >= month_end(date.fromisoformat(month + "-01")) else [], "confirmed": history}


def _confirm(db, ledger, data, today):
    month = validate_month(data.get("month"))
    if today < month_end(date.fromisoformat(month + "-01")):
        raise HomeAssistantError("Zinsen können frühestens am Monatsletzten im Monatsabschluss bestätigt werden")
    if not 1900 <= int(month[:4]) <= today.year:
        raise HomeAssistantError("Zinsgutschrift liegt außerhalb des unterstützten Zeitraums")
    proposal = next((p for p in _proposal_groups(db, _report(db, int(month[:4]), today, forecast=False), month,
                                                data.get("account_id")) if p["key"] == data.get("key")), None)
    if not proposal:
        raise HomeAssistantError("Zinsvorschlag ist bereits verarbeitet oder hat sich geändert. Bitte aktualisieren.")
    rows = _list(data.get("items"), 31)
    indices = [r.get("index") for r in rows]
    if not rows or any(type(i) is not int or not 0 <= i < len(proposal["items"]) for i in indices) or len(set(indices)) != len(indices):
        raise HomeAssistantError("Ungültige oder doppelte Gutschrifttage")
    target = ledger._account(db, proposal["target_account_id"])
    desc = _name(data.get("title") or proposal["title"], 240)
    category = data.get("category_id") or None
    ledger._validate_category(db, category, "income")
    batch = uuid4().hex
    ids = []
    tables = _tables(db)
    plan_cache = {}
    for row in rows:
        item = proposal["items"][row["index"]]
        gross = _money(row.get("gross_cents"), "Bruttoertrag", minimum=1)
        taxes = tuple(_money(row.get(k, 0), "Steuerabzug") for k in TAX_FIELDS)
        net = gross - sum(taxes)
        if net < 0:
            raise HomeAssistantError("Steuerabzüge dürfen den Bruttoertrag nicht überschreiten")
        booked = validate_day(row.get("booked"))
        if not target["opening_date"] <= booked <= today.isoformat():
            raise HomeAssistantError("Wertstellungsdatum liegt vor der Kontoeröffnung oder in der Zukunft")
        ledger._ensure_open(db, booked, [target["id"]])
        # Explicit active-range check protects confirmations if an interval has
        # changed or the proposed days are already in a differently grouped batch.
        if db.execute("""SELECT 1 FROM ft_interest_credits i JOIN ft_transactions t ON t.id=i.transaction_id
            WHERE i.source_account_id=? AND t.voided=0 AND i.period_start<=? AND i.period_end>=?""",
                      (proposal["account_id"], item["end"], item["start"])).fetchone():
            raise HomeAssistantError("Zeitraum wurde bereits bestätigt")
        tid = str(row.get("transaction_id") or "")
        if tid:
            tx = ledger._transaction(db, tid)
            if tx["kind"] != "income" or tx["account_id"] != target["id"] or tx["booked"] != booked or tx["amount_cents"] != net:
                raise HomeAssistantError("Vorhandene Buchung passt nicht zu Zielkonto, Datum oder Nettogutschrift")
            if db.execute("SELECT 1 FROM ft_interest_credits WHERE transaction_id=?", (tid,)).fetchone():
                raise HomeAssistantError("Vorhandene Buchung ist bereits als Zinsgutschrift zugeordnet")
        else:
            if db.execute("""SELECT 1 FROM ft_transactions t
                WHERE t.account_id=? AND t.booked=? AND t.description=? AND t.amount_cents=? AND t.kind='income'
                AND t.voided=0 AND NOT EXISTS(SELECT 1 FROM ft_interest_credits i WHERE i.transaction_id=t.id)""",
                (target["id"], booked, desc, net)).fetchone():
                raise HomeAssistantError("Gleiche Buchung ist bereits vorhanden. Bitte die vorhandene Buchung zuordnen.")
            tid = uuid4().hex
            db.execute("INSERT INTO ft_transactions VALUES(?,?,?,?,?,?,?,?,?,0)",
                       (tid, booked, target["id"], category, "income", net, desc, None, now()))
            ledger.record_creator(db, tid)
        db.execute("INSERT INTO ft_interest_credits VALUES(?,?,?,?,?,?,?,?,?,?)",
                   (tid, proposal["account_id"], item["start"], item["end"], item["due"], item["gross_cents"], *taxes, batch))
        booking_month = booked[:7]
        pid = _mapping(db, booking_month, proposal["account_id"])
        if data.get("link_plan", True) and net and pid and _released(db, tables, booking_month):
            if "ft4_plan_actual_links" not in tables:
                for sql in LINK_SCHEMA.split(";"):
                    if sql.strip():
                        db.execute(sql)
                tables.add("ft4_plan_actual_links")
            if booking_month not in plan_cache:
                plan_cache[booking_month] = {p["id"]: p for p in _mapping_options(
                    db, tables, booking_month, proposal["account_id"], target["id"]
                )}
            position = plan_cache[booking_month].get(pid)
            if position:
                links = active_links(db, booking_month, pid)
                used = db.execute("SELECT COALESCE(SUM(amount_cents),0) FROM ft4_plan_actual_links WHERE transaction_id=?",
                                  (tid,)).fetchone()[0]
                if not any(link["transaction_id"] == tid for link in links) and net > used:
                    allocation = net - used
                    link_id = uuid4().hex
                    db.execute("INSERT INTO ft4_plan_actual_links VALUES(?,?,?,?,?,?)",
                               (link_id, booking_month, pid, tid, allocation, now()))
                    ledger._audit(db, "plan_actual_assign", {"month": booking_month, "position_id": pid,
                        "transaction_id": tid, "link_id": link_id, "amount_cents": allocation, "origin": "interest"})
        ledger._audit(db, "interest_confirm", {
            "id": tid, "month": booking_month, "account_id": target["id"], "source_account_id": proposal["account_id"],
            "period_start": item["start"], "period_end": item["end"], "net_cents": net,
            "gross_cents": gross, **dict(zip(TAX_FIELDS, taxes)), "batch_id": batch,
        })
        ids.append(tid)
    return {"transaction_ids": ids, "batch_id": batch}


def planning_income(hass, month, today=None):
    """Read projected income overlays only; leave stored plans untouched."""
    month = validate_month(month)
    today = today or today_for(hass)
    year = int(month[:4])
    if not today.year <= year <= min(2200, today.year + 10):
        return {}
    ledger = Ledger(hass)
    with closing(_read_db(ledger)) as db, db:
        db.execute("BEGIN")
        if "ft_interest_accounts" not in _tables(db) or not db.execute(
            "SELECT 1 FROM ft_interest_accounts WHERE enabled=1 LIMIT 1"
        ).fetchone():
            return {}
        return _report(db, year, today)["planning_income"]


def action(hass, op, data, actor=None, today=None):
    today = today or today_for(hass)
    ledger = Ledger(hass, actor)
    if op == "closing_review":
        return proposals(hass, data.get("month"), today)
    if op == "confirm":
        with ledger._operation("interest_confirm", data) as db:
            return _confirm(db, ledger, data, today)
    mutation = op in ("save_settings", "save_mapping", "save_tax", "delete_tax")
    with closing(ledger._db() if mutation else _read_db(ledger)) as db, db:
        db.execute("BEGIN IMMEDIATE" if mutation else "BEGIN")
        if op == "settings":
            aid = str(data.get("account_id") or "")
            ledger._account(db, aid)
            return _settings(db, aid)
        if op == "save_settings":
            return _save_settings(db, ledger, data)
        if op == "save_mapping":
            return _save_mapping(db, ledger, data)
        if op == "mapping":
            month = validate_month(data.get("month"))
            aid = str(data.get("account_id") or "")
            ledger._account(db, aid)
            settings = _settings(db, aid)
            tables = _tables(db)
            released = _released(db, tables, month)
            return {"released": released, "position_id": _mapping(db, month, aid), "options":
                    _mapping_options(db, tables, month, aid, settings["target_account_id"] or aid) if released else []}
        if op == "closing":
            month = validate_month(data.get("month"))
            year = _year(int(month[:4]), today)
            report = _report(db, year, today)
            return {a["account_id"]: a["months"][month] for a in report["accounts"] if a["setting"]["enabled"]}
        year = _year(data.get("year", today.year), today)
        if op in ("save_tax", "delete_tax"):
            return _save_tax(db, ledger, data, year, delete=op == "delete_tax")
        if op != "report":
            raise HomeAssistantError("Unbekannte Zinsaktion")
        report = _report(db, year, today)
        report["tax_groups"] = _tax_report(db, year, report["accounts"])
        for a in report["accounts"]:
            del a["settlements"], a["bookings"]
        report["owners"] = [r[0] for r in db.execute("SELECT name FROM ft_account_owners ORDER BY name")] if "ft_account_owners" in _tables(db) else []
        report["banks"] = sorted({r[0] for r in db.execute("SELECT bank FROM ft_account_meta WHERE bank IS NOT NULL AND bank<>''")}) if "ft_account_meta" in _tables(db) else []
        return report
