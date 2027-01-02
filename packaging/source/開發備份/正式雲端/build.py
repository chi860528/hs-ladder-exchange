"""Assemble the original standalone Worker and the optional native ledger Worker.

Both entry points share one ordered set of business modules. The original
handoff controller and signed book mirror are never included in native builds.
"""
import argparse
import json
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parent
DEV = ROOT.parent
WORKER = ROOT / 'worker'
OUT = ROOT / 'dist'
PAGES = {'PAGE': 'page', 'HOLDERS_PAGE': 'holders',
         'PUBLIC_BOOK_PAGE': 'book', 'PRACTICE_PAGE': 'practice'}
SHARED = [
    'session-revocation', 'holders', 'paper', 'paper-credit', 'paper-migration',
    'paper-margin', 'daytrade', 'recognition', 'feed', 'orderbook',
    'quote-plan', 'market-maker', 'issuance', 'balance-sheet', 'handler',
]
LEGACY = [WORKER / 'legacy-handoff.mjs', DEV / 'mirror' / 'sender.mjs',
          WORKER / 'legacy-adapter.mjs']


def read(path):
    return path.read_text(encoding='utf-8')


def common_source():
    pages = ['const ' + name + '=' + json.dumps(read(WORKER / (page + '.html')),
                                                 ensure_ascii=False) + ';'
             for name, page in PAGES.items()]
    modules = [WORKER / 'embedded-rules.js', *(WORKER / (m + '.mjs') for m in SHARED)]
    return '\n'.join([*pages, *(read(p) for p in modules)])


def assemble(common, inputs):
    source = '\n'.join([common, *(read(p) for p in inputs)])
    # Fail before replacing an existing output on duplicate declarations or
    # malformed syntax. The native and original entry points are both ESM.
    subprocess.run(['node', '--input-type=module', '--check'],
                   input=source.encode('utf-8'), check=True)
    return source


def build(include_native):
    subprocess.run(['node', 'render.mjs'], cwd=DEV, check=True)
    common = common_source()
    original = assemble(common, LEGACY)

    if OUT.exists():
        shutil.rmtree(OUT)
    (OUT / 'server').mkdir(parents=True)
    (OUT / '.openai').mkdir()
    shutil.copyfile(ROOT / '.openai/hosting.json', OUT / '.openai/hosting.json')
    for folder in ('drizzle', '.openai/drizzle'):
        shutil.copytree(ROOT / 'drizzle', OUT / folder)
    (OUT / 'server/index.js').write_bytes(original.encode('utf-8'))
    if include_native:
        # Canonical native assembly is the same implementation used by the
        # GitHub clean checkout. No second native concatenation path.
        global_dir = DEV / '全球行情'
        subprocess.run(['node', str(global_dir / 'build-account.mjs'),
                        '--source', str(WORKER), '--templates', str(DEV / 'templates'),
                        '--output', str(global_dir / 'worker/account-runtime.mjs')],
                       cwd=global_dir, check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--native', action='store_true', help='Also emit the native account runtime')
    build(parser.parse_args().native)
