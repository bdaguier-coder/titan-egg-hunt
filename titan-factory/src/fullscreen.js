const active=()=>Boolean(document.fullscreenElement || document.webkitFullscreenElement);
const standalone=()=>window.navigator.standalone===true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;

function refresh(){
 const on=active();
 for(const button of document.querySelectorAll('[data-fullscreen]')){
  const label=on?'Quitter le plein écran':'Plein écran';
  button.setAttribute('aria-label',label);button.setAttribute('aria-pressed',String(on));
  const text=button.querySelector('span');if(text)text.textContent=label;
 }
}

let noticeTimer;
function notify(message){
 const status=document.getElementById('screen-notice');status.textContent=message;
 status.classList.remove('hidden');clearTimeout(noticeTimer);
 noticeTimer=setTimeout(()=>status.classList.add('hidden'),6500);
}

export async function setGameFullscreen(enter, manual=true){
 const root=document.documentElement;
 try{
  if(enter && !active()){
   const request=root.requestFullscreen || root.webkitRequestFullscreen;
   if(!request || document.fullscreenEnabled===false || document.webkitFullscreenEnabled===false)throw Error();
   await request.call(root);
   if(screen.orientation?.lock)await screen.orientation.lock('landscape').catch(()=>{});
  }else if(!enter && active()){
   const exit=document.exitFullscreen || document.webkitExitFullscreen;
   await exit.call(document);
  }
 }catch{
  if(manual){
   if(standalone())notify('Le jeu est déjà ouvert en mode application.');
   else if(/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1))
    notify('Dans Safari, touche Partager puis Sur l’écran d’accueil. Ouvre ensuite le jeu depuis son icône.');
   else notify('Le navigateur refuse le plein écran ici. Ouvre le lien du jeu dans son propre onglet.');
  }
 }finally{refresh();}
}

export function installFullscreen(){
 for(const button of document.querySelectorAll('[data-fullscreen]'))button.onclick=()=>setGameFullscreen(!active());
 document.addEventListener('fullscreenchange',refresh);
 document.addEventListener('webkitfullscreenchange',refresh);
 refresh();
}
