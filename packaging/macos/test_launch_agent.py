import json
import os
import plistlib
import stat
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import launch_agent


class FakeLaunchctl:
    def __init__(self, loaded=False, bootstrap_result=0):
        self.loaded = loaded
        self.bootstrap_result = bootstrap_result
        self.calls = []

    def __call__(self, arguments):
        arguments = list(arguments)
        self.calls.append(arguments)
        if arguments[0] == "print":
            if self.loaded:
                return subprocess.CompletedProcess(arguments, 0, "", "")
            return subprocess.CompletedProcess(
                arguments, 113, "", "Could not find specified service"
            )
        if arguments[0] == "bootstrap":
            if self.bootstrap_result == 0:
                self.loaded = True
            return subprocess.CompletedProcess(arguments, self.bootstrap_result, "", "")
        if arguments[0] == "bootout":
            self.loaded = False
            return subprocess.CompletedProcess(arguments, 0, "", "")
        raise AssertionError("unexpected launchctl command: {}".format(arguments))


class LaunchAgentPackageTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="hdesk-launchd-test-")
        self.home = Path(self.temporary.name) / "user home"
        self.home.mkdir(mode=0o700)
        self.state = self.home / "host-state"
        self.state.mkdir(mode=0o700)
        self.config = self.state / "host config.json"
        self.socket = self.state / "bridge.sock"
        self.tls_key = self.state / "tls key.pem"
        self.tls_key.write_bytes(b"synthetic TLS key data")
        os.chmod(self.tls_key, 0o600)
        self.apns_key = self.state / "apns key.p8"
        self.apns_key.write_bytes(b"synthetic APNs key data")
        os.chmod(self.apns_key, 0o600)
        self.pairing_token = self.state / "pairing token.txt"
        self.pairing_token.write_bytes(b"synthetic pairing token data")
        os.chmod(self.pairing_token, 0o600)
        self.config.write_text(
            json.dumps(
                {
                    "hostId": "test",
                    "socket": str(self.socket),
                    "tls": {"privateKey": str(self.tls_key)},
                    "apns": {"privateKey": str(self.apns_key)},
                }
            ),
            encoding="utf-8",
        )
        os.chmod(self.config, 0o600)
        self.registry = self.config.with_suffix(".devices.json")
        self.registry.write_bytes(b"pairing registry bytes stay intact")
        os.chmod(self.registry, 0o600)
        self.connections = self.socket.with_suffix(".connections")
        self.connections.mkdir(mode=0o700)
        self.history = self.connections / "history.json"
        self.history.write_bytes(b"connection history bytes stay intact")
        os.chmod(self.history, 0o600)
        self.binary = self.state / "source bridge"
        self.binary.write_bytes(b"synthetic bridge executable")
        os.chmod(self.binary, 0o700)
        self.original_state = {
            path: (path.read_bytes(), stat.S_IMODE(path.stat().st_mode))
            for path in (
                self.config,
                self.registry,
                self.history,
                self.tls_key,
                self.apns_key,
                self.pairing_token,
            )
        }

    def tearDown(self):
        self.temporary.cleanup()

    def test_install_and_uninstall_preserve_host_state_and_use_private_modes(self):
        runner = FakeLaunchctl()
        with patch.dict(os.environ, {"HDESK_ACCESS_AUD": "public-test-audience"}):
            paths = launch_agent.install_package(self.binary, self.config, self.home, runner)

        self.assertTrue(runner.loaded)
        self.assertEqual(runner.calls[0][:2], ["print", launch_agent._service_target()])
        self.assertEqual(runner.calls[-1][0], "bootstrap")
        self.assertEqual(stat.S_IMODE(paths["binary"].stat().st_mode), 0o700)
        self.assertEqual(stat.S_IMODE(paths["plist"].stat().st_mode), 0o600)
        self.assertEqual(stat.S_IMODE(paths["install_dir"].stat().st_mode), 0o700)
        with paths["plist"].open("rb") as source:
            plist = plistlib.load(source)
        self.assertEqual(
            plist["ProgramArguments"],
            [str(paths["binary"]), "serve", str(self.config.resolve())],
        )
        self.assertEqual(
            plist["EnvironmentVariables"], {"HDESK_ACCESS_AUD": "public-test-audience"}
        )

        paths["stdout"].write_bytes(b"retain logs after uninstall")
        os.chmod(paths["stdout"], 0o600)
        self.assertTrue(launch_agent.uninstall_package(self.home, runner))
        self.assertFalse(runner.loaded)
        self.assertFalse(paths["binary"].exists())
        self.assertFalse(paths["plist"].exists())
        self.assertEqual(paths["stdout"].read_bytes(), b"retain logs after uninstall")
        for path, original in self.original_state.items():
            self.assertEqual((path.read_bytes(), stat.S_IMODE(path.stat().st_mode)), original)

    def test_bootstrap_failure_retains_files_without_touching_host_state(self):
        runner = FakeLaunchctl(bootstrap_result=5)
        with self.assertRaisesRegex(launch_agent.PackageError, "bootstrap failed"):
            launch_agent.install_package(self.binary, self.config, self.home, runner)
        paths = launch_agent._layout(self.home)
        self.assertTrue(paths["binary"].is_file())
        self.assertTrue(paths["plist"].is_file())
        self.assertEqual(self.config.read_bytes(), self.original_state[self.config][0])
        self.assertEqual(self.registry.read_bytes(), self.original_state[self.registry][0])

    def test_unknown_launchctl_state_blocks_uninstall_and_preserves_files(self):
        runner = FakeLaunchctl()
        paths = launch_agent.install_package(self.binary, self.config, self.home, runner)

        def unknown_state(arguments):
            return subprocess.CompletedProcess(arguments, 1, "", "Operation not permitted")

        with self.assertRaisesRegex(launch_agent.PackageError, "determine whether"):
            launch_agent.uninstall_package(self.home, unknown_state)
        self.assertTrue(paths["binary"].exists())
        self.assertTrue(paths["plist"].exists())

    def test_preexisting_package_path_is_never_overwritten(self):
        paths = launch_agent._layout(self.home)
        paths["install_dir"].mkdir(parents=True, mode=0o700)
        os.chmod(paths["install_dir"], 0o700)
        paths["binary"].write_bytes(b"operator-owned binary")
        os.chmod(paths["binary"], 0o700)
        runner = FakeLaunchctl()
        with self.assertRaisesRegex(launch_agent.PackageError, "already exists"):
            launch_agent.install_package(self.binary, self.config, self.home, runner)
        self.assertEqual(paths["binary"].read_bytes(), b"operator-owned binary")
        self.assertFalse(any(call[0] == "bootstrap" for call in runner.calls))

    def test_uninstall_rejects_symlinked_install_directory_before_launchctl(self):
        runner = FakeLaunchctl()
        paths = launch_agent.install_package(self.binary, self.config, self.home, runner)
        outside_dir = self.home / "outside install target"
        outside_dir.mkdir(mode=0o700)
        outside_binary = outside_dir / launch_agent.BINARY_NAME
        paths["binary"].rename(outside_binary)
        paths["install_dir"].rmdir()
        paths["install_dir"].symlink_to(outside_dir, target_is_directory=True)
        runner.calls.clear()

        with self.assertRaisesRegex(launch_agent.PackageError, "refusing symlink"):
            launch_agent.uninstall_package(self.home, runner)

        self.assertEqual(outside_binary.read_bytes(), b"synthetic bridge executable")
        self.assertTrue(paths["plist"].is_file())
        self.assertEqual(runner.calls, [])

    def test_uninstall_rejects_symlinked_launch_agents_before_launchctl(self):
        runner = FakeLaunchctl()
        paths = launch_agent.install_package(self.binary, self.config, self.home, runner)
        outside_dir = self.home / "outside LaunchAgents target"
        outside_dir.mkdir(mode=0o700)
        outside_plist = outside_dir / launch_agent.PLIST_NAME
        paths["plist"].rename(outside_plist)
        outside_contents = outside_plist.read_bytes()
        paths["agents_dir"].rmdir()
        paths["agents_dir"].symlink_to(outside_dir, target_is_directory=True)
        runner.calls.clear()

        with self.assertRaisesRegex(launch_agent.PackageError, "refusing symlink"):
            launch_agent.uninstall_package(self.home, runner)

        self.assertTrue(outside_plist.is_file())
        self.assertEqual(outside_plist.read_bytes(), outside_contents)
        self.assertTrue(paths["binary"].is_file())
        self.assertEqual(runner.calls, [])


if __name__ == "__main__":
    unittest.main()
