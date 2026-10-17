"""Offline adversarial command, target identity and durable input contracts."""
import json
import hashlib
import sys
from unittest.mock import patch
import os
from pathlib import Path
import tempfile
import unittest
from tools.attach_contract import (attach_argv, attach_environment, blank_target,
                                   seed_binding, validate_binding, validate_cli_result, load_pinned_sibling)

RUN = "a" * 32
URL = "ws://127.0.0.1:12345/devtools/browser/abc-123"
PAGE = {"id": "TARGET-A", "type": "page", "url": "about:blank"}


class AttachContractTests(unittest.TestCase):
    def test_exact_non_navigation_command(self):
        self.assertEqual(attach_argv("/p/agent-browser", RUN, URL),
                         ["/p/agent-browser", "--session", "public-" + RUN,
                          "--cdp", URL, "--pin-tab", "--json", "tab", "list"])

    def test_reject_external_or_ambiguous_endpoint(self):
        for bad in ["ws://example.org:1/devtools/browser/a", "ws://localhost:1/devtools/browser/a",
                    "http://127.0.0.1:1/devtools/browser/a", URL + "?x=1", URL + "#a",
                    "ws://u@127.0.0.1:1/devtools/browser/a", "ws://127.0.0.1:99999/devtools/browser/a",
                    "ws://127.0.0.1:123/a", "ws://127.0.0.1/devtools/browser/a"]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                attach_argv("/p/bin", RUN, bad)

    def test_reject_shared_session_or_relative_binary(self):
        for binary, run in [("bin", RUN), ("/bin", "shared"), ("/bin", "../x")]:
            with self.assertRaises(ValueError):
                attach_argv(binary, run, URL)

    def test_private_socket_env_not_namespace(self):
        base = {"HOME": "/private/home", "AGENT_BROWSER_NAMESPACE": "shared"}
        env = attach_environment(base, "/run/user/1000/bq-" + RUN)
        self.assertNotIn("AGENT_BROWSER_NAMESPACE", env)
        self.assertEqual(env["HOME"], base["HOME"])
        self.assertIn("AGENT_BROWSER_NAMESPACE", base)

    def test_sole_blank_target_positive_and_negative(self):
        self.assertEqual(blank_target([PAGE]), "TARGET-A")
        for pages in [[], [PAGE, PAGE], [{**PAGE, "url": "https://site"}],
                      [{**PAGE, "type": "iframe"}], [{**PAGE, "id": ""}]]:
            with self.subTest(pages=pages), self.assertRaises(ValueError):
                blank_target(pages)

    def test_binding_identity_and_original_target(self):
        binding = {"targetId": "TARGET-A", "url": "about:blank", "pinned": True}
        self.assertEqual(validate_binding(binding, [PAGE], "TARGET-A"), "TARGET-A")
        for bad in [None, {}, {**binding, "pinned": False}, {**binding, "pinned": 1},
                    {**binding, "targetId": "OTHER"}, {**binding, "url": "https://stale"}]:
            with self.assertRaises(ValueError):
                validate_binding(bad, [PAGE], "TARGET-A")
        with self.assertRaises(ValueError):
            validate_binding(binding, [PAGE], "OTHER-ORIGINAL")

    def test_cli_success_must_prove_active_original_target(self):
        result = {"success": True, "data": {"tabs": [{**PAGE, "targetId": "TARGET-A", "active": True}]}}
        self.assertEqual(validate_cli_result(0, json.dumps(result), "TARGET-A"), result)
        for code, output in [(0, ""), (0, "{}"), (1, json.dumps(result)),
                             (0, json.dumps({"success": True, "data": {"tabs": []}})),
                             (0, json.dumps({"success": False, "data": result["data"]})),
                             (0, json.dumps(result).replace('TARGET-A', 'OTHER')),
                             (0, json.dumps(result).replace('"active": true', '"active": false'))]:
            with self.subTest(code=code, output=output), self.assertRaises(ValueError):
                validate_cli_result(code, output, "TARGET-A")

    def test_pinned_sibling_ignores_injected_shadow_module(self):
        with tempfile.TemporaryDirectory() as root, tempfile.TemporaryDirectory() as shadow:
            directory = Path(root).resolve()
            payload = b"VALUE = 'trusted'\n"
            (directory / 'support.py').write_bytes(payload)
            (Path(shadow) / 'support.py').write_text("raise AssertionError('shadow executed')")
            with patch.object(sys, 'path', [shadow, *sys.path]), patch.dict(sys.modules, {'support': object()}):
                module = load_pinned_sibling(str(directory / 'worker.py'), 'support', hashlib.sha256(payload).hexdigest())
            self.assertEqual(module.VALUE, 'trusted')
            self.assertEqual(module.__file__, str(directory / 'support.py'))
            self.assertEqual(module.__source_sha256__, hashlib.sha256(payload).hexdigest())

    def test_substituted_or_symlink_sibling_never_executes(self):
        with tempfile.TemporaryDirectory() as raw:
            directory = Path(raw).resolve()
            payload = b"raise AssertionError('substituted executed')\n"
            path = directory / 'support.py'
            path.write_bytes(payload)
            with self.assertRaises(ValueError):
                load_pinned_sibling(str(directory / 'worker.py'), 'support', '0' * 64)
            target = directory / 'other.py'
            target.write_bytes(b"VALUE = 1\n")
            path.unlink();path.symlink_to(target)
            with self.assertRaises(ValueError):
                load_pinned_sibling(str(directory / 'worker.py'), 'support', hashlib.sha256(target.read_bytes()).hexdigest())

    def test_seed_durable_private_no_overwrite(self):
        # Resolve macOS /var -> /private/var; symlink ancestors are forbidden.
        with tempfile.TemporaryDirectory() as root:
            directory = Path(root).resolve()
            path = seed_binding(directory, "public-" + RUN, [PAGE])
            self.assertEqual(path.stat().st_mode & 0o777, 0o600)
            self.assertEqual(json.loads(path.read_text()),
                             {"targetId": "TARGET-A", "url": "about:blank", "pinned": True})
            with self.assertRaises(FileExistsError):
                seed_binding(directory, "public-" + RUN, [PAGE])
            self.assertFalse(list(directory.glob(".binding-*")))

    def test_reject_public_socket_or_symlink(self):
        with tempfile.TemporaryDirectory() as root:
            directory = Path(root).resolve()
            directory.chmod(0o755)
            with self.assertRaises(ValueError):
                seed_binding(directory, "public-" + RUN, [PAGE])
            directory.chmod(0o700)
            (directory / "link").symlink_to(directory)
            with self.assertRaises(ValueError):
                seed_binding(directory / "link", "public-" + RUN, [PAGE])


if __name__ == "__main__":
    unittest.main()
