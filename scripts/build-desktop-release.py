"""Assemble the formal broadcaster distribution from a clean checkout.

Source map lists every non-generated file. Shared files resolve to the canonical
repository source; only actual broadcaster-specific differences are stored
in packaging/source. No local account files, environment or network are read.
"""
from pathlib import Path, PurePosixPath
import argparse, json, shutil, subprocess, sys, hashlib
ROOT=Path(__file__).resolve().parents[1]
def safe(s):
    p=PurePosixPath(s)
    if p.is_absolute() or not p.parts or any(x in ('.','..') or '\\' in x for x in p.parts):
        raise ValueError('Invalid source-map path '+s)
    return p
def run(*args,cwd):
    subprocess.run(args,cwd=cwd,check=True)
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('target',type=Path,help='new, empty output parent directory')
    parser.add_argument('--verify',action='store_true',help='run complete isolated package regression')
    a=parser.parse_args()
    out=a.target.resolve()
    if out==ROOT or ROOT in out.parents or (out.exists() and any(out.iterdir())):
        raise ValueError('Output must be a new or empty directory outside the checkout')
    out.mkdir(parents=True,exist_ok=True);pack=out/'package';pack.mkdir()
    mapping=json.loads((ROOT/'packaging/source-map.json').read_text(encoding='utf-8'))
    for name,source in mapping.items():
        dest=pack.joinpath(*safe(name).parts);src=ROOT.joinpath(*safe(source).parts)
        if not src.is_file() or src.is_symlink() or ROOT not in src.resolve().parents:
            raise ValueError('Missing/non-local source '+source)
        dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src,dest)
    dev=pack/'開發備份';trade=dev/'正式雲端'
    run(sys.executable,'rebuild-runtime.py',cwd=dev)
    # Account runtime is independently built from GitHub's canonical native
    # sources; the generated bundle in the desktop package must match exactly.
    canonical=ROOT/'world-market-v1/worker/account-runtime.mjs'
    generated=dev/'全球行情/worker/account-runtime.mjs'
    if canonical.read_bytes()!=generated.read_bytes():
        raise ValueError('Desktop vs GitHub native account runtime differs')
    run(sys.executable,'package.py',cwd=dev)
    # Build the current compatibility launcher beside the immutable original.
    release=json.loads((ROOT/'release.json').read_text(encoding='utf-8'))['version']
    archive=out/'output'/('HS-Exchange-V'+release+'.zip')
    fixed=out/'output'/('Start-V'+release.replace('.','')+'-Node-Fix1.cmd')
    args=[sys.executable,str(ROOT/'scripts/windows-launcher.py'),str(archive),str(fixed)]
    if a.verify and sys.platform=='win32':args.append('--verify-windows')
    run(*args,cwd=ROOT)
    if a.verify:run('node','verify-release.mjs',cwd=dev)
    print('PASS clean checkout desktop distribution; no private runtime data!')
if __name__=='__main__':main()
