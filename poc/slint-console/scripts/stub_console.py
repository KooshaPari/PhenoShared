#!/usr/bin/env python3
"""Minimal stand-in for `ocgo console`, used only to smoke-test the desktop POC headlessly.

Serves /api/status and /api/keys from the crate's testdata, and requires the bearer token so the
401 path is exercised too. Not part of the product; not imported by it.
"""
import json
import os
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOKEN = os.environ.get("STUB_TOKEN", "stub-token")


def body(name):
    with open(os.path.join(HERE, "testdata", name), "rb") as fh:
        return fh.read()


class Handler(BaseHTTPRequestHandler):
    routes = {"/api/status": "status.json", "/api/keys": "keys.json"}

    def do_GET(self):  # noqa: N802 - BaseHTTPRequestHandler contract
        if self.path not in self.routes:
            self.send_error(404)
            return
        if self.headers.get("Authorization") != "Bearer " + TOKEN:
            payload = json.dumps({"error": "unauthorised"}).encode()
            self.send_response(401)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
            return
        payload = body(self.routes[self.path])
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, *_args):
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8811
    HTTPServer(("127.0.0.1", port), Handler).serve_forever()
