// The room code is a bearer invitation. PeerServer brokers the initial handshake only.
const prefix='titan-egg-hunt-v3-';
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function code(){return Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>alphabet[n%32]).join('');}
export async function internetRoom(duel,join,role,mode,report){
 if(!window.Peer){await import('../vendor/peerjs.min.js');}
 const token=join?join.trim().toUpperCase():code();
 if(!/^[A-Z2-9]{10}$/.test(token))throw Error('Vérifie les dix caractères du code.');
 const peer=new window.Peer(join?prefix+'guest-'+code():prefix+token,{secure:true});
 duel.broker=peer;
 const fail=e=>{if(duel.broker!==peer)return;if(duel.active)duel.lost();else report('Connexion impossible · '+(e.type==='peer-unavailable'?'salon introuvable':e.message));};
 peer.on('error',fail);
 const timer=setTimeout(()=>{if(duel.broker===peer&&!duel.active&&(join||!peer.open))report('La liaison tarde. Vérifiez le Wi-Fi et réessayez avec un nouveau salon.');},18000);
 peer.on('close',()=>clearTimeout(timer));
 const attach=c=>{
  if(duel.channelPending){c.on('open',()=>c.close());return;}
  duel.channelPending=true;
  c.on('error',fail);c.on('close',()=>{if(duel.broker===peer)duel.lost();});
  c.on('data',raw=>{if(typeof raw!=='string'||raw.length>64000)return;try{const m=JSON.parse(raw);if(m.type==='welcome'&&join){duel.mode=m.mode;duel.role=m.role;duel.peerReady();}else duel.receive(m);}catch(e){console.warn('Paquet ignoré',e);}});
  c.on('open',()=>{
   duel.ch={readyState:'open',get bufferedAmount(){return c.dataChannel?.bufferedAmount||0;},send:raw=>c.send(raw),close:()=>c.close()};
   if(!join){duel.send({type:'welcome',mode,role:mode==='race'?'runner':role==='human'?'titan':'human'});duel.peerReady();}
  });
 };
 peer.on('connection',c=>{if(join||c.metadata?.mode!==mode){c.close();return;}attach(c);});
 peer.on('open',()=>{if(duel.broker!==peer)return;if(join)attach(peer.connect(prefix+token,{reliable:true,metadata:{mode}}));else report('Code privé · '+token,token);});
}
