import {installFullscreen} from './fullscreen.js';
installFullscreen();
import {Game} from './game.js';
import {graphicOptions,normalizeGraphics,profileLabels} from './graphics.js';
import {loadSafe,saveSafe,addScore,formatTime,medalFor,EGG_TYPES} from './rules.js';
const $=id=>document.getElementById(id);
const query=new URLSearchParams(location.search);
const linkedMode=query.get('mode');
const DEFAULTS={sound:true,music:true,quality:'auto',sensitivity:1,fullscreen:false,pov:false,intense:true,stable:matchMedia('(prefers-reduced-motion: reduce)').matches,character:0,name:'Sarah'};
const loaded=loadSafe('teh-settings-v1',{});const settings={...DEFAULTS,...(loaded&&typeof loaded==='object'?loaded:{})};normalizeGraphics(settings);settings.pov=settings.pov===true;settings.character=settings.character===1?1:0;settings.sensitivity=Number(settings.sensitivity)||1;
if(new URLSearchParams(location.search).has('touch'))document.body.classList.add('touch-preview');
let records=loadSafe('teh-scores-v1',[]);if(!Array.isArray(records))records=[];records=records.filter(r=>r&&Number.isFinite(r.score)&&typeof r.name==='string');let game;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const crest='<svg viewBox="0 0 80 90"><use href="#crest"/></svg>';
function persist(){saveSafe('teh-settings-v1',settings);}
function showResults(result){if(game.duel?.active){
 if(game.duel.mode==='race'){
  const r=game.duel.race;$('result-title').textContent=r.winner<0?'Match nul':r.winner===r.index?'Tu remportes la partie':'Ton partenaire gagne';
  $('result-message').textContent='Points · '+r.scores[0]+' / '+r.scores[1];
  $('result-score').textContent=result.score;$('result-eggs').textContent=result.eggs;$('result-time').textContent=formatTime(result.seconds);
  $('result-eyebrow').textContent='HUMAIN CONTRE HUMAIN';$('result-emblem').innerHTML=crest;$('result-best').textContent='—';$('medal').textContent='';$('storage-note').textContent='Partie privée';$('results').classList.remove('hidden');return;
 }
 const hunter=game.duel.role==='titan',humanWon=result.won;
 $('result-title').textContent=humanWon?'Victoire de l’humain':'Victoire du Titan';
 $('result-message').textContent=(game.duel.shared?'':hunter!==humanWon?'Tu remportes le duel. ':'Ton partenaire remporte le duel. ')+result.eggs+' œufs récoltés.';
 $('result-eyebrow').textContent='CHASSE À DEUX';$('result-emblem').innerHTML=crest;$('result-score').textContent=result.score;$('result-eggs').textContent=result.eggs;$('result-time').textContent=formatTime(result.seconds);
 $('result-best').textContent='—';$('medal').textContent='';$('storage-note').textContent='Duel terminé';$('results').classList.remove('hidden');return;
 }
 if(game.invasion.featured){
  $('result-eyebrow').textContent='SURVIE · BRÈCHE NORD';
  $('result-title').textContent=result.won?'Tu as survécu à l’invasion':'L’invasion t’a rattrapée';
  $('result-message').textContent=`${game.invasion.entered} Titans entrés · ${game.invasion.saved} habitants libérés`;
  $('result-emblem').innerHTML=crest;$('result-score').textContent=result.score;$('result-eggs').textContent=result.eggs;
  $('result-time').textContent=formatTime(result.seconds);$('result-best').textContent='—';$('medal').textContent='';
  $('storage-note').textContent='Partie Survie';$('results').classList.toggle('won',result.won);$('results').classList.remove('hidden');return;
 }
 const name=String(settings.name|| (settings.character?'Cousine':'Sarah')).trim().slice(0,24)||'Exploratrice';const entry={...result,name,date:new Date().toISOString()};records=addScore(records,entry);const stored=saveSafe('teh-scores-v1',records);$('result-emblem').innerHTML=crest;$('result-eyebrow').textContent=result.won?'LE SIGNAL A RETENTI':'LA VILLE GARDE SES SECRETS';$('result-title').textContent=result.won?'Mission accomplie !':'Le Titan t’a attrapée';$('result-message').textContent=result.won?'Tu as tenu jusqu’au bout. Les trésors sont à toi.':'Les œufs sont toujours là. La prochaine chasse peut commencer.';$('result-score').textContent=result.score;$('result-eggs').textContent=result.eggs;$('result-time').textContent=formatTime(result.seconds);$('result-best').textContent=records[0]?.score||0;$('medal').textContent=result.won?`✧ MÉDAILLE ${medalFor(result.score).toLocaleUpperCase('fr-FR')} ✧`:'Une nouvelle chance t’attend';$('storage-note').textContent=stored?`${name} · Score enregistré sur cet appareil`:'Le navigateur ne permet pas la sauvegarde. Le classement sera conservé pendant cette session.';$('results').classList.toggle('won',result.won);$('results').classList.remove('hidden');}
let panelFromPause=false;
const graphicsLabels={quality:'Profil graphique',resolution:'Résolution interne',shadows:'Ombres',textures:'Textures',distance:'Distance d’affichage',effects:'Atmosphère'};
function graphicsSelect(key,options){
 const choices=Object.entries(options).map(([id,label])=>`<option value="${id}"${settings[key]===id?' selected':''}>${label}</option>`).join('');
 return `<label class="settings-row"><span>${graphicsLabels[key]}</span><select id="setting-${key}">${choices}</select></label>`;
}
function closePanel(){
 $('panel').classList.add('hidden');$('panel').classList.remove('character-preview');
 if(panelFromPause){panelFromPause=false;$('pause-screen').classList.toggle('hidden',game.state!=='paused');}
 else game?.menu();
}
function openPanel(kind){if(!game||game.state==='loading')return;let html='';const content=$('panel-content');$('panel').classList.remove('character-preview');
 if(game.state==='paused'){panelFromPause=true;$('pause-screen').classList.add('hidden');}
 if(kind==='characters'){html=`<div class="eyebrow">DEUX EXPLORATRICES · LA MÊME AUDACE</div><h2>Qui part à l’aventure ?</h2><div class="character-options"><button class="character-option ${settings.character===0?'selected':''}" data-character="0"><span class="char-mark">✧</span><strong>L’Éclaireuse</strong><small>Queue de cheval · Cape forêt</small></button><button class="character-option ${settings.character===1?'selected':''}" data-character="1"><span class="char-mark">◇</span><strong>La Vigie</strong><small>Coupe courte · Cape sapin</small></button></div><label class="name-field">TON NOM DANS LE CLASSEMENT<input id="player-name" maxlength="24" value="${esc(settings.name)}" autocomplete="off" spellcheck="false"></label><button id="choose-done" class="primary">C’est parti <span>→</span></button>`;game.preview(settings.character);game.state='preview';$('menu').classList.add('hidden');$('panel').classList.add('character-preview');}
 if(kind==='help'){html=`<div class="eyebrow">LA CHASSE AUX ŒUFS COMMENCE</div><h2>Dix minutes pour tout tenter.</h2><div class="help-grid"><div class="help-item"><span>↟</span><div><strong>Explore la ville</strong><p>Cherche le harnais indiqué dans le Vieux-Marché. Approche-le et touche Prendre (B). Chaque accroche réussie consomme un des 30 tirs. Les bonbonnes en maison remplissent le réservoir. Le radar indique la brèche et l’écurie du marché. Près d’un cheval, touche Monter à cheval ou appuie sur H. La même commande te fait descendre. Auprès d’un habitant, d’un animal ou d’un objet, touche son nom en bas de l’écran ou appuie sur C. Une fois un objet ou un petit animal en main, touche Lancer ou Poser. Sur ordinateur, C lance et J pose. Déplace le joystick à gauche. Sur ordinateur : ZQSD, WASD ou les flèches.</p></div></div><div class="help-item"><span>◉</span><div><strong>Garde les yeux ouverts</strong><p>Touche POV en haut à gauche pour voir à travers les yeux de ton exploratrice. Touche-le à nouveau pour revenir derrière elle. Glisse à droite pour regarder. Sur ordinateur, fais glisser la souris à droite de l’écran.</p></div></div><div class="help-item"><span>↑</span><div><strong>Prends de la hauteur</strong><p>Les escaliers des remparts se trouvent au milieu des murs nord et sud. Saute avec ↑ ou Espace. Gaz / Course ou Maj accélère au sol et propulse en vol.</p></div></div><div class="help-item"><span>↗</span><div><strong>Utilise le grappin</strong><p>Touche un point du décor ou un Titan pour lancer le câble, jusqu’à 54 mètres. Glisse pour régler la visée. Le bouton Grappin ou E tire au centre du viseur. En vol, vise un nouveau point pour enchaîner. Saute pour décrocher.</p></div></div><div class="help-item"><span>♧</span><div><strong>Récupère les 36 œufs</strong><p>Approche-toi pour les ramasser. Certains se cachent sur les toits et dans les maisons et sur les remparts.</p></div></div><div class="help-item"><span>!</span><div><strong>Évite les Titans</strong><p>Les Titans courent quand ils te voient. Approche une porte pour qu’elle s’ouvre et entre pour te mettre à l’abri. Lames (R) dégaine les deux épées. Pour vaincre un Titan, accroche son dos, monte à la nuque et touche Épée (F). De face, le Titan peut te saisir.</p></div></div></div><div class="egg-values">${EGG_TYPES.map(t=>`<div><svg style="color:${t.color}"><use href="#egg-icon"/></svg><span><strong>${t.points} pts</strong>${t.name}</span></div>`).join('')}</div><p class="tip">Survis jusqu’au signal pour gagner une médaille : Bronze, Argent dès 200 points, Or dès 450, Légendaire dès 800. Le classement reste sur cet appareil.</p><p class="tip">Dans Paramètres, désactive Capture intense pour atténuer la morsure ou active Caméra stable pour réduire les secousses.</p>`;}
 if(kind==='scores'){html=`<div class="eyebrow">LES EXPLORATRICES À L’HONNEUR</div><h2>Meilleures chasses</h2>${records.length?`<table><thead><tr><th>EXPLORATRICE</th><th>SCORE</th><th>ŒUFS</th><th>SURVIE</th></tr></thead><tbody>${records.slice(0,10).map((r,i)=>`<tr><td>${i+1}. ${esc(r.name)}${r.won?' ✧':''}</td><td>${r.score}</td><td>${r.eggs}</td><td>${formatTime(r.seconds)}</td></tr>`).join('')}</tbody></table>`:'<div class="empty-scores"><p>La première place est encore libre.<br>À toi d’ouvrir la chasse.</p></div>'}<p class="tip">Classement local à ce navigateur et à cet appareil. Pour comparer vos scores ici, jouez à tour de rôle et changez le nom du personnage.</p>`;}
 if(kind==='settings'){html=`<div class="eyebrow">À TON RYTHME</div><h2>Paramètres</h2><label class="settings-row"><span>Ambiance sonore<small>Pas, vent, effets et musique</small></span><input id="setting-sound" type="checkbox" ${settings.sound?'checked':''}></label><label class="settings-row"><span>Musique<small>Composition originale, créée dans le navigateur</small></span><input id="setting-music" type="checkbox" ${settings.music?'checked':''}></label><h3>Graphismes</h3>${graphicsSelect('quality',profileLabels)}${Object.entries(graphicOptions).map(([key,options])=>graphicsSelect(key,options)).join('')}<button id="graphics-reset" class="secondary" type="button">Rétablir les réglages du profil</button>${game.forceSafe?'<p class="tip">Mode de secours actif. Ouvre l’adresse normale du jeu pour retrouver tous les réglages.</p>':''}<label class="settings-row"><span>Capture intense<small>Projections stylisées et son renforcé, pour le joueur et les habitants en mode Invasion.</small></span><input id="setting-intense" type="checkbox" ${settings.intense?'checked':''}></label><label class="settings-row"><span>Caméra stable<small>Atténue les mouvements de caméra en vol et les secousses des pas.</small></span><input id="setting-stable" type="checkbox" ${settings.stable?'checked':''}></label><label class="settings-row"><span>Vitesse de la caméra</span><input id="setting-sensitivity" type="range" min="0.5" max="1.8" step="0.1" value="${settings.sensitivity}"></label><label class="settings-row"><span>Plein écran au lancement<small>Selon les possibilités du navigateur</small></span><input id="setting-fullscreen" type="checkbox" ${settings.fullscreen?'checked':''}></label><p class="tip">Sur iPad : ouvre le jeu dans Safari, puis Partager → Sur l’écran d’accueil. Sur Android : menu du navigateur → Installer l’application ou Ajouter à l’écran d’accueil.</p><p class="storage-note">Jeu original non officiel, inspiré des aventures de géants. Aucun compte, publicité, achat ou connexion à un service de jeu.</p>`;}
 content.innerHTML=html;$('panel').classList.remove('hidden');
 if(kind==='characters'){content.querySelectorAll('[data-character]').forEach(btn=>btn.onclick=()=>{settings.character=Number(btn.dataset.character);settings.name=settings.character?'Cousine':'Sarah';persist();openPanel('characters');});$('player-name').oninput=e=>{settings.name=e.target.value;persist();};$('choose-done').onclick=()=>{closePanel();game.start(settings.character);};}
 if(kind==='settings'){
  const graphicKeys=['quality',...Object.keys(graphicOptions)];
  for(const key of ['sound','music','sensitivity','fullscreen','stable','intense',...graphicKeys]){
   $('setting-'+key).onchange=e=>{
    settings[key]=e.target.type==='checkbox'?e.target.checked:key==='sensitivity'?Number(e.target.value):e.target.value;
    persist();
    if(graphicKeys.includes(key))game.applyQuality();
    else game.sound.configure(settings.sound,settings.music);
   };
  }
  $('graphics-reset').onclick=()=>{
   for(const key of Object.keys(graphicOptions))settings[key]='preset';
   persist();game.applyQuality();openPanel('settings');
  };
 }

}
try{game=new Game(settings,showResults);game.load((p,message)=>{$('load-track').firstElementChild.style.width=`${Math.round(p*100)}%`;$('load-status').textContent=message;}).then(()=>{$('race-menu').disabled=false;$('duel-menu').disabled=false;$('play').disabled=false;$('invasion-menu').disabled=false;window.gameLoaded=true;if(location.hash.startsWith('#duel=')){const invitation=location.hash;history.replaceState(null,'',location.pathname+location.search);game.duel.panel();$('join-room').click();$('signal-in').value=invitation;$('signal-accept').click();}else if(['solo','survival','invasion'].includes(linkedMode)||linkedMode==='breach-test'&&query.get('diagnostics')==='1'){game.start(settings.character,linkedMode==='breach-test'?0:undefined,linkedMode);}$('fatal').classList.add('hidden');$('load-track').classList.add('hidden');}).catch(fatal);}catch(e){fatal(e);}
function fatal(e){console.error(e);$('fatal-message').textContent='Vérifie la connexion pour le premier chargement, puis réessaie. '+(e.message||'Le navigateur doit prendre en charge WebGL 2.');$('fatal').classList.remove('hidden');}
$('pov-toggle').onclick=()=>{
 if(game?.state==='titan'){game.duel.eyes=!game.duel.eyes;$('pov-toggle').setAttribute('aria-pressed',String(game.duel.eyes));return;}
 if(!game||!['playing','paused','capture'].includes(game.state))return;
 settings.pov=!settings.pov;game.applyPerspective();persist();
};
$('race-menu').onclick=()=>game.duel.panel('race');
$('duel-menu').onclick=()=>{if(game?.state==='menu')game.duel.panel();};
$('pickup').onclick=()=>game?.action('pickup');
window.addEventListener('keydown',e=>{if(e.repeat||game?.state!=='playing')return;
 if(e.code==='KeyB')game.action('pickup');
 if(e.code==='KeyI')game.adventure.panel.hidden?game.adventure.renderJournal():game.adventure.close();
 if(e.code==='KeyV')game.action('world');});
$('play').onclick=()=>game.start(settings.character);$('invasion-menu').onclick=()=>game.start(settings.character,undefined,'survival');document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>openPanel(b.dataset.panel));$('close-panel').onclick=closePanel;$('panel').onclick=e=>{if(e.target===$('panel'))closePanel();};$('pause').onclick=()=>game.pause();$('resume').onclick=()=>game.resume();$('restart-pause').onclick=()=>{if(game.duel.active){game.menu();game.duel.panel();}else game.start(settings.character,game.invasion.testing?0:undefined,game.mode);};$('quit').onclick=()=>game.menu();$('replay').onclick=()=>{if(game.duel.active){game.menu();game.duel.panel();}else game.start(settings.character,game.invasion.testing?0:undefined,game.mode);};$('result-menu').onclick=()=>game.menu();
document.addEventListener('contextmenu',e=>e.preventDefault());document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false});document.addEventListener('dblclick',e=>e.preventDefault());
if('serviceWorker' in navigator&&location.protocol!=='file:'&&(!/^(127\.|localhost)/.test(location.hostname)||new URLSearchParams(location.search).has('offline'))){
 const workers=navigator.serviceWorker;
 let hadController=!!workers.controller;
 let reloadAtMenu=false;
 const roundActive=()=>['playing','titan','capture','paused'].includes(game?.state);
 workers.addEventListener('controllerchange',()=>{
  if(hadController){
   if(roundActive())reloadAtMenu=true;
   else location.reload();
  }
  hadController=true;
 });
 workers.register('./sw.js',{updateViaCache:'none'}).then(registration=>{
  document.addEventListener('visibilitychange',()=>{
   if(!document.hidden)registration.update().catch(()=>{});
  });
  game.onIdle=()=>{if(reloadAtMenu)location.reload();};
 }).catch(e=>console.warn('Mode hors-ligne indisponible',e));
}
