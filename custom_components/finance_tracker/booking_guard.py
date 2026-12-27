"""Optimistic booking checks and retry receipts in the existing audit transaction."""

import hashlib
import json
import re
from homeassistant.exceptions import HomeAssistantError


def intent_key(actor, data):
    token = data.get("request_id")
    if token is None:
        return None
    if not isinstance(token, str) or not re.fullmatch("[a-f0-9]{32}", token):
        raise HomeAssistantError("Ungültige Vorgangskennung.")
    # Keep audit IDs opaque and in the original 32 hex digit format.
    scope = (actor or {}).get("id") or ""
    return hashlib.sha256(f"ft-booking/{scope}/{token}".encode()).hexdigest()[:32]


def signature(op, data):
    message = {k: v for k, v in data.items() if not k.startswith("_")}
    raw = json.dumps([op, message], sort_keys=True, separators=(",", ":"), allow_nan=False)
    return hashlib.sha256(raw.encode()).hexdigest()


def receipt(db, key, op=None, data=None):
    if not key:
        return None
    row = db.execute("SELECT payload FROM ft_audit WHERE id=?", (key,)).fetchone()
    if not row:
        return None
    record = json.loads(row[0])
    if not record.get("receipt") or (op and record.get("request_digest") != signature(op, data)):
        raise HomeAssistantError("Vorgang bereits gespeichert. Bitte zuerst die Buchung prüfen.")
    return record["receipt"]


def check_expected(db, row, data):
    if "expected" not in data:
        return
    actual = {k: row[k] for k in ("booked", "kind", "description", "category_id")}
    actual["amount_cents"] = abs(row["amount_cents"])
    if row["kind"] == "transfer":
        for leg in db.execute(
            "SELECT account_id,amount_cents FROM ft_transactions WHERE transfer_id=? AND voided=0",
            (row["transfer_id"],),
        ):
            actual["from_id" if leg["amount_cents"] < 0 else "to_id"] = leg["account_id"]
    else:
        actual["account_id"] = row["account_id"]
    if data["expected"] != actual:
        raise HomeAssistantError(
            "Buchung inzwischen geändert. Bitte neu laden und die Angaben vergleichen."
        )
