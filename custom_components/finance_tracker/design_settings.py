"""Per-user visual preferences, stored separately from the finance ledger."""
from __future__ import annotations

import asyncio
import re
from homeassistant.helpers.storage import Store

DEFAULTS = {"font": "system", "card": "#253747", "card2": "#314858", "card3": "#3b5566", "button": "#3e596c", "subheader": "#253747", "group": "#314858", "start": "#172432", "end": "#415b70"}
COLOR_KEYS = ("card", "card2", "card3", "button", "subheader", "group", "start", "end")
LEGACY_KEYS = {"font", "card", "start", "end"}
FONTS = {"system", "roboto", "arial", "verdana", "trebuchet", "georgia", "open_sans", "lato", "montserrat", "inter", "nunito", "tahoma", "calibri", "segoe", "ubuntu", "times", "palatino", "courier", "mono", "serif"}
COLOR = re.compile(r"^#[0-9a-fA-F]{6}$")


def validate_base(data):
    if not isinstance(data, dict) or set(data) != set(DEFAULTS):
        raise ValueError("Bitte Schriftart und alle Designfarben angeben.")
    if data["font"] not in FONTS:
        raise ValueError("Ungültige Schriftart.")
    result = {"font": data["font"]}
    for key in COLOR_KEYS:
        if not isinstance(data[key], str) or not COLOR.fullmatch(data[key]):
            raise ValueError("Ungültiger Farbwert; erwartet wird #RRGGBB.")
        result[key] = data[key].lower()
    return result


def upgrade_design(data):
    """Keep every old color, even if more than six distinct colors were used."""
    if set(data) == LEGACY_KEYS:
        data = {**data, **{key: data["card"] for key in ("card2", "card3", "button", "subheader", "group")}}
    base = validate_base(data)
    palette = []
    assignments = {}
    for key in COLOR_KEYS:
        color = base[key]
        if color not in palette and len(palette) < 6:
            palette.append(color)
        assignments[key] = palette.index(color) if color in palette else None
    while len(palette) < 6:
        palette.append(DEFAULTS["card"])
    return {**base, "palette": palette, "assignments": assignments}


def validate_design(data):
    if not isinstance(data, dict) or set(data) != set(DEFAULTS) | {"palette", "assignments"}:
        raise ValueError("Ungültige Design-Matrix.")
    base = validate_base({key: data[key] for key in DEFAULTS})
    palette = data["palette"]
    assignments = data["assignments"]
    if not isinstance(palette, list) or len(palette) != 6 or any(not isinstance(c, str) or not COLOR.fullmatch(c) for c in palette):
        raise ValueError("Sechs gültige Farben im Format #RRGGBB erforderlich.")
    palette = [color.lower() for color in palette]
    if not isinstance(assignments, dict) or set(assignments) != set(COLOR_KEYS):
        raise ValueError("Ungültige Elementzuordnung.")
    clean = {}
    for key in COLOR_KEYS:
        index = assignments[key]
        if index is not None and (type(index) is not int or not 0 <= index < 6):
            raise ValueError("Ungültige Farbauswahl.")
        if index is not None and base[key] != palette[index]:
            raise ValueError("Farbpalette und Elementzuordnung stimmen nicht überein.")
        clean[key] = index
    return {**base, "palette": palette, "assignments": clean}


class DesignPreferences:
    def __init__(self, hass):
        self.hass = hass
        self._locks = {}

    def _store(self, user_id):
        # IDs come exclusively from the authenticated connection.
        if not re.fullmatch(r"[0-9a-fA-F]+", user_id):
            raise ValueError("Ungültige Benutzerkennung.")
        return Store(self.hass, 1, f"finance_tracker_design_{user_id}")

    async def get(self, user_id):
        lock = self._locks.setdefault(user_id, asyncio.Lock())
        async with lock:
            data = await self._store(user_id).async_load()
            if data is None:
                return upgrade_design(DEFAULTS)
            if isinstance(data, dict) and set(data) in (LEGACY_KEYS, set(DEFAULTS)):
                return upgrade_design(data)
            return validate_design(data)

    async def save(self, user_id, data):
        result = validate_design(data)
        lock = self._locks.setdefault(user_id, asyncio.Lock())
        async with lock:
            await self._store(user_id).async_save(result)
        return result
