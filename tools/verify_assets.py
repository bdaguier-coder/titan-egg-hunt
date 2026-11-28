"""Check every published file and GLB before publishing; no browser automation."""
from pathlib import Path
import json,struct,hashlib
root=Path(__file__).resolve().parents[1]
for name in ['explorer-sarah','explorer-lou','titan']:
 p=root/'assets/models'/f'{name}.glb';b=p.read_bytes();assert b[:4]==b'glTF';assert struct.unpack_from('<I',b,8)[0]==len(b);n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);assert j.get('skins');clips={c['name'] for c in j['animations']};assert {'walk','run','jump','fall','land','idle'}.issubset(clips);assert not any(x.get('uri','').startswith('http') for x in j.get('images',[]));print(name,len(b),'bytes',len(j['animations']),'clips')
m=json.loads((root/'manifest.webmanifest').read_text());assert m['id']==m['scope']=='./';assert m['start_url']=='./launch.html' and (root/'launch.html').is_file()
for icon in m['icons']:assert (root/icon['src']).is_file()
for p in (root/'assets/textures').glob('*.jpg'):assert p.stat().st_size>10000
sw=(root/'sw.js').read_text();start=sw.index('const ASSETS=')+len('const ASSETS=');assets=json.loads(sw[start:sw.index(';',start)])
for x in assets:
 if x!='./':assert (root/x[2:]).is_file(),x
print(len(assets),'offline resources checked')
