"""Read-only finance-planning endpoint used by the unified Finance Tracker panel."""

from __future__ import annotations

import logging
import sqlite3

from homeassistant.components import websocket_api
import voluptuous as vol

from .finance_planning import read_planning
from .annual_planning import read_annual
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
    inputs = data.pop("stock_forecast_inputs", {})
    forecast = {}
    account_forecast = {}
    if inputs:
        interest_by_month = {}
        interest_failed = False
        for year in sorted({m[:4] for m in inputs["months"]}):
            try:
                interest_by_month.update(planning_income(hass, year + "-01"))
            except (OSError, ValueError, ArithmeticError, sqlite3.Error):
                interest_failed = True
                _LOGGER.exception("Finance Tracker stock forecast interest failed")
        value = inputs["base"]
        account_values = dict(inputs.get("accounts", {}).get("base", {}))
        for period, row in inputs["months"].items():
            interest = interest_by_month.get(period)
            adjustment = (interest["expected_cents"] - row["mapped_remaining"]) if interest is not None else 0
            value += row["income"] + row["expense"] + row["posted"] + adjustment
            forecast[period] = {**row, "value": value, "interest_adjustment": adjustment,
                                "interest_failed": interest_failed, "as_of": inputs["as_of"]}
            account_forecast[period] = {}
            for aid, part in inputs.get("accounts", {}).get("months", {}).get(period, {}).items():
                expected = (interest or {}).get("accounts", {}).get(aid, {}).get("expected_cents", 0)
                correction = (expected - part["mapped_remaining"]) if interest is not None and not part["closed"] else 0
                account_values[aid] = account_values.get(aid, 0) + part["income"] + part["expense"] + part["posted"] + part["transfers"] + correction
                if not part["closed"]:
                    account_forecast[period][aid] = {**part, "value": account_values[aid], "count": 1,
                        "interest_adjustment": correction, "interest_failed": interest_failed, "as_of": inputs["as_of"]}
                else:
                    account_forecast[period][aid] = {**part, "value": account_values[aid], "count": 1,
                        "interest_adjustment": 0, "interest_failed": False, "as_of": inputs["as_of"]}
    data["stock_forecast_by_account"] = account_forecast
    data["stock_forecast"] = forecast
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

    @websocket_api.websocket_command(
        {
            vol.Required("type"): "finance_tracker/annual_planning",
            vol.Required("months"): vol.All([str], vol.Length(max=12)),
        }
    )
    @websocket_api.async_response
    async def handle_annual(hass, connection, msg):
        try:
            result = await hass.async_add_executor_job(
                read_annual, hass.config.path("finance/household_v2.db"), msg["months"]
            )
            connection.send_result(msg["id"], result)
        except Exception as exc:
            connection.send_error(msg["id"], "annual_planning_read_error", str(exc)[:300])

    websocket_api.async_register_command(hass, handle_annual)
