"""Check persistence using isolated, in-memory HA stores."""
import asyncio
import runpy
import sys
import types
import unittest
from pathlib import Path
from unittest.mock import patch


class TitlePreference(unittest.TestCase):
    def test_title(self):
        memory = {}

        class Store:
            def __init__(self, hass, version, name):
                self.name = name

            async def async_load(self):
                return memory.get(self.name)

            async def async_save(self, data):
                memory[self.name] = data

        with patch.dict(sys.modules, {"homeassistant.helpers.storage": types.SimpleNamespace(Store=Store)}):
            prefs = runpy.run_path(str(Path(__file__).parents[1] / "design_settings.py"))["DesignPreferences"]

        async def test():
            service = prefs(None)
            old = {"profile": "modern", "font": "system"}
            memory["finance_tracker_profile_ab"] = old.copy()
            self.assertEqual((await service.profile("ab"))["card_title"], "inside")
            await service.profile("ab", save=True, data=dict(old, card_title="frame"))
            await service.profile("ab", save=True, data=old)
            self.assertEqual((await prefs(None).profile("ab"))["card_title"], "frame")
            self.assertEqual((await service.profile("cd"))["card_title"], "inside")
            for bad in (None, 42, "unknown", []):
                with self.assertRaises(ValueError):
                    await service.profile("ab", save=True, data=dict(old, card_title=bad))
            self.assertEqual((await service.profile("ab"))["card_title"], "frame")
            await service.profile("ab", save=True, data=dict(old, card_title="inside"))
            self.assertEqual((await service.profile("ab"))["card_title"], "inside")

            spacing = dict(heading=0, subtitle=-0.5, tile=-0.3, button=0.2, body=0.1, number=2)
            await service.profile("ab", save=True, data=dict(old, spacing=spacing))
            await service.profile("ab", save=True, data=dict(old, card_title="frame"))
            self.assertEqual((await prefs(None).profile("ab"))["spacing"], spacing)
            self.assertEqual(set((await service.profile("cd"))["spacing"].values()), {0})
            for bad in [None, [], {"extra": 0}, {"tile": True}, {"body": 0.05},
                        {"number": 2.1}, {"subtitle": -0.6}, {"heading": "0"}]:
                with self.assertRaises(ValueError):
                    await service.profile("ab", save=True, data=dict(old, spacing=bad))
            self.assertEqual((await service.profile("ab"))["spacing"], spacing)
            await service.profile("ab", save=True, data=dict(old, spacing={}))
            self.assertEqual(set((await service.profile("ab"))["spacing"].values()), {0})

        asyncio.run(test())
