"""Rebuild both account entry points, offline acceptance assets and market views."""
from pathlib import Path
import json
import shutil
import subprocess
import sys

DEV = Path(__file__).resolve().parent
TRADE = DEV / '正式雲端'
OFFLINE = DEV.parent / '離線驗收'


def sync_offline():
    # The standalone worker and its complete migration chain must agree.
    # Only generated SQL copies are managed here. Never touch database files.
    migrations = TRADE / 'dist/drizzle'
    current = {p.name: p for p in migrations.glob('*.sql')}
    latest = json.loads((DEV / 'release.json').read_text(encoding='utf-8'))['schemaMigration']
    ordered = sorted(current)
    if not ordered or ordered[-1] != latest or any(
            not name.startswith(f'{i:04d}_') for i, name in enumerate(ordered)):
        raise ValueError('Migration chain does not match release.json')
    target = OFFLINE / 'drizzle'
    target.mkdir(parents=True, exist_ok=True)
    for name, path in current.items():
        shutil.copyfile(path, target / name)
    for stale in target.glob('*.sql'):
        if stale.name not in current:
            stale.unlink()
    (OFFLINE / 'worker').mkdir(parents=True, exist_ok=True)
    shutil.copyfile(TRADE / 'dist/server/index.js', OFFLINE / 'worker/index.mjs')


if __name__ == '__main__':
    subprocess.run([sys.executable, 'build.py', '--native'], cwd=TRADE, check=True)
    sync_offline()
    subprocess.run(['node', 'build.mjs'], cwd=DEV / '全球行情', check=True)
