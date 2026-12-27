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


def _read_with_forecast(hass, month=None, scope="full"):
    database = hass.config.path("finance/household_v2.db")
    data = read_planning(database, month, scope)
    if scope in ("periods", "rows"):
        return data
    if month:
        try:
            data["interest_income"] = planning_income(hass, month)
        except (OSError, ValueError, ArithmeticError, sqlite3.Error) as exc:
            _LOGGER.error("Finance Tracker interest forecast failed (%s)", type(exc).__name__)
            data["interest_income_error"] = True
    if scope == "month":
        return data
    inputs = data.pop("stock_forecast_inputs", {})
    forecast = {}
    account_forecast = {}
    if inputs:
        interest_by_month = {}
        interest_failed = False
        for year in sorted({m[:4] for m in inputs["months"]}):
            try:
                # planning_income already returns a whole year. Reuse it only
                # within this request, never across users or later edits.
                if month and year == month[:4] and "interest_income" in data:
                    interest_by_month.update(data["interest_income"])
                else:
                    interest_by_month.update(planning_income(hass, year + "-01"))
            except (OSError, ValueError, ArithmeticError, sqlite3.Error) as exc:
                interest_failed = True
                _LOGGER.error("Finance Tracker stock forecast interest failed (%s)", type(exc).__name__)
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
    from .runtime import ft_response

    @websocket_api.websocket_command(
        {
            vol.Required("type"): "finance_tracker/planning_v3",
            vol.Optional("month"): str,
            vol.Optional("scope"): vol.In(("full", "periods", "rows", "month")),
        }
    )
    @ft_response
    async def handle_planning(hass, connection, msg):
        try:
            result = await hass.async_add_executor_job(
                _read_with_forecast, hass, msg.get("month"), msg.get("scope", "full")
            )
            connection.send_result(msg["id"], result)
        except Exception:
            connection.send_error(msg["id"], "planning_read_error", "Planung konnte nicht geladen werden. Monat und Datenbank prüfen.")

    websocket_api.async_register_command(hass, handle_planning)

    @websocket_api.websocket_command(
        {
            vol.Required("type"): "finance_tracker/annual_planning",
            vol.Required("months"): vol.All([str], vol.Length(max=12)),
        }
    )
    @ft_response
    async def handle_annual(hass, connection, msg):
        try:
            result = await hass.async_add_executor_job(
                read_annual, hass.config.path("finance/household_v2.db"), msg["months"]
            )
            connection.send_result(msg["id"], result)
        except Exception:
            connection.send_error(msg["id"], "annual_planning_read_error", "Planung konnte nicht geladen werden. Monat und Datenbank prüfen.")

    websocket_api.async_register_command(hass, handle_annual)
