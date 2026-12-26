"""Build the full offline Windows bundle. Run build.py before this script."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import re

root = Path(__file__).resolve().parent
name = '又见沈工大·电脑内测版'
game = '又见沈工大.html'
assets = [game,'android/README.md','desktop/installer/README.md','又见沈工大.exe','金鳞的来信.md','wall/server.py','wall/README.md','wall/test_server.py','vendor/LICENSE','vendor/cannon-es/LICENSE']
assets += ['desktop/'+f for f in (
    'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll',
    'WebView2Loader.dll','LICENSE.txt','NOTICE.txt','README.md',
    'build.ps1','FlightCheck.cs','Launcher.cs'
)]
instructions = (root/'玩法与工程说明.md').read_text('utf8').split('## 工程与检查')[0]
instructions = re.sub(r'^\[竖屏通关试玩\].*\n', '', instructions, flags=re.M)
instructions = re.sub(r'\[[^\]]+\]\(checks/[^)]*\)( · )?', '', instructions)
instructions = re.sub(r'。\s*。','。',instructions)
out = root/(name+'·Windows.zip')
with ZipFile(out,'w',ZIP_DEFLATED,compresslevel=5) as z:
    for asset in assets:
        z.write(root/asset,name+'/'+asset)
    z.writestr(name+'/玩法说明.md',instructions)
with ZipFile(out) as z:
    assert z.testzip() is None
    assert z.read(name+'/'+game) == (root/game).read_bytes()
print(out.name,out.stat().st_size)