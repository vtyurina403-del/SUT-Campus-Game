"""Optional, local-only PC wall for 又见沈工大. Python 3.10+, no dependencies."""
import argparse
from collections import deque
from contextlib import closing
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from ipaddress import IPv4Address, IPv4Network
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import threading
import time
import unicodedata


ROOT = Path(__file__).resolve().parents[1]
DB = Path(os.getenv("LOCALAPPDATA") or Path.home() / ".local/share") / "CampusBurst" / "wall.sqlite3"
GAMES = ("又见沈工大.html", "爆米猫·校园大爆破.html")
LAN = tuple(map(IPv4Network, ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16", "169.254.0.0/16")))
PAGE = 200
MAX_BODY = 8192


def game_file(root):
    for name in GAMES:
        path = root / name
        if path.is_file():
            return path
    raise FileNotFoundError("请把 wall 文件夹放在游戏 HTML 旁边。")


def validate(payload, today):
    if not isinstance(payload, dict) or payload.keys() - {"text", "nick", "open"}:
        raise ValueError("请只提交昵称、留言和公开日期。")
    text, nick, opens = (payload.get(key, "") for key in ("text", "nick", "open"))
    if not all(isinstance(value, str) for value in (text, nick, opens)):
        raise ValueError("留言各项应为文字。")
    text = text.replace("\r\n", "\n").strip()
    nick = nick.strip() or "匿名校友"
    if not 1 <= len(text) <= 180 or len(nick) > 16:
        raise ValueError("昵称最长 16 字，留言需为 1 至 180 字。")
    # Keep emoji joiners and line breaks in the body, but not invisible
    # control codes, unpaired surrogates or direction overrides.
    for c in nick + text.replace("\n", ""):
        if c != "\u200d" and unicodedata.category(c) in {"Cc", "Cf", "Cs", "Zl", "Zp"}:
            raise ValueError("含有无法显示的控制字符。")
    if opens:
        try:
            day = date.fromisoformat(opens)
        except ValueError:
            raise ValueError("公开日期格式应为 YYYY-MM-DD。") from None
        try:
            end = today.replace(year=today.year + 20)
        except ValueError:  # Feb 29 crossing a non-leap century
            end = today.replace(year=today.year + 20, day=28)
        if day.isoformat() != opens or not today < day <= end:
            raise ValueError(f"公开日期须晚于 {today}，且不迟于 {end}。")
    return nick, text, opens


class Wall:
    def __init__(self, path):
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(path)) as db, db:
            version = db.execute("PRAGMA user_version").fetchone()[0]
            if version not in (0, 1):
                raise ValueError("留言库版本不匹配，未改动文件。")
            db.execute("""CREATE TABLE IF NOT EXISTS messages(
                          id INTEGER PRIMARY KEY AUTOINCREMENT,
                          nick TEXT NOT NULL, text TEXT NOT NULL,
                          created INTEGER NOT NULL, opens TEXT NOT NULL)""")
            db.execute("PRAGMA user_version=1")

    def add(self, payload):
        today = date.today()
        nick, text, opens = validate(payload, today)
        with closing(sqlite3.connect(self.path)) as db, db:
            created = time.time_ns() // 1_000_000
            cur = db.execute("INSERT INTO messages(nick,text,created,opens) VALUES(?,?,?,?)",
                             (nick, text, created, opens))
            return dict(id=str(cur.lastrowid), nick=nick, text="" if opens else text,
                        created=created, open=opens)

    def read(self, before=2**63-1):
        with closing(sqlite3.connect(self.path)) as db:
            db.row_factory = sqlite3.Row
            rows = db.execute("""SELECT CAST(id AS TEXT) AS id, nick,
                                 CASE WHEN opens > ? THEN '' ELSE text END AS text,
                                 created, opens AS open
                                 FROM messages WHERE messages.id < ?
                                 ORDER BY messages.id DESC LIMIT ?""",
                              (date.today().isoformat(), before, PAGE))
            return [dict(row) for row in rows]

    def remove(self, message_id):
        with closing(sqlite3.connect(self.path)) as db, db:
            return db.execute("DELETE FROM messages WHERE id=?", (message_id,)).rowcount


class Server(ThreadingHTTPServer):
    def __init__(self, *, root=ROOT, db=DB, lan=False, port=8765):
        self.game = game_file(root)
        self.wall = Wall(db)
        self.lan = lan
        self.limits = {}
        self.lock = threading.Lock()
        self.workers = threading.BoundedSemaphore(24)
        super().__init__(("0.0.0.0" if lan else "127.0.0.1", port), Handler)

    def verify_request(self, request, client_address):
        peer = IPv4Address(client_address[0])
        return peer.is_loopback or self.lan and any(peer in subnet for subnet in LAN)

    def process_request(self, request, client_address):
        if not self.workers.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except Exception:
            self.workers.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.workers.release()

    def allow(self, ip, action):
        with self.lock:
            cutoff = time.monotonic() - 60
            if len(self.limits) >= 2048:
                self.limits = {k: v for k, v in self.limits.items() if v[-1] > cutoff}
                if len(self.limits) >= 2048 and (ip, action) not in self.limits:
                    return False
            times = self.limits.setdefault((ip, action), deque())
            while times and times[0] <= cutoff:
                times.popleft()
            if len(times) >= {"post": 6, "read": 240, "game": 12}[action]:
                return False
            times.append(time.monotonic())
            return True


class Handler(BaseHTTPRequestHandler):
    timeout = 12
    server_version = "CampusWall"
    sys_version = ""

    def log_message(self, *args):
        pass  # Do not log IPs, messages or query strings to disk.

    def headers_for(self, code, mime, length):
        self.send_response(code)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(length))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        if code == 429:
            self.send_header("Retry-After", "60")
        self.end_headers()

    def reply(self, code, **payload):
        body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        self.headers_for(code, "application/json", len(body))
        if self.command != "HEAD":
            self.wfile.write(body)

    def same_origin(self, write):
        # Check the actual local interface, not a caller-supplied hostname
        # or forwarded headers. Browsers omit Origin on same-origin GET.
        address, port = self.connection.getsockname()
        names = [address]
        if IPv4Address(address).is_loopback:
            names.append("localhost")
        suffix = f":{port}" if port != 80 else ""
        hosts = self.headers.get_all("Host", [])
        if len(hosts) != 1 or hosts[0].lower() not in {x + suffix for x in names}:
            return False
        if self.headers.get("Sec-Fetch-Site", "none") not in ("same-origin", "none"):
            return False
        origins = self.headers.get_all("Origin", [])
        return (not origins and not write) or origins == ["http://" + hosts[0].lower()]

    def serve_game(self):
        with self.server.game.open("rb") as game:
            self.headers_for(200, "text/html", os.fstat(game.fileno()).st_size)
            if self.command != "HEAD":
                shutil.copyfileobj(game, self.wfile, 128 * 1024)

    def publish(self):
        if len(self.headers.get_all("Content-Type", [])) != 1 or self.headers.get_content_type() != "application/json":
            return self.reply(415, error="请使用 JSON 提交。")
        lengths = self.headers.get_all("Content-Length", [])
        if len(lengths) != 1 or not re.fullmatch(r"[0-9]{1,9}", lengths[0]) or "Transfer-Encoding" in self.headers:
            return self.reply(400, error="请求长度有误。")
        length = int(lengths[0])
        if length > MAX_BODY:
            return self.reply(413, error="提交内容过长。")
        body = self.rfile.read(length)
        if len(body) != length:
            return self.reply(400, error="留言传输不完整。")
        try:
            payload = json.loads(body.decode("utf-8"))
        except (ValueError, RecursionError):
            return self.reply(400, error="无法解析留言。")
        try:
            message = self.server.wall.add(payload)
        except ValueError as exc:
            return self.reply(400, error=str(exc))
        self.reply(201, message=message)

    def dispatch(self):
        write = self.command == "POST"
        if not self.same_origin(write):
            return self.reply(403, error="请从这台主机的游戏页面打开留言墙。")
        path, _, query = self.path.partition("?")
        if path == "/" and not write:
            action = "game"
        elif path == "/api/wall":
            action = "post" if write else "read"
        else:
            return self.reply(404, error="找不到页面。")
        if not self.server.allow(self.client_address[0], action):
            return self.reply(429, error="操作太频繁，请稍后再试。")
        if action == "game":
            return self.serve_game()
        if write:
            return self.publish()
        before = 2**63-1
        if query.startswith("before="):
            if not re.fullmatch(r"before=[1-9][0-9]{0,17}", query):
                return self.reply(400, error="页码有误。")
            before = int(query[7:])
        self.reply(200, messages=self.server.wall.read(before))

    def do_GET(self):
        try:
            self.dispatch()
        except (ConnectionError, TimeoutError):
            pass
        except sqlite3.Error:
            self.reply(503, error="暂时无法访问留言库，请稍后再试。")
        except FileNotFoundError:
            self.reply(503, error="请检查游戏文件是否还在原位。")

    do_HEAD = do_POST = do_GET


def main(argv=None):
    parser = argparse.ArgumentParser(description="又见沈工大 · 本地留言墙")
    parser.add_argument("--db", type=Path, default=DB, help="指定 SQLite 留言库")
    parser.add_argument("--port", type=int, default=8765, help="HTTP 端口")
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--lan", action="store_true", help="允许同一局域网的玩家访问")
    modes.add_argument("--list", action="store_true", help="列出最新留言")
    modes.add_argument("--remove", type=int, metavar="ID", help="按编号删除一条留言")
    args = parser.parse_args(argv)
    if not 1 <= args.port <= 65535:
        parser.error("端口应为 1 至 65535")
    if args.remove is not None or args.list:
        if not args.db.is_file():
            parser.error("尚未创建留言库")
        wall = Wall(args.db)
        if args.list:
            for message in wall.read():
                print(message["id"], message["nick"], json.dumps(message["text"], ensure_ascii=False)
                      if message["text"] else f'待公开 {message["open"]}')
        else:
            if not 1 <= args.remove < 2**63 or not wall.remove(args.remove):
                parser.error("未找到该编号")
            print(f"已删除留言 {args.remove}")
        return
    with Server(db=args.db, port=args.port, lan=args.lan) as server:
        print(f"本机游戏 http://127.0.0.1:{args.port}/", flush=True)
        if args.lan:
            print(f"已开启共享，请让同一局域网的玩家访问 http://主机的局域网IPv4:{args.port}/")
        print(f"留言库 {args.db}\n按 Ctrl+C 停止服务。", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    try:
        main()
    except (sqlite3.Error, ValueError, OSError) as exc:
        raise SystemExit(f"留言墙启动失败 {exc}") from None
