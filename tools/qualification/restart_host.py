"""Isolated loopback WebSocket host/task fixture; stdlib only."""
import base64
import hashlib
import json
from pathlib import Path
import socketserver
import struct
import sys
import threading
import time
import uuid

root = Path(sys.argv[1])
root.mkdir(mode=0o700, parents=True, exist_ok=True)
lock = threading.Condition()
events = []
prompts = 0
connection = str(uuid.uuid4())


def task():
    for sequence in (1, 2):
        time.sleep(0.3 if sequence == 1 else 1)
        event = {'jsonrpc': '2.0', 'method': 'session/update', 'params': {
            'sessionId': 'synthetic-restart', 'sequence': sequence,
            'update': {'sessionUpdate': 'agent_message_chunk',
                       'content': {'type': 'text', 'text': f'event-{sequence}'}}}}
        with lock:
            events.append(event)
            (root / 'host.json').write_text(json.dumps({'prompts': prompts, 'sessions': 1,
                'connectionId': connection, 'events': events}))
            lock.notify_all()


def exact(stream, size):
    data = b''
    while len(data) < size:
        chunk = stream.read(size - len(data))
        if not chunk:
            raise EOFError()
        data += chunk
    return data


class Handler(socketserver.StreamRequestHandler):
    def handle(self):
        global prompts
        from urllib.parse import urlparse, parse_qs
        path = self.rfile.readline().decode().split()[1]
        url = urlparse(path)
        if url.path != '/' + connection:
            return
        headers = {}
        while True:
            line = self.rfile.readline().decode().strip()
            if not line:
                break
            key, value = line.split(':', 1)
            headers[key.lower()] = value.strip()
        accept = base64.b64encode(hashlib.sha1((headers['sec-websocket-key'] +
                    '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').encode()).digest()).decode()
        self.wfile.write(('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\n'
            f'Connection: Upgrade\r\nSec-WebSocket-Accept: {accept}\r\n\r\n').encode())
        self.wfile.flush()
        after = int(parse_qs(url.query).get('after', ['0'])[0])
        with lock:
            with (root / 'connections.jsonl').open('a') as output:
                output.write(json.dumps({'connectionId': connection, 'after': after}) + '\n')
        # Initial client sends one prompt. Resumed client only receives replay.
        if not (root / 'host.json').exists():
            first, second = exact(self.rfile, 2)
            length = second & 127
            if length == 126:
                length = struct.unpack('!H', exact(self.rfile, 2))[0]
            if length > 65535 or not second & 128:
                return
            mask = exact(self.rfile, 4)
            raw = exact(self.rfile, length)
            message = json.loads(bytes(byte ^ mask[i % 4] for i, byte in enumerate(raw)))
            if message.get('method') != 'session/prompt':
                return
            with lock:
                prompts += 1
            # Prompt completion is a third frame, after both events.
            threading.Thread(target=task, daemon=True).start()
        def observe_requests():
            global prompts
            try:
                while True:
                    opcode, flags = exact(self.rfile, 2)
                    length = flags & 127
                    if length == 126:
                        length = struct.unpack('!H', exact(self.rfile, 2))[0]
                    if length > 65535 or not flags & 128:
                        return
                    mask = exact(self.rfile, 4)
                    raw = exact(self.rfile, length)
                    if opcode & 15 == 8:
                        return
                    if opcode & 15 != 1:
                        continue
                    value = json.loads(bytes(b ^ mask[i % 4] for i, b in enumerate(raw)))
                    with lock:
                        with (root / 'unexpected-requests.jsonl').open('a') as output:
                            output.write(json.dumps(value) + '\n')
                        if value.get('method') == 'session/prompt':
                            prompts += 1
            except (EOFError, OSError, ValueError):
                pass
        threading.Thread(target=observe_requests, daemon=True).start()
        self.connection.settimeout(10)
        try:
            for index in range(after, 2):
                with lock:
                    if not lock.wait_for(lambda: len(events) > index, timeout=10):
                        return
                    data = json.dumps(events[index]).encode()
                header = bytes([0x81, 126]) + struct.pack('!H', len(data))
                self.wfile.write(header + data)
                self.wfile.flush()
            time.sleep(3)
        except (BrokenPipeError, ConnectionResetError):
            pass


class Server(socketserver.ThreadingTCPServer):
    daemon_threads = True


with Server(('127.0.0.1', 0), Handler) as server:
    (root / 'manifest.json').write_text(json.dumps({'endpoint':
        f'ws://127.0.0.1:{server.server_address[1]}/{connection}', 'connectionId': connection}))
    server.serve_forever()
