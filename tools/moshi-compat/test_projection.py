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

    def test_unknown_harness_fails(self):
        with self.assertRaises(ValueError):
            project('Codex')


if __name__ == '__main__':
    unittest.main()
