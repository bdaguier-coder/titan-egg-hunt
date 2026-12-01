// Optional relay served together with the game on a private network.
export async function lanPair(endpoint, payload, duel){
 const call=async(op,msg)=>{const res=await fetch('./duel-api/'+op,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(msg)});
  if(!res.ok)throw Error(res.status===409?'Salon complet.':'Salon introuvable ou fermé.');return res.json();};
 const {room,key,role,mode}=await call(endpoint,payload);duel.role=role;duel.mode=mode||"hunt";
 const events=new EventSource('./duel-api/events?'+new URLSearchParams({room,key}));let ordered=Promise.resolve(),closed=false;
 const channel={readyState:'open',bufferedAmount:0,close(){closed=true;events.close();},send(raw){
  const message=JSON.parse(raw);if(closed)return;
  ordered=ordered.then(()=>call('send',{room,key,message})).catch(()=>{if(!closed)duel.lost();});
 }};
 duel.ch=channel;
 events.onmessage=e=>{const m=JSON.parse(e.data);if(m.type==='paired'){duel.peerReady();}else duel.receive(m);};
 events.onerror=()=>{if(!closed)duel.lost();};return room;
}
