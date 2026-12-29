import importlib.util
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('release_push', Path(__file__).with_name('phase1_banking_release_push.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


def command(*args):
    return subprocess.check_output(args, stderr=subprocess.STDOUT).decode().strip()


class ReleaseTest(unittest.TestCase):
    def make_source(self, root):
        for rel in m.expected_paths():
            p = root / rel; p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(b'%PDF-1.4\nmock' if p.suffix == '.pdf' else b'{"a":1}\r\n' if p.suffix == '.json' else b'a,b\r\n1,2\r\n')

    def test_inspection_and_existing_conflict(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d); self.make_source(root)
            rows, errors = m.inspect(root)
            self.assertEqual((len(rows), errors), (67, []))
            r = {'name': m.TITLE, 'isPrerelease': True, 'isDraft': False, 'assets': []}
            self.assertEqual(m.verify_release(r, rows), {})
            r['assets'] = [{'name': Path(rows[0]['path']).name, 'size': rows[0]['bytes'], 'digest': 'sha256:wrong'}]
            with self.assertRaises(RuntimeError): m.verify_release(r, rows)
            r['assets'] = [{'name': 'unexpected.pdf', 'size': 1, 'digest': None}]
            with self.assertRaises(RuntimeError): m.verify_release(r, rows)

    def test_publish_resume_and_manifest(self):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d); source = root / 'source'; source.mkdir(); self.make_source(source)
            bare = root / 'remote.git'; init = root / 'initial'
            command('git', 'init', '--bare', str(bare)); command('git', 'init', '-b', m.BRANCH, str(init))
            command('git', '-C', str(init), 'config', 'user.name', 'Test')
            command('git', '-C', str(init), 'config', 'user.email', 'test@example.invalid')
            (init / 'README').write_text('baseline\n')
            command('git', '-C', str(init), 'add', 'README'); command('git', '-C', str(init), 'commit', '-m', 'base')
            command('git', '-C', str(init), 'remote', 'add', 'origin', str(bare)); command('git', '-C', str(init), 'push', 'origin', m.BRANCH)
            rows, errors = m.inspect(source); self.assertFalse(errors)
            release = {'name': m.TITLE, 'isPrerelease': True, 'isDraft': False, 'assets': [], 'url': 'https://example.invalid/release'}
            uploads = []
            def fake_gh(*args):
                if args[:2] == ('release', 'upload'):
                    path = Path(args[3]); uploads.append(path.name)
                    release['assets'].append({'name': path.name, 'size': path.stat().st_size, 'digest': 'sha256:' + m.digest(path)})
                    return ''
                raise AssertionError(args)
            run = subprocess.run
            def fake_run(args, *a, **kw):
                if args[:3] == ['gh', 'auth', 'status']:
                    return subprocess.CompletedProcess(args, 0)
                return run(args, *a, **kw)
            env = {'GIT_CONFIG_COUNT': '3', 'GIT_CONFIG_KEY_0': 'user.name', 'GIT_CONFIG_VALUE_0': 'Test',
                   'GIT_CONFIG_KEY_1': 'user.email', 'GIT_CONFIG_VALUE_1': 'test@example.invalid',
                   'GIT_CONFIG_KEY_2': 'core.autocrlf', 'GIT_CONFIG_VALUE_2': 'true'}
            with patch.dict(os.environ, env), patch.object(m, 'gh', side_effect=fake_gh), patch.object(m, 'read_release', return_value=release), patch.object(m.subprocess, 'run', side_effect=fake_run):
                m.push_artifacts(source, rows, remote=str(bare))
                self.assertEqual(len(uploads), 67)
                m.push_artifacts(source, rows, remote=str(bare))
                self.assertEqual(len(uploads), 67)
            manifest = command('git', '--git-dir', str(bare), 'show', f'{m.BRANCH}:{m.MANIFEST.as_posix()}')
            self.assertIn('release_assets_public', manifest)
            self.assertEqual(command('git', '-C', str(init), 'status', '--porcelain'), '')

if __name__ == '__main__': unittest.main()
