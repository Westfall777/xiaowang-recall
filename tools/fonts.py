"""Rebuild the checked-in Chinese WOFF2 subsets from local OFL font masters."""
from pathlib import Path
import sys
from fontTools import subset
from fontTools.ttLib import TTFont
root=Path(__file__).resolve().parents[1]
src=''.join(path.read_text(encoding='utf-8') for path in (root/'src').glob('*.js'))
needed=set(range(32,127))|{ord(c) for c in src if ord(c)>=160}
for file,alias in [('MaShanZheng-Regular','brush'),('NotoSansSC','post')]:
    font=TTFont(Path(sys.argv[1])/(file+'.ttf'))
    options=subset.Options()
    options.name_IDs+=[13,14]
    options.layout_features=['kern','liga','locl']
    subsetter=subset.Subsetter(options=options)
    subsetter.populate(unicodes=needed)
    subsetter.subset(font)
    missing=''.join(sorted(chr(cp) for cp in needed if cp not in font.getBestCmap()))
    font.flavor='woff2'
    file=root/'assets'/'fonts'/(alias+'.woff2')
    font.save(file)
    print(file.name,file.stat().st_size, 'system fallback:',missing)
