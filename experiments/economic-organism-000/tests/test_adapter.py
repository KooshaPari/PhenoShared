import hashlib
import http.server
import threading
import time
import unittest
from unittest.mock import patch

from economic_organism.adapters import observe
from economic_organism.ledger import LedgerError


class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/redirect':
            self.send_response(302)
            self.send_header('Location', 'http://169.254.169.254/latest/meta-data/')
            self.end_headers()
            return
        self.send_response(200)
        self.end_headers()
        try:
            self.wfile.write(b'hello')
            self.wfile.flush()
            if self.path == '/slow':
                time.sleep(0.5)
                self.wfile.write(b'late')
        except OSError:
            pass

    def log_message(self, *args):
        pass


class AdapterTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = f'http://127.0.0.1:{cls.server.server_port}'

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def test_local_requires_explicit_fixture_opt_in(self):
        with self.assertRaises(LedgerError):
            observe(self.url)
        result = observe(self.url, test_local=True)
        self.assertEqual(result['sha256'], hashlib.sha256(b'hello').hexdigest())
        self.assertTrue(result['test_only'])
        self.assertEqual(result['class'], 'unverified')

    def test_private_metadata_credentials_and_redirect_are_denied(self):
        for url in ('http://10.0.0.1', 'http://169.254.169.254',
                    'http://[::1]', 'http://user:password@example.com'):
            with self.subTest(url=url), self.assertRaises(LedgerError):
                observe(url)
        with self.assertRaises(LedgerError):
            observe(self.url + '/redirect', test_local=True)

    def test_dns_resolution_cannot_hide_private_address(self):
        addresses = [(2, 1, 6, '', ('192.168.1.2', 80))]
        with patch('economic_organism.adapters.socket.getaddrinfo', return_value=addresses):
            with self.assertRaises(LedgerError):
                observe('http://public-name.example')

    def test_byte_limit_labels_prefix(self):
        result = observe(self.url, max_bytes=3, test_local=True)
        self.assertTrue(result['truncated'])
        self.assertEqual(result['bytes_observed'], 3)
        self.assertEqual(result['sha256'], hashlib.sha256(b'hel').hexdigest())
        self.assertEqual(result['hash_scope'], 'observed_bytes')

    def test_total_deadline_preserves_partial_observation(self):
        start = time.monotonic()
        result = observe(self.url + '/slow', timeout=0.1, test_local=True)
        self.assertLess(time.monotonic() - start, 0.4)
        self.assertTrue(result['truncated'])
        self.assertIsNotNone(result['partial_error'])
        self.assertEqual(result['bytes_observed'], 5)


if __name__ == '__main__':
    unittest.main()
