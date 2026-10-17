"""Bounded loopback ACP catalog fixture for native refresh lifecycle tests."""
import base64
import hashlib
import json
from pathlib import Path
import socketserver
import struct
import sys
import threading

root = Path(sys.argv[1])
lock = threading.Lock()
state = {"opens": 0, "closes": 0, "initializes": 0, "lists": 0, "attachments": 0, "prompts": 0}


def exact(stream, size):
    data = b""
    while len(data) < size:
        chunk = stream.read(size - len(data))
        if not chunk:
            raise EOFError()
        data += chunk
    return data


class Handler(socketserver.StreamRequestHandler):
    def handle(self):
        path = self.rfile.readline().decode().split()[1]
        headers = {}
        while line := self.rfile.readline().decode().strip():
            key, value = line.split(":", 1)
            headers[key.lower()] = value.strip()
        accept = base64.b64encode(hashlib.sha1((headers["sec-websocket-key"] +
            "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").encode()).digest()).decode()
        self.wfile.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\n"
            f"Connection: Upgrade\r\nSec-WebSocket-Accept: {accept}\r\n\r\n").encode())
        self.wfile.flush()
        if path.startswith("/agent"):
            with lock:
                state["attachments"] += 1
        pending_prompt = None
        try:
            while True:
                opcode, flags = exact(self.rfile, 2)
                length = flags & 127
                if length == 126:
                    length = struct.unpack("!H", exact(self.rfile, 2))[0]
                elif length == 127:
                    length = struct.unpack("!Q", exact(self.rfile, 8))[0]
                if length > 65535 or not flags & 128 or opcode & 15 == 8:
                    return
                mask = exact(self.rfile, 4)
                raw = exact(self.rfile, length)
                if opcode & 15 != 1:
                    continue
                message = json.loads(bytes(b ^ mask[i % 4] for i, b in enumerate(raw)))
                method = message.get("method")
                with lock:
                    result = {}
                    failure = None
                    if method == "acp/open":
                        state["opens"] += 1
                        result = {"connectionId": message["params"]["connectionId"], "endpoint": "/agent"}
                    elif method == "acp/close":
                        state["closes"] += 1
                    elif method == "initialize":
                        state["initializes"] += 1
                        result = {"agentCapabilities": {"loadSession": True,
                            "sessionCapabilities": {"list": True}}}
                    elif method == "session/prompt":
                        state["prompts"] += 1
                        pending_prompt = message["id"]
                        continue
                    elif method == "session/list":
                        state["lists"] += 1
                        if state["lists"] == 3:
                            failure = {"code": -32000, "message": "catalog unavailable"}
                        else:
                            result = {"sessions": [{"sessionId": "active", "cwd": "/workspace"}]}
                    elif method == "fixture/state":
                        result = dict(state)
                    elif method == "fixture/shutdown":
                        threading.Thread(target=self.server.shutdown, daemon=True).start()
                    reply = {"jsonrpc": "2.0", "id": message["id"]}
                    reply["error" if failure else "result"] = failure or result
                replies = [reply]
                if method == "fixture/complete" and pending_prompt:
                    replies.append({"jsonrpc": "2.0", "id": pending_prompt,
                                    "result": {"stopReason": "end_turn"}})
                    pending_prompt = None
                for response in replies:
                    data = json.dumps(response).encode()
                    header = (bytes([0x81, len(data)]) if len(data) < 126 else
                              bytes([0x81, 126]) + struct.pack("!H", len(data)))
                    self.wfile.write(header + data)
                    self.wfile.flush()
        except (EOFError, OSError, ValueError):
            pass


class Server(socketserver.ThreadingTCPServer):
    daemon_threads = True


with Server(("127.0.0.1", 0), Handler) as server:
    (root / "endpoint").write_text(f"ws://127.0.0.1:{server.server_address[1]}/control/v1")
    server.serve_forever()
