import urllib.request,concurrent.futures,json,pathlib
root=pathlib.Path(__file__).resolve().parents[1]/'assets/textures'
assets=['cobblestone_floor_04','plastered_stone_wall','clay_roof_tiles_02','wood_planks_dirt','castle_brick_02_white']
def get(a):
 try:
  j=json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/'+a,headers={'User-Agent':'TitanEggHunt/1.0 (open source game)'}),timeout=30))
  for k,suffix in [('Diffuse','color'),('nor_gl','normal')]:
   url=j[k]['1k']['jpg']['url'];d=urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'TitanEggHunt/1.0 (open source game)'}),timeout=40).read();(root/(a+'_'+suffix+'.jpg')).write_bytes(d)
  print('OK',a,flush=True)
 except Exception as e: print('FAIL',a,e,flush=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:list(ex.map(get,assets))
