import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from project import project, write_fixture


class ProjectionTests(unittest.TestCase):
    def test_namespaces_and_visible_identity(self):
        jcode, rows = project('Jcode')
        forge, _ = project('Forge')
        self.assertNotEqual(jcode['sessionId'], forge['sessionId'])
        self.assertEqual(project('Jcode')[0]['sessionId'], jcode['sessionId'])
        self.assertIn(jcode['label'], rows[-1]['payload']['content'][0]['text'])
        self.assertFalse(jcode['actionsEnabled'])

    def test_writes_only_fresh_isolated_tree(self):
        with tempfile.TemporaryDirectory() as directory:
            manifest, path = write_fixture(Path(directory) / 'virtual')
            rows = [json.loads(line) for line in path.read_text().splitlines()]
            self.assertEqual(rows[0]['payload']['id'], manifest['sessionId'])
            with self.assertRaises(ValueError):
                write_fixture(Path(directory) / 'virtual')

    def test_real_codex_root_and_symlink_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            protected = Path(directory) / 'real-codex'
            protected.mkdir()
            alias = Path(directory) / 'alias'
            alias.symlink_to(protected, target_is_directory=True)
            with patch.dict(os.environ, {'CODEX_HOME': str(protected)}):
                for path in [protected / 'projection', alias / 'projection']:
                    with self.assertRaises(ValueError):
                        write_fixture(path)
            self.assertEqual(list(protected.iterdir()), [])

    def test_invalid_harness_creates_no_tree(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory) / 'invalid'
            with self.assertRaises(ValueError):
                write_fixture(root, 'Codex')
            self.assertFalse(root.exists())

    def test_protected_descendant_rejects_parent_fixture(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory) / 'fresh'
            with patch.dict(os.environ, {'CODEX_HOME': str(root / 'sessions')}):
                with self.assertRaises(ValueError):
                    write_fixture(root)
            self.assertFalse(root.exists())

    def test_case_aliases_fail_closed(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory) / 'ProtectedCodex'
            root.mkdir()
            with patch.dict(os.environ, {'CODEX_HOME': str(root)}):
                for alias in ['protectedcodex', 'PROTECTEDCODEX']:
                    with self.subTest(alias=alias), self.assertRaises(ValueError):
                        write_fixture(Path(directory) / alias / 'fixture')
            self.assertEqual(list(root.iterdir()), [])

    def test_actual_volume_case_alias_is_protected(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory) / 'ProtectedCodex'
            root.mkdir()
            alias = Path(directory) / 'protectedcodex'
            if not alias.exists():
                self.skipTest('Volume is case-sensitive; conservative alias test still runs')
            self.assertTrue(root.samefile(alias))
            with patch.dict(os.environ, {'CODEX_HOME': str(root)}):
                with self.assertRaises(ValueError):
                    write_fixture(alias / 'fixture')
            self.assertEqual(list(root.iterdir()), [])

    def test_case_alias_protected_descendant_rejects_parent(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory) / 'Fresh'
            with patch.dict(os.environ, {'CODEX_HOME': str(Path(directory) / 'fresh' / 'sessions')}):
                with self.assertRaises(ValueError):
                    write_fixture(root)
            self.assertFalse(root.exists())

    def test_sibling_prefix_remains_distinct(self):
        with tempfile.TemporaryDirectory() as directory:
            with patch.dict(os.environ, {'CODEX_HOME': str(Path(directory) / 'codex')}):
                _, rollout = write_fixture(Path(directory) / 'codex-fixture')
                self.assertTrue(rollout.exists())

    def test_unknown_harness_fails(self):
        with self.assertRaises(ValueError):
            project('Codex')


if __name__ == '__main__':
    unittest.main()
