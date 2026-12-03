"""Serve the published game and pair two devices on a private LAN. Python 3 standard library."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
import argparse, json, mimetypes, queue, re, secrets, threading, time

root = Path(__file__).resolve().parents[1]
allowed = set(json.loads(re.search(r'const ASSETS=(.*?);', (root/'sw.js').read_text()).group(1)))
allowed = {s[2:] for s in allowed} | {'sw.js'}
rooms = {}
lock = threading.Lock()

class Handler(BaseHTTPRequestHandler):
 def log_message(self, *args): pass
 def reply(self, status, body, mime='application/json'):
  if not isinstance(body, bytes): body=json.dumps(body).encode()
  self.send_response(status); self.send_header('Content-Type',mime); self.send_header('Content-Length',str(len(body)))
  self.send_header('Cache-Control','no-store'); self.end_headers(); self.wfile.write(body)
 def do_GET(self):
  url=urlsplit(self.path)
  if url.path=='/duel-api':
   return self.reply(200,{'protocol':1})
  if url.path=='/duel-api/events':
   q=parse_qs(url.query);room=rooms.get(q.get('room',[''])[0]);peer=room and room['peers'].get(q.get('key',[''])[0])
   if peer is None:return self.reply(404,{})
   self.send_response(200);self.send_header('Content-Type','text/event-stream');self.send_header('Cache-Control','no-store');self.end_headers()
   try:
    while time.monotonic()-room['seen']<720:
     try: data=peer.get(timeout=8)
     except queue.Empty: data=None
     self.wfile.write(('data: '+data+'\n\n' if data else ': keepalive\n\n').encode());self.wfile.flush()
     if data=='{"type":"quit"}':break
   except (BrokenPipeError, ConnectionResetError): pass
   return
  name=url.path.lstrip('/') or 'index.html'
  if name not in allowed:return self.reply(404,{})
  self.reply(200,(root/name).read_bytes(),mimetypes.guess_type(name)[0] or 'application/octet-stream')
 def do_POST(self):
  url=urlsplit(self.path)
  if not url.path.startswith('/duel-api/') or self.headers.get('Content-Type')!='application/json':return self.reply(400,{})
  origin=self.headers.get('Origin')
  if origin and urlsplit(origin).netloc!=self.headers.get('Host'):return self.reply(403,{})
  try:
   length=int(self.headers['Content-Length']);assert 0<length<=65536
   data=json.loads(self.rfile.read(length));assert isinstance(data,dict)
  except (AssertionError,TypeError,ValueError):return self.reply(400,{})
  now=time.monotonic()
  with lock:
   for code in list(rooms):
    if now-rooms[code]['seen']>720:del rooms[code]
   op=url.path.split('/')[-1]
   if op=='create':
    if len(rooms)>=128:return self.reply(429,{})
    code=secrets.token_hex(4);key=secrets.token_urlsafe(24);role='titan' if data.get('role')=='titan' else 'human'
    mode='race' if data.get('mode')=='race' else 'hunt'
    rooms[code]={'mode':mode,'seen':now,'peers':{key:queue.Queue(64)},'role':role};return self.reply(200,dict(room=code,key=key,role=role,mode=mode))
   room=rooms.get(data.get('room',''))
   if not room:return self.reply(404,{})
   peers=room['peers']
   if op=='join':
    if len(peers)!=1:return self.reply(409,{})
    key=secrets.token_urlsafe(24);peers[key]=queue.Queue(64);room['seen']=now
    for out in peers.values():out.put('{"type":"paired"}')
    return self.reply(200,dict(room=data['room'],key=key,mode=room['mode'],role='runner' if room['mode']=='race' else 'human' if room['role']=='titan' else 'titan'))
   if op!='send' or data.get('key') not in peers:return self.reply(403,{})
   room['seen']=now
   message=data.get('message')
   if not isinstance(message,dict) or message.get('type') not in {'population','version','city','city-action','city-reply','race-state','race-end','runner','strike','nape','caught','ready','start','move','state','grab','quit','pause','resume','end'}:return self.reply(400,{})
   packet=json.dumps(message,separators=(',',':'))
   for key,out in peers.items():
    if key!=data['key']:
     if out.full():out.get_nowait()
     out.put(packet)
   self.reply(200,{})

if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--port',type=int,default=8765);parser.add_argument('--bind',default='0.0.0.0');args=parser.parse_args()
 ThreadingHTTPServer((args.bind,args.port),Handler).serve_forever()

