"""Per-user visual preferences, stored separately from the finance ledger."""
from __future__ import annotations

import asyncio
import re
from homeassistant.helpers.storage import Store

DEFAULTS = {"font": "system", "card": "#253747", "card2": "#314858", "card3": "#3b5566", "button": "#3e596c", "subheader": "#253747", "group": "#314858", "start": "#172432", "end": "#415b70"}
COLOR_KEYS = ("card", "card2", "card3", "button", "subheader", "group", "start", "end")
PROFILES = frozenset({"elegant", "modern", "minimal", "contrast", "modern_dark", "ocean", "sunset", "glass", "studio", "custom"})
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


SPACING_KEYS = ("heading", "subtitle", "tile", "button", "body", "number")


def validate_spacing(values):
    if not isinstance(values, dict) or set(values) - set(SPACING_KEYS):
        raise ValueError("Unbekannte Textgruppe.")
    result = {}
    for key in SPACING_KEYS:
        value = values.get(key, 0)
        if type(value) not in (int, float) or not -0.5 <= value <= 2 or round(value, 1) != value:
            raise ValueError("Zeichenabstand von −0,5 bis 2,0 px in Schritten von 0,1 px wählen.")
        result[key] = value
    return result


class DesignPreferences:
    def __init__(self, hass):
        self.hass = hass
        self._locks = {}

    def _store(self, user_id, *, profile=False):
        # IDs come exclusively from the authenticated connection.
        if not re.fullmatch(r"[0-9a-fA-F]+", user_id):
            raise ValueError("Ungültige Benutzerkennung.")
        key = "finance_tracker_profile" if profile else "finance_tracker_design"
        return Store(self.hass, 1, f"{key}_{user_id}")

    async def filters(self, user_id, data=None):
        """Keep filters separate from design data and the financial database."""
        if not re.fullmatch(r"[0-9a-fA-F]+", user_id):
            raise ValueError("Ungültige Benutzerkennung.")
        store = Store(self.hass, 1, f"finance_tracker_filters_{user_id}")
        async with self._locks.setdefault(user_id, asyncio.Lock()):
            if data is None:
                return await store.async_load() or {}
            clean = {}
            for key in ("accounts", "categories"):
                values = data.get(key, [])
                if not isinstance(values, list) or len(values) > 5000 or any(
                    not isinstance(v, str) or not 0 < len(v) <= 512 for v in values
                ):
                    raise ValueError("Ungültige Filterliste.")
                clean[key] = list(dict.fromkeys(values))
            for key in ("missing", "explicit"):
                if not isinstance(data.get(key, False), bool):
                    raise ValueError("Ungültige Auswahl.")
                clean[key] = data.get(key, False)
            if "periods" in data:
                periods = data["periods"]
                if not isinstance(periods, dict) or not isinstance(periods.get("months"), list):
                    raise ValueError("Ungültige Monate.")
                months = periods["months"]
                anchor = periods.get("anchor")
                if len(months) > 12 or any(not isinstance(m, str) or not re.fullmatch(
                    r"[0-9]{4}-(0[1-9]|1[0-2])", m) for m in [anchor, *months]):
                    raise ValueError("Ungültiger Zeitraum.")
                clean["periods"] = {"months": sorted(set(months)), "anchor": anchor}
            if "year" in data:
                if type(data["year"]) is not int or not 1900 <= data["year"] <= 9999:
                    raise ValueError("Ungültiges Jahr.")
                clean["year"] = data["year"]
            await store.async_save(clean)
            return clean

    async def _read_design(self, user_id):
        data = await self._store(user_id).async_load()
        if data is None:
            return upgrade_design(DEFAULTS)
        if isinstance(data, dict) and set(data) in (LEGACY_KEYS, set(DEFAULTS)):
            return upgrade_design(data)
        return validate_design(data)

    async def get(self, user_id):
        async with self._locks.setdefault(user_id, asyncio.Lock()):
            return await self._read_design(user_id)

    async def profile(self, user_id, *, save=False, data=None):
        """Keep the original design intact, even after switching profiles."""
        async with self._locks.setdefault(user_id, asyncio.Lock()):
            design = await self._read_design(user_id)
            custom = None
            if any(design[key] != DEFAULTS[key] for key in COLOR_KEYS):
                custom = {key: design[key] for key in DEFAULTS}
            store = self._store(user_id, profile=True)
            # Older clients omit the title preference when saving colors.
            previous = await store.async_load() if not save or isinstance(data, dict) and not {"card_title", "spacing"}.issubset(data) else None
            if save and isinstance(data, dict) and isinstance(previous, dict):
                data = {"spacing": previous.get("spacing", {}), "card_title": previous.get("card_title", "inside"), **data}
            if not save:
                data = previous
                if data is None:
                    data = {"profile": "custom" if custom else "elegant", "font": design["font"]}
            if (not isinstance(data, dict) or not {"profile", "font"}.issubset(data)
                    or not set(data).issubset({"profile", "font", "spacing", "card_title", "card_shadow", "button_shadow", "card_shadow_intensity", "button_shadow_intensity", "shadow_scale"})
                    or data.get("card_title", "inside") not in ("inside", "frame")
                    or not isinstance(data["profile"], str) or data["profile"] not in PROFILES
                    or not isinstance(data["font"], str) or data["font"] not in FONTS
                    or any(type(data[key]) is not bool for key in ("card_shadow", "button_shadow") if key in data)
                    or ("shadow_scale" in data and (type(data["shadow_scale"]) is not int or data["shadow_scale"] != 2))
                    or any(type(data[key]) not in (int, float) or not 0 <= data[key] <= (200 if data.get("shadow_scale") == 2 else 100) or data[key] * 2 % 1 != 0 for key in ("card_shadow_intensity", "button_shadow_intensity") if key in data)
                    or any(data[flag] != (data[level] > 0) for flag, level in (("card_shadow", "card_shadow_intensity"), ("button_shadow", "button_shadow_intensity")) if flag in data and level in data)
                    or (data["profile"] == "custom" and not custom)):
                raise ValueError("Ungültiges Designprofil oder ungültige Schriftart.")
            data = {**data, "card_shadow": data.get("card_shadow", data["profile"] not in ("minimal", "contrast")),
                    "button_shadow": data.get("button_shadow", True)}
            data = {**data, "card_shadow_intensity": data.get("card_shadow_intensity", 50 if data["card_shadow"] else 0),
                    "button_shadow_intensity": data.get("button_shadow_intensity", 50 if data["button_shadow"] else 0)}
            if data.get("shadow_scale") != 2:
                data["card_shadow_intensity"] /= 2
                data["button_shadow_intensity"] /= 2
            data = {**data, "card_title": data.get("card_title", "inside")}
            data["spacing"] = validate_spacing(data.get("spacing", {}))
            data["shadow_scale"] = 2
            data["card_shadow"] = data["card_shadow_intensity"] > 0
            data["button_shadow"] = data["button_shadow_intensity"] > 0
            if save:
                await store.async_save(dict(data))
            return {**data, "custom": custom}

    async def save(self, user_id, data):
        result = validate_design(data)
        lock = self._locks.setdefault(user_id, asyncio.Lock())
        async with lock:
            await self._store(user_id).async_save(result)
        return result
