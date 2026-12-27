"""Shared identifiers for the Finance Tracker integration."""

DOMAIN = "finance_tracker"
RUNTIME_READY_KEY = "runtime_ready"
LEDGER_KEY = "ledger"
REGISTERED_ASSETS_KEY = "registered_assets"
SIDEBAR_PATH = "finance"
SIDEBAR_TITLE = "Finance"
SIDEBAR_ICON = "mdi:wallet-bifold"
MAIN_PANEL_ELEMENT = "finance-tracker-unified-panel-v452"

LEDGER_READS = frozenset({
    "overview", "audit_log", "transaction_detail", "closing_history",
    "month_summary", "budget_summary", "year_summary", "booking_receipt",
})
