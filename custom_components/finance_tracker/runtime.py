"""One lifecycle and authorization boundary for all FT WebSocket handlers."""

from __future__ import annotations

import asyncio
from functools import wraps

from homeassistant.auth.const import GROUP_ID_READ_ONLY
from homeassistant.components import websocket_api

from .const import DOMAIN, LEDGER_READS

# Per-user design preferences never modify the shared ledger. Existing
# administrator and planning preview restrictions remain in the handlers.
_READER_OPS = {
    "v2": LEDGER_READS,
    "direct_debit": {"info"},
    "notifications": {"info"},
    "category_admin": {"list", "inspect_remove"},
    "account_meta": {"list"},
    "proposals": {"list"},
    "templates": {"list", "source"},
    "plan_edit": {"info"},
    "plan_actual": {"list"},
    "interest": {"settings", "mapping", "report", "closing", "closing_review"},
    "design": {"get", "get_profile", "save", "save_profile", "get_filters", "save_filters"},
    **{
        key: {None}
        for key in (
            "liquidity",
            "category_summary",
            "booking_suggestions",
            "month_validation",
            "annual_planning",
            "planning_v3",
        )
    },
}


def read_only(user):
    return not user.is_admin and any(g.id == GROUP_ID_READ_ONLY for g in user.groups)


def ft_response(handler):
    """Refuse late calls and wait for accepted work before completing unload."""

    @wraps(handler)
    async def guarded(hass, connection, msg):
        runtime = hass.data.get(DOMAIN, {})
        if not runtime.get("active"):
            connection.send_error(msg["id"], "not_loaded", "Finance Tracker ist nicht geladen.")
            return
        command = msg["type"].split("/", 1)[1]
        if read_only(connection.user) and msg.get("op") not in _READER_OPS.get(command, ()):
            connection.send_error(msg["id"], "unauthorized", "Schreibberechtigung erforderlich.")
            return
        pending = runtime["pending"]
        task = asyncio.current_task()
        pending.add(task)
        try:
            await handler(hass, connection, msg)
        finally:
            pending.discard(task)

    return websocket_api.async_response(guarded)
