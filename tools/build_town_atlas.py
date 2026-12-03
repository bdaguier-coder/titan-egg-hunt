"""Build original modular elevations using the five local CC0 Poly Haven surfaces."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageEnhance, ImageOps
import numpy as np
import random
ROOT=Path(__file__).resolve().parents[1]
T=512
D=ROOT/'assets/textures'
def source(name): return Image.open(D/(name+'_color.jpg')).convert('RGB').resize((T,T))
stone,plaster,wood,roof=map(source,['castle_brick_02_white','plastered_stone_wall','wood_planks_dirt','clay_roof_tiles_02'])
def dye(im,low,high):
 return ImageOps.colorize(ImageOps.grayscale(im),low,high,blackpoint=20,whitepoint=219)
atlas=Image.new('RGB',(2048,2048))
def put(i,im):atlas.paste(im,((i%4)*T,(i//4)*T))
def facade(seed):
 rng=random.Random(seed+170); tint=['#ead2aa','#dbb198','#ebd8ab','#c0c6af','#baad9c','#ddbb9c','#d4b0a1','#cad1bc'][seed]
 im=dye(plaster,'#756957',tint);pix=np.array(im).astype(float)
 y,x=np.mgrid[:T,:T];patina=1-.14*np.exp(-y/49)-.18*np.exp(-(511-y)/51)+.035*np.sin(x*.021+y*.017)
 im=Image.fromarray(np.clip(pix*patina[:,:,None],0,255).astype('uint8'))
 shadow=ImageDraw.Draw(im);n=4 if seed in (1,3,6) else 3;xs=[round(i*511/n) for i in range(n+1)]
 def beam(x1,y1,x2,y2,w):
  p=ImageDraw.Draw(im);p.line((x1+2,y1+4,x2+2,y2+4),fill=(96,80,65),width=w+3)
  p.line((x1,y1,x2,y2),fill=(78+seed*2,61+seed,47),width=w);p.line((x1-2,y1-2,x2-2,y2-2),fill=(116,93,68),width=2)
  for k in range(3):
   off=rng.randint(-w//3,w//3);p.line((x1+off,y1,x2+off,y2),fill=(84+rng.randrange(15),69,53),width=1)
 def window(cx,cy,w,h):
  p=ImageDraw.Draw(im);l=cx-w//2;t=cy-h//2;r=l+w;b=t+h
  p.rectangle((l-7,t-6,r+7,b+7),fill='#51463d');p.rectangle((l-2,t-1,r+2,b+2),fill='#b59a77')
  for j in range(h):
   f=j/h;v=rng.randrange(-3,4);p.line((l,t+j,r,t+j),fill=(int(98-49*f)+v,int(116-57*f)+v,int(117-56*f)+v))
  for vx in range(l+9,r,13):
   p.line((vx,t,vx,b),fill='#394747',width=2);p.line((vx+1,t,vx+1,b),fill='#a4a69a')
  for hy in range(t+13,b,16):p.line((l,hy,r,hy),fill='#50564d',width=2)
  p.line((cx,t,cx,b),fill='#443b33',width=5);p.line((l,t+h*.48,r,t+h*.48),fill='#53453a',width=4)
  for side in [-1,1]:
   xx=l-17 if side<0 else r+5; c=['#54685b','#815e4e','#607477','#677058'][seed%4]
   p.rectangle((xx,t,xx+12,b),fill=c,outline='#443f34')
   for yy in range(t+4,b,5):p.line((xx+2,yy,xx+10,yy-1),fill='#3c493f')
  p.rectangle((l-8,b+4,r+9,b+11),fill='#615446');p.line((l-8,b+4,r+9,b+4),fill='#dbc4a1',width=3)
 for yy in [2,116,248,365,506]:beam(0,yy,511,yy,10 if yy in (116,365) else 15)
 for xx in xs:beam(xx,0,xx,511,11)
 for row in [0,1]:
  yy=row*250
  for j,(l,r) in enumerate(zip(xs,xs[1:])):
   c=(l+r)//2
   if (seed+j)%3==0:beam(l+5,yy+115,c,yy+16,7);beam(c,yy+16,r-5,yy+115,7)
   else:beam(l+4,yy+9,r-4,yy+109,8)
   window(c,yy+179,43 if n==4 else 53,87)
 return im
for i in range(8):put(i,facade(i))
put(8,dye(roof,'#573d34','#c08a64'));put(9,dye(stone,'#766f63','#dbcfb4'));put(10,dye(wood,'#4c4035','#a88b65'));put(11,dye(plaster,'#837766','#e3d5bc'))
door=dye(wood,'#38312b','#937757');dr=ImageDraw.Draw(door)
for x in range(0,512,69):dr.line((x,0,x,512),fill='#332d29',width=5)
for y in (110,386):dr.rectangle((16,y,480,y+10),fill='#4f514a')
dr.ellipse((365,219,398,253),outline='#bb975d',width=6);put(12,door)
put(13,dye(roof,'#343f43','#859392'))
put(14,dye(wood,'#586353','#bcb99d'))
put(15,dye(stone,'#62574f','#b9ab90'))
atlas.save(D/'town-atlas.jpg',quality=89,optimize=True)

# Tangent-space relief mixes the CC0 microstructure with the shallow original
# joinery. A single red/AO green/roughness texture avoids a third lookup.
from PIL import ImageFilter
names=['plastered_stone_wall']*8+['clay_roof_tiles_02','castle_brick_02_white','wood_planks_dirt',
    'plastered_stone_wall','wood_planks_dirt','clay_roof_tiles_02','wood_planks_dirt','castle_brick_02_white']
normal_atlas=Image.new('RGB',(2048,2048))
surface_atlas=Image.new('RGB',(2048,2048))
for i,name in enumerate(names):
 x=(i%4)*T;y=(i//4)*T
 tile=atlas.crop((x,y,x+T,y+T))
 light=np.asarray(tile.convert('L').filter(ImageFilter.GaussianBlur(1.15)),dtype=float)/255
 macro=np.asarray(tile.convert('L').filter(ImageFilter.GaussianBlur(5)),dtype=float)/255
 dy,dx=np.gradient(light)
 source_normal=Image.open(D/(name+'_normal.jpg')).convert('RGB').resize((T,T))
 n=np.asarray(source_normal,dtype=float)/127.5-1
 n[:,:,:2]*=.78
 n[:,:,0]-=dx*(4.8 if i<8 or i==12 else 1.4)
 n[:,:,1]+=dy*(4.8 if i<8 or i==12 else 1.4)
 n[:,:,2]=np.maximum(n[:,:,2],.4)
 n/=np.linalg.norm(n,axis=2,keepdims=True)
 normal_atlas.paste(Image.fromarray(np.uint8(np.clip((n+1)*127.5,0,255))),(x,y))
 occlusion=np.uint8(np.clip(246+(light-macro)*175,154,255))
 rough_base=[232]*8+[207,237,222,239,210,210,225,230]
 rough=np.uint8(np.clip(rough_base[i]+(light-.45)*45,132,255))
 surface_atlas.paste(Image.fromarray(np.stack((occlusion,rough,np.zeros_like(rough)),axis=2)),(x,y))
normal_atlas.save(D/'town-normal.webp',quality=84,method=6)
surface_atlas.save(D/'town-surface.webp',quality=83,method=6)
