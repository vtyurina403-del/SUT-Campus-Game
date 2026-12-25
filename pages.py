"""Package the offline build for a static website, with local messages only."""
from pathlib import Path

root = Path(__file__).resolve().parent
output = root / 'public'
source = (root / '又见沈工大.html').read_text(encoding='utf-8')
flag = "hosted=['http:','https:'].includes(location.protocol)"
if source.count(flag) != 1:
    raise ValueError("Check the message wall hosting flag in src/capsule.js")
output.mkdir(exist_ok=True)
(output / 'index.html').write_text(source.replace(flag, "hosted=false"), encoding='utf-8', newline='\n')
(output / '.nojekyll').write_bytes(b'')
print("Static site ready in public/")
