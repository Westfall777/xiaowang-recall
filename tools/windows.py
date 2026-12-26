"""Build the offline x64 directory and ZIP from a verified local Electron archive."""
from pathlib import Path
from hashlib import file_digest
from zipfile import ZipFile, ZIP_DEFLATED
from uuid import uuid4
from tempfile import TemporaryDirectory
import argparse
import json
import os
import shutil
import subprocess
import tarfile

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / 'work'
RELEASE = ROOT / 'release'
TITLE = '空洞骑士3 小王历险记'
RUNTIME = 'electron-v42.3.0-win32-x64.zip'
RUNTIME_SHA = '01889ff05a2852b86f34e274f0fd7dc41f31ccc500a8d4e07d43f4984b8cec9a'
EDITOR_SHA = 'b8dda19cd775798beeca7b4bf6fe2d27580d38d7d8c833ea173f7a1ba529d9cb'
EXE = TITLE+'.exe'
ZIP = TITLE+'-Windows-x64.zip'

def sha(path):
    with path.open('rb') as f:
        return file_digest(f,'sha256').hexdigest()

def resolve_tools(runtime,editor):
    if runtime is None:
        cache = Path(os.environ['LOCALAPPDATA'])/'electron'/'Cache'
        runtime = next(cache.rglob(RUNTIME),None)
    if runtime is None or sha(runtime)!=RUNTIME_SHA:
        raise SystemExit('Supply the matching archive with --runtime <path to '+RUNTIME+'>')
    if editor is None:
        editor=WORK/'rcedit-x64.exe'
        if not editor.is_file():
            subprocess.run(['npm.cmd','pack','--ignore-scripts','rcedit@4.0.1'],cwd=WORK,check=True)
            with tarfile.open(WORK/'rcedit-4.0.1.tgz') as t:
                with t.extractfile('package/bin/rcedit-x64.exe') as f, editor.open('xb') as out:
                    shutil.copyfileobj(f,out)
    if sha(editor)!=EDITOR_SHA:
        raise SystemExit('Expected rcedit 4.0.1 x64')
    return runtime,editor

def build(out,runtime,editor):
    version=json.loads((ROOT/'package.json').read_text(encoding='utf-8'))['version']
    rename={'electron.exe':EXE,'LICENSE':'licenses/Electron.txt','LICENSES.chromium.html':'licenses/Chromium.html'}
    with ZipFile(runtime) as z:
        for entry in z.infolist():
            name=entry.filename
            if entry.is_dir() or name=='resources/default_app.asar':
                continue
            if name.startswith('locales/') and name not in ['locales/en-US.pak','locales/zh-CN.pak','locales/zh-TW.pak']:
                continue
            dest=(out/rename.get(name,name)).resolve()
            if not dest.is_relative_to(out):
                raise ValueError('Bad archive path')
            dest.parent.mkdir(exist_ok=True,parents=True)
            with z.open(entry) as source,dest.open('wb') as target:
                shutil.copyfileobj(source,target)
    game=out/'resources'/'app'
    game.mkdir(exist_ok=True,parents=True)
    (game/'package.json').write_text(json.dumps(dict(name='xiaowang-recall',version=version,productName=TITLE,main='main.cjs'),ensure_ascii=False),encoding='utf-8')
    for file in ['main.cjs','game.ico']:
        shutil.copyfile(ROOT/'desktop'/file,game/file)
    shutil.copyfile(RELEASE/(TITLE+'.html'),game/'index.html')
    shutil.copyfile(ROOT/'desktop/打开游戏.txt',out/'打开游戏.txt')
    for lic in (ROOT/'assets/fonts').glob('OFL*.txt'):
        shutil.copyfile(lic,out/'licenses'/lic.name)
    subprocess.run([str(editor),str(out/EXE),'--set-icon',str(game/'game.ico'),
        '--set-version-string','ProductName',TITLE,'--set-version-string','FileDescription',TITLE,
        '--set-version-string','OriginalFilename',EXE,'--set-version-string','CompanyName','Westfall777',
        '--set-version-string','InternalName','XiaowangRecall',
        '--set-product-version',version+'.0','--set-file-version',version+'.0'],check=True)

def main():
    opts=argparse.ArgumentParser()
    opts.add_argument('--runtime',type=Path)
    opts.add_argument('--editor',type=Path)
    args=opts.parse_args()
    for folder in [WORK,RELEASE]:
        if folder.resolve()!=folder:
            raise ValueError('Use ordinary project directories for packaging')
        folder.mkdir(exist_ok=True)
    runtime,editor=resolve_tools(args.runtime,args.editor)
    with TemporaryDirectory(dir=WORK,prefix='winbuild-') as d:
        tmp=Path(d).resolve()
        out=tmp/TITLE
        build(out,runtime,editor)
        files=[p for p in out.rglob('*') if p.is_file()]
        with ZipFile(tmp/ZIP,'w',compression=ZIP_DEFLATED,compresslevel=7) as z:
            for path in sorted(files):
                z.write(path,path.relative_to(tmp).as_posix())
        with ZipFile(tmp/ZIP) as z:
            if z.testzip() or len(z.infolist())!=len(files):
                raise ValueError('ZIP failed validation')
        prior=RELEASE/TITLE
        if prior.exists():
            if prior.resolve()!=prior or not (prior/'resources/app/index.html').is_file() or not (prior/EXE).is_file():
                raise ValueError('Existing output is not a game build')
            archive=WORK/('previous-'+uuid4().hex[:10])
            if not archive.resolve().is_relative_to(WORK):
                raise ValueError('Invalid backup location')
            prior.rename(archive)
        out.replace(prior)
        (tmp/ZIP).replace(RELEASE/ZIP)
    sums=[sha(RELEASE/file)+'  '+file for file in [ZIP,TITLE+'.html']]
    (RELEASE/'SHA256.txt').write_text('\n'.join(sums)+'\n',encoding='utf-8')
    print(*sums,sep='\n')
    print(len(files),'files validated')

if __name__=='__main__':
    main()
