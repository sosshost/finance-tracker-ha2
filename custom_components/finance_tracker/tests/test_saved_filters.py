import asyncio
import re
import unittest
from pathlib import Path


class SavedFilters(unittest.IsolatedAsyncioTestCase):
    async def test_users_reset_invalid(self):
        state = {}
        class Store:
            def __init__(self, hass, version, key):
                self.key = key
            async def async_load(self):
                return state.get(self.key)
            async def async_save(self, value):
                state[self.key] = value
        ns = {'Store': Store, 'asyncio': asyncio, 're': re}
        source = (Path(__file__).parents[1] / 'design_settings.py').read_text()
        exec(source[source.index('class DesignPreferences:'):source.index('    async def _read_design')], ns)
        first = ns['DesignPreferences'](None)
        data = dict(accounts=['x'], categories=['expense:home'], missing=True, explicit=True,
                    periods=dict(months=['2026-12'], anchor='2026-12'), year=2026)
        await first.filters('ab', data)
        second = ns['DesignPreferences'](None)
        self.assertEqual(await second.filters('ab'), data)
        self.assertEqual(await second.filters('cd'), {})
        for bad in [dict(accounts='x'), dict(periods=dict(months=['2026-13'],anchor='2026-01')),dict(year=True)]:
            with self.assertRaises(ValueError):
                await second.filters('ab', bad)
        self.assertEqual(await second.filters('ab'), data)
        await second.filters('ab', {})
        self.assertFalse((await first.filters('ab'))['accounts'])
