"""Integration and browser checks. Run only on a fresh, temporary HA under loopback."""

import asyncio, os, shutil, socket, sys, tempfile, time
from pathlib import Path
from unittest.mock import patch
import aiohttp
from homeassistant import bootstrap, core, loader, block_async_io
from homeassistant.auth.const import GROUP_ID_ADMIN, GROUP_ID_USER, GROUP_ID_READ_ONLY
from homeassistant.config_entries import SOURCE_USER
from homeassistant.const import __version__
from homeassistant.components import frontend as frontend

SRC = Path(os.environ.get("FT_SOURCE", Path(__file__).resolve().parents[1])).resolve()
FT = "finance_tracker"


def port():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


class Client:
    def __init__(self, base, user, token):
        self.base, self.user, self.token = base, user, token
        self.n = 0

    async def open(self, session):
        self.ws = await session.ws_connect(self.base + "/api/websocket")
        assert (await self.ws.receive_json())["type"] == "auth_required"
        await self.ws.send_json(dict(type="auth", access_token=self.token))
        assert (await self.ws.receive_json())["type"] == "auth_ok"
        return self

    async def ask(self, command, op=None, data=None, **kw):
        self.n += 1
        msg = {"id": self.n, "type": FT + "/" + command, **kw}
        if op:
            msg["op"] = op
        if data is not None:
            msg["data"] = data
        await self.ws.send_json(msg)
        reply = await self.ws.receive_json(timeout=30)
        assert reply["id"] == self.n
        return reply

    async def __call__(self, *args, **kw):
        reply = await self.ask(*args, **kw)
        if not reply["success"]:
            raise AssertionError((args[:2], reply["error"]))
        return reply["result"]


async def install(hass):
    result = await hass.config_entries.flow.async_init(FT, context={"source": SOURCE_USER})
    assert result["type"] == "form", result["type"]
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
    assert result["type"] == "create_entry", result["type"]
    await hass.async_block_till_done()
    entry = result["result"]
    assert entry.state.value == "loaded", entry.state
    return entry.entry_id


async def run(root, test):
    addr = port()
    base = f"http://127.0.0.1:{addr}"
    hass = core.HomeAssistant(str(root))
    loader.async_setup(hass)
    hass.config.skip_pip = True
    config = {
        "homeassistant": dict(
            time_zone="Europe/Berlin",
            country="DE",
            language="de",
            latitude=0,
            longitude=0,
            elevation=0,
            unit_system="metric",
        ),
        "http": dict(server_host=["127.0.0.1"], server_port=addr),
    }
    block_async_io.enable()
    with (
        patch("ifaddr.get_adapters", return_value=[]),
        patch.object(
            bootstrap,
            "DEFAULT_INTEGRATIONS",
            {"frontend", "network", "system_log", "brands", "labs"}
            | ({"recorder"} if test.__name__ == "native" else set()),
        ),
    ):
        assert await bootstrap.async_from_config_dict(config, hass)
    if test.__name__ != "native":
        from homeassistant.components.http import HomeAssistantView
        from aiohttp.web import Response

        class Shell(HomeAssistantView):
            url = "/ft-qa"
            name = "ft-qa"
            requires_auth = False

            async def get(self, request):
                return Response(
                    text="<!doctype html><meta charset=utf-8><style>body{margin:0;font:14px Arial}</style><body></body>",
                    content_type="text/html",
                )

        hass.http.register_view(Shell())
    await hass.async_start()
    await hass.async_block_till_done()
    print("Core", __version__, "frontend", "frontend" in hass.config.components, flush=True)
    try:
        async with aiohttp.ClientSession() as session:
            clients = []
            for role in (GROUP_ID_ADMIN, GROUP_ID_USER, GROUP_ID_READ_ONLY):
                user = await hass.auth.async_create_user(role, group_ids=[role], local_only=True)
                refresh = await hass.auth.async_create_refresh_token(user, client_id=base + "/")
                clients.append(
                    await Client(base, user, hass.auth.async_create_access_token(refresh)).open(session)
                )
            tic = time.perf_counter()
            entry = await install(hass)
            print("Setup ms", round(1000 * (time.perf_counter() - tic), 2), flush=True)
            async with session.get(base + "/api/finance_tracker/ui/main.js") as r:
                body = await r.text()
                assert r.status == 200 and "__FT_MANIFEST_VERSION__" not in body
            print("Assets OK", len(body), flush=True)
            await test(hass, entry, *clients)
            for c in clients:
                await c.ws.close()
    finally:
        await hass.async_stop(force=True)


async def smoke(hass, entry, admin, user, reader):
    print("overview", (await admin("v2", "overview", {}))["month"])
    print("commands", len([k for k in hass.data["websocket_api"] if k.startswith(FT + "/")]))
    print("unload", await hass.config_entries.async_unload(entry), list(hass.data[FT]))
    print("still available", (await admin.ask("v2", "overview", {}))["success"])
    await hass.config_entries.async_setup(entry)
    await hass.async_block_till_done()
    print("reload", list(hass.data[FT]))
    await hass.config_entries.async_remove(entry)
    print("remove", list(hass.data[FT]))
    await install(hass)
    print("reinstall OK")


def main(test=smoke):
    with tempfile.TemporaryDirectory(prefix="ft-core-") as folder:
        root = Path(folder)
        shutil.copytree(
            SRC, root / "custom_components" / FT, ignore=shutil.ignore_patterns("__pycache__", "*.pyc")
        )
        sys.path.insert(0, str(root))
        asyncio.run(run(root, test))


if __name__ == "__main__":
    main()
