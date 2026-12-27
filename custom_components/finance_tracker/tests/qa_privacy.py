"""Simulated failures with a sentinel string. No notifications leave this instance."""

from qa_ha import main, patch
from qa_month import M, seed, snapshot
from datetime import datetime
from types import SimpleNamespace
import logging
from unittest import TestCase
from unittest.mock import AsyncMock


async def privacy(hass, entry, admin, user, reader):
    from custom_components.finance_tracker import liquidity, planning_panel

    a, _, _, item, _ = await seed(user)
    path = hass.config.path("finance/household_v2.db")
    sig = lambda: hass.async_add_executor_job(snapshot, path)
    old = await sig()
    for booked in ["2026-10-01", M + "-19", "2026-12-19"]:
        response = await reader(
            "booking_suggestions",
            data=dict(kind="expense", account_id=a, description=item["description"], booked=booked),
        )
        if booked.endswith("-01"):
            assert not response["category_candidates"]
        else:
            assert response["category_id"] == item["category_id"]
        if not booked.startswith(M):
            assert not response["plan_position_id"]
    assert old == await sig()
    print("PASS suggestions, no future learning, no wrong-month assignment")
    secret = "TEST-WERT-4711"
    error = ValueError(secret)
    test = TestCase()
    safe = {}
    with (
        test.assertLogs(planning_panel._LOGGER, level=logging.ERROR) as log,
        patch.object(planning_panel, "planning_income", side_effect=error),
    ):
        result = await reader("planning_v3", month=M, scope="month")
        assert result.get("interest_income_error")
    safe["forecast"] = all(secret not in line for line in log.output)
    fake = SimpleNamespace(
        data={},
        services=SimpleNamespace(has_service=lambda *a: True, async_call=AsyncMock(side_effect=error)),
        async_add_executor_job=hass.async_add_executor_job,
    )
    with (
        test.assertLogs(liquidity._LOGGER, level=logging.ERROR) as log,
        patch.object(liquidity, "dt_util", SimpleNamespace(now=lambda: datetime(2026, 12, 10, 9))),
        patch.object(liquidity, "enabled", return_value=True),
        patch.object(liquidity, "preview", return_value={}),
        patch.object(liquidity, "pending", return_value=[{}]),
        patch.object(liquidity, "message", return_value={}),
    ):
        await liquidity.async_check(fake)
        assert fake.services.async_call.await_count == 1
    safe["adapter"] = all(secret not in line for line in log.output)
    print("Sensitive exception text withheld", safe)
    assert all(safe.values())
    assert old == await sig()


if __name__ == "__main__":
    main(privacy)
