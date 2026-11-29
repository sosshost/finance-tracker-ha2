"""Read-only finance-planning endpoint used by the unified Finance Tracker panel."""

from __future__ import annotations

import logging
import sqlite3

from homeassistant.components import websocket_api
import voluptuous as vol

from .finance_planning import read_planning
from .interest import planning_income


_LOGGER = logging.getLogger(__name__)


def _read_with_forecast(hass, month=None):
    database = hass.config.path("finance/household_v2.db")
    data = read_planning(database, month)
    if month:
        try:
            data["interest_income"] = planning_income(hass, month)
        except (OSError, ValueError, ArithmeticError, sqlite3.Error):
            _LOGGER.exception("Finance Tracker interest forecast failed")
            data["interest_income_error"] = True
    return data


def register_planning_endpoint(hass) -> None:
    """Register planning data without a second sidebar panel."""

    @websocket_api.websocket_command(
        {
            vol.Required("type"): "finance_tracker/planning_v3",
            vol.Optional("month"): str,
        }
    )
    @websocket_api.async_response
    async def handle_planning(hass, connection, msg):
        try:
            result = await hass.async_add_executor_job(
                _read_with_forecast, hass, msg.get("month")
            )
            connection.send_result(msg["id"], result)
        except Exception as exc:
            connection.send_error(msg["id"], "planning_read_error", str(exc)[:300])

    websocket_api.async_register_command(hass, handle_planning)
