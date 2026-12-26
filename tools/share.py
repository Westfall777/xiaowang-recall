"""Build and verify an offline browser ZIP. Include checksums of finished builds."""
from hashlib import file_digest
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
release = root / 'release'
title = '空洞骑士3 小王历险记'
html = release / (title+'.html')
web = release / (title+'-网页版.zip')
windows = release / (title+'-Windows-x64.zip')
clip = release / '小王历险记-实机预览.mp4'


def digest(path):
    with path.open('rb') as stream:
        return file_digest(stream, 'sha256').hexdigest()


def main():
    source = html.read_bytes()
    for marker in (title, 'data:image/webp', 'data:audio/mpeg', 'data:font/woff2'):
        if marker.encode() not in source:
            raise ValueError('Incomplete HTML')
    if windows.exists():
        with ZipFile(windows) as archive:
            if archive.read(title+'/resources/app/index.html') != source:
                raise ValueError('Rebuild Windows with the current HTML before distributing both.')
    with TemporaryDirectory(dir=release, prefix='web-') as t:
        tmp = Path(t) / web.name
        with ZipFile(tmp, 'w', compression=ZIP_DEFLATED, compresslevel=9) as archive:
            archive.write(html, html.name)
            archive.write(root/'desktop'/'网页版说明.txt', '打开游戏.txt')
        with ZipFile(tmp) as z:
            if z.testzip() or z.read(html.name) != source or len(z.namelist()) != 2:
                raise ValueError('Browser ZIP failed verification')
        tmp.replace(web)
    hashes = [digest(p)+'  '+p.name for p in (html,web,windows,clip) if p.is_file()]
    (release/'SHA256.txt').write_text('\n'.join(hashes)+'\n', encoding='utf-8')
    print(*hashes, sep='\n')


if __name__ == '__main__':
    main()
