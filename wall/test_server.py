"""Run with python -B wall/test_server.py. All traffic stays on loopback."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing, redirect_stdout
from datetime import date, timedelta
from http.client import HTTPConnection
from io import StringIO
import json
from pathlib import Path
import sqlite3
import tempfile
import threading
import unittest
from unittest.mock import patch

if __package__:
    from . import server
else:
    import server


class TestWall(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.db = self.root / "storage" / "wall.sqlite3"
        self.game = self.root / server.GAMES[0]
        self.game.write_bytes(b"<html>PC beta</html>")
        (self.root / server.GAMES[1]).write_bytes(b"legacy")
        host = self.host = server.Server(root=self.root, db=self.db, port=0)
        self.port = host.server_port
        self.origin = f"http://127.0.0.1:{self.port}"
        thread = threading.Thread(target=host.serve_forever, kwargs={"poll_interval": .02})
        thread.start()
        self.addCleanup(host.server_close)
        self.addCleanup(thread.join)
        self.addCleanup(host.shutdown)

    def request(self, method="GET", path="/api/wall", payload=None, **headers):
        with closing(HTTPConnection("127.0.0.1", self.port, timeout=5)) as conn:
            if payload is not None and not isinstance(payload, bytes):
                payload = json.dumps(payload).encode("utf-8")
            conn.request(method, path, body=payload, headers=headers)
            res = conn.getresponse()
            self.assertIsNone(res.getheader("Access-Control-Allow-Origin"))
            raw = res.read()
            data = json.loads(raw) if raw and res.getheader("Content-Type").startswith("application/json") else raw
            return res.status, data

    def send(self, body):
        return self.request("POST", payload=body, Origin=self.origin, **{"Content-Type": "application/json"})

    def test_only_game_and_api_accessible(self):
        self.assertEqual(self.host.server_address[0], "127.0.0.1")
        self.assertFalse(self.host.verify_request(None, ("10.10.10.10", 1234)))
        self.assertEqual(self.request(path="/?desktop=1"), (200, self.game.read_bytes()))
        self.assertEqual(self.request("HEAD", "/"), (200, b""))
        self.game.unlink()
        self.assertEqual(server.game_file(self.root).read_bytes(), b"legacy")
        for path in ["/storage/wall.sqlite3", "/wall/server.py", "/../", "/api/wall/remove", "/%2e%2e/"]:
            self.assertEqual(self.request(path=path)[0], 404)
        self.assertEqual(self.request(), (200, {"messages": []}))

    def test_order_persistence_and_local_removal(self):
        for i in range(1, 4):
            status, data = self.send({"text": f"  校园 {i}  "})
            self.assertEqual(status, 201)
            message = data["message"]
            self.assertEqual(message["id"], str(i))
            self.assertGreater(message["created"], 10**12)
            self.assertEqual((message["text"], message["open"], message["nick"]),
                             (f"校园 {i}", "", "匿名校友"))
        self.assertEqual([m["id"] for m in self.request()[1]["messages"]], ["3", "2", "1"])
        self.assertEqual([m["id"] for m in self.request(path="/api/wall?before=2")[1]["messages"]], ["1"])
        self.assertEqual(len(server.Wall(self.db).read()), 3)
        with redirect_stdout(StringIO()):
            server.main(["--db", str(self.db), "--remove", "2"])
        self.assertEqual([m["id"] for m in self.request()[1]["messages"]], ["3", "1"])

    def test_locked_text_only_revealed_on_open_date(self):
        tomorrow = date.today() + timedelta(days=1)
        sealed = {"text": "等到明天", "nick": "小明", "open": tomorrow.isoformat()}
        status, sent = self.send(sealed)
        self.assertEqual(status, 201)
        self.assertEqual(sent["message"]["text"], "")
        self.assertEqual(self.request()[1]["messages"], [sent["message"]])
        listing = StringIO()
        with redirect_stdout(listing):
            server.main(["--db", str(self.db), "--list"])
        self.assertNotIn(sealed["text"], listing.getvalue())

        class NextDay(date):
            @classmethod
            def today(cls):
                return tomorrow

        with patch.object(server, "date", NextDay):
            self.assertEqual(self.request()[1]["messages"][0]["text"], sealed["text"])

    def test_bad_payloads(self):
        today = date(2080, 2, 29)
        for payload in ([], {}, {"text": "   "}, {"text": None}, {"text": 42}, {"text": "\ud800"},
                        {"text": "bad\0"}, {"text": "a" * 181}, {"nick": "a" * 17, "text": "ok"},
                        {"nick": "a\nb", "text": "ok"}, {"text": "ok", "id": "2"},
                        *({"text": "ok", "open": day} for day in
                          ["2080-02-29", "2079-02-28", "2100-03-01", "2081-02-29", "not-a-date"])):
            with self.subTest(payload=payload), self.assertRaises(ValueError):
                server.validate(payload, today)
        server.validate({"text": "a" * 180, "nick": "a" * 16, "open": "2100-02-28"}, today)
        for payload in [b"not-json", b"\xff", {"text": " "}, {"text": "ok", "open": None}]:
            self.assertEqual(self.send(payload)[0], 400)
        self.assertEqual(self.send(b"." * (server.MAX_BODY + 1))[0], 413)
        self.assertEqual(self.request("POST", Origin=self.origin, payload="plain")[0], 415)

    def test_origin_and_limits(self):
        for headers in [{"Origin": "null"}, {"Origin": "https://other.invalid"},
                        {"Host": "other.invalid"}, {"Sec-Fetch-Site": "same-site"}]:
            self.assertEqual(self.request(**headers)[0], 403)
        for headers in [{}, {"Origin": "null"}, {"Origin": self.origin + ".other.invalid"}]:
            self.assertEqual(self.request("POST", payload={"text": "x"}, **headers)[0], 403)
        self.assertEqual(self.request()[1]["messages"], [])
        with ThreadPoolExecutor(max_workers=4) as pool:
            results = list(pool.map(self.send, ({"text": str(i)} for i in range(7))))
        self.assertEqual(sorted(status for status, _ in results), [201] * 6 + [429])
        self.assertEqual(len(self.request()[1]["messages"]), 6)

    def test_unknown_schema_preserved(self):
        other = self.root / "newer.sqlite3"
        with closing(sqlite3.connect(other)) as db:
            db.execute("PRAGMA user_version=2")
        with self.assertRaises(ValueError):
            server.Wall(other)
        with closing(sqlite3.connect(other)) as db:
            self.assertEqual(db.execute("PRAGMA user_version").fetchone()[0], 2)


if __name__ == "__main__":
    unittest.main()
