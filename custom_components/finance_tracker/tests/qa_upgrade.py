"""Fresh processes and consistent copies, dev.13 -> current -> dev.13. No HA data path parameter."""

import os, sys, sqlite3, json, subprocess, tempfile, asyncio, shutil, hashlib, uuid
from pathlib import Path
from contextlib import closing
from qa_ha import SRC, FT, run
from qa_month import M, month


def inspect(dbfile):
    with closing(sqlite3.connect(dbfile)) as db:
        assert db.execute("pragma integrity_check").fetchone() == ("ok",)
        assert not db.execute("pragma foreign_key_check").fetchall()

        def digest(rows):
            return hashlib.sha256(repr(sorted(map(repr, rows))).encode()).hexdigest()

        s = list(db.execute("SELECT type,name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'"))
        result = {"schema": digest(s)}
        for kind, name, _ in s:
            if kind == "table":
                rows = list(db.execute('SELECT * FROM "' + name.replace('"', '""') + '"'))
                result[name] = [len(rows), digest(rows)]
        return result


async def check(hass, entry, admin, user, reader):
    path = hass.config.path("finance/household_v2.db")
    stage = sys.argv[2]
    if stage == "source":
        await month(hass, entry, admin, user, reader)
        await admin(
            "templates",
            "save",
            dict(name="Dauerposition", kind="expense", amount_cents=124, months=["12"]),
        )
    snapshot = await hass.async_add_executor_job(inspect, path)
    if stage != "source":
        old = json.loads(os.environ["FT_SIGNATURES"])
        changed = [name for name in set(old) | set(snapshot) if old.get(name) != snapshot.get(name)]
        print(
            "COMPARE",
            stage,
            len(snapshot) - 1,
            "tables",
            sum(v[0] for k, v in snapshot.items() if k != "schema"),
            "rows, changed",
            changed,
        )
        assert not changed
    overview = await reader("v2", "overview", dict(month=M))
    assert sum(a["month_end_cents"] for a in overview["accounts"]) == 337500
    assert (
        overview["total_cents"] == (337623 if stage == "rollback" else 337500)
        and len(overview["transactions"]) == 3
        and len(overview["account_transactions"]) == 4
    )
    assert len(await user("v2", "closing_history", dict(month=M))) == 6
    assert any(r["name"] == "Dauerposition" for r in (await reader("templates", "list", {}))["templates"])
    if stage == "upgrade":
        # The old UI initializes these two stores lazily. Include them in the return test.
        await admin("account_meta", "list", {})
        await admin("category_admin", "list", {})
        await user(
            "v2",
            "add_transaction",
            dict(
                request_id=uuid.uuid4().hex,
                kind="income",
                amount_cents=123,
                booked="2026-12-01",
                description="Rückweg",
                account_id=overview["accounts"][0]["id"],
            ),
        )
    if stage != "source":
        assert (await reader("v2", "overview", dict(month="2026-12")))["income_cents"] == 123
    print("PASS", stage, flush=True)


def child():
    with tempfile.TemporaryDirectory() as d:
        root = Path(d)
        shutil.copytree(
            SRC, root / "custom_components" / FT, ignore=shutil.ignore_patterns("__pycache__", "*.pyc")
        )
        sys.path.insert(0, d)
        (root / "finance").mkdir()
        path = root / "finance/household_v2.db"
        if sys.argv[2] != "source":
            with closing(sqlite3.connect(sys.argv[3])) as old, closing(sqlite3.connect(path)) as target:
                old.backup(target)
        asyncio.run(run(root, check))
        out = Path(sys.argv[4])
        with out.open("xb"):
            pass
        with closing(sqlite3.connect(path)) as db, closing(sqlite3.connect(out)) as dest:
            db.backup(dest)


if __name__ == "__main__":
    if len(sys.argv) == 5 and sys.argv[1] == "--phase":
        child()
    else:
        ref = Path(sys.argv[1]).resolve()
        assert json.loads((ref / "manifest.json").read_text())["version"] == "4.6.0-dev.13"
        with tempfile.TemporaryDirectory(prefix="ft-upgrade-") as folder:
            previous = None
            for stage, src in [("source", ref), ("upgrade", SRC), ("rollback", ref)]:
                dest = Path(folder) / (stage + ".db")
                subprocess.run(
                    [sys.executable, "-u", __file__, "--phase", stage, str(previous), str(dest)],
                    check=True,
                    env={
                        **os.environ,
                        "FT_SOURCE": str(src),
                        "FT_SIGNATURES": json.dumps(inspect(previous) if previous else {}),
                    },
                )
                previous = dest
