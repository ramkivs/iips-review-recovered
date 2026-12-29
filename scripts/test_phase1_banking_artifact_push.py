import importlib.util
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('phase1_push', Path(__file__).with_name('phase1_banking_artifact_push.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


def cmd(*args):
    return subprocess.check_output(args, stderr=subprocess.STDOUT).decode().strip()


class ArtifactPushTest(unittest.TestCase):
    def make_source(self, root):
        for rel in m.expected_paths():
            path = root / rel
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(b'%PDF-1.4\nmock\n' if path.suffix == '.pdf' else
                             b'{"test":true}\r\n' if path.suffix == '.json' else b'header\r\nvalue\r\n')

    def test_inventory_and_missing(self):
        self.assertEqual(len(m.expected_paths()), 67)
        self.assertEqual(len(set(m.expected_paths())), 67)
        with tempfile.TemporaryDirectory() as d:
            source = Path(d)
            self.make_source(source)
            rows, errors = m.inspect(source)
            self.assertEqual((len(rows), errors), (67, []))
            (source / m.expected_paths()[0]).unlink()
            self.assertTrue(m.inspect(source)[1])

    def test_bad_json_pdf_and_size(self):
        with tempfile.TemporaryDirectory() as d:
            source = Path(d)
            self.make_source(source)
            pdf = source / m.expected_paths()[0]
            pdf.write_bytes(b'not pdf')
            js = next(source / x for x in m.expected_paths() if x.endswith('.json'))
            js.write_bytes(b'not json')
            self.assertEqual(len(m.inspect(source)[1]), 2)
            with patch.object(m, 'MAX_TOTAL', 1):
                self.assertTrue(any('bundle limit' in x for x in m.inspect(source)[1]))

    def test_isolated_push_and_exact_bytes(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d); source = root / 'source'; source.mkdir(); self.make_source(source)
            bare = root / 'remote.git'; init = root / 'initial'
            cmd('git', 'init', '--bare', str(bare))
            cmd('git', 'init', '-b', m.BRANCH, str(init))
            cmd('git', '-C', str(init), 'config', 'user.name', 'Test')
            cmd('git', '-C', str(init), 'config', 'user.email', 'test@example.invalid')
            (init / 'README').write_text('baseline\n')
            cmd('git', '-C', str(init), 'add', 'README')
            cmd('git', '-C', str(init), 'commit', '-m', 'baseline')
            cmd('git', '-C', str(init), 'remote', 'add', 'origin', str(bare))
            cmd('git', '-C', str(init), 'push', 'origin', m.BRANCH)
            rows, errors = m.inspect(source); self.assertFalse(errors)
            env = {'GIT_CONFIG_COUNT': '3', 'GIT_CONFIG_KEY_0': 'user.name', 'GIT_CONFIG_VALUE_0': 'Test',
                   'GIT_CONFIG_KEY_1': 'user.email', 'GIT_CONFIG_VALUE_1': 'test@example.invalid',
                   'GIT_CONFIG_KEY_2': 'core.autocrlf', 'GIT_CONFIG_VALUE_2': 'true'}
            with patch.dict(os.environ, env):
                m.push_artifacts(source, rows, remote=str(bare))
            rel = next(x for x in m.expected_paths() if x.endswith('.csv'))
            data = subprocess.check_output(['git', '--git-dir', str(bare), 'show', f'{m.BRANCH}:{(m.DEST / rel).as_posix()}'])
            self.assertEqual(data, (source / rel).read_bytes())
            self.assertEqual(cmd('git', '-C', str(init), 'status', '--porcelain'), '')


if __name__ == '__main__':
    unittest.main()
