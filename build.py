"""Pack the standalone, offline WebGL game. Python 3.10+, standard library only."""
from pathlib import Path
import base64, gzip, json
from html import escape
root = Path(__file__).resolve().parent
src, data = root/'src', root/'data'
def read(path):
    return path.read_text(encoding='utf-8-sig')
def b64(blob):
    return base64.b64encode(blob).decode('ascii')
def tag(name,blob):
    return f'<script type="application/octet-stream" id="{name}">{b64(blob)}</script>'
def make():
    html=read(src/'index.html').replace('AUTHOR_PORTRAIT','data:image/jpeg;base64,'+b64((data/'author.jpg').read_bytes())).replace('/* style */',read(src/'style.css')+read(src/'atlas.css')+read(src/'journal.css')+read(src/'touch.css')+read(src/'front.css')+read(src/'run.css')+read(src/'run-ad.css')+read(src/'penalty.css')).replace('<!-- packed -->',read(src/'atlas.html')+read(src/'front.html')+'<!-- packed -->')
    # Stills from the author's CampusDusk render, included for offline play.
    album=[('library','翔源湖 · 图书馆'),('clock','教学楼 · 钟楼'),('avenue','东门 · 林荫道'),('lake','翔源湖 · 晚霞'),('east','东门 · 正门广场')]
    frames=''.join('<img alt="'+caption+'" src="data:image/jpeg;base64,'+b64((data/f'journal-{key}.jpg').read_bytes())+'"'+(' hidden' if i else '')+'>' for i,(key,caption) in enumerate(album))
    html=html.replace('<!-- campus frames -->',frames)
    people=json.loads(read(data/'contributors.json'))
    rows=''.join('<li><b>'+escape(p['name'])+'</b><span>'+escape(p['contribution'])+'</span></li>' for p in people)
    html=html.replace('<!-- contributors -->','<ul class="creditsList">'+rows+'</ul>' if rows else '')
    chunks=[tag('terrain',gzip.compress((data/'driving.bin').read_bytes(),compresslevel=5,mtime=0)),
            tag('grove',(data/'grove.gz').read_bytes()),tag('atlas',(data/'district.png').read_bytes()),tag('world',(data/'tiles.gz').read_bytes())]
    chunks.extend([tag('outskirts',(data/'outskirts.gz').read_bytes()),tag('cores',(data/'cores.gz').read_bytes()),tag('hosts',(data/'hosts.gz').read_bytes()),tag('owners',(data/'owners.gz').read_bytes()),'<script>const siteNames='+read(data/'names.json')+'</script>'])
    lib=read(root/'vendor/build/three.cjs')
    chunks.append('<script>/*'+read(root/'vendor/LICENSE')+'*/\nconst THREE=(()=>{const exports={};\n'+lib+'\nreturn exports})();</script>')
    engine=read(root/'vendor/cannon-es/cannon-es.cjs.js').replace("require('perf_hooks')", "globalThis")
    chunks.append('<script>'+read(root/'vendor/cannon-es/LICENSE')+'\nconst CANNON=(()=>{const exports={};\n'+engine+'\nreturn exports})();</script>')
    sfx={}
    replacements={'afterclass':'theme','thump':'cannon','rumble':'blast','phonecall':'dial'}
    for f in sorted((root/'sfx').glob('*')):
        if f.stem in replacements.values() or f.stem=='click':continue  # generated in play.js
        mime={'.mp3':'mpeg','.wav':'wav','.ogg':'ogg','.m4a':'mp4'}.get(f.suffix)
        if mime:
            sfx[replacements.get(f.stem,f.stem)]='data:audio/'+mime+';base64,'+b64(f.read_bytes())
    chunks.append('<script>const audioFiles='+json.dumps(sfx)+';</script>')
    thumbs={k:'data:image/webp;base64,'+b64((data/f'run-{k}.webp').read_bytes()) for k in ('foot','bike','ebike')}
    chunks.append('<script>const runThumbs='+json.dumps(thumbs)+'</script>')
    for module in ('scene','outskirts','damage','rigid','cores','scars','signs','props','letter','hydro','toys','fx','armor','life','treasure','story','salvo-model','salvo','shelter','piano-sound','piano-model','piano-fx','wallet','piano','atomic','play','run-motion','course','cycles','run-watch','run-ad','papers','football-art','penalty','activities','run','atlas','capsule','touch','front','ui'):
        chunks.append('<script>\n'+read(src/(module+'.js'))+'\n</script>')
    path=root/'又见沈工大.html'
    path.write_text(html.replace('<!-- packed -->','\n'.join(chunks)),encoding='utf-8',newline='\n')
    # Keep existing desktop bookmarks and file:// saves functional in the work tree.
    legacy=root/'爆米猫·校园大爆破.html'
    legacy.write_bytes(path.read_bytes())
    print(path.name,path.stat().st_size, list(sfx))
if __name__=='__main__':make()
